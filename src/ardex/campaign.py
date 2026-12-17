# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Read-only projection of ardex-data campaign branches for the ARDEX campaign console.

The exporter reads one pinned commit per campaign branch through Git objects
(``ls-tree``/``cat-file``/``log``); it never checks out, fetches, writes or
merges anything in the data repository. Only records carrying their own known
TLP/PAP markings reach the browser. Unmarked, out-of-scope or unreadable files
are withheld and reported with a reason; raw evidence bytes are never read.
"""

import base64
import gzip
import html
import json
import os
import re
import subprocess
import tempfile
import time
from collections import Counter
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path, PurePosixPath

import yaml

from . import taxonomy
from .errors import OfflineError
from .inputs import canonical_json
from .markings import PAP_LABELS, TLP_LABELS
from .paths import local_path

SCHEMA_VERSION = "ardex.campaign/1"
INDEX_SCHEMA_VERSION = "ardex.campaign-index/1"
INDEX_NAME = "campaigns.js"
REPORT_SCHEMA_VERSION = "ardex.campaign-report/1"
REPORT_PREFIX = "ardex-report-"
CONSOLE_START = "<!-- campaign-console:start -->"
CONSOLE_END = "<!-- campaign-console:end -->"
REPORT_STYLES = ("brand.css", "dashboard.css", "shell.css", "campaign.css")
REPORT_SCRIPTS = ("ardex-ui-core.js", "shell.js", "campaign-core.js", "campaign-graph.js", "campaign-panels-graph.js",
                  "campaign-panels.js", "campaign-panels-defense.js",
                  "campaign-panels-roles.js", "campaign-panels-analysis.js", "campaign-panels-mitre.js", "campaign-view.js")
LOGO = "assets/sopra-steria-logo.svg"
EXPORT_PREFIX = "ardex-campaign-"
SCRIPT_PREFIX = b'document.currentScript.dispatchEvent(new CustomEvent("ardex-publication",{detail:'
SCRIPT_SUFFIX = b"}));\n"
WEB_DIRECTORY = Path(__file__).with_name("web")

MAX_TREE_ENTRIES = 50000
MAX_BLOB_BYTES = 1024 * 1024
MAX_DOCUMENT_CHARS = 400000
MAX_STRING_CHARS = 20000
MAX_YAML_NODES = 200000
MAX_DEPTH = 40
MAX_COMMITS = 1500
MAX_REPORTED_PATHS = 600
MAX_PROJECTION_BYTES = 24 * 1024 * 1024
SYNTHETIC_MODES = ("learning", "training")
DEFAULT_MAX_TLP = "TLP:AMBER+STRICT"
# Training-mode handling policy (ardex-data handling.training_mode): in training mode
# everything is TLP:GREEN; a missing PAP is PAP:CLEAR; explicit PAP values are kept.
TRAINING_TLP = "TLP:GREEN"
TRAINING_MISSING_PAP = "PAP:CLEAR"
TRAINING_BASIS = "training-mode-policy"

ROLES = (
    "threat-intelligence", "vulnerability-management", "detection", "investigation", "response",
    "command-and-control", "risk-evaluation", "victim-profiler", "deception",
)
BRANCH = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$")
CAMPAIGN_BRANCH = re.compile(r"^(c\d{3}-\d{2})(?:-[a-z0-9-]+)?$")
OBJECT_ID = re.compile(r"^[0-9a-f]{40}(?:[0-9a-f]{24})?$")
STIX_ID = re.compile(
    r"^([a-z0-9][a-z0-9-]{0,62})--[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
INSTANT = re.compile(
    r"^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})$")
TLP_MARKINGS = {
    "marking-definition--94868c89-83c2-464b-929b-a1a8aa3c8487": "TLP:CLEAR",
    "marking-definition--bab4a63c-aed9-4cf5-a766-dfca5abac2bb": "TLP:GREEN",
    "marking-definition--55d920b0-5e8b-4f79-9ee9-91f868d9b421": "TLP:AMBER",
    "marking-definition--939a9414-2ddd-4d32-a0cd-375ea402b003": "TLP:AMBER+STRICT",
    "marking-definition--e828b379-4e03-4974-9ac4-e53a884c97c1": "TLP:RED",
}
PAP_RANK = {"PAP:CLEAR": 0, "PAP:WHITE": 0, "PAP:GREEN": 1, "PAP:AMBER": 2, "PAP:RED": 3}
LIFECYCLE_KINDS = ("detection", "posture-item", "kill-chain-antigen", "security-kit")

# (kind, path pattern). First match wins; unmatched files are inventoried only.
CLASSIFIERS = tuple((kind, re.compile(pattern)) for kind, pattern in (
    ("activity", r"^agents/[a-z-]+/activity/.+\.ya?ml$"),
    ("alert", r"^agents/detection/alerts/.+\.ya?ml$"),
    ("transition", r"^agents/.+/transitions/[^/]+\.ya?ml$"),
    ("defense-test", r"^agents/.+/tests/[^/]+\.ya?ml$"),
    ("window-review", r"^agents/.+/window-reviews/[^/]+\.ya?ml$"),
    ("lifecycle", r"^agents/detection/detections/[^/]+/detection\.ya?ml$"),
    ("lifecycle", r"^agents/response/(?:posture|antigens)/[^/]+/item\.ya?ml$"),
    ("lifecycle", r"^agents/response/kits/.+/kit\.ya?ml$"),
    ("qualification", r"^agents/investigation/analysis/elements/.+/qualification--[^/]+\.ya?ml$"),
    ("qualification", r"^agents/detection/tracking/.+/decisions/[^/]+\.ya?ml$"),
    ("correlation", r"^agents/detection/tracking/.+/correlations/[^/]+\.ya?ml$"),
    ("evidence-review", r"^agents/investigation/analysis/evidence-review/[^/]+\.ya?ml$"),
    ("timeline", r"^agents/investigation/analysis/timeline/[^/]+\.(?:json|ya?ml)$"),
    ("dna", r"^agents/investigation/dna/[^/]+/[^/]+/dna\.ya?ml$"),
    ("dna-context-lock", r"^agents/investigation/dna/.+/context\.lock\.ya?ml$"),
    ("antigen-design", r"^agents/response/antigens/[^/]+/[^/]+/antigen\.ya?ml$"),
    ("hunt", r"^agents/detection/hunts/[^/]+/hunt\.ya?ml$"),
    ("hunt-query", r"^agents/detection/hunts/[^/]+/queries/.+\.ya?ml$"),
    ("hunt-result", r"^agents/detection/hunts/[^/]+/runs/[^/]+/result\.ya?ml$"),
    ("c2-decision", r"^agents/command-and-control/exchange/decision-[^/]+\.ya?ml$"),
    ("exchange", r"^agents/[a-z-]+/exchange/(?:requests|responses|feedback|cursors)/.+\.ya?ml$"),
    ("stix-curation", r"^agents/threat-intelligence/stix/curation/[^/]+\.ya?ml$"),
    ("victim-profile", r"^agents/victim-profiler/profile/.+\.ya?ml$"),
    ("threat-profile", r"^agents/threat-intelligence/profile/.+\.ya?ml$"),
    ("companion", r"^agents/.+\.companion\.ya?ml$"),
    ("companion", r"^agents/threat-intelligence/stix/companions/.+\.ya?ml$"),
    ("document", r"^agents/.+/rule/[^/]+\.json$"),
    ("stix-bundle", r"^agents/.+\.json$"),
    ("document", r"^agents/.+\.md$"),
    ("record", r"^agents/.+\.ya?ml$"),
    ("proposal", r"^actions/proposals/.+\.ya?ml$"),
    ("release", r"^actions/releases/.+\.ya?ml$"),
    ("execution", r"^actions/executions/.+\.ya?ml$"),
    ("validation", r"^actions/validations/.+\.ya?ml$"),
    ("playbook", r"^actions/playbooks/.+\.ya?ml$"),
    ("document", r"^actions/.+\.md$"),
    ("assessment", r"^processed/assessments/.+\.ya?ml$"),
    ("processed-record", r"^processed/records/.+\.ya?ml$"),
    ("evidence-manifest", r"^evidence/manifests/.+\.ya?ml$"),
    ("knowledge", r"^knowledge/.+\.ya?ml$"),
    ("mission-report", r"^MISSION-REPORT\.md$"),
))
TIME_FIELDS = {
    "activity": ("occurred_at",), "alert": ("fired_at",), "transition": ("decided_at",),
    "defense-test": ("tested_at", "ran_at", "decided_at"), "window-review": ("reviewed_at",), "lifecycle": ("updated_at",),
    "qualification": ("decided_at",), "correlation": ("decided_at", "updated_at"),
    "evidence-review": ("updated_at",), "hunt-result": ("ran_at",), "c2-decision": ("decided_at",),
    "stix-curation": ("curated_at",), "proposal": ("submitted_at",),
    "release": ("recorded_at", "decided_at"), "execution": ("end_time", "start_time"),
    "exchange": ("requested_at", "responded_at", "created_at", "updated_at"),
}
TITLE_FIELDS = ("title", "name", "summary", "decision", "proposal_key", "dna_key", "antigen_key",
                "hunt_key", "detection_key", "item_key", "timeline_key", "original_name", "record_type")
SUMMARY_FIELDS = ("summary", "reason", "rationale", "triage_note", "behavioral_objective",
                  "hypothesis", "required_defensive_effect", "campaign_status", "note")
STATUS_FIELDS = ("status", "verdict", "state", "outcome", "decision", "approval_status", "action")
DROP_BODY_KEYS = ("metadata", "template_only")

def _require(condition: object, code: str) -> None:
    if not condition:
        raise OfflineError(code)


class _Loader(yaml.SafeLoader):
    """Safe YAML with bounded depth; aliases are allowed and expansion-bounded later."""

    def __init__(self, stream: str):
        super().__init__(stream)
        self.depth = 0

    def compose_node(self, parent: object, index: object):
        if self.depth >= MAX_DEPTH:
            raise yaml.YAMLError("excessive nesting")
        self.depth += 1
        try:
            return super().compose_node(parent, index)
        finally:
            self.depth -= 1

    def construct_mapping(self, node: yaml.MappingNode, deep: bool = False):
        if not isinstance(node, yaml.MappingNode):
            raise yaml.YAMLError("mapping node required")
        mapping = {}
        for key_node, value_node in node.value:
            key = self.construct_object(key_node, deep=deep)
            if not isinstance(key, (str, int, float, bool)) or key is None:
                raise yaml.YAMLError("non-scalar mapping key")
            key = str(key)
            if key in mapping:
                raise yaml.YAMLError("duplicate mapping key")
            mapping[key] = self.construct_object(value_node, deep=deep)
        return mapping


def _plain(value: object, budget: list[int], depth: int = 0) -> object:
    """Copy YAML/JSON data into JSON-safe values, bounding alias expansion and strings."""
    budget[0] -= 1
    if budget[0] < 0 or depth > MAX_DEPTH:
        raise OfflineError("campaign-record-too-complex")
    if isinstance(value, datetime):
        if value.tzinfo is None or value.utcoffset() is None:
            return value.isoformat()
        return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    if hasattr(value, "isoformat") and not isinstance(value, (str, bytes)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(key): _plain(item, budget, depth + 1) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_plain(item, budget, depth + 1) for item in value]
    if isinstance(value, str):
        return value if len(value) <= MAX_STRING_CHARS else value[:MAX_STRING_CHARS] + " [truncated]"
    if isinstance(value, float) and value != value:
        return None
    if value is None or isinstance(value, (bool, int, float)):
        return value
    if isinstance(value, bytes):
        return f"[{len(value)} bytes of binary data omitted]"
    return str(value)


def parse_document(data: bytes, path: str) -> tuple[object, str | None]:
    """Parse JSON or YAML (the data contains YAML in some ``.json`` files)."""
    try:
        text = data.decode("utf-8")
    except UnicodeError as exc:
        raise OfflineError("campaign-not-utf8") from exc
    note = None
    document: object = None
    parsed = False
    if path.endswith(".json"):
        try:
            document = json.loads(text, parse_constant=lambda _: None)
            parsed = True
        except ValueError:
            note = "declared .json but content is not JSON; parsed as YAML"
    if not parsed:
        try:
            document = yaml.load(text, Loader=_Loader)
        except (yaml.YAMLError, RecursionError) as exc:
            raise OfflineError("campaign-invalid-yaml") from exc
    return _plain(document, [MAX_YAML_NODES]), note


def normalize_instant(value: object) -> str | None:
    """Return a UTC millisecond instant for explicit-offset timestamps, else None."""
    if not isinstance(value, str):
        return None
    match = INSTANT.match(value.strip())
    if not match:
        return None
    year, month, day, hour, minute, second, fraction, zone = match.groups()
    micro = int((fraction or "0")[:6].ljust(6, "0"))
    try:
        if zone == "Z":
            offset = timezone.utc
        else:
            sign = 1 if zone[0] == "+" else -1
            digits = zone[1:].replace(":", "")
            offset = timezone(sign * timedelta(hours=int(digits[:2]), minutes=int(digits[2:])))
        moment = datetime(int(year), int(month), int(day), int(hour), int(minute),
                          int(second or 0), micro, tzinfo=offset)
    except ValueError:
        return None
    return moment.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _now_text(now: datetime | None = None) -> str:
    clock = now or datetime.now(timezone.utc)
    _require(clock.tzinfo is not None and clock.utcoffset() is not None, "campaign-clock-zone-required")
    return clock.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


class GitSource:
    """Read-only access to one repository through Git plumbing commands."""

    def __init__(self, repository: Path):
        absolute = Path(os.path.abspath(repository))
        local_path(absolute / ".ardex-campaign-check")
        _require(absolute.is_dir(), "campaign-repository-missing")
        self.repository = absolute
        self.environment = {
            **{key: value for key, value in os.environ.items() if not key.startswith("GIT_")},
            "GIT_TERMINAL_PROMPT": "0", "GIT_OPTIONAL_LOCKS": "0", "GIT_CONFIG_NOSYSTEM": "1",
            "LC_ALL": "C",
        }
        top = self._git("rev-parse", "--show-toplevel").decode().strip()
        _require(Path(top).resolve() == absolute.resolve(), "campaign-repository-missing")

    def _git(self, *args: str, stdin: bytes | None = None) -> bytes:
        try:
            result = subprocess.run(
                ["git", "-C", str(self.repository), "-c", "core.fsmonitor=false", *args],
                input=stdin, capture_output=True, env=self.environment, timeout=120, check=False)
        except (OSError, subprocess.TimeoutExpired) as exc:
            raise OfflineError("campaign-git-failed") from exc
        if result.returncode != 0:
            raise OfflineError("campaign-git-failed")
        return result.stdout

    def resolve(self, branch: str) -> tuple[str, str]:
        _require(BRANCH.match(branch) and ".." not in branch and not branch.endswith((".lock", "/")),
                 "campaign-invalid-branch")
        for ref in (f"refs/heads/{branch}", f"refs/remotes/origin/{branch}"):
            try:
                commit = self._git("rev-parse", "--verify", "--quiet", f"{ref}^{{commit}}").decode().strip()
            except OfflineError:
                continue
            if OBJECT_ID.match(commit):
                return ref, commit
        raise OfflineError("campaign-ref-not-found")

    def head(self) -> str | None:
        """Checked-out branch of the data repository, or None when HEAD is detached."""
        raw = self._git("rev-parse", "--symbolic-full-name", "HEAD").decode("utf-8", "replace").strip()
        if not raw.startswith("refs/heads/"):
            return None
        name = raw[len("refs/heads/"):]
        return name if BRANCH.match(name) else None

    def branches(self) -> dict[str, str]:
        """Branch name -> commit, local branches taking precedence over `origin`; nothing is fetched."""
        raw = self._git("for-each-ref", "--format=%(objectname) %(refname)", "refs/heads", "refs/remotes/origin")
        local: dict[str, str] = {}
        remote: dict[str, str] = {}
        for line in raw.decode("utf-8", "replace").splitlines():
            commit, _, ref = line.partition(" ")
            if not OBJECT_ID.match(commit):
                continue
            if ref.startswith("refs/heads/"):
                local[ref[len("refs/heads/"):]] = commit
            elif ref.startswith("refs/remotes/origin/") and ref != "refs/remotes/origin/HEAD":
                remote[ref[len("refs/remotes/origin/"):]] = commit
        return {name: commit for name, commit in {**remote, **local}.items() if BRANCH.match(name)}

    def commit_info(self, commit: str) -> dict:
        raw = self._git("show", "-s", "--format=%H%x1f%cI%x1f%aI%x1f%s", commit).decode("utf-8", "replace")
        sha, committed, authored, subject = (raw.strip("\n").split("\x1f") + ["", "", "", ""])[:4]
        return {"sha": sha, "committed_at": normalize_instant(committed), "committed_at_original": committed,
                "authored_at": normalize_instant(authored), "subject": subject[:600]}

    def tree(self, commit: str) -> list[dict]:
        raw = self._git("ls-tree", "-r", "-z", "--long", "--full-tree", commit)
        entries = []
        for line in raw.split(b"\x00"):
            if not line:
                continue
            meta, _, name = line.partition(b"\t")
            mode, kind, blob, size = meta.split()
            path = name.decode("utf-8", "replace")
            entries.append({"path": path, "mode": mode.decode(), "type": kind.decode(),
                            "blob": blob.decode(), "size": int(size) if size.isdigit() else None})
            _require(len(entries) <= MAX_TREE_ENTRIES, "campaign-tree-too-large")
        return entries

    def blobs(self, ids: list[str]) -> dict[str, bytes]:
        if not ids:
            return {}
        unique = list(dict.fromkeys(ids))
        for blob in unique:
            _require(OBJECT_ID.match(blob), "campaign-git-failed")
        raw = self._git("cat-file", "--batch", stdin=("\n".join(unique) + "\n").encode())
        result, offset = {}, 0
        for _ in unique:
            header_end = raw.index(b"\n", offset)
            blob, kind, size = raw[offset:header_end].decode().split()
            size = int(size)
            start = header_end + 1
            _require(kind == "blob", "campaign-git-failed")
            result[blob] = raw[start:start + size]
            offset = start + size + 1
        return result

    def log(self, commit: str, base: str | None) -> list[dict]:
        if base == commit:
            return []
        span = f"{base}..{commit}" if base else commit
        raw = self._git("log", f"--max-count={MAX_COMMITS}", "--format=%H%x1f%cI%x1f%an%x1f%s%x1e", span)
        commits = []
        for chunk in raw.decode("utf-8", "replace").split("\x1e"):
            chunk = chunk.strip("\n")
            if not chunk:
                continue
            sha, committed, author, subject = (chunk.split("\x1f") + ["", "", "", ""])[:4]
            commits.append({"sha": sha, "time": normalize_instant(committed), "time_original": committed,
                            "author": author[:200], "subject": subject[:1200],
                            "subject_truncated": len(subject) > 1200})
        return commits

    def merge_base(self, left: str, right: str) -> str | None:
        try:
            value = self._git("merge-base", left, right).decode().strip()
        except OfflineError:
            return None
        return value if OBJECT_ID.match(value) else None


def _classify(path: str) -> str | None:
    for kind, pattern in CLASSIFIERS:
        if pattern.match(path):
            return kind
    return None


def _role_of(path: str) -> str | None:
    parts = PurePosixPath(path).parts
    if len(parts) > 1 and parts[0] == "agents" and parts[1] in ROLES:
        return parts[1]
    if parts and parts[0] == "actions":
        return "command-and-control" if len(parts) > 1 and parts[1] == "releases" else "response"
    if parts and parts[0] == "processed":
        return "risk-evaluation" if "assessment" in path else "command-and-control"
    if parts and parts[0] == "evidence":
        return "detection"
    return None


def _handling(metadata: object, max_tlp: str) -> tuple[dict | None, str | None]:
    if not isinstance(metadata, dict):
        return None, "markings-missing"
    handling = metadata.get("handling")
    if not isinstance(handling, dict):
        return None, "markings-missing"
    labels = {}
    for protocol, allowed in (("tlp", TLP_LABELS), ("pap", PAP_LABELS)):
        marking = handling.get(protocol)
        if not isinstance(marking, dict) or marking.get("status") != "known":
            return None, "markings-unknown"
        label = marking.get("effective_label")
        if label not in allowed:
            return None, "marking-unsupported"
        labels[protocol] = label
    if TLP_LABELS.index(labels["tlp"]) > TLP_LABELS.index(max_tlp):
        return None, "tlp-above-display-ceiling"
    return labels, None


def _training_handling(metadata: object, max_tlp: str) -> tuple[dict | None, str | None, dict | None]:
    """Effective labels of training-mode data: TLP:GREEN; explicit known PAP kept, otherwise PAP:CLEAR.

    Returns (labels, withheld reason, recorded labels when they differ from the effective ones).
    Malformed labels stay withheld; they are not silently repaired.
    """
    handling = metadata.get("handling") if isinstance(metadata, dict) else None
    recorded: dict = {}
    for protocol, allowed in (("tlp", TLP_LABELS), ("pap", PAP_LABELS)):
        marking = handling.get(protocol) if isinstance(handling, dict) else None
        if isinstance(marking, dict) and marking.get("status") == "known":
            label = marking.get("effective_label")
            if label not in allowed:
                return None, "marking-unsupported", None
            recorded[protocol] = label
    if TLP_LABELS.index(TRAINING_TLP) > TLP_LABELS.index(max_tlp):
        return None, "tlp-above-display-ceiling", None
    labels = {"tlp": TRAINING_TLP, "pap": recorded.get("pap", TRAINING_MISSING_PAP)}
    return labels, None, (None if recorded == labels else {"tlp": recorded.get("tlp"), "pap": recorded.get("pap")})


def _refs(value: object, key: str = "", found: list | None = None) -> list[str]:
    """Collect path and STIX references from *_ref(s) fields and evidence lists."""
    found = [] if found is None else found
    if isinstance(value, dict):
        for name, item in value.items():
            _refs(item, name, found)
    elif isinstance(value, list):
        for item in value:
            _refs(item, key, found)
    elif isinstance(value, str) and (key.endswith(("_ref", "_refs")) or key in (
            "evidence", "artifacts", "subject_refs", "manifest_refs", "input_refs", "output_refs",
            "derived_from", "evidence_refs", "element_refs")):
        text = value.strip()
        if STIX_ID.match(text):
            found.append(text)
        elif re.match(r"^(?:agents|actions|evidence|processed|work|context|knowledge|definitions|MISSION-REPORT)"
                      r"[A-Za-z0-9._/#-]*$", text):
            found.append(text.split("#", 1)[0].split(" ", 1)[0])
    return found


def _first_text(body: dict, fields: tuple[str, ...], limit: int) -> str | None:
    for field in fields:
        value = body.get(field)
        if isinstance(value, str) and value.strip():
            text = " ".join(value.split())
            return text if len(text) <= limit else text[:limit - 1] + "\u2026"
    return None


def _item_time(kind: str, body: dict, metadata: object) -> tuple[str | None, str | None, str | None]:
    candidates = list(TIME_FIELDS.get(kind, ()))
    if kind == "evidence-manifest":
        collection = body.get("collection") if isinstance(body.get("collection"), dict) else {}
        value = collection.get("collection_time")
        if value is not None:
            return normalize_instant(value), str(value), "collection.collection_time"
    for field in candidates:
        value = body.get(field)
        if value is not None:
            return normalize_instant(value), str(value), field
    if isinstance(metadata, dict) and isinstance(metadata.get("provenance"), dict):
        value = metadata["provenance"].get("created_at")
        if value is not None:
            return normalize_instant(value), str(value), "metadata.provenance.created_at"
    return None, None, None


def _taxonomy(metadata: object) -> dict:
    result = {}
    enrichment = metadata.get("enrichment") if isinstance(metadata, dict) else None
    for name in ("attack", "capec", "d3fend"):
        entry = enrichment.get(name) if isinstance(enrichment, dict) else None
        if isinstance(entry, dict):
            entries = entry.get("entries") if isinstance(entry.get("entries"), list) else []
            ids = []
            for value in entries:
                if isinstance(value, dict):
                    ident = value.get("external_id") or value.get("id") or value.get("technique_id")
                    if isinstance(ident, str):
                        ids.append(ident[:80])
                elif isinstance(value, str):
                    ids.append(value[:80])
            result[name] = {"status": str(entry.get("mapping_status") or "unknown")[:60],
                            "ids": ids[:50], "reason": _first_text(entry, ("reason",), 300)}
        else:
            result[name] = {"status": "unknown", "ids": [], "reason": None}
    return result


def _scope(metadata: object) -> dict:
    scope = metadata.get("scope") if isinstance(metadata, dict) else None
    if not isinstance(scope, dict):
        return {}
    return {key: scope.get(key) for key in (
        "campaign_id", "campaign_key", "attack_key", "threat_actor_key", "mode", "customer_id", "case_id",
        "namespace_id") if isinstance(scope.get(key), (str, type(None)))}


def _envelope(kind: str, path: str, blob: str, body: dict, metadata: object, labels: dict,
              basis: str, note: str | None) -> dict:
    time_value, original, field = _item_time(kind, body, metadata)
    producer = metadata.get("producer") if isinstance(metadata, dict) else None
    lifecycle = metadata.get("lifecycle") if isinstance(metadata, dict) else None
    role = producer.get("role") if isinstance(producer, dict) and producer.get("role") in ROLES else _role_of(path)
    item_kind = body.get("item_kind") if kind == "lifecycle" else None
    status = None
    for field_name in STATUS_FIELDS:
        value = body.get(field_name)
        if isinstance(value, str) and value:
            status = value[:120]
            break
    if kind == "window-review" and isinstance(body.get("result"), dict) and isinstance(body["result"].get("review"), str):
        status = body["result"]["review"][:120]  # hold | eligible-for-independent-review (proposed contract)
    return {
        "id": path, "kind": item_kind if item_kind in LIFECYCLE_KINDS else kind, "path": path, "blob": blob,
        "role": role,
        "instance_id": producer.get("instance_id") if isinstance(producer, dict) and isinstance(
            producer.get("instance_id"), str) else None,
        "time": time_value, "time_original": original, "time_field": field,
        "title": _first_text(body, TITLE_FIELDS, 220) or PurePosixPath(path).stem,
        "summary": _first_text(body, SUMMARY_FIELDS, 900), "status": status,
        "handling": labels, "marking_basis": basis,
        "lifecycle": {"temporary": lifecycle.get("temporary"), "confirmation": lifecycle.get("confirmation")}
        if isinstance(lifecycle, dict) else None,
        "taxonomy": _taxonomy(metadata), "refs": sorted(set(_refs(body))), "note": note,
        "body": {key: value for key, value in body.items() if key not in DROP_BODY_KEYS},
    }


def _evidence_source(path: str, body: dict) -> str:
    storage = body.get("storage") if isinstance(body.get("storage"), dict) else {}
    target = storage.get("original_object_ref")
    if isinstance(target, str):
        parts = PurePosixPath(target).parts
        if len(parts) >= 4 and parts[0] == "evidence" and parts[1] == "raw":
            return parts[3][:80]
    return "unknown"


def _manifest_body(body: dict) -> dict:
    collection = body.get("collection") if isinstance(body.get("collection"), dict) else {}
    storage = body.get("storage") if isinstance(body.get("storage"), dict) else {}
    context = body.get("source_context") if isinstance(body.get("source_context"), dict) else {}
    keep = {key: body.get(key) for key in (
        "record_type", "evidence_id", "original_name", "original_media_type", "original_byte_length",
        "original_sha256", "source_identity_ref", "known_gaps", "derived_artifact_refs") if key in body}
    keep["collection"] = {key: collection.get(key) for key in (
        "collector_identity_ref", "method_ref", "original_source_time", "source_time_resolution",
        "collection_time", "ingestion_time", "outcome", "http_status", "error") if key in collection}
    keep["storage"] = {key: storage.get(key) for key in (
        "original_object_ref", "custody_receipt_ref", "protected_service_ref") if key in storage}
    keep["source_context"] = context
    return keep


def _stix_objects(bundle: object, path: str, blob: str, pap: str | None, basis: str,
                  max_tlp: str, withheld: list, training: bool = False) -> list[dict]:
    if not isinstance(bundle, dict) or bundle.get("type") != "bundle" or not isinstance(bundle.get("objects"), list):
        withheld.append({"path": path, "reason": "stix-not-a-bundle"})
        return []
    objects = []
    for value in bundle["objects"]:
        if not isinstance(value, dict) or not isinstance(value.get("id"), str) or not STIX_ID.match(value["id"]):
            withheld.append({"path": path, "reason": "stix-invalid-object"})
            continue
        if value.get("type") in ("marking-definition", "extension-definition"):
            continue
        markings = value.get("object_marking_refs") if isinstance(value.get("object_marking_refs"), list) else []
        tlp = [TLP_MARKINGS[ref] for ref in markings if ref in TLP_MARKINGS]
        recorded = None
        object_pap, object_basis = pap, basis
        if training:
            recorded_tlp = tlp[0] if len(tlp) == 1 else None
            object_pap = pap or TRAINING_MISSING_PAP
            if recorded_tlp != TRAINING_TLP or pap is None:
                recorded = {"tlp": recorded_tlp, "pap": pap}
                object_basis = f"{basis}+{TRAINING_BASIS}"
            tlp = [TRAINING_TLP]
        if len(tlp) != 1:
            withheld.append({"path": f"{path}#{value['id']}", "reason": "stix-tlp-marking-unknown"})
            continue
        if object_pap is None:
            withheld.append({"path": f"{path}#{value['id']}", "reason": "stix-pap-unknown-no-companion"})
            continue
        if TLP_LABELS.index(tlp[0]) > TLP_LABELS.index(max_tlp):
            withheld.append({"path": f"{path}#{value['id']}", "reason": "tlp-above-display-ceiling"})
            continue
        time_value = None
        for field in ("first_seen", "valid_from", "published", "created", "modified"):
            time_value = normalize_instant(value.get(field))
            if time_value:
                break
        title = value.get("name") or value.get("relationship_type") or value.get("abstract") or value.get(
            "content") or value["type"]
        objects.append({
            "id": value["id"], "kind": "stix", "stix_type": value["type"], "path": path, "blob": blob,
            "role": _role_of(path), "instance_id": None, "time": time_value,
            "time_original": value.get("created"), "time_field": "stix created/modified",
            "title": " ".join(str(title).split())[:220],
            "summary": " ".join(str(value.get("description") or value.get("content") or "").split())[:900] or None,
            "status": None, "handling": {"tlp": tlp[0], "pap": object_pap}, "marking_basis": object_basis,
            "lifecycle": None, "taxonomy": None, "refs": sorted(set(_stix_refs(value))), "note": None,
            "body": value, **({"recorded_handling": recorded} if recorded else {}),
        })
    return objects


def _stix_refs(value: object, key: str = "") -> list[str]:
    found = []
    if isinstance(value, dict):
        for name, item in value.items():
            if name == "object_marking_refs":
                continue
            found.extend(_stix_refs(item, name))
    elif isinstance(value, list):
        for item in value:
            found.extend(_stix_refs(item, key))
    elif isinstance(value, str) and key.endswith(("_ref", "_refs")) and STIX_ID.match(value):
        if not value.startswith("marking-definition--"):
            found.append(value)
    return found


def _max_labels(items: list[dict]) -> dict | None:
    if not items:
        return None
    tlp = max((item["handling"]["tlp"] for item in items), key=TLP_LABELS.index)
    pap = max((item["handling"]["pap"] for item in items), key=lambda label: (PAP_RANK[label], label))
    return {"tlp": tlp, "pap": pap}


def _inventory(entries: list[dict]) -> dict:
    areas: Counter = Counter()
    raw: Counter = Counter()
    work: Counter = Counter()
    for entry in entries:
        parts = PurePosixPath(entry["path"]).parts
        areas[parts[0] if len(parts) > 1 else "(root)"] += 1
        if len(parts) >= 5 and parts[:2] == ("evidence", "raw"):
            raw[f"{parts[3]}/{parts[4]}" if len(parts) > 5 else parts[3]] += 1
        if parts and parts[0] == "work":
            work[parts[1] if len(parts) > 2 else "(root)"] += 1
    return {
        "areas": dict(sorted(areas.items())),
        "raw_evidence_by_source": dict(sorted(raw.items())),
        "work_files_by_area": dict(sorted(work.items())),
    }


def build_campaign(source: GitSource, branch: str, *, policy_branch: str = "main",
                   max_tlp: str = DEFAULT_MAX_TLP, now: datetime | None = None) -> dict:
    _require(max_tlp in TLP_LABELS, "marking-unsupported")
    ref, commit = source.resolve(branch)
    info = source.commit_info(commit)
    entries = [entry for entry in source.tree(commit) if entry["type"] == "blob"]
    by_path = {entry["path"]: entry for entry in entries}

    policy: dict = {"ref": None, "commit": None, "schema_version": None, "status": None,
                    "branch_copy": "unknown", "agents_md": False}
    lock_text = None
    try:
        policy_ref, policy_commit = source.resolve(policy_branch)
        policy_entries = {entry["path"]: entry for entry in source.tree(policy_commit) if entry["type"] == "blob"}
        policy.update(ref=policy_ref, commit=policy_commit, agents_md="AGENTS.md" in policy_entries)
        if "ardex-data.json" in policy_entries:
            blob = policy_entries["ardex-data.json"]["blob"]
            document, _ = parse_document(source.blobs([blob])[blob], "ardex-data.json")
            if isinstance(document, dict):
                policy.update(schema_version=document.get("schema_version"), status=document.get("status"))
            same = all(by_path.get(name, {}).get("blob") == policy_entries.get(name, {}).get("blob")
                       for name in ("AGENTS.md", "ardex-data.json"))
            policy["branch_copy"] = "identical-to-policy-ref" if same else "differs-ignored"
        lock = policy_entries.get("references/sources.lock.yaml")
        if lock and (lock.get("size") or 0) <= MAX_BLOB_BYTES:
            lock_text = source.blobs([lock["blob"]])[lock["blob"]].decode("utf-8", "replace")
        base = source.merge_base(policy_commit, commit)
    except OfflineError:
        base = None
    _require(policy["schema_version"], "campaign-policy-missing")

    selected = []
    skipped_kinds: Counter = Counter()
    for entry in entries:
        path = entry["path"]
        if entry["mode"] == "120000" or path.endswith(".gitkeep"):
            continue
        kind = _classify(path)
        if kind is None:
            continue
        if entry["size"] is not None and entry["size"] > MAX_BLOB_BYTES:
            skipped_kinds["too-large"] += 1
            continue
        selected.append((kind, entry))
    contents = source.blobs([entry["blob"] for _, entry in selected])

    items: list[dict] = []
    withheld: list[dict] = []
    unreadable: list[dict] = []
    unmarked_documents: list[tuple[str, dict, str]] = []
    companions: dict[str, tuple[dict | None, str | None, str | None]] = {}
    bundles: list[tuple[str, dict, object, str | None]] = []
    scopes: Counter = Counter()
    modes: Counter = Counter()
    projected: Counter = Counter()

    def project(kind: str, path: str, blob: str, document: dict, metadata: object, labels: dict, basis: str,
                note: str | None, scope: dict, recorded: dict | None) -> None:
        if kind == "evidence-manifest":
            body = _manifest_body(document)
            item = _envelope(kind, path, blob, body, metadata, labels, basis, note)
            item["source_group"] = _evidence_source(path, document)
            custody = body["storage"].get("custody_receipt_ref")
            item["custody_present"] = isinstance(custody, str) and custody in by_path
            item["title"] = _first_text(document, ("original_name",), 220) or item["title"]
        else:
            item = _envelope(kind, path, blob, document, metadata, labels, basis, note)
        item["scope"] = scope
        items.append(item)
        projected[item["kind"]] += 1
        if kind == "timeline" and isinstance(document.get("events"), list):
            for index, event in enumerate(document["events"]):
                if not isinstance(event, dict):
                    continue
                event_id = str(event.get("event_id") or index)
                items.append({
                    "id": f"{path}#{event_id}", "kind": "timeline-event", "path": path, "blob": blob,
                    "role": "investigation", "instance_id": item["instance_id"],
                    "time": normalize_instant(event.get("time_utc")),
                    "time_original": str(event.get("time_original") or event.get("time_utc") or "") or None,
                    "time_field": "time_utc",
                    "title": _first_text(event, ("kind",), 120) or "event",
                    "summary": _first_text(event, ("summary",), 900),
                    "status": _first_text(event, ("status", "attribution"), 60),
                    "handling": labels, "marking_basis": basis, "lifecycle": item["lifecycle"],
                    "taxonomy": None, "refs": sorted(set(_refs(event))), "note": None, "scope": scope,
                    "body": event,
                })
                projected["timeline-event"] += 1
        if recorded is not None:
            item["recorded_handling"] = recorded

    deferred: list[tuple] = []
    for kind, entry in selected:
        path, blob, data = entry["path"], entry["blob"], contents[entry["blob"]]
        if kind in ("document", "mission-report"):
            try:
                text = data.decode("utf-8")
            except UnicodeError:
                unreadable.append({"path": path, "reason": "campaign-not-utf8"})
                continue
            unmarked_documents.append((path, entry, text))
            continue
        try:
            document, note = parse_document(data, path)
        except OfflineError as exc:
            unreadable.append({"path": path, "reason": str(exc)})
            continue
        if kind == "companion":
            if isinstance(document, dict):
                labels, reason = _handling(document.get("metadata"), "TLP:RED")
                target = document.get("location", {}).get("path") if isinstance(document.get("location"), dict) else None
                if not isinstance(target, str):
                    target = re.sub(r"\.companion\.ya?ml$", ".json", path)
                companions[target] = (labels, reason, document.get("sha256") if isinstance(
                    document.get("sha256"), str) else None)
            continue
        if kind == "stix-bundle":
            bundles.append((path, entry, document, note))
            continue
        if not isinstance(document, dict):
            unreadable.append({"path": path, "reason": "campaign-record-not-a-mapping"})
            continue
        if document.get("template_only") is True:
            withheld.append({"path": path, "reason": "template-only"})
            continue
        metadata = document.get("metadata")
        scope = _scope(metadata)
        recorded = None
        basis = "record-metadata"
        if scope.get("mode") == "training":
            labels, reason, recorded = _training_handling(metadata, max_tlp)
            if recorded is not None:
                basis = TRAINING_BASIS
        else:
            labels, reason = _handling(metadata, max_tlp)
        if labels is None:
            if reason in ("markings-missing", "markings-unknown") and not scope.get("mode"):
                # No own mode: the branch decides after all records are read.
                deferred.append((kind, entry, document, note, reason))
            else:
                withheld.append({"path": path, "reason": reason})
            continue
        modes[scope.get("mode")] += 1
        scopes[scope.get("campaign_id") or scope.get("campaign_key")] += 1
        project(kind, path, blob, document, metadata, labels, basis, note, scope, recorded)

    if any(mode not in SYNTHETIC_MODES for mode in modes):
        raise OfflineError("campaign-mode-not-synthetic")

    # Training-mode policy also covers records that carry no markings or mode of their own,
    # but only on a branch whose recorded modes are all `training`.
    training = {mode for mode in modes if mode} == {"training"}
    for kind, entry, document, note, reason in deferred:
        if training and TLP_LABELS.index(TRAINING_TLP) <= TLP_LABELS.index(max_tlp):
            project(kind, entry["path"], entry["blob"], document, document.get("metadata"),
                    {"tlp": TRAINING_TLP, "pap": TRAINING_MISSING_PAP}, f"{TRAINING_BASIS} (record unmarked)",
                    note, {}, {"tlp": None, "pap": None})
        else:
            withheld.append({"path": entry["path"], "reason": reason})

    match = CAMPAIGN_BRANCH.match(branch)
    expected = match.group(1) if match else (scopes.most_common(1)[0][0] if scopes else branch)
    kept = []
    for item in items:
        campaign = item.get("scope", {}).get("campaign_id") or item.get("scope", {}).get("campaign_key")
        if campaign not in (expected, None):
            withheld.append({"path": item["id"], "reason": "scope-mismatch"})
            projected[item["kind"]] -= 1
            continue
        kept.append(item)
    items = kept

    for path, entry, document, note in bundles:
        companion = companions.get(path)
        pap, basis = None, "stix-marking"
        if companion is not None:
            basis = "stix-marking+companion"
            labels, reason, digest = companion
            if labels is None:
                withheld.append({"path": path, "reason": f"companion-{reason}"})
                continue
            if digest and digest != sha256(contents[entry["blob"]]).hexdigest():
                withheld.append({"path": path, "reason": "companion-digest-mismatch"})
                continue
            pap = labels["pap"]
        stix = _stix_objects(document, path, entry["blob"], pap, basis, max_tlp, withheld, training)
        if note:
            for value in stix:
                value["note"] = note
        items.extend(stix)
        projected["stix"] += len(stix)

    # Merge STIX versions that appear in several bundles: keep the latest `modified`.
    merged: dict[str, dict] = {}
    others = []
    for item in items:
        if item["kind"] != "stix":
            others.append(item)
            continue
        current = merged.get(item["id"])
        if current is None:
            item["also_in"] = []
            merged[item["id"]] = item
            continue
        newer = str(item["body"].get("modified", "")) > str(current["body"].get("modified", ""))
        keep, other = (item, current) if newer else (current, item)
        keep["also_in"] = sorted(set(current.get("also_in", []) + [other["path"]]) - {keep["path"]})
        merged[item["id"]] = keep
    items = others + list(merged.values())
    projected["stix"] = len(merged)

    ceiling = _max_labels(items)
    documents = []
    for path, entry, text in unmarked_documents:
        if ceiling is None:
            withheld.append({"path": path, "reason": "unmarked-document-no-campaign-marking"})
            continue
        documents.append({
            "id": path, "kind": "mission-report" if path == "MISSION-REPORT.md" else "document",
            "path": path, "blob": entry["blob"], "role": _role_of(path), "handling": dict(ceiling),
            "marking_basis": "inherited-campaign-maximum (source file unmarked)",
            "truncated": len(text) > MAX_DOCUMENT_CHARS, "text": text[:MAX_DOCUMENT_CHARS],
        })

    commits = source.log(commit, base)
    try:
        mitre = taxonomy.project(items, taxonomy.locate(source.repository, lock_text))
    except (OSError, ValueError, KeyError, TypeError, OfflineError) as exc:
        mitre = {"error": f"taxonomy-{type(exc).__name__}", "entries": []}
    status = "data" if items else "empty"
    withheld_reasons = Counter(entry["reason"] for entry in withheld)
    unreadable_reasons = Counter(entry["reason"] for entry in unreadable)
    projection = {
        "schema_version": SCHEMA_VERSION,
        "producer": "ardex-campaign-exporter",
        "environment_kind": "synthetic",
        "authority_verified": False,
        "generated_at": _now_text(now),
        "status": status,
        "campaign": {
            "key": expected, "branch": branch, "ref": ref, "commit": info,
            "base_commit": base, "modes": sorted(str(mode) for mode in modes),
            "scopes": sorted(str(scope) for scope in scopes),
            "sessions": sorted({str(item.get("scope", {}).get("case_id")) for item in items
                                if item.get("scope", {}).get("case_id")}),
            "customers": sorted({str(item.get("scope", {}).get("customer_id")) for item in items
                                 if item.get("scope", {}).get("customer_id")}),
        },
        "policy": {**policy, "policy_branch": policy_branch, "max_tlp": max_tlp},
        "handling": ceiling,
        "counts": {
            "tree_files": len(entries), "projected": dict(sorted((k, v) for k, v in projected.items() if v)),
            "withheld": dict(sorted(withheld_reasons.items())),
            "unreadable": dict(sorted(unreadable_reasons.items())),
            "skipped": dict(skipped_kinds), "documents": len(documents), "commits": len(commits),
        },
        "inventory": _inventory(entries),
        "withheld": withheld[:MAX_REPORTED_PATHS],
        "unreadable": unreadable[:MAX_REPORTED_PATHS],
        "items": sorted(items, key=lambda item: (item["time"] or "", item["id"])),
        "documents": sorted(documents, key=lambda item: item["path"]),
        "commits": commits,
        "taxonomy": mitre,
    }
    size = len(canonical_json(projection).encode("utf-8"))
    _require(size <= MAX_PROJECTION_BYTES, "campaign-projection-too-large")
    return projection


def _slug(branch: str) -> str:
    return re.sub(r"[^a-z0-9-]+", "-", branch.lower()).strip("-")[:120] or "campaign"


def _atomic_write(destination: Path, data: bytes) -> None:
    temporary: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="wb", prefix=".ardex-campaign-", suffix=".tmp", dir=destination.parent, delete=False,
        ) as stream:
            temporary = Path(stream.name)
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        local_path(destination)
        os.replace(temporary, destination)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()


def publication_directory(web: Path = WEB_DIRECTORY) -> Path:
    page = local_path(web / "index.html")
    _require(page.is_file(), "campaign-dashboard-page-required")
    directory = local_path(page.parent / "published" / INDEX_NAME).parent
    directory.mkdir(mode=0o700, exist_ok=True)
    return directory


def script(value: dict) -> bytes:
    return SCRIPT_PREFIX + canonical_json(value).encode("utf-8") + SCRIPT_SUFFIX


def export_json(projection: dict, directory: Path) -> Path:
    destination = local_path(directory / f"{EXPORT_PREFIX}{_slug(projection['campaign']['branch'])}.json")
    if any((parent / ".git").exists() for parent in destination.parents):
        raise OfflineError("dashboard-inside-checkout")
    _require(destination.parent.is_dir(), "dashboard-directory-missing")
    _require(destination.parent != WEB_DIRECTORY.resolve(), "dashboard-data-with-ui-assets")
    _atomic_write(destination, canonical_json(projection).encode("utf-8"))
    return destination


def _csp_hash(text: str) -> str:
    return "'sha256-" + base64.b64encode(sha256(text.encode("utf-8")).digest()).decode("ascii") + "'"


def build_report(projection: dict, *, web: Path = WEB_DIRECTORY, now: datetime | None = None, compress: bool = True) -> bytes:
    """One self-contained HTML file: console markup, styles, scripts, logo and data embedded.

    Scripts and styles are allowed only by their SHA-256 hashes; the page cannot load,
    fetch or submit anything. The embedded data is inert: gzip-compressed JSON in base64 by
    default (decompressed locally by the browser), or JSON with `<` escaped when `compress`
    is false. The browser validates it again before display.
    """
    page = local_path(web / "index.html").read_text(encoding="utf-8")
    _require(page.count(CONSOLE_START) == 1 and page.count(CONSOLE_END) == 1, "campaign-report-template-missing")
    block = page.split(CONSOLE_START, 1)[1].split(CONSOLE_END, 1)[0]
    # Links to other local pages do not exist next to a standalone report.
    block = re.sub(r'<nav class="interface-links".*?</nav>', "", block, flags=re.S)
    styles = "\n".join(local_path(web / name).read_text(encoding="utf-8") for name in REPORT_STYLES)
    scripts = "\n".join(local_path(web / name).read_text(encoding="utf-8") for name in REPORT_SCRIPTS)
    _require("</style" not in styles.lower() and "</script" not in scripts.lower(), "campaign-report-template-invalid")
    logo = base64.b64encode(local_path(web / LOGO).read_bytes()).decode("ascii")
    report = {"schema_version": REPORT_SCHEMA_VERSION, "generated_at": _now_text(now),
              "generator": "ardex report", "projection": projection}
    payload = canonical_json(report)
    if compress:
        # gzip (fixed mtime: reproducible) then base64: about one fifth of the JSON size and free of '<'.
        # The browser decompresses it locally with DecompressionStream; nothing is fetched.
        data = base64.b64encode(gzip.compress(payload.encode("utf-8"), compresslevel=9, mtime=0)).decode("ascii")
        embedded = f'<script type="application/octet-stream" id="ardex-embedded-campaign" data-encoding="gzip+base64">{data}</script>\n'
    else:
        data = payload.replace("<", "\\u003c")
        embedded = f'<script type="application/json" id="ardex-embedded-campaign">{data}</script>\n'
    key = html.escape(str(projection["campaign"]["key"]))
    commit = html.escape(projection["campaign"]["commit"]["sha"][:10])
    csp = ("default-src 'none'; script-src " + _csp_hash(scripts) + "; style-src " + _csp_hash(styles) +
           "; img-src data:; font-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; "
           "form-action 'none'; worker-src 'none'; frame-src 'none'")
    document = (
        '<!doctype html>\n<html lang="en" data-brand-mode="light-corporate">\n<head>\n'
        '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        f'<meta http-equiv="Content-Security-Policy" content="{csp}">\n'
        '<meta name="referrer" content="no-referrer">\n'
        f'<title>ARDEX report | {key}</title>\n<style>{styles}</style>\n</head>\n'
        '<body class="situation-page campaign-active report-mode">\n'
        '<a class="skip-link" href="#main">Skip to report</a>\n<main id="main">\n'
        f'{block}\n<footer><p>01 | ARDEX report / campaign {key} @ {commit}'
        '<span class="footer-note">Standalone file. All data embedded at generation; no network, uploads or storage. '
        'Recorded claims, not proof of defensive effect or authorization.</span></p>'
        f'<div class="brand-signature"><img class="brand-logo" src="data:image/svg+xml;base64,{logo}" width="530" height="71" alt="Sopra Steria"></div></footer>\n'
        '</main>\n'
        f'{embedded}'
        f'<script>{scripts}</script>\n'
        '<noscript>This report needs JavaScript enabled to display its embedded data.</noscript>\n'
        '</body>\n</html>\n')
    return document.encode("utf-8")


def write_report(projection: dict, directory: Path, *, web: Path = WEB_DIRECTORY, now: datetime | None = None,
                 compress: bool = True) -> Path:
    destination = local_path(directory / f"{REPORT_PREFIX}{_slug(projection['campaign']['branch'])}.html")
    if any((parent / ".git").exists() for parent in destination.parents):
        raise OfflineError("dashboard-inside-checkout")
    _require(destination.parent.is_dir(), "dashboard-directory-missing")
    _require(destination.parent != web.resolve(), "dashboard-data-with-ui-assets")
    _atomic_write(destination, build_report(projection, web=web, now=now, compress=compress))
    return destination


class Publisher:
    """Writes per-campaign script envelopes and a small index for the browser console."""

    def __init__(self, directory: Path, interval: float | None):
        self.directory = directory
        self.interval = interval
        self.entries: dict[str, dict] = {}

    def publish(self, branch: str, projection: dict | None, error: str | None, now: datetime | None = None) -> dict:
        name = f"campaign-{_slug(branch)}.js"
        previous = self.entries.get(branch, {})
        entry = {"branch": branch, "file": name, "checked_at": _now_text(now)}
        if projection is not None:
            data = script(projection)
            _atomic_write(self.directory / name, data)
            entry.update({
                "status": projection["status"], "key": projection["campaign"]["key"],
                "commit": projection["campaign"]["commit"]["sha"],
                "commit_time": projection["campaign"]["commit"]["committed_at"],
                "generated_at": projection["generated_at"], "sha256": sha256(data).hexdigest(),
                "bytes": len(data), "items": len(projection["items"]), "error": None,
                "handling": projection["handling"],
            })
        else:
            entry.update({key: previous.get(key) for key in (
                "key", "commit", "commit_time", "generated_at", "sha256", "bytes", "items", "handling")})
            entry.update({"status": "error" if not previous.get("sha256") else previous.get("status"),
                          "error": error})
        self.entries[branch] = entry
        return entry

    def write_index(self, now: datetime | None = None) -> None:
        index = {
            "schema_version": INDEX_SCHEMA_VERSION,
            "producer": "ardex-campaign-exporter",
            "checked_at": _now_text(now),
            "watch_interval_seconds": self.interval,
            "campaigns": [self.entries[key] for key in sorted(self.entries)],
        }
        _atomic_write(self.directory / INDEX_NAME, script(index))


def run(repository: Path, branches: list[str], *, policy_branch: str = "main", max_tlp: str = DEFAULT_MAX_TLP,
        publish: bool = True, output_directory: Path | None = None, watch: float | None = None,
        web: Path = WEB_DIRECTORY, cycles: int | None = None, sleep=time.sleep,
        report_directory: Path | None = None) -> dict:
    _require(branches, "campaign-invalid-branch")
    _require(publish or output_directory is not None or report_directory is not None, "campaign-no-output-selected")
    _require(watch is None or 1 <= watch <= 3600, "campaign-invalid-interval")
    source = GitSource(repository)
    publisher = Publisher(publication_directory(web), watch) if publish else None
    seen: dict[str, str] = {}
    summary: dict[str, dict] = {}
    cycle = 0
    while True:
        cycle += 1
        for branch in dict.fromkeys(branches):
            try:
                ref, commit = source.resolve(branch)
                if watch is not None and seen.get(branch) == commit:
                    if publisher is not None and branch in publisher.entries:
                        publisher.entries[branch]["checked_at"] = _now_text()
                    continue
                projection = build_campaign(source, branch, policy_branch=policy_branch, max_tlp=max_tlp)
                seen[branch] = commit
                written = None
                if output_directory is not None:
                    written = str(export_json(projection, output_directory))
                report = None
                if report_directory is not None:
                    report = str(write_report(projection, report_directory, web=web))
                if publisher is not None:
                    publisher.publish(branch, projection, None)
                summary[branch] = {"status": projection["status"], "commit": commit, "ref": ref,
                                   "items": len(projection["items"]), "output": written, "report": report,
                                   "withheld": sum(projection["counts"]["withheld"].values()),
                                   "unreadable": sum(projection["counts"]["unreadable"].values())}
            except OfflineError as exc:
                code = str(exc)
                if publisher is not None:
                    publisher.publish(branch, None, code)
                summary[branch] = {"status": "error", "error": code}
        if publisher is not None:
            publisher.write_index()
        if watch is None or (cycles is not None and cycle >= cycles):
            break
        sleep(watch)
    result = {"status": "synthetic-only", "authority_verified": False, "campaigns": summary}
    if publisher is not None:
        result["dashboard_url"] = (web / "index.html").absolute().as_uri() + "?view=campaign"
    return result
