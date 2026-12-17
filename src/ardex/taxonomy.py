# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""MITRE view data: ATT&CK, CAPEC, CWE and D3FEND identifiers seen in a campaign projection (campaign view, MITRE tab).

Only identifiers that displayed records actually reference are reported, never a full matrix. Each one keeps every
record that references it and *how*:

- **asserted**: a STIX external reference, a record field such as a DNA node's `attack_refs`, or the record's own
  taxonomy enrichment;
- **candidate**: an identifier the data itself marks as unasserted (for example under `candidates_unasserted`).
  A candidate is shown as such and never counted as a mapping.

Names, ATT&CK tactics, D3FEND tactics and CAPEC relations come from the catalogs pinned in the data repository's
`references/sources.lock.yaml`, found through its `local_checkout_hint` and used only when their SHA-256 matches the
pin. A missing or mismatching catalog leaves names and tactics unknown; nothing is guessed. CWE has no pinned
catalog: weaknesses appear only through the pinned CAPEC catalog's links from observed CAPEC patterns, labelled as
catalog-related, not observed.
"""

import json
import os
import re
from hashlib import sha256
from pathlib import Path

import yaml

from .paths import local_path

FRAMEWORKS = ("attack", "capec", "cwe", "d3fend")
ID_PATTERNS = {
    "attack": re.compile(r"^T\d{4}(?:\.\d{3})?$"),
    "capec": re.compile(r"^CAPEC-\d{1,5}$"),
    "cwe": re.compile(r"^CWE-\d{1,5}$"),
    "d3fend": re.compile(r"^D3-[A-Z][A-Z0-9]{0,15}$"),
}
SOURCE_NAMES = {"mitre-attack": "attack", "attack": "attack", "capec": "capec", "cwe": "cwe", "d3fend": "d3fend"}
CANDIDATE_MARKERS = ("candidate", "unasserted")
MAX_ENTRIES = 600
MAX_REFS_PER_ENTRY = 200
LOCK_SOURCES = {"attack": "attack-enterprise", "capec": "capec", "d3fend": "d3fend"}
_CACHE: dict = {}


def framework_of(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    for name, pattern in ID_PATTERNS.items():
        if pattern.match(value):
            return name
    return None


def _file_digest(path: Path) -> str:
    stat = path.stat()
    key = ("digest", str(path), stat.st_size, stat.st_mtime_ns)
    if key not in _CACHE:
        digest = sha256()
        with path.open("rb") as stream:
            for block in iter(lambda: stream.read(1 << 20), b""):
                digest.update(block)
        _CACHE[key] = digest.hexdigest()
    return _CACHE[key]


def locate(repository: Path | None, lock_text: str | None) -> dict:
    """Pinned catalog status per framework: verified path, missing, mismatching or unpinned."""
    result = {"cwe": {"status": "not-pinned"}}
    try:
        lock = yaml.safe_load(lock_text) if lock_text else None
    except yaml.YAMLError:
        lock = None
    sources = lock.get("sources") if isinstance(lock, dict) else None
    for framework, key in LOCK_SOURCES.items():
        source = sources.get(key) if isinstance(sources, dict) else None
        if not isinstance(source, dict) or not source.get("artifacts"):
            result[framework] = {"status": "not-pinned"}
            continue
        artifact = source["artifacts"][0]
        entry = {"status": "missing", "commit": source.get("commit"), "repository": source.get("repository"),
                 "version": source.get("release_tag") or source.get("taxonomy_version") or source.get("ontology_version"),
                 "artifact": artifact.get("path")}
        hint = source.get("local_checkout_hint")
        if repository is not None and isinstance(hint, str) and isinstance(artifact.get("path"), str):
            try:
                path = local_path(Path(os.path.normpath(repository / "references" / hint / artifact["path"])))
                if path.is_file():
                    entry["status"] = "verified" if _file_digest(path) == artifact.get("sha256") else "hash-mismatch"
                    if entry["status"] == "verified":
                        entry["path"] = str(path)
            except Exception:  # noqa: BLE001 - any path refusal or read failure leaves the catalog unusable
                entry["status"] = "unreadable"
        result[framework] = entry
    return result


def _load_json(path: str) -> dict:
    with open(path, "rb") as stream:
        return json.load(stream)


def _external_id(obj: dict, source: str) -> str | None:
    for reference in obj.get("external_references") or []:
        if isinstance(reference, dict) and reference.get("source_name") == source and reference.get("external_id"):
            return reference["external_id"]
    return None


def _attack_index(path: str) -> dict:
    key = ("attack", path)
    if key in _CACHE:
        return _CACHE[key]
    bundle = _load_json(path)
    objects = bundle.get("objects", [])
    tactics_by_ref = {obj["id"]: obj for obj in objects if obj.get("type") == "x-mitre-tactic"}
    matrix = next((obj for obj in objects if obj.get("type") == "x-mitre-matrix"), {})
    order = [tactics_by_ref[ref] for ref in matrix.get("tactic_refs", []) if ref in tactics_by_ref]
    tactics = [{"shortname": tactic.get("x_mitre_shortname"), "name": tactic.get("name"),
                "id": _external_id(tactic, "mitre-attack")} for tactic in order]
    techniques = {}
    for obj in objects:
        if obj.get("type") != "attack-pattern":
            continue
        ident = _external_id(obj, "mitre-attack")
        if not ident:
            continue
        current = techniques.get(ident)
        # Prefer the live object when a revoked or deprecated copy shares the identifier.
        if current and not current["revoked"] and not current["deprecated"]:
            continue
        techniques[ident] = {
            "name": obj.get("name"), "revoked": bool(obj.get("revoked")),
            "deprecated": bool(obj.get("x_mitre_deprecated")),
            "tactics": [phase.get("phase_name") for phase in obj.get("kill_chain_phases") or []
                        if phase.get("kill_chain_name") == "mitre-attack"],
            "platforms": obj.get("x_mitre_platforms") or [],
        }
    _CACHE[key] = {"tactics": tactics, "techniques": techniques}
    return _CACHE[key]


def _capec_index(path: str) -> dict:
    key = ("capec", path)
    if key in _CACHE:
        return _CACHE[key]
    patterns = {}
    for obj in _load_json(path).get("objects", []):
        if obj.get("type") != "attack-pattern":
            continue
        ident = _external_id(obj, "capec")
        if not ident:
            continue
        references = obj.get("external_references") or []
        patterns[ident] = {
            "name": obj.get("name"), "abstraction": obj.get("x_capec_abstraction"),
            "severity": obj.get("x_capec_typical_severity"), "status": obj.get("x_capec_status"),
            "deprecated": bool(obj.get("revoked")) or obj.get("x_capec_status") == "Deprecated",
            "cwe": sorted({ref["external_id"] for ref in references if ref.get("source_name") == "cwe"
                           and ID_PATTERNS["cwe"].match(str(ref.get("external_id")))}, key=_numeric),
            "attack": sorted({ref["external_id"] for ref in references if ref.get("source_name") == "ATTACK"
                              and ID_PATTERNS["attack"].match(str(ref.get("external_id")))}),
        }
    _CACHE[key] = patterns
    return patterns


def _d3fend_index(path: str) -> dict:
    key = ("d3fend", path)
    if key in _CACHE:
        return _CACHE[key]
    graph = _load_json(path).get("@graph", [])
    nodes = {node["@id"]: node for node in graph if isinstance(node, dict) and "@id" in node}
    tactics = sorted(
        ({"id": node["@id"], "name": node.get("rdfs:label"), "order": node.get("d3f:display-order", 99)}
         for node in graph if isinstance(node, dict) and "d3f:DefensiveTactic" in (node.get("@type") or [])),
        key=lambda tactic: (tactic["order"], str(tactic["name"])))
    names = {tactic["id"]: tactic["name"] for tactic in tactics}

    def parents(node: dict) -> list[str]:
        value = node.get("rdfs:subClassOf")
        values = value if isinstance(value, list) else [value] if value else []
        return [item["@id"] for item in values if isinstance(item, dict) and str(item.get("@id", "")).startswith("d3f:")]

    def tactic_of(node_id: str, seen: set) -> str | None:
        node = nodes.get(node_id)
        if node is None or node_id in seen:
            return None
        seen.add(node_id)
        enables = node.get("d3f:enables")
        for target in (enables if isinstance(enables, list) else [enables] if enables else []):
            if isinstance(target, dict) and target.get("@id") in names:
                return names[target["@id"]]
        for parent in parents(node):
            found = tactic_of(parent, seen)
            if found:
                return found
        return None

    techniques = {}
    for node in graph:
        ident = node.get("d3f:d3fend-id") if isinstance(node, dict) else None
        if isinstance(ident, str) and ID_PATTERNS["d3fend"].match(ident):
            definition = node.get("d3f:definition")
            techniques[ident] = {"name": node.get("rdfs:label"), "tactic": tactic_of(node["@id"], set()),
                                 "definition": definition[:400] if isinstance(definition, str) else None}
    _CACHE[key] = {"tactics": [tactic["name"] for tactic in tactics], "techniques": techniques}
    return _CACHE[key]


def _numeric(value: str) -> tuple:
    digits = re.findall(r"\d+", value)
    return (int(digits[0]) if digits else 0, value)


def _walk(value: object, path: tuple, found: list) -> None:
    if isinstance(value, dict):
        source = SOURCE_NAMES.get(str(value.get("source_name", "")).lower())
        handled = set()
        for key in ("external_id", "id"):
            ident = value.get(key)
            framework = framework_of(ident)
            if framework and source in (None, framework):
                handled.add(key)
                found.append((ident, framework, path + (key,),
                              value.get("name") or value.get("label") or value.get("description")))
        for key, item in value.items():
            if key not in handled:
                _walk(item, path + (str(key),), found)
    elif isinstance(value, list):
        for item in value:
            _walk(item, path, found)
    elif isinstance(value, str):
        framework = framework_of(value.strip())
        if framework:
            found.append((value.strip(), framework, path, None))


def _status(path: tuple) -> str:
    return "candidate" if any(marker in segment.lower() for segment in path for marker in CANDIDATE_MARKERS) else "asserted"


def observe(items: list[dict]) -> dict:
    """Every identifier referenced by the displayed items, with the referencing item, basis and status."""
    entries: dict[str, dict] = {}

    def add(ident, framework, item, basis, status, data_name=None, node=None):
        entry = entries.setdefault(ident, {"id": ident, "framework": framework, "refs": [], "data_names": []})
        if len(entry["refs"]) < MAX_REFS_PER_ENTRY and not any(
                ref["item"] == item["id"] and ref["basis"] == basis and ref.get("node") == node for ref in entry["refs"]):
            ref = {"item": item["id"], "kind": item["kind"], "basis": basis, "status": status,
                   "time": item.get("time")}
            if node:
                ref["node"] = node
            entry["refs"].append(ref)
        if isinstance(data_name, str) and data_name.strip() and data_name.strip() not in entry["data_names"]:
            entry["data_names"].append(data_name.strip()[:160])

    for item in items:
        for framework, value in (item.get("taxonomy") or {}).items():
            for ident in (value or {}).get("ids") or []:
                if framework_of(ident) == framework:
                    add(ident, framework, item, "record-enrichment", "asserted")
        if item.get("kind") == "dna":
            for node in item["body"].get("nodes") or []:
                if not isinstance(node, dict):
                    continue
                node_key = str(node.get("node_id", "")).split(" (")[0]
                for key in ("attack_refs", "capec_refs"):
                    for ident in node.get(key) or []:
                        framework = framework_of(ident)
                        if framework:
                            add(ident, framework, item, f"dna-node:{key}", "asserted", node=node_key)
        found: list = []
        _walk(item.get("body") or {}, (), found)
        for ident, framework, path, data_name in found:
            if item.get("kind") == "dna" and path and path[0] == "nodes" and path[-1] in ("attack_refs", "capec_refs"):
                continue  # recorded above with its node
            basis = "stix-external-reference" if item.get("kind") == "stix" and "external_references" in path else \
                f"record-field:{path[-1] if path else 'value'}"
            add(ident, framework, item, basis, _status(path), data_name)
    return entries


def _sequence(items: list[dict], entries: dict) -> list[dict]:
    """ATT&CK technique pairs following the recorded Attack Path DNA edges between nodes."""
    pairs = []
    for item in items:
        if item.get("kind") != "dna":
            continue
        techniques = {}
        for node in item["body"].get("nodes") or []:
            if isinstance(node, dict):
                key = str(node.get("node_id", "")).split(" (")[0]
                techniques[key] = [ident for ident in node.get("attack_refs") or [] if framework_of(ident) == "attack"]
        for edge in item["body"].get("typed_edges") or []:
            if not isinstance(edge, dict):
                continue
            source = techniques.get(str(edge.get("from", "")).split(" (")[0], [])
            target = techniques.get(str(edge.get("to", "")).split(" (")[0], [])
            for left in source:
                for right in target:
                    if left != right and left in entries and right in entries:
                        pairs.append({"from": left, "to": right, "type": edge.get("type"), "status": edge.get("status"),
                                      "via": item["id"], "time": item.get("time")})
    return pairs


def _counters(items: list[dict], entries: dict) -> list[dict]:
    """D3FEND -> ATT&CK pairs that records state: a STIX `mitigates` relationship, or one record carrying both."""
    by_id = {item["id"]: item for item in items}
    ids_of: dict[str, set] = {}
    for ident, entry in entries.items():
        for ref in entry["refs"]:
            if ref["status"] == "asserted":
                ids_of.setdefault(ref["item"], set()).add(ident)
    pairs = []
    seen = set()

    def link(defense, attack, via, basis):
        for d in [ident for ident in defense if framework_of(ident) == "d3fend"]:
            for a in [ident for ident in attack if framework_of(ident) == "attack"]:
                if (d, a, via) not in seen:
                    seen.add((d, a, via))
                    pairs.append({"d3fend": d, "attack": a, "via": via, "basis": basis, "time": by_id[via].get("time")})

    for item in items:
        body = item.get("body") or {}
        if item.get("kind") == "stix" and body.get("type") == "relationship" and \
                body.get("relationship_type") in ("mitigates", "counters"):
            link(ids_of.get(body.get("source_ref"), set()), ids_of.get(body.get("target_ref"), set()), item["id"],
                 "stix-relationship")
        own = ids_of.get(item["id"], set())
        if any(framework_of(ident) == "d3fend" for ident in own):
            link(own, own, item["id"], "same-record")
            mitigates = body.get("mitigates") if isinstance(body.get("mitigates"), dict) else {}
            targets = set()
            for ref in mitigates.get("stix_refs") or []:
                targets |= ids_of.get(ref, set())
            if targets:
                link(own, targets, item["id"], "lifecycle-mitigates")
    return pairs


def project(items: list[dict], catalogs: dict) -> dict:
    """The MITRE tab's data: observed entries enriched from verified catalogs, plus sequence and counters."""
    entries = observe(items)
    attack = _attack_index(catalogs["attack"]["path"]) if catalogs.get("attack", {}).get("status") == "verified" else None
    capec = _capec_index(catalogs["capec"]["path"]) if catalogs.get("capec", {}).get("status") == "verified" else None
    d3fend = _d3fend_index(catalogs["d3fend"]["path"]) if catalogs.get("d3fend", {}).get("status") == "verified" else None
    for ident, entry in entries.items():
        framework = entry["framework"]
        index = {"attack": attack and attack["techniques"], "capec": capec,
                 "d3fend": d3fend and d3fend["techniques"]}.get(framework)
        record = index.get(ident) if index else None
        entry["catalog"] = "not-pinned" if framework == "cwe" else \
            "unavailable" if index is None else "found" if record else "not-in-pinned-catalog"
        entry["name"] = record.get("name") if record else None
        if framework == "attack":
            entry["tactics"] = record["tactics"] if record else []
            entry["parent"] = ident.split(".")[0] if "." in ident else None
            entry["deprecated"] = bool(record and (record["deprecated"] or record["revoked"]))
        elif framework == "capec" and record:
            entry.update({key: record[key] for key in ("abstraction", "severity", "deprecated")})
            entry["related_cwe"] = record["cwe"]
            entry["related_attack"] = [value for value in record["attack"] if value in entries]
        elif framework == "d3fend":
            entry["tactic"] = record.get("tactic") if record else None
            entry["definition"] = record.get("definition") if record else None
    # CWE: only through the pinned CAPEC catalog's links from observed CAPEC patterns (no CWE catalog is pinned).
    for ident, entry in list(entries.items()):
        if entry["framework"] != "capec":
            continue
        for weakness in entry.get("related_cwe", []):
            derived = entries.setdefault(weakness, {"id": weakness, "framework": "cwe", "refs": [], "data_names": [],
                                                    "catalog": "not-pinned", "name": None, "via_capec": []})
            derived.setdefault("via_capec", [])
            if ident not in derived["via_capec"]:
                derived["via_capec"].append(ident)
    parents = {entry["parent"] for entry in entries.values() if entry.get("parent")}
    used_tactics = {tactic for entry in entries.values() for tactic in entry.get("tactics", [])}
    ordered = sorted(entries.values(), key=lambda entry: (FRAMEWORKS.index(entry["framework"]), _numeric(entry["id"])))
    return {
        "catalogs": {name: {key: value for key, value in entry.items() if key != "path"} for name, entry in catalogs.items()},
        "entries": ordered[:MAX_ENTRIES],
        "truncated": len(ordered) > MAX_ENTRIES,
        "parents": {parent: attack["techniques"].get(parent, {}).get("name") for parent in parents} if attack else {},
        "attack_tactics": [tactic for tactic in (attack["tactics"] if attack else []) if tactic["shortname"] in used_tactics],
        "d3fend_tactics": d3fend["tactics"] if d3fend else [],
        "sequence": _sequence(items, entries),
        "counters": _counters(items, entries),
    }
