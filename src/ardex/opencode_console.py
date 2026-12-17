# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""ARDEX Console engine backed by the local OpenCode service (decision 0024).

`ardex ui` forwards Console prompts to the OpenCode service installed on this computer, so the operator can pick
any configured model, its effort level (the model's variant) and an existing or new OpenCode session.

- **Connection.** The service is found with `opencode service status`. The server pairs once through
  `opencode api post /api/pair` and redeems the code for a session token, which stays in memory and is used as the
  Basic-auth password. ARDEX never reads OpenCode's own credential file and never puts prompts on a command line.
- **Scope.** Only sessions located in ARDEX's own checkouts (the source checkout and the data repository) are
  listed or used. Sessions anywhere else, including adversary-tool or supervisor folders or the shared parent folder, are invisible here.
- **Mode rules (decision 0022).** Before every prompt the session's permission rules are replaced by the running
  mode's ruleset: paperwork asks before shell commands and web fetches; training allows full interaction; every
  ruleset denies adversary-tool (ARTEX) and supervisor paths and the blocking `question` tool. Operation is refused. Pending approvals
  are answered from the Console (allow once or reject).
- **Data handling.** OpenCode reads repository files directly, so markings cannot be filtered per record: only
  campaigns whose displayed data is TLP:CLEAR or TLP:GREEN are accepted.
"""

import base64
import ipaddress
import json
import os
import re
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath

from .errors import OfflineError

ENGINE = "opencode"
OPENCODE_USER = "opencode"
MODES = ("paperwork", "training")
RECORDED_MODES = {"learning": "paperwork", "training": "training", "operation": "operation"}
ALLOWED_TLP = ("TLP:CLEAR", "TLP:GREEN")
MAX_PROMPT_CHARS = 16000
MAX_MESSAGES = 200
MAX_SESSIONS = 300
MAX_TEXT = 60000
MAX_TOOL_TEXT = 4000
SESSION_ID = re.compile(r"^ses_[A-Za-z0-9]{8,64}$")
REQUEST_ID = re.compile(r"^[A-Za-z0-9_-]{4,128}$")
MODEL_PART = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:/@+-]{0,199}$")
PAIR_CODE = re.compile(r"^[A-Za-z0-9_-]{4,256}$")
CONTEXT_MARKER = "\n--- (operator prompt follows) ---\n"
SEPARATED = ("artex", "ARTEX", "Artex", "supervisor", "SUPERVISOR", "Supervisor")

# Last matching rule wins (OpenCode permissions); the separation rules come last so nothing can widen them.
SEPARATION_RULES = (
    [{"action": action, "resource": f"*/{name}{suffix}", "effect": "deny"}
     for action in ("read", "edit", "external_directory") for name in SEPARATED for suffix in ("", "/*")]
    + [{"action": action, "resource": f"*{name}*", "effect": "deny"}
       for action in ("shell", "glob", "grep") for name in SEPARATED]
)
MODE_RULES = {
    "paperwork": [
        {"action": "shell", "resource": "*", "effect": "ask"},
        {"action": "webfetch", "resource": "*", "effect": "ask"},
    ],
    "training": [],
}
QUESTION_RULE = {"action": "question", "resource": "*", "effect": "deny"}


def ruleset(mode: str) -> list[dict]:
    if mode not in MODE_RULES:
        raise OfflineError("console-mode-invalid")
    return [dict(rule) for rule in MODE_RULES[mode]] + [dict(QUESTION_RULE)] + [dict(rule) for rule in SEPARATION_RULES]


def separated(path: str) -> bool:
    return any(part.casefold() in ("artex", "supervisor") for part in PurePosixPath(path.replace("\\", "/")).parts)


def _iso(milliseconds: object) -> str | None:
    if not isinstance(milliseconds, (int, float)):
        return None
    return datetime.fromtimestamp(milliseconds / 1000, timezone.utc).isoformat(timespec="milliseconds").replace(
        "+00:00", "Z")


def _clip(value: object, limit: int) -> str:
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, sort_keys=True, default=str)
    return text if len(text) <= limit else text[:limit] + f"\n… [{len(text) - limit} more characters]"


class OpenCodeClient:
    """Minimal authenticated client for the local OpenCode service; tokens stay in memory."""

    def __init__(self, executable: str = "opencode", runner=subprocess.run, opener=urllib.request.urlopen,
                 timeout: float = 30.0):
        self.executable = executable
        self._run = runner
        self._open = opener
        self.timeout = timeout
        self.url: str | None = None
        self._auth: str | None = None

    def _command(self, *args: str) -> str:
        env = {key: value for key, value in os.environ.items() if not key.startswith("OPENCODE_SERVER")}
        try:
            result = self._run([self.executable, *args], capture_output=True, text=True, timeout=30, env=env,
                               check=False)
        except (OSError, subprocess.TimeoutExpired) as exc:
            raise OfflineError("opencode-unavailable") from exc
        if result.returncode != 0:
            raise OfflineError("opencode-unavailable")
        return result.stdout

    def connect(self) -> None:
        lines = [line.strip() for line in self._command("service", "status").splitlines() if line.strip()]
        url = lines[0] if lines else ""
        parts = urllib.parse.urlsplit(url)
        try:
            loopback = ipaddress.ip_address(parts.hostname or "").is_loopback
        except ValueError:
            loopback = parts.hostname == "localhost"
        if parts.scheme != "http" or not loopback or parts.path not in ("", "/"):
            raise OfflineError("opencode-not-loopback")
        self.url = f"{parts.scheme}://{parts.netloc}"
        try:
            code = json.loads(self._command("api", "post", "/api/pair")).get("code")
        except (ValueError, AttributeError) as exc:
            raise OfflineError("opencode-pairing-failed") from exc
        if not isinstance(code, str) or not PAIR_CODE.match(code):
            raise OfflineError("opencode-pairing-failed")
        request = urllib.request.Request(f"{self.url}/auth/connect/{code}", headers={"Accept": "application/json"})
        try:
            with self._open(request, timeout=self.timeout) as response:
                token = json.loads(response.read()).get("token")
        except (OSError, ValueError, AttributeError) as exc:
            raise OfflineError("opencode-pairing-failed") from exc
        if not isinstance(token, str) or not token:
            raise OfflineError("opencode-pairing-failed")
        self._auth = "Basic " + base64.b64encode(f"{OPENCODE_USER}:{token}".encode()).decode()

    def call(self, method: str, path: str, body: object = None, query: dict | None = None, *, retry: bool = True):
        if self._auth is None:
            self.connect()
        target = self.url + path + ("?" + urllib.parse.urlencode(query) if query else "")
        data = json.dumps(body).encode("utf-8") if body is not None else None
        headers = {"Authorization": self._auth, "Accept": "application/json"}
        if data is not None:
            headers["Content-Type"] = "application/json"
        request = urllib.request.Request(target, data=data, method=method, headers=headers)
        try:
            with self._open(request, timeout=self.timeout) as response:
                raw = response.read()
        except urllib.error.HTTPError as exc:
            if exc.code == 401 and retry:
                self._auth = None
                return self.call(method, path, body, query, retry=False)
            raise OfflineError(f"opencode-request-failed-{exc.code}") from exc
        except OSError as exc:
            self._auth = None
            raise OfflineError("opencode-unavailable") from exc
        if not raw:
            return None
        try:
            return json.loads(raw)
        except ValueError as exc:
            raise OfflineError("opencode-response-invalid") from exc


class OpenCodeConsole:
    """The Console's OpenCode engine: models, efforts, sessions, prompts and approvals within ARDEX's scope."""

    def __init__(self, client: OpenCodeClient, home: Path, roots, index):
        self.client = client
        self.home = str(Path(os.path.abspath(home)))
        if separated(self.home):
            raise OfflineError("adversary-path-denied")
        self._roots = roots  # callable -> list of allowed directories (source checkout, data repository)
        self._index = index  # callable -> the campaign feed index

    # ----- scope -----
    def roots(self) -> list[str]:
        values = [self.home] + [str(Path(os.path.abspath(root))) for root in self._roots() if root]
        return [value for value in dict.fromkeys(values) if not separated(value)]

    def allowed(self, directory: object) -> bool:
        if not isinstance(directory, str) or not directory.startswith("/") or separated(directory):
            return False
        directory = os.path.normpath(directory)
        return any(directory == root or directory.startswith(root.rstrip("/") + "/") for root in self.roots())

    # ----- read side -----
    def describe(self) -> dict:
        try:
            info = self.client.call("GET", "/api/info") or {}
            default = self.client.call("GET", "/api/model/default") or {}
        except OfflineError as exc:
            return {"engine": ENGINE, "available": False, "reason": str(exc), "authority_verified": False}
        model = default.get("data") if isinstance(default, dict) else None
        return {
            "engine": ENGINE, "available": True, "version": info.get("version"), "directory": self.home,
            "roots": self.roots(), "modes": list(MODES), "allowed_tlp": list(ALLOWED_TLP),
            "default_model": f"{model['providerID']}/{model['id']}" if isinstance(model, dict) and
            model.get("providerID") and model.get("id") else None,
            "authority_verified": False,
        }

    def models(self) -> list[dict]:
        listing = self.client.call("GET", "/api/model", query={"types": "chat"}) or {}
        models = []
        for model in listing.get("data") or []:
            if not isinstance(model, dict) or not model.get("enabled", True) or model.get("status") == "deprecated":
                continue
            provider, ident = model.get("providerID"), model.get("id")
            if not (isinstance(provider, str) and isinstance(ident, str)):
                continue
            variants = [variant.get("id") for variant in model.get("variants") or []
                        if isinstance(variant, dict) and isinstance(variant.get("id"), str)]
            models.append({"ref": f"{provider}/{ident}", "provider": provider, "id": ident,
                           "name": model.get("name") or ident, "status": model.get("status"),
                           "variants": variants})
        return sorted(models, key=lambda item: (item["provider"], item["name"].casefold()))

    def _session_summary(self, value: dict) -> dict:
        times = value.get("time") or {}
        model = value.get("model") or {}
        metadata = value.get("metadata") or {}
        busy, idle = times.get("busy"), times.get("idle")
        return {
            "id": value.get("id"), "title": value.get("title") or "(untitled)",
            "directory": (value.get("location") or {}).get("directory"),
            "created": _iso(times.get("created")), "updated": _iso(times.get("updated")),
            "busy": isinstance(busy, (int, float)) and (not isinstance(idle, (int, float)) or busy > idle),
            "outcome": value.get("outcome"),
            "model": f"{model['providerID']}/{model['id']}" if model.get("providerID") and model.get("id") else None,
            "variant": model.get("variant"),
            "managed": metadata.get("ardex_console") is True, "mode": metadata.get("ardex_mode"),
            "campaign": metadata.get("ardex_campaign"), "parent": value.get("parentID"),
        }

    def sessions(self) -> list[dict]:
        found, cursor = [], None
        while len(found) < MAX_SESSIONS:
            query = {"limit": "100", "order": "desc"}
            if cursor:
                query["cursor"] = cursor
            page = self.client.call("GET", "/api/session", query=query) or {}
            for value in page.get("data") or []:
                if isinstance(value, dict) and not (value.get("time") or {}).get("archived") and \
                        not value.get("parentID") and self.allowed((value.get("location") or {}).get("directory")):
                    found.append(self._session_summary(value))
            cursor = (page.get("cursor") or {}).get("next")
            if not cursor or not page.get("data"):
                break
        return found

    def _session(self, session_id: object) -> dict:
        if not isinstance(session_id, str) or not SESSION_ID.match(session_id):
            raise OfflineError("console-session-invalid")
        value = (self.client.call("GET", f"/api/session/{session_id}") or {}).get("data")
        if not isinstance(value, dict) or not self.allowed((value.get("location") or {}).get("directory")):
            raise OfflineError("console-session-out-of-scope")
        return value

    @staticmethod
    def _tool(part: dict) -> dict:
        state = part.get("state") if isinstance(part.get("state"), dict) else {}
        output = []
        for item in state.get("content") or []:
            if isinstance(item, dict) and item.get("type") == "text":
                output.append(item.get("text") or "")
            elif isinstance(item, dict):
                output.append(f"[{item.get('type', 'content')}]")
        error = state.get("error") if isinstance(state.get("error"), dict) else None
        arguments = state.get("input") if isinstance(state.get("input"), dict) else {}
        summary = next((str(arguments[key]) for key in ("command", "filePath", "file_path", "path", "pattern", "url",
                                                        "query", "description") if arguments.get(key)), "")
        return {"type": "tool", "name": part.get("name"), "status": state.get("status"),
                "summary": " ".join(summary.split())[:160],
                "input": _clip(state.get("input"), MAX_TOOL_TEXT) if state.get("input") not in (None, "", {}) else "",
                "output": _clip("\n".join(output), MAX_TOOL_TEXT) if output else "",
                "error": _clip(error.get("message"), 600) if error else None}

    def _message(self, value: dict) -> dict:
        kind = value.get("type")
        base = {"id": value.get("id"), "time": _iso((value.get("time") or {}).get("created"))}
        if kind == "user":
            text = value.get("text") or ""
            context, marker, prompt = text.partition(CONTEXT_MARKER)
            return {**base, "kind": "user", "text": _clip(prompt if marker else text, MAX_TEXT),
                    "context": context if marker else None}
        if kind == "assistant":
            parts = []
            for part in value.get("content") or []:
                if not isinstance(part, dict):
                    continue
                if part.get("type") == "text":
                    parts.append({"type": "text", "text": _clip(part.get("text") or "", MAX_TEXT)})
                elif part.get("type") == "reasoning":
                    parts.append({"type": "reasoning", "text": _clip(part.get("text") or "", MAX_TOOL_TEXT)})
                elif part.get("type") == "tool":
                    parts.append(self._tool(part))
            model = value.get("model") or {}
            error = value.get("error") if isinstance(value.get("error"), dict) else None
            return {**base, "kind": "assistant", "parts": parts, "finish": value.get("finish"),
                    "model": f"{model.get('providerID')}/{model.get('id')}" if model.get("id") else None,
                    "variant": model.get("variant"), "error": _clip(error.get("message"), 600) if error else None,
                    "completed": _iso((value.get("time") or {}).get("completed"))}
        if kind == "idle":
            error = value.get("error") if isinstance(value.get("error"), dict) else None
            return {**base, "kind": "idle", "outcome": value.get("outcome"),
                    "error": _clip(error.get("message"), 600) if error else None}
        if kind == "model-switched":
            model = value.get("model") or {}
            return {**base, "kind": "note", "text": f"Model switched to {model.get('providerID')}/{model.get('id')}"
                    + (f" · {model['variant']}" if model.get("variant") else "")}
        return {**base, "kind": "note", "text": str(kind or "event").replace("-", " ")}

    def session(self, session_id: object) -> dict:
        value = self._session(session_id)
        listing = self.client.call("GET", f"/api/session/{value['id']}/message",
                                   query={"order": "desc", "limit": str(MAX_MESSAGES)}) or {}
        messages = [self._message(item) for item in reversed(listing.get("data") or []) if isinstance(item, dict)]
        pending = self.client.call("GET", f"/api/session/{value['id']}/permission") or {}
        requests = pending.get("data") if isinstance(pending, dict) else pending
        approvals = [{"id": item.get("id"), "action": item.get("action"),
                      "resources": [_clip(resource, 2000) for resource in item.get("resources") or []][:20],
                      "message": item.get("message")}
                     for item in requests or [] if isinstance(item, dict) and isinstance(item.get("id"), str)]
        return {"session": self._session_summary(value), "messages": messages, "approvals": approvals,
                "truncated": bool((listing.get("cursor") or {}).get("next")), "authority_verified": False}

    # ----- write side (prompt routes only) -----
    def _campaign(self, branch: object, mode: object) -> dict:
        if mode == "operation":
            raise OfflineError("console-operation-unavailable")
        if mode not in MODES:
            raise OfflineError("console-mode-invalid")
        entry = next((item for item in self._index().get("campaigns", []) if item.get("branch") == branch), None)
        if entry is None or not entry.get("sha256"):
            raise OfflineError("console-campaign-unknown")
        recorded = {RECORDED_MODES.get(value) for value in entry.get("modes") or []}
        if "operation" in recorded or None in recorded:
            raise OfflineError("console-mode-refused")
        if mode == "training" and recorded != {"training"}:
            raise OfflineError("console-mode-mismatch")
        tlp = (entry.get("handling") or {}).get("tlp")
        if tlp is not None and tlp not in ALLOWED_TLP:
            raise OfflineError("console-marking-above-green")
        return entry

    @staticmethod
    def _model(value: object, variant: object) -> dict | None:
        if value in (None, ""):
            return None
        if not isinstance(value, str) or not MODEL_PART.match(value) or "/" not in value:
            raise OfflineError("console-model-invalid")
        provider, _, ident = value.partition("/")
        model = {"providerID": provider, "id": ident}
        if variant not in (None, ""):
            if not isinstance(variant, str) or not MODEL_PART.match(variant):
                raise OfflineError("console-model-invalid")
            model["variant"] = variant
        return model

    def _preamble(self, entry: dict, mode: str, ceilings: dict) -> str:
        data = self._index().get("server", {}).get("data_repository", {})
        rule = {"paperwork": "no action on any system; only data and repository files may change; shell commands and "
                             "web fetches wait for the operator's approval",
                "training": "full interaction with the lab environment built for ARDEX, never production"}[mode]
        return (
            f"[ARDEX Console] Running mode: {mode} ({rule}; decision 0022).\n"
            f"Campaign: {entry['branch']} at ardex-data commit {str(entry.get('commit') or '')[:12]}"
            f"{' in ' + data['name'] if data.get('name') else ''}. Read campaign data from that branch; write campaign "
            f"data only as ardex-data/AGENTS.md requires.\n"
            f"Operator data ceilings: {ceilings.get('tlp') or 'any TLP'} / {ceilings.get('pap') or 'any PAP'}. "
            f"Adversary tooling (ARTEX) and supervisor state are out of bounds. Follow AGENTS.md."
            f"{CONTEXT_MARKER}")

    def create(self, body: dict) -> dict:
        mode = body.get("mode")
        entry = self._campaign(body.get("campaign"), mode)
        model = self._model(body.get("model"), body.get("variant"))
        title = body.get("title") if isinstance(body.get("title"), str) and body["title"].strip() else \
            f"ARDEX Console · {entry['branch']} · {mode}"
        session_id = "ses_" + uuid.uuid4().hex
        request = {"id": session_id, "title": title[:120], "location": {"directory": self.home},
                   "permissions": ruleset(mode),
                   "metadata": {"ardex_console": True, "ardex_mode": mode, "ardex_campaign": entry["branch"]}}
        if model:
            request["model"] = model
        created = (self.client.call("POST", "/api/session", request) or {}).get("data") or {}
        if created.get("id") != session_id:
            raise OfflineError("console-session-not-created")
        return {"session": self._session_summary(created), "authority_verified": False}

    def prompt(self, body: dict) -> dict:
        text = body.get("text")
        if not isinstance(text, str) or not text.strip() or len(text) > MAX_PROMPT_CHARS:
            raise OfflineError("console-prompt-invalid")
        mode = body.get("mode")
        entry = self._campaign(body.get("campaign"), mode)
        session = self._session(body.get("session"))
        if self._session_summary(session)["busy"]:
            raise OfflineError("console-session-busy")
        model = self._model(body.get("model"), body.get("variant"))
        metadata = {**(session.get("metadata") or {}), "ardex_mode": mode, "ardex_campaign": entry["branch"]}
        self.client.call("PATCH", f"/api/session/{session['id']}", {"permissions": ruleset(mode), "metadata": metadata})
        current = session.get("model") or {}
        if model and (current.get("providerID"), current.get("id"), current.get("variant")) != \
                (model["providerID"], model["id"], model.get("variant")):
            self.client.call("POST", f"/api/session/{session['id']}/model", {"model": model})
        ceilings = body.get("ceilings") if isinstance(body.get("ceilings"), dict) else {}
        message_id = "msg_" + uuid.uuid4().hex
        receipt = (self.client.call("POST", f"/api/session/{session['id']}/prompt",
                                    {"id": message_id, "text": self._preamble(entry, mode, ceilings) + text}) or {})
        if (receipt.get("data") or {}).get("id") != message_id:
            raise OfflineError("console-prompt-not-accepted")
        return {"accepted": True, "session": session["id"], "message": message_id,
                "rules_applied": mode, "authority_verified": False}

    def reply(self, body: dict) -> dict:
        session = self._session(body.get("session"))
        request_id, decision = body.get("request"), body.get("decision")
        if not isinstance(request_id, str) or not REQUEST_ID.match(request_id) or decision not in ("once", "reject"):
            raise OfflineError("console-approval-invalid")
        message = "Rejected by the operator in the ARDEX Console." if decision == "reject" else None
        self.client.call("POST", f"/api/session/{session['id']}/permission/{request_id}/reply",
                         {"decision": decision, "message": message})
        return {"replied": decision, "authority_verified": False}

    def interrupt(self, body: dict) -> dict:
        session = self._session(body.get("session"))
        result = self.client.call("POST", f"/api/session/{session['id']}/interrupt") or {}
        return {"interrupted": bool((result.get("data") or result).get("interrupted", True)), "authority_verified": False}


def checkout_roots(home: Path) -> list[str]:
    """Every checkout of the ARDEX source repository (main checkout and worktrees), read with `git worktree list`."""
    try:
        result = subprocess.run(["git", "-C", str(home), "worktree", "list", "--porcelain"], capture_output=True,
                                text=True, timeout=20, check=False,
                                env={**os.environ, "GIT_OPTIONAL_LOCKS": "0", "GIT_TERMINAL_PROMPT": "0"})
    except (OSError, subprocess.TimeoutExpired):
        return [str(home)]
    roots = [line[len("worktree "):].strip() for line in result.stdout.splitlines() if line.startswith("worktree ")]
    return [root for root in roots or [str(home)] if not separated(root)]


def source_root() -> Path | None:
    """The ARDEX source checkout that serves the pages (a Git checkout or worktree), if any."""
    root = Path(__file__).resolve().parents[2]
    return root if (root / ".git").exists() and (root / "AGENTS.md").is_file() else None


def wait_idle(console: OpenCodeConsole, session_id: str, timeout: float = 120.0) -> dict:
    """Test helper: poll until the session reports idle or the timeout passes."""
    deadline = time.monotonic() + timeout
    state = console.session(session_id)
    while state["session"]["busy"] and time.monotonic() < deadline:
        time.sleep(0.5)
        state = console.session(session_id)
    return state
