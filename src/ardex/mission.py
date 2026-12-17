# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Read-only projection of an ardex-data attack tree for the ARDEX web interface.

The exporter reads the mission data model of ``ardex-data`` (STIX graph,
contributions, agent activity, qualifications, lifecycle items, hunts, DNA and
victim profile) and writes one bounded, validated ``ardex-mission.json`` file.
It never reads raw evidence, never writes into the data tree and never gains
approval or execution authority from the data.
"""

import json
import os
import re
import stat
import tempfile
from datetime import date, datetime, timezone
from hashlib import sha256
from pathlib import Path, PurePosixPath

import yaml

from .campaign import MAX_YAML_NODES
from .campaign import _Loader as _AliasLoader
from .errors import OfflineError
from .inputs import canonical_json, reject_constant, unique_keys
from .markings import PAP_LABELS, TLP_LABELS, label_summary
from .paths import local_path

MISSION_NAME = "ardex-mission.json"
SCHEMA_VERSION = "ardex.mission/1"
MAX_MISSION_BYTES = 2 * 1024 * 1024
MAX_FILE_BYTES = 512 * 1024
MAX_FILES = 5000
MAX_ITEMS = 2000
MAX_DOCUMENT_CHARS = 20000
WEB_DIRECTORY = Path(__file__).with_name("web")

ROLES = (
    "threat-intelligence", "vulnerability-management", "detection", "investigation", "response",
    "command-and-control", "risk-evaluation", "victim-profiler", "deception",
)
SYNTHETIC_MODES = ("learning", "training")
# FIRST TLP 2.0 marking definitions published in cti-stix-common-objects.
TLP_MARKINGS = {
    "marking-definition--94868c89-83c2-464b-929b-a1a8aa3c8487": "TLP:CLEAR",
    "marking-definition--bab4a63c-aed9-4cf5-a766-dfca5abac2bb": "TLP:GREEN",
    "marking-definition--55d920b0-5e8b-4f79-9ee9-91f868d9b421": "TLP:AMBER",
    "marking-definition--939a9414-2ddd-4d32-a0cd-375ea402b003": "TLP:AMBER+STRICT",
    "marking-definition--e828b379-4e03-4974-9ac4-e53a884c97c1": "TLP:RED",
}
COMMON_TYPES = ("marking-definition", "extension-definition")
SCO_TYPES = (
    "artifact", "autonomous-system", "directory", "domain-name", "email-addr", "email-message",
    "file", "ipv4-addr", "ipv6-addr", "mac-addr", "mutex", "network-traffic", "process",
    "software", "url", "user-account", "windows-registry-key", "x509-certificate",
)
UUID = r"[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}"
SLUG = r"[a-z0-9]+(?:-[a-z0-9]+)*"
STIX_ID = re.compile(rf"^([a-z0-9][a-z0-9-]{{0,62}})--{UUID}$")
UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$")

ROLE = "(?P<role>" + "|".join(ROLES) + ")"
PATTERNS = (
    ("stix", rf"agents/threat-intelligence/stix/objects/(?P<type>[a-z0-9-]+)/(?P<id>[a-z0-9-]+--{UUID})\.json"),
    ("companion", rf"agents/threat-intelligence/stix/companions/(?P<type>[a-z0-9-]+)/(?P<id>[a-z0-9-]+--{UUID})\.yaml"),
    ("curation", rf"agents/threat-intelligence/stix/curation/{UUID}\.yaml"),
    ("contribution", rf"agents/{ROLE}/stix-contributions/(?P<uuid>{UUID})\.json"),
    ("contribution-companion", rf"agents/{ROLE}/stix-contributions/(?P<uuid>{UUID})\.yaml"),
    ("activity", rf"agents/{ROLE}/activity/\d{{4}}-\d{{2}}-\d{{2}}/\d{{8}}T\d{{9}}Z--{UUID}\.yaml"),
    ("qualification", rf"agents/investigation/analysis/elements/[a-z0-9-]+/[a-z0-9-]+--{UUID}/qualification--{UUID}\.yaml"),
    ("evidence-review", r"agents/investigation/analysis/evidence-review/[A-Za-z0-9_.-]+\.yaml"),
    ("dna", rf"agents/investigation/dna/{SLUG}/{UUID}/dna\.yaml"),
    ("lifecycle", rf"agents/detection/detections/{SLUG}/detection\.yaml"),
    ("alert", rf"agents/detection/alerts/\d{{4}}-\d{{2}}-\d{{2}}/{UUID}\.yaml"),
    ("correlation", rf"agents/detection/tracking/{SLUG}/correlations/{UUID}\.yaml"),
    ("qualification", rf"agents/detection/tracking/{SLUG}/decisions/{UUID}\.yaml"),
    ("hunt", rf"agents/detection/hunts/{SLUG}/hunt\.yaml"),
    ("hunt-result", rf"agents/detection/hunts/{SLUG}/runs/{UUID}/result\.yaml"),
    ("lifecycle", rf"agents/response/posture/{SLUG}/item\.yaml"),
    ("lifecycle", rf"agents/response/antigens/{SLUG}/item\.yaml"),
    ("antigen-design", rf"agents/response/antigens/{SLUG}/{UUID}/antigen\.yaml"),
    ("lifecycle", rf"agents/response/kits/{SLUG}/{SLUG}/{SLUG}/kit\.yaml"),
    ("transition", rf"agents/(?:detection/detections|response/posture|response/antigens|response/kits/{SLUG}/{SLUG})/{SLUG}/transitions/{UUID}\.yaml"),
    ("defense-test", rf"agents/(?:detection/detections|response/posture|response/antigens|response/kits/{SLUG}/{SLUG})/{SLUG}/tests/{UUID}\.yaml"),
    ("business-activity", rf"agents/victim-profiler/profile/business-activities/{SLUG}/activity\.yaml"),
    ("victim-infrastructure", rf"agents/victim-profiler/profile/infrastructures/{SLUG}/infrastructure\.yaml"),
    ("victim-platform", rf"agents/victim-profiler/profile/platforms/{SLUG}/platform\.yaml"),
    ("legitimate-activity-baseline", rf"agents/victim-profiler/profile/legitimate-activity/{SLUG}/baseline\.yaml"),
    ("document", r"agents/[a-z-]+/.+\.md"),
)
PATTERNS = tuple((kind, re.compile(f"^{pattern}$")) for kind, pattern in PATTERNS)
LIFECYCLE_KINDS = {
    "agents/detection/detections/": "detection",
    "agents/response/posture/": "posture-item",
    "agents/response/antigens/": "kill-chain-antigen",
    "agents/response/kits/": "security-kit",
}
STATUSES = ("todo", "designed", "developed", "deployed", "tested")
VERDICTS = ("legitimate", "suspicious", "compromised")
ACTIONS = (
    "started", "consumed", "produced", "updated", "decided", "requested", "handed-off",
    "blocked", "completed", "failed",
)
RECORD_TYPES = {
    "curation": "stix-curation", "evidence-review": "evidence-review", "dna": "attack-path-dna",
    "alert": "alert", "correlation": "tracking-correlation", "hunt": "hunt",
    "hunt-result": "hunt-result", "antigen-design": "kill-chain-antigen-design",
    "transition": "lifecycle-transition", "defense-test": "defense-test",
    "business-activity": "business-activity", "victim-infrastructure": "victim-infrastructure",
    "victim-platform": "victim-platform",
    "legitimate-activity-baseline": "legitimate-activity-baseline",
}


def _require(condition: object, code: str) -> None:
    if not condition:
        raise OfflineError(code)


def _jsonable(value: object, budget: list[int] | None = None) -> object:
    # The budget bounds alias expansion: a shared YAML node is copied once per use.
    if budget is not None:
        budget[0] -= 1
        _require(budget[0] >= 0, "mission-record-too-complex")
    if isinstance(value, datetime):
        _require(value.tzinfo is not None and value.utcoffset() is not None, "mission-naive-time")
        return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, dict):
        return {key: _jsonable(item, budget) for key, item in value.items()}
    if isinstance(value, list):
        return [_jsonable(item, budget) for item in value]
    _require(value is None or isinstance(value, (str, int, float, bool)), "mission-invalid-value")
    return value


def _yaml(data: bytes) -> dict:
    # Same loader as the campaign console: the campaign tooling writes PyYAML anchors/aliases.
    try:
        document = yaml.load(data.decode("utf-8"), Loader=_AliasLoader)
    except (yaml.YAMLError, UnicodeError, RecursionError) as exc:
        raise OfflineError("mission-invalid-yaml") from exc
    _require(isinstance(document, dict), "mission-invalid-yaml")
    return _jsonable(document, [MAX_YAML_NODES])


def _json(data: bytes) -> dict:
    try:
        document = json.loads(data, object_pairs_hook=unique_keys, parse_constant=reject_constant)
    except (ValueError, UnicodeError, RecursionError) as exc:
        raise OfflineError("mission-invalid-json") from exc
    _require(isinstance(document, dict), "mission-invalid-json")
    return document


def _utc(value: object, code: str = "mission-invalid-time") -> str:
    _require(isinstance(value, str) and UTC.match(value), code)
    try:
        datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise OfflineError(code) from exc
    return value


def _metadata(record: dict, role: str) -> tuple[dict, dict, str]:
    metadata = record.get("metadata")
    _require(isinstance(metadata, dict), "data-markings-required")
    handling = metadata.get("handling")
    _require(isinstance(handling, dict), "data-markings-required")
    labels = {}
    for protocol, allowed in (("tlp", TLP_LABELS), ("pap", PAP_LABELS)):
        marking = handling.get(protocol)
        _require(isinstance(marking, dict) and marking.get("status") == "known"
                 and marking.get("effective_label") is not None, "data-markings-required")
        _require(marking["effective_label"] in allowed, "unsupported-data-marking")
        labels[protocol] = marking["effective_label"]
    scope, producer = metadata.get("scope"), metadata.get("producer")
    _require(isinstance(scope, dict) and isinstance(producer, dict), "mission-metadata-required")
    _require(producer.get("role") == role, "mission-role-mismatch")
    instance = producer.get("instance_id")
    _require(instance is None or isinstance(instance, str), "mission-metadata-required")
    return labels, scope, instance


def _references(value: object, key: str = "") -> list[str]:
    found = []
    if isinstance(value, dict):
        for name, item in value.items():
            found.extend(_references(item, name))
    elif isinstance(value, list):
        for item in value:
            found.extend(_references(item, key))
    elif isinstance(value, str) and (key.endswith("_ref") or key.endswith("_refs")):
        if STIX_ID.match(value):
            found.append(value)
    return found


def _stix_object(value: object, *, canonical: bool) -> tuple[dict, str | None]:
    _require(isinstance(value, dict), "stix-invalid-object")
    kind, identifier = value.get("type"), value.get("id")
    match = STIX_ID.match(identifier) if isinstance(identifier, str) else None
    _require(match and match.group(1) == kind, "stix-invalid-identifier")
    _require(value.get("spec_version") == "2.1", "stix-unsupported-version")
    _require(not any(key.startswith("x_") for key in value), "stix-custom-property")
    if kind == "marking-definition":
        _utc(value.get("created"), "stix-invalid-time")
    elif kind not in SCO_TYPES:
        created, modified = (
            datetime.fromisoformat(_utc(value.get(key), "stix-invalid-time").replace("Z", "+00:00"))
            for key in ("created", "modified"))
        _require(created <= modified, "stix-invalid-time")
    markings = value.get("object_marking_refs", [])
    _require(isinstance(markings, list), "stix-invalid-object")
    tlp = [TLP_MARKINGS[ref] for ref in markings if ref in TLP_MARKINGS]
    if kind in COMMON_TYPES and canonical:
        _require(len(tlp) <= 1, "unsupported-data-marking")
        return value, tlp[0] if tlp else None
    _require(tlp, "data-markings-required")
    _require(len(tlp) == 1, "unsupported-data-marking")
    return value, tlp[0]


class MissionTree:
    def __init__(self, root: Path):
        self.root = Path(os.path.abspath(root))
        _require(self.root.is_dir(), "mission-root-missing")
        local_path(self.root / "agents" / ".mission-root-check")
        _require((self.root / "agents").is_dir(), "mission-agents-missing")
        self.files: list[tuple[str, Path]] = []
        for directory, folders, names in os.walk(self.root / "agents", followlinks=False):
            folders.sort()
            for folder in list(folders):
                if os.path.islink(os.path.join(directory, folder)):
                    raise OfflineError("path-alias-denied")
            for name in sorted(names):
                path = Path(directory) / name
                relative = path.relative_to(self.root).as_posix()
                if name.startswith(".") and name != ".gitkeep":
                    continue
                self.files.append((relative, path))
        _require(len(self.files) <= MAX_FILES, "mission-too-many-files")

    def read(self, path: Path) -> bytes:
        info = local_path(path).lstat()
        _require(stat.S_ISREG(info.st_mode), "unsupported-local-file")
        with path.open("rb") as stream:
            data = stream.read(MAX_FILE_BYTES + 1)
        _require(len(data) <= MAX_FILE_BYTES, "mission-file-too-large")
        return data


def _classify(relative: str) -> tuple[str, re.Match] | None:
    for kind, pattern in PATTERNS:
        match = pattern.match(relative)
        if match:
            return kind, match
    return None


def _role_of(relative: str) -> str:
    role = PurePosixPath(relative).parts[1]
    _require(role in ROLES, "mission-unknown-role")
    return role


def _check_record(kind: str, relative: str, record: dict) -> None:
    if kind == "activity":
        _require(record.get("schema_version") == "ardex-data.activity-event/1", "mission-invalid-record")
        _require(record.get("action") in ACTIONS, "mission-invalid-record")
        _utc(record.get("occurred_at"))
        _require(isinstance(record.get("summary"), str) and record["summary"], "mission-invalid-record")
        for key in ("input_refs", "output_refs"):
            _require(isinstance(record.get(key), list), "mission-invalid-record")
        if record["action"] in ("blocked", "failed"):
            _require(isinstance(record.get("blocker"), str) and record["blocker"], "mission-invalid-record")
    elif kind == "qualification":
        _require(record.get("schema_version") == "ardex-data.qualification/1", "mission-invalid-record")
        expected = "tracking-decision" if "/tracking/" in relative else "element-qualification"
        _require(record.get("decision_kind") == expected, "mission-invalid-record")
        _require(record.get("verdict") in VERDICTS, "mission-invalid-record")
        subjects = record.get("subject_refs")
        _require(isinstance(subjects, list) and subjects and all(
            isinstance(ref, str) and STIX_ID.match(ref) for ref in subjects), "mission-invalid-record")
        if expected == "element-qualification":
            _require(PurePosixPath(relative).parts[-2] in subjects, "mission-invalid-record")
        _require(isinstance(record.get("impact"), dict), "mission-invalid-record")
        if record["verdict"] == "compromised":
            _require(record["impact"].get("status") != "not-assessed", "mission-invalid-record")
            _require(record.get("attacker_element_refs"), "mission-invalid-record")
        _utc(record.get("decided_at"))
    elif kind == "lifecycle":
        _require(record.get("schema_version") == "ardex-data.lifecycle-item/1", "mission-invalid-record")
        expected = next(value for prefix, value in LIFECYCLE_KINDS.items() if relative.startswith(prefix))
        _require(record.get("item_kind") == expected, "mission-invalid-record")
        _require(record.get("status") in STATUSES, "mission-invalid-record")
        _require(isinstance(record.get("name"), str) and record["name"], "mission-invalid-record")
        mitigates = record.get("mitigates")
        _require(isinstance(mitigates, dict) and (
            mitigates.get("stix_refs") or mitigates.get("dna_node_refs")), "mission-invalid-record")
        _utc(record.get("updated_at"))
    else:
        _require(record.get("record_type") == RECORD_TYPES[kind], "mission-invalid-record")


def build_mission(root: Path, *, now: datetime | None = None) -> dict[str, object]:
    tree = MissionTree(root)
    files = []
    stix_files: dict[str, tuple[str, str, bytes]] = {}
    companions: dict[str, tuple[dict, dict, str]] = {}
    contributions: list[tuple[str, str, str, bytes]] = []
    contribution_companions: dict[tuple[str, str], tuple[dict, str]] = {}
    records = []
    documents = []
    scopes = []
    unprojected = 0
    for relative, path in tree.files:
        data = tree.read(path)
        digest = sha256(data).hexdigest()
        files.append({"path": relative, "sha256": digest, "bytes": len(data)})
        classified = _classify(relative)
        if classified is None:
            unprojected += 1
            continue
        kind, match = classified
        if kind == "stix":
            stix_files[match.group("id")] = (relative, digest, data)
            _require(match.group("id").startswith(match.group("type") + "--"), "stix-path-mismatch")
        elif kind == "companion":
            companion = _yaml(data)
            _require(companion.get("schema_version") == "ardex-data.artifact/1", "mission-invalid-companion")
            labels, scope, instance = _metadata(companion, "threat-intelligence")
            scopes.append(scope)
            companions[match.group("id")] = (companion, labels, instance)
        elif kind == "contribution":
            contributions.append((relative, match.group("role"), match.group("uuid"), data))
        elif kind == "contribution-companion":
            companion = _yaml(data)
            _require(companion.get("schema_version") == "ardex-data.artifact/1", "mission-invalid-companion")
            labels, scope, instance = _metadata(companion, match.group("role"))
            scopes.append(scope)
            contribution_companions[(match.group("role"), match.group("uuid"))] = (
                {**labels, "sha256": companion.get("sha256")}, instance)
        elif kind == "document":
            text = data.decode("utf-8", errors="strict") if data else ""
            documents.append({
                "path": relative,
                "role": _role_of(relative),
                "sha256": digest,
                "truncated": len(text) > MAX_DOCUMENT_CHARS,
                "text": text[:MAX_DOCUMENT_CHARS],
            })
        else:
            role = _role_of(relative)
            record = _yaml(data)
            _require(not record.get("template_only"), "mission-template-record")
            _check_record(kind, relative, record)
            labels, scope, instance = _metadata(record, role)
            scopes.append(scope)
            body = {key: value for key, value in record.items() if key != "metadata"}
            records.append({
                "kind": kind, "role": role, "path": relative, "sha256": digest,
                "handling": labels, "instance_id": instance, "record": body,
            })

    stix = []
    for identifier, (relative, digest, data) in sorted(stix_files.items()):
        bundle = _json(data)
        _require(bundle.get("type") == "bundle" and isinstance(bundle.get("objects"), list)
                 and len(bundle["objects"]) == 1, "stix-bundle-one-object")
        value, tlp = _stix_object(bundle["objects"][0], canonical=True)
        _require(value["id"] == identifier, "stix-path-mismatch")
        common = value["type"] in COMMON_TYPES
        if common:
            # Published OASIS common objects: public definitions, no companion.
            handling, instance = {"tlp": tlp or "TLP:CLEAR", "pap": "PAP:CLEAR"}, None
        else:
            _require(identifier in companions, "mission-companion-required")
            companion, handling, instance = companions[identifier]
            _require(companion.get("sha256") == digest, "mission-companion-digest-mismatch")
            _require(handling["tlp"] == tlp, "mission-marking-mismatch")
        stix.append({
            "object": value, "curated": True, "common": common, "path": relative,
            "sha256": digest, "handling": handling, "instance_id": instance,
            "role": "threat-intelligence", "contribution_id": None,
        })
    _require(set(companions) <= set(stix_files), "mission-orphan-companion")
    canonical_ids = {item["object"]["id"] for item in stix}
    for relative, role, uuid, data in contributions:
        _require((role, uuid) in contribution_companions, "mission-companion-required")
        labels, instance = contribution_companions[(role, uuid)]
        _require(labels.pop("sha256") == sha256(data).hexdigest(), "mission-companion-digest-mismatch")
        bundle = _json(data)
        _require(bundle.get("type") == "bundle" and isinstance(bundle.get("objects"), list)
                 and 0 < len(bundle["objects"]) <= MAX_ITEMS, "stix-invalid-bundle")
        seen = set()
        for value in bundle["objects"]:
            value, tlp = _stix_object(value, canonical=False)
            _require(value["id"] not in seen, "stix-duplicate-object")
            seen.add(value["id"])
            _require(TLP_LABELS.index(tlp) <= TLP_LABELS.index(labels["tlp"]), "mission-marking-mismatch")
            stix.append({
                "object": value, "curated": False, "common": False, "path": relative,
                "sha256": sha256(data).hexdigest(), "handling": {"tlp": tlp, "pap": labels["pap"]},
                "instance_id": instance, "role": role, "contribution_id": uuid,
            })
    _require(len(stix) <= MAX_ITEMS and len(records) <= MAX_ITEMS * 4, "mission-too-many-items")
    _require(stix or records, "mission-no-data")

    _require(scopes, "mission-metadata-required")
    first = scopes[0]
    _require(all(scope == first for scope in scopes), "scope-binding-mismatch")
    _require(first.get("mode") in SYNTHETIC_MODES, "mission-mode-not-synthetic")
    context = {key: first.get(key) for key in (
        "namespace_id", "threat_actor_key", "campaign_key", "attack_key", "campaign_id", "mode")}

    dangling = []
    for item in stix:
        if not item["curated"] or item["common"]:
            continue
        for ref in sorted(set(_references(item["object"]))):
            if ref not in canonical_ids:
                dangling.append({"from": item["object"]["id"], "ref": ref})
    clock = now if now is not None else datetime.now(timezone.utc)
    _require(clock.tzinfo is not None and clock.utcoffset() is not None, "mission-clock-zone-required")
    markings = [item["handling"] for item in stix] + [item["handling"] for item in records]
    mission: dict[str, object] = {
        "schema_version": SCHEMA_VERSION,
        "environment_kind": "synthetic",
        "authority_verified": False,
        "producer": "ardex-mission-exporter",
        "generated_at": clock.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "context": context,
        "handling": label_summary(markings),
        "source": {
            "file_count": len(files),
            "unprojected_file_count": unprojected,
            "tree_sha256": sha256(canonical_json(files).encode("utf-8")).hexdigest(),
            "files": files,
        },
        "stix": stix,
        "records": sorted(records, key=lambda item: item["path"]),
        "documents": documents,
        "integrity": {"dangling_refs": dangling},
    }
    if len(canonical_json(mission).encode("utf-8")) > MAX_MISSION_BYTES:
        raise OfflineError("mission-projection-too-large")
    return mission


def export_mission(root: Path, directory: Path) -> int:
    destination = local_path(directory / MISSION_NAME)
    if any((parent / ".git").exists() for parent in destination.parents):
        raise OfflineError("dashboard-inside-checkout")
    if not destination.parent.is_dir():
        raise OfflineError("dashboard-directory-missing")
    if destination.parent == WEB_DIRECTORY.resolve():
        raise OfflineError("dashboard-data-with-ui-assets")
    if Path(os.path.abspath(root)) in destination.parents:
        raise OfflineError("mission-output-inside-data")
    data = canonical_json(build_mission(root)).encode("utf-8")
    temporary: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="wb", prefix=".ardex-mission-", suffix=".tmp", dir=destination.parent, delete=False,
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
    return len(data)
