# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""MITRE view data (taxonomy.py): observed identifiers only, verified catalogs, candidates and derived links."""

import json
from hashlib import sha256
from pathlib import Path

import yaml

from ardex import taxonomy

ATTACK = {"type": "bundle", "objects": [
    {"type": "x-mitre-matrix", "id": "x-mitre-matrix--1", "tactic_refs": ["x-mitre-tactic--r", "x-mitre-tactic--c"]},
    {"type": "x-mitre-tactic", "id": "x-mitre-tactic--r", "name": "Reconnaissance", "x_mitre_shortname": "reconnaissance",
     "external_references": [{"source_name": "mitre-attack", "external_id": "TA0043"}]},
    {"type": "x-mitre-tactic", "id": "x-mitre-tactic--c", "name": "Credential Access", "x_mitre_shortname": "credential-access",
     "external_references": [{"source_name": "mitre-attack", "external_id": "TA0006"}]},
    {"type": "attack-pattern", "name": "Wordlist Scanning", "external_references": [{"source_name": "mitre-attack", "external_id": "T1595.003"}],
     "kill_chain_phases": [{"kill_chain_name": "mitre-attack", "phase_name": "reconnaissance"}]},
    {"type": "attack-pattern", "name": "Active Scanning", "external_references": [{"source_name": "mitre-attack", "external_id": "T1595"}],
     "kill_chain_phases": [{"kill_chain_name": "mitre-attack", "phase_name": "reconnaissance"}]},
    {"type": "attack-pattern", "name": "Credentials In Files", "external_references": [{"source_name": "mitre-attack", "external_id": "T1552.001"}],
     "kill_chain_phases": [{"kill_chain_name": "mitre-attack", "phase_name": "credential-access"}]},
    {"type": "attack-pattern", "name": "Unrelated", "external_references": [{"source_name": "mitre-attack", "external_id": "T1000"}],
     "kill_chain_phases": [{"kill_chain_name": "mitre-attack", "phase_name": "credential-access"}]},
]}
CAPEC = {"type": "bundle", "objects": [
    {"type": "attack-pattern", "name": "Collect Data from Common Resource Locations", "x_capec_abstraction": "Standard",
     "external_references": [{"source_name": "capec", "external_id": "CAPEC-150"}, {"source_name": "cwe", "external_id": "CWE-552"},
                             {"source_name": "ATTACK", "external_id": "T1552.001"}, {"source_name": "ATTACK", "external_id": "T1000"}]},
    {"type": "attack-pattern", "name": "Unobserved", "external_references": [{"source_name": "capec", "external_id": "CAPEC-1"},
                                                                              {"source_name": "cwe", "external_id": "CWE-1"}]},
]}
D3FEND = {"@graph": [
    {"@id": "d3f:Harden", "@type": ["d3f:DefensiveTactic"], "rdfs:label": "Harden", "d3f:display-order": 2},
    {"@id": "d3f:Evict", "@type": ["d3f:DefensiveTactic"], "rdfs:label": "Evict", "d3f:display-order": 5},
    {"@id": "d3f:CredentialHardening", "d3f:d3fend-id": "D3-CH", "rdfs:label": "Credential Hardening", "d3f:enables": {"@id": "d3f:Harden"}},
    {"@id": "d3f:CredentialEviction", "rdfs:label": "Credential Eviction", "d3f:enables": {"@id": "d3f:Evict"}},
    {"@id": "d3f:CredentialRevocation", "d3f:d3fend-id": "D3-CR", "rdfs:label": "Credential Revocation",
     "rdfs:subClassOf": [{"@id": "_:b1"}, {"@id": "d3f:CredentialEviction"}]},
]}


def catalogs(tmp_path: Path, *, tamper: bool = False) -> tuple[Path, str]:
    repository = tmp_path / "work" / "ardex-data"
    (repository / "references").mkdir(parents=True)
    artifacts = {"attack": ("mitre", "enterprise-attack/enterprise-attack.json", ATTACK),
                 "capec": ("mitre", "capec/2.1/stix-capec.json", CAPEC),
                 "d3fend": ("d3fend", "ontologies/d3fend.json", D3FEND)}
    sources = {}
    for framework, (folder, path, content) in artifacts.items():
        target = tmp_path / "work" / folder / path
        target.parent.mkdir(parents=True, exist_ok=True)
        data = json.dumps(content).encode()
        target.write_bytes(data)
        digest = sha256(b"tampered" if tamper and framework == "attack" else data).hexdigest()
        sources[taxonomy.LOCK_SOURCES[framework]] = {"commit": "a" * 40, "local_checkout_hint": f"../../{folder}",
                                                    "release_tag": "v-test", "artifacts": [{"path": path, "sha256": digest}]}
    return repository, yaml.safe_dump({"sources": sources})


def item(ident, kind, body, taxonomy_ids=None):
    return {"id": ident, "kind": kind, "time": "2026-01-01T10:00:00.000Z", "body": body,
            "taxonomy": {"attack": {"status": "mapped", "ids": taxonomy_ids or [], "reason": None}}}


