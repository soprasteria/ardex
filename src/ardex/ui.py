# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Local read-only ARDEX web interface: loopback HTTP server and live campaign feed.

`ardex ui` serves the packaged browser pages plus a small JSON API from the
Python standard library, so it runs unchanged on Windows, macOS, Linux and WSL.
A background feed discovers `ardex-data` campaign branches through read-only
Git plumbing and rebuilds a projection only when a branch or policy commit
changes. By default it shows exactly the branch checked out in the data
repository and follows checkouts, so the page never presents another
campaign's data as the current one. The interface is usable immediately: a missing repository, no campaign
branch or a scaffold-only branch are explicit waiting states that resolve on
their own as soon as data appears. Nothing is fetched, checked out or written
in the data repository, and the API offers no command or upload channel.

With `--assistant-config` (decision 0021), it also accepts browser prompts for the ARDEX assistant on two POST
routes, only from the page it opened: a per-session token in the URL fragment, the exact Host and Origin,
same-origin fetch metadata and a bounded JSON body. The assistant only reads the displayed projection.
"""

import hmac
import ipaddress
import json
import os
import platform
import re
import secrets
import shutil
import socket
import socketserver
import subprocess
import sys
import threading
import time
import webbrowser
from datetime import datetime, timezone
from hashlib import sha256
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen

from . import assistant as assistant_module
from . import campaign, opencode_console
from .errors import OfflineError
from .inputs import canonical_json

SERVICE = "ardex-ui"
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8768  # The URL training status pages already advertise.
PORT_ATTEMPTS = 20
DEFAULT_INTERVAL = 2.0
ENVIRONMENT_VARIABLE = "ARDEX_DATA_REPO"
FOLLOW_MODES = ("checkout", "all")
# `--all-branches`: campaign data trunks only, `<campaign>-<increment>` and attack-main
# branches. Worker drafts (`<campaign>-<increment>-<contributor>`) stay denied by default.
DISCOVERED_BRANCH = re.compile(r"^(?:c\d{3}-\d{2}|ta\d{3}-campaign\d{3}-attack\d{3}-main)$")
WEB_DIRECTORY = campaign.WEB_DIRECTORY
STATIC_PATH = re.compile(
    r"^/(?:[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*\.(?:html|css|js)"
    r"|assets/[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*\.(?:svg|png)"
    r"|published/[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*\.js)$")
# Explicit types: some Windows registries map .js to text/plain, which nosniff would block.
CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
}
JSON_TYPE = "application/json; charset=utf-8"
SESSION_HEADER = "X-ARDEX-Session"
MAX_PROMPT_BODY = 16 * 1024
PROMPT_ROUTES = ("/api/prompts", "/api/prompts/stop")
# OpenCode Console engine (decision 0024): same per-tab token, Host/Origin and fetch-metadata checks as prompts.
CONSOLE_POST_ROUTES = ("/api/console/session", "/api/console/prompt", "/api/console/permission",
                       "/api/console/interrupt")
CONSOLE_GET_ROUTES = ("/api/console/models", "/api/console/sessions", "/api/console/session")
CONSOLE_ENGINES = ("auto", "opencode", "off")
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'none'; "
       "connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'; "
       "frame-ancestors 'none'")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def candidate_repositories(explicit: Path | None) -> list[Path]:
    """Explicit path, then $ARDEX_DATA_REPO, then the usual sibling-checkout locations."""
    if explicit is not None:
        return [Path(os.path.abspath(explicit))]
    environment = os.environ.get(ENVIRONMENT_VARIABLE)
    if environment:
        return [Path(os.path.abspath(environment))]
    module = Path(os.path.abspath(__file__))
    candidates = [Path.cwd() / "ardex-data", Path.cwd().parent / "ardex-data"]
    if len(module.parents) > 3:
        # Source checkout layout: <workspace>/ardex/src/ardex/ui.py -> <workspace>/ardex-data
        candidates.append(module.parents[3] / "ardex-data")
    return list(dict.fromkeys(Path(os.path.abspath(path)) for path in candidates))


class CampaignFeed:
    """Keeps validated campaign projections in memory and refreshes them on new commits."""

    def __init__(self, repository: Path | None = None, branches: list[str] | None = None, *,
                 policy_branch: str = "main", max_tlp: str = campaign.DEFAULT_MAX_TLP,
                 interval: float = DEFAULT_INTERVAL, follow: str = "checkout", build=campaign.build_campaign):
        if follow not in FOLLOW_MODES:
            raise OfflineError("ui-invalid-follow-mode")
        if max_tlp not in campaign.TLP_LABELS:
            raise OfflineError("marking-unsupported")
        if not 0.5 <= interval <= 3600:
            raise OfflineError("campaign-invalid-interval")
        self.explicit_repository = repository
        self.explicit_branches = list(dict.fromkeys(branches)) if branches else None
        self.follow = "explicit" if self.explicit_branches else follow
        self._checkout: dict = {"branch": None, "state": "unknown"}
        self.policy_branch = policy_branch
        self.max_tlp = max_tlp
        self.interval = interval
        self._build = build
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._source: campaign.GitSource | None = None
        self._repository: dict = {"status": "starting", "name": None, "error": None, "candidates": []}
        self._entries: dict[str, dict] = {}
        self._projections: dict[str, bytes] = {}
        self._built: dict[str, tuple[str, str | None]] = {}
        self._checked_at = _now()
        # Read-only operating figures for the Operations page; they grant nothing and change nothing.
        self._started_at = _now()
        self._cycles = 0
        self._last_cycle_seconds: float | None = None

    # ----- background refresh -----
    def start(self) -> None:
        self._thread = threading.Thread(target=self._run, name="ardex-campaign-feed", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=10)

    def _run(self) -> None:
        while not self._stop.is_set():
            began = time.monotonic()
            try:
                self.refresh()
            except Exception as exc:  # Keep serving; report the failure instead of dying silently.
                with self._lock:
                    self._repository.update(status="error", error=f"feed-failed:{type(exc).__name__}")
                    self._checked_at = _now()
            with self._lock:
                self._cycles += 1
                self._last_cycle_seconds = round(time.monotonic() - began, 3)
            self._stop.wait(self.interval)

    def _connect(self) -> campaign.GitSource | None:
        if self._source is not None:
            return self._source
        candidates = candidate_repositories(self.explicit_repository)
        names = [str(path) for path in candidates]
        if shutil.which("git") is None:
            self._set_repository("error", None, "git-not-found", names)
            return None
        for path in candidates:
            if not path.is_dir():
                continue
            try:
                self._source = campaign.GitSource(path)
            except OfflineError as exc:
                if self.explicit_repository is not None or os.environ.get(ENVIRONMENT_VARIABLE):
                    self._set_repository("error", path.name, str(exc), names)
                    return None
                continue
            self._set_repository("ready", path.name, None, names)
            return self._source
        self._set_repository("missing", None, "data-repository-not-found", names)
        return None

    def _set_repository(self, status: str, name: str | None, error: str | None, candidates: list[str]) -> None:
        with self._lock:
            self._repository = {"status": status, "name": name, "error": error, "candidates": candidates}
            if status != "ready":
                self._entries.clear()
                self._projections.clear()
                self._built.clear()
            self._checked_at = _now()

    def refresh(self) -> None:
        """One feed cycle: discover branches and rebuild projections whose commit changed."""
        source = self._connect()
        if source is None:
            return
        try:
            refs = source.branches()
        except OfflineError as exc:
            self._source = None  # Repository moved or became unreadable: rediscover next cycle.
            self._set_repository("error", self._repository.get("name"), str(exc), self._repository["candidates"])
            return
        if self.follow == "explicit":
            branches = list(self.explicit_branches)
        elif self.follow == "all":
            branches = sorted(name for name in refs if DISCOVERED_BRANCH.match(name))
        else:
            branches = self._checked_out(source)
        policy_commit = refs.get(self.policy_branch)
        with self._lock:
            for gone in set(self._entries) - set(branches):
                self._entries.pop(gone, None)
                self._projections.pop(gone, None)
                self._built.pop(gone, None)
            self._checked_at = _now()
        for branch in branches:
            if self._stop.is_set():
                return
            commit = refs.get(branch)
            if commit is None:
                self._record(branch, None, "campaign-ref-not-found")
                self._built.pop(branch, None)
                continue
            key = (commit, policy_commit)
            if self._built.get(branch) == key:
                with self._lock:
                    self._entries[branch]["checked_at"] = _now()
                continue
            with self._lock:
                if branch not in self._entries:
                    self._entries[branch] = {**self._blank(branch), "status": "pending"}
            began = time.monotonic()
            try:
                projection = self._build(source, branch, policy_branch=self.policy_branch, max_tlp=self.max_tlp)
            except OfflineError as exc:
                self._record(branch, None, str(exc))
            else:
                self._record(branch, projection, None)
            with self._lock:
                self._entries[branch]["build_seconds"] = round(time.monotonic() - began, 3)
                self._entries[branch]["built_at"] = _now()
            self._built[branch] = key
            with self._lock:
                self._checked_at = _now()

    def _checked_out(self, source: campaign.GitSource) -> list[str]:
        """The data repository's checked-out branch; re-read every cycle so checkouts are followed."""
        try:
            head = source.head()
        except OfflineError:
            state = {"branch": None, "state": "unreadable"}  # e.g. a new repository without commits
        else:
            state = {"branch": head, "state": "branch" if head else "detached"}
        with self._lock:
            self._checkout = state
        return [state["branch"]] if state["branch"] else []

    @staticmethod
    def _blank(branch: str) -> dict:
        return {"branch": branch, "file": f"campaign-{campaign._slug(branch)}.js", "checked_at": _now(),
                "key": None, "commit": None, "commit_time": None, "generated_at": None, "sha256": None,
                "bytes": None, "items": None, "handling": None, "modes": None, "error": None, "build_seconds": None,
                "built_at": None}

    def _record(self, branch: str, projection: dict | None, error: str | None) -> None:
        with self._lock:
            entry = self._entries.get(branch) or self._blank(branch)
            entry["checked_at"] = _now()
            if projection is not None:
                data = canonical_json(projection).encode("utf-8")
                self._projections[branch] = data
                entry.update({
                    "status": projection["status"], "key": projection["campaign"]["key"],
                    "commit": projection["campaign"]["commit"]["sha"],
                    "commit_time": projection["campaign"]["commit"]["committed_at"],
                    "generated_at": projection["generated_at"], "sha256": sha256(data).hexdigest(),
                    "bytes": len(data), "items": len(projection["items"]), "handling": projection["handling"],
                    "modes": projection["campaign"].get("modes"),
                    "error": None,
                })
            else:
                # Keep the last valid generation visible, labelled with the new error.
                entry["error"] = error
                if not entry.get("sha256"):
                    entry["status"] = "error"
            self._entries[branch] = entry

    # ----- read side (HTTP threads) -----
    def index(self) -> dict:
        with self._lock:
            return {
                "schema_version": campaign.INDEX_SCHEMA_VERSION,
                "producer": SERVICE,
                "checked_at": self._checked_at,
                "watch_interval_seconds": self.interval,
                "campaigns": [dict(self._entries[name]) for name in sorted(self._entries)],
                "server": {
                    "data_repository": {key: value for key, value in self._repository.items()},
                    "discovery": self.follow,
                    "checkout": dict(self._checkout),
                    "policy_branch": self.policy_branch,
                    "max_tlp": self.max_tlp,
                    "environment_variable": ENVIRONMENT_VARIABLE,
                    "started_at": self._started_at,
                    "cycles": self._cycles,
                    "last_cycle_seconds": self._last_cycle_seconds,
                },
                "authority_verified": False,
            }

    def projection(self, branch: str) -> bytes | None:
        with self._lock:
            return self._projections.get(branch)

    def data_repository_path(self) -> str | None:
        source = self._source
        return str(source.repository) if source is not None else None


class _Handler(BaseHTTPRequestHandler):
    server_version = "ARDEX"
    sys_version = ""
    server: "InterfaceServer"

    def do_GET(self) -> None:  # noqa: N802 - http.server naming
        self._respond(include_body=True)

    def do_HEAD(self) -> None:  # noqa: N802
        self._respond(include_body=False)

    def do_POST(self) -> None:  # noqa: N802
        if not self._host_allowed():
            self._json(HTTPStatus.MISDIRECTED_REQUEST, {"error": "host-not-allowed"}, True)
            return
        path = urlsplit(self.path).path
        if path not in PROMPT_ROUTES and path not in CONSOLE_POST_ROUTES:
            self._json(HTTPStatus.NOT_IMPLEMENTED, {"error": "unsupported-method"}, True)
            return
        refusal = self._prompt_refusal(console=path in CONSOLE_POST_ROUTES)
        if refusal:
            self._json(refusal[0], {"error": refusal[1]}, True)
            return
        try:
            length = int(self.headers.get("Content-Length") or "-1")
        except ValueError:
            length = -1
        if not 0 < length <= MAX_PROMPT_BODY:
            self._json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE if length > MAX_PROMPT_BODY else HTTPStatus.LENGTH_REQUIRED,
                       {"error": "prompt-body-size"}, True)
            return
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            self._json(HTTPStatus.BAD_REQUEST, {"error": "prompt-body-invalid"}, True)
            return
        if path in CONSOLE_POST_ROUTES:
            self._console_post(path, body)
            return
        helper = self.server.assistant
        if path == "/api/prompts/stop":
            prompt_id = body.get("prompt_id") if isinstance(body, dict) else None
            self._json(HTTPStatus.OK, helper.stop(prompt_id) if isinstance(prompt_id, str) else
                       {"state": "unknown"}, True)
            return
        outcome, receipt = helper.submit(body)
        status = {"accepted": HTTPStatus.ACCEPTED, "duplicate": HTTPStatus.OK}.get(outcome)
        if status is None:
            status = HTTPStatus.CONFLICT if receipt.get("error") in ("busy", "limit-reached") \
                else HTTPStatus.UNPROCESSABLE_ENTITY
        self._json(status, {"outcome": outcome, **receipt}, True)

    def _console_post(self, path: str, body: object) -> None:
        console = self.server.console
        if not isinstance(body, dict):
            self._json(HTTPStatus.BAD_REQUEST, {"error": "prompt-body-invalid"}, True)
            return
        action = {"/api/console/session": console.create, "/api/console/prompt": console.prompt,
                  "/api/console/permission": console.reply, "/api/console/interrupt": console.interrupt}[path]
        try:
            result = action(body)
        except OfflineError as exc:
            code = str(exc)
            status = HTTPStatus.BAD_GATEWAY if code.startswith("opencode-") else \
                HTTPStatus.CONFLICT if code == "console-session-busy" else HTTPStatus.UNPROCESSABLE_ENTITY
            self._json(status, {"error": code}, True)
            return
        self._json(HTTPStatus.ACCEPTED if path == "/api/console/prompt" else HTTPStatus.OK, result, True)

    def _console_get(self, path: str, query: dict, include_body: bool) -> None:
        console = self.server.console
        if console is None or not self._session_valid():
            self._json(HTTPStatus.FORBIDDEN, {"error": "assistant-session-invalid"}, include_body)
            return
        try:
            if path == "/api/console/models":
                value = {"models": console.models()}
            elif path == "/api/console/sessions":
                value = {"sessions": console.sessions(), "roots": console.roots()}
            else:
                value = console.session(query.get("id", [""])[0])
        except OfflineError as exc:
            code = str(exc)
            self._json(HTTPStatus.BAD_GATEWAY if code.startswith("opencode-") else HTTPStatus.NOT_FOUND,
                       {"error": code}, include_body)
            return
        self._json(HTTPStatus.OK, {**value, "authority_verified": False}, include_body)

    def _session_valid(self) -> bool:
        token = self.server.session
        offered = self.headers.get(SESSION_HEADER) or ""
        return bool(token) and hmac.compare_digest(offered.encode(), token.encode())

    def _prompt_refusal(self, console: bool = False) -> tuple[int, str] | None:
        """Why a prompt request is refused, or None. Every check must pass; failures are not recorded."""
        if (self.server.console if console else self.server.assistant) is None:
            return HTTPStatus.SERVICE_UNAVAILABLE, "assistant-unavailable"
        host = self.headers.get("Host") or ""
        if self.headers.get("Sec-Fetch-Site") != "same-origin" or self.headers.get("Origin") != f"http://{host}":
            return HTTPStatus.FORBIDDEN, "cross-site-request-denied"
        if (self.headers.get("Content-Type") or "").split(";")[0].strip().lower() != "application/json":
            return HTTPStatus.UNSUPPORTED_MEDIA_TYPE, "prompt-content-type"
        if not self._session_valid():
            return HTTPStatus.FORBIDDEN, "assistant-session-invalid"
        return None

    def version_string(self) -> str:
        return self.server_version

    def log_message(self, _format, *args) -> None:
        """Do not copy request data into terminal or operational logs."""

    def _host_allowed(self) -> bool:
        # DNS-rebinding defence: only loopback names for this exact port.
        host = (self.headers.get("Host") or "").lower()
        port = self.server.server_address[1]
        return host in {f"127.0.0.1:{port}", f"localhost:{port}", f"[::1]:{port}"}

    def _fetch_allowed(self, page: bool) -> bool:
        # Resource isolation: no cross-site reads of data; top-level navigation to pages is fine.
        site = self.headers.get("Sec-Fetch-Site")
        if site in (None, "same-origin", "none"):
            return True
        return page and self.headers.get("Sec-Fetch-Mode") == "navigate" and \
            self.headers.get("Sec-Fetch-Dest") in (None, "document")

    def _send(self, status: int, body: bytes, content_type: str, include_body: bool) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Content-Security-Policy", CSP)
        self.end_headers()
        if include_body:
            self.wfile.write(body)

    def _json(self, status: int, value: object, include_body: bool) -> None:
        self._send(status, canonical_json(value).encode("utf-8"), JSON_TYPE, include_body)

    def _respond(self, include_body: bool) -> None:
        if not self._host_allowed():
            self._json(HTTPStatus.MISDIRECTED_REQUEST, {"error": "host-not-allowed"}, include_body)
            return
        parts = urlsplit(self.path)
        path = parts.path
        if path in ("/", ""):
            path = "/index.html"
        page = path.endswith(".html")
        if not self._fetch_allowed(page):
            self._json(HTTPStatus.FORBIDDEN, {"error": "cross-site-request-denied"}, include_body)
            return
        feed = self.server.feed
        if path == "/api/health":
            self._json(HTTPStatus.OK, {"service": SERVICE, "status": "ok", "authority_verified": False}, include_body)
        elif path == "/api/campaigns":
            self._json(HTTPStatus.OK, feed.index(), include_body)
        elif path == "/api/assistant":
            helper = self.server.assistant
            value = helper.describe() if helper else {"available": False, "reason": self.server.assistant_reason,
                                                      "authority_verified": False}
            self._json(HTTPStatus.OK, {**value, "session_valid": bool(helper) and self._session_valid()}, include_body)
        elif path == "/api/console":
            console = self.server.console
            engine = "opencode" if console else "assistant" if self.server.assistant else None
            value = console.describe() if console else {"engine": engine, "available": bool(self.server.assistant),
                                                       "reason": None if self.server.assistant else
                                                       self.server.console_reason, "authority_verified": False}
            self._json(HTTPStatus.OK, {**value, "session_valid": (console is not None or self.server.assistant is not None)
                                       and self._session_valid()}, include_body)
        elif path in CONSOLE_GET_ROUTES:
            self._console_get(path, parse_qs(parts.query), include_body)
        elif path == "/api/prompts":
            helper = self.server.assistant
            if helper is None or not self._session_valid():
                self._json(HTTPStatus.FORBIDDEN, {"error": "assistant-session-invalid"}, include_body)
                return
            query = parse_qs(parts.query)
            if "id" in query:
                self._json(HTTPStatus.OK, helper.status(query["id"][0]), include_body)
            else:
                try:
                    since = int(query.get("since", ["0"])[0])
                except ValueError:
                    since = 0
                self._json(HTTPStatus.OK, helper.activities(since), include_body)
        elif path == "/api/campaign":
            branch = parse_qs(parts.query).get("branch", [""])[0]
            data = feed.projection(branch) if campaign.BRANCH.match(branch) else None
            if data is None:
                self._json(HTTPStatus.NOT_FOUND, {"error": "campaign-not-published"}, include_body)
            else:
                self._send(HTTPStatus.OK, data, JSON_TYPE, include_body)
        elif STATIC_PATH.match(path):
            target = self.server.web / path.lstrip("/")
            content_type = CONTENT_TYPES.get(target.suffix)
            try:
                if content_type is None or target.is_symlink() or not target.is_file():
                    raise FileNotFoundError(path)
                body = target.read_bytes()
            except OSError:
                self._json(HTTPStatus.NOT_FOUND, {"error": "not-found"}, include_body)
                return
            self._send(HTTPStatus.OK, body, content_type, include_body)
        else:
            self._json(HTTPStatus.NOT_FOUND, {"error": "not-found"}, include_body)


class InterfaceServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = sys.platform != "win32"  # Windows reuse would allow two listeners on one port.

    def __init__(self, address: tuple[str, int], feed: CampaignFeed, web: Path = WEB_DIRECTORY,
                 assistant=None, session: str | None = None, assistant_reason: str = "assistant-not-configured",
                 console=None, console_reason: str = "console-engine-off"):
        self.feed = feed
        self.web = Path(os.path.abspath(web))
        self.assistant = assistant
        self.console = console
        self.session = session if assistant is not None or console is not None else None
        self.assistant_reason = assistant_reason
        self.console_reason = console_reason
        super().__init__(address, _Handler)

    def server_bind(self) -> None:
        # Skip HTTPServer's reverse-DNS lookup of the host, which can stall for seconds on some systems.
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    @property
    def url(self) -> str:
        host, port = self.server_address[:2]
        return f"http://{'[::1]' if ':' in host else host}:{port}/"


class _IPv6Server(InterfaceServer):
    address_family = socket.AF_INET6


def loopback_host(host: str) -> str:
    if host == "localhost":
        return DEFAULT_HOST
    try:
        address = ipaddress.ip_address(host)
    except ValueError as exc:
        raise OfflineError("ui-host-not-loopback") from exc
    if not address.is_loopback:
        raise OfflineError("ui-host-not-loopback")
    return str(address)