ITEMS = [
    item("attack-pattern--1", "stix", {"type": "attack-pattern", "external_references": [
        {"source_name": "mitre-attack", "external_id": "T1552.001"}, {"source_name": "capec", "external_id": "CAPEC-150"}]}),
    item("course-of-action--1", "stix", {"type": "course-of-action", "external_references": [
        {"source_name": "d3fend", "external_id": "D3-CR", "description": "Credential Revocation"},
        {"source_name": "d3fend", "external_id": "D3-ZZZ", "description": "Made Up Technique"}]}),
    item("relationship--1", "stix", {"type": "relationship", "relationship_type": "mitigates",
                                     "source_ref": "course-of-action--1", "target_ref": "attack-pattern--1"}),
    item("agents/investigation/dna/x/1/dna.yaml", "dna", {
        "nodes": [{"node_id": "n1-scan", "attack_refs": ["T1595.003"]}, {"node_id": "n2-runbook (OBSERVED)", "attack_refs": ["T1552.001"]}],
        "typed_edges": [{"from": "n1-scan", "to": "n2-runbook", "type": "precedes", "status": "observed"}],
        "unknowns": [{"candidates_unasserted": [{"id": "T1199", "label": "Trusted Relationship"}]}],
        "summary": "Prose that mentions T1000 is not a mapping."}),
    item("agents/response/kits/k/kit.yaml", "security-kit", {"name": "kit", "d3fend_refs": ["D3-CH"],
                                                             "mitigates": {"stix_refs": ["attack-pattern--1"]}}),
]


def test_observed_identifiers_keep_their_basis_and_candidates(tmp_path):
    entries = taxonomy.observe(ITEMS)
    assert set(entries) == {"T1552.001", "CAPEC-150", "D3-CR", "D3-ZZZ", "T1595.003", "T1199", "D3-CH"}
    assert "T1000" not in entries  # prose mentions are not mappings
    assert entries["T1199"]["refs"][0]["status"] == "candidate" and entries["T1199"]["data_names"] == ["Trusted Relationship"]
    bases = {ref["basis"] for ref in entries["T1552.001"]["refs"]}
    assert bases == {"stix-external-reference", "dna-node:attack_refs"}
    assert entries["T1595.003"]["refs"][0]["node"] == "n1-scan"
    assert entries["D3-ZZZ"]["data_names"] == ["Made Up Technique"]


def test_projection_uses_only_verified_catalogs_and_observed_items(tmp_path):
    repository, lock = catalogs(tmp_path)
    found = taxonomy.locate(repository, lock)
    assert {name: value["status"] for name, value in found.items()} == {
        "attack": "verified", "capec": "verified", "d3fend": "verified", "cwe": "not-pinned"}
    result = taxonomy.project(ITEMS, found)
    entries = {entry["id"]: entry for entry in result["entries"]}
    assert "T1000" not in entries and "CAPEC-1" not in entries and "CWE-1" not in entries
    assert entries["T1552.001"]["name"] == "Credentials In Files" and entries["T1552.001"]["tactics"] == ["credential-access"]
    assert entries["T1595.003"]["parent"] == "T1595"
    assert result["parents"] == {"T1595": "Active Scanning", "T1552": None}  # parent absent from the catalog: unknown
    assert [tactic["id"] for tactic in result["attack_tactics"]] == ["TA0043", "TA0006"]
    assert entries["CAPEC-150"]["related_cwe"] == ["CWE-552"] and entries["CAPEC-150"]["related_attack"] == ["T1552.001"]
    assert entries["CWE-552"]["via_capec"] == ["CAPEC-150"] and entries["CWE-552"]["refs"] == []
    assert entries["D3-CR"]["tactic"] == "Evict"  # inherited through its parent class
    assert entries["D3-CH"]["tactic"] == "Harden"
    assert entries["D3-ZZZ"]["catalog"] == "not-in-pinned-catalog" and entries["D3-ZZZ"]["name"] is None
    assert result["d3fend_tactics"] == ["Harden", "Evict"]
    assert result["sequence"] == [{"from": "T1595.003", "to": "T1552.001", "type": "precedes", "status": "observed",
                                   "via": "agents/investigation/dna/x/1/dna.yaml", "time": "2026-01-01T10:00:00.000Z"}]
    counters = {(pair["d3fend"], pair["attack"], pair["basis"]) for pair in result["counters"]}
    assert ("D3-CR", "T1552.001", "stix-relationship") in counters
    assert ("D3-CH", "T1552.001", "lifecycle-mitigates") in counters
    assert "path" not in json.dumps(result["catalogs"])


def test_mismatching_or_missing_catalogs_leave_names_unknown(tmp_path):
    repository, lock = catalogs(tmp_path, tamper=True)
    found = taxonomy.locate(repository, lock)
    assert found["attack"]["status"] == "hash-mismatch"
    entries = {entry["id"]: entry for entry in taxonomy.project(ITEMS, found)["entries"]}
    assert entries["T1552.001"]["catalog"] == "unavailable" and entries["T1552.001"]["name"] is None
    assert entries["T1552.001"]["tactics"] == []
    assert taxonomy.locate(tmp_path / "elsewhere", lock)["capec"]["status"] == "missing"
    assert {value["status"] for value in taxonomy.locate(None, None).values()} == {"not-pinned"}