def existing_interface(host: str, port: int) -> bool:
    """True when an ARDEX interface already answers on this loopback port."""
    url = f"http://{'[::1]' if ':' in host else host}:{port}/api/health"
    try:
        with urlopen(url, timeout=1.5) as response:  # noqa: S310 - fixed loopback URL
            return json.loads(response.read(4096)).get("service") == SERVICE
    except (OSError, URLError, ValueError):
        return False


def bind(feed: CampaignFeed, host: str, port: int, web: Path = WEB_DIRECTORY, **assistant) -> InterfaceServer:
    host = loopback_host(host)
    factory = _IPv6Server if ":" in host else InterfaceServer
    ports = [0] if port == 0 else list(range(port, port + PORT_ATTEMPTS))
    for candidate in ports:
        try:
            return factory((host, candidate), feed, web, **assistant)
        except OSError:
            continue
    raise OfflineError("ui-port-unavailable")


def _is_wsl() -> bool:
    return "microsoft" in platform.uname().release.lower() or "WSL_DISTRO_NAME" in os.environ


def open_browser(url: str) -> bool:
    """Best-effort: opens the default graphical browser; never a terminal browser."""
    try:
        if _is_wsl():
            for command in (["wslview", url], ["explorer.exe", url]):
                if shutil.which(command[0]):
                    subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    return True
            return False
        if sys.platform.startswith("linux") and not (os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")):
            return False
        return webbrowser.open(url, new=2)
    except (OSError, webbrowser.Error):
        return False


def opencode_engine(feed: CampaignFeed, *, required: bool = False, client=None):
    """The OpenCode Console engine, or (None, reason) when the opencode command or source checkout is missing."""
    if client is None and shutil.which("opencode") is None:
        if required:
            raise OfflineError("opencode-not-installed")
        return None, "opencode-not-installed"
    home = opencode_console.source_root()
    if home is None:
        if required:
            raise OfflineError("console-source-checkout-missing")
        return None, "console-source-checkout-missing"
    checkouts = opencode_console.checkout_roots(home)
    engine = opencode_console.OpenCodeConsole(client or opencode_console.OpenCodeClient(), home,
                                              roots=lambda: [*checkouts, feed.data_repository_path()],
                                              index=feed.index)
    return engine, None


def serve(repository: Path | None = None, branches: list[str] | None = None, *, host: str = DEFAULT_HOST,
          port: int = DEFAULT_PORT, policy_branch: str = "main", max_tlp: str = campaign.DEFAULT_MAX_TLP,
          interval: float = DEFAULT_INTERVAL, follow: str = "checkout", launch_browser: bool = True,
          web: Path = WEB_DIRECTORY, assistant_config: Path | None = None, console: str = "auto") -> dict:
    if not 0 <= port <= 65535:
        raise OfflineError("ui-port-unavailable")
    if console not in CONSOLE_ENGINES:
        raise OfflineError("console-engine-invalid")
    host = loopback_host(host)
    feed = CampaignFeed(repository, branches, policy_branch=policy_branch, max_tlp=max_tlp, interval=interval,
                        follow=follow)
    if port and existing_interface(host, port):
        url = f"http://{'[::1]' if ':' in host else host}:{port}/"
        opened = launch_browser and open_browser(url)
        result = {"status": "already-running", "url": url, "browser_opened": bool(opened), "authority_verified": False}
        if assistant_config is not None:
            result["assistant"] = "not-attached-to-running-interface"
        return result
    helper, session, engine, console_reason = None, None, None, "console-engine-off"
    if assistant_config is not None:
        # Decrypting the vault may prompt for its password on the terminal, before anything listens.
        config = assistant_module.load_config(assistant_config)
        helper = assistant_module.Assistant(config, feed.projection)
        session = secrets.token_urlsafe(32)
    elif console != "off":
        engine, console_reason = opencode_engine(feed, required=console == "opencode")
        if engine is not None:
            session = secrets.token_urlsafe(32)
    server = bind(feed, host, port, web, assistant=helper, session=session, console=engine,
                  console_reason=console_reason)
    feed.start()
    url = server.url
    # The token travels only in the fragment, which browsers never send to the server.
    session_url = f"{url}#session={session}" if session else url
    opened = launch_browser and open_browser(session_url)
    print(json.dumps({"status": "serving", "url": url, "browser_opened": bool(opened),
                      "data_repository_candidates": [str(path) for path in candidate_repositories(repository)],
                      "assistant": helper.describe()["profiles"] if helper else None,
                      "console": "opencode" if engine else console_reason,
                      "authority_verified": False}, sort_keys=True), flush=True)
    print(f"ARDEX web interface: {url}  (loopback only, read-only; press Ctrl+C to stop)", file=sys.stderr, flush=True)
    if session:
        print(f"Console session (prompts allowed only from this address; keep it private): {url}console.html#session={session}"
              if engine else f"Assistant session (prompts allowed only from this address; keep it private): {session_url}",
              file=sys.stderr, flush=True)
    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        feed.stop()
    return {"status": "stopped", "url": url, "authority_verified": False}
