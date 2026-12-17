# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import gzip
import json
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import pytest
import yaml

from ardex import campaign
from ardex.cli import main
from ardex.errors import OfflineError

NOW = datetime(2026, 1, 2, 3, 4, 5, tzinfo=timezone.utc)
MARKED = "TLP:AMBER"
READ_ONLY_GIT = {"rev-parse", "show", "ls-tree", "cat-file", "log", "merge-base"}
GIT_CALLS: list[list[str]] = []
_POPEN = subprocess.Popen


@pytest.fixture(autouse=True)
def no_runtime_network_or_processes(monkeypatch):
    """Module override: no network; only local `git` processes, each recorded for inspection."""
    import socket

    def denied(*args, **kwargs):
        raise AssertionError("campaign exporter attempted network dispatch")

    def git_only(args, *rest, **kwargs):
        assert isinstance(args, list) and args[0] == "git", "only local git processes are permitted"
        GIT_CALLS.append(args)
        return _POPEN(args, *rest, **kwargs)

    monkeypatch.setattr(socket, "socket", denied)
    monkeypatch.setattr(socket, "create_connection", denied)
    monkeypatch.setattr(subprocess, "Popen", git_only)
    GIT_CALLS.clear()


def exporter_subcommands() -> set[str]:
    commands = set()
    for args in GIT_CALLS:
        if "-c" in args and "core.fsmonitor=false" in args:
            commands.add(args[args.index("core.fsmonitor=false") + 1])
    return commands


def git(root: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-C", str(root), "-c", "user.name=Synthetic", "-c", "user.email=synthetic@example.invalid",
         "-c", "commit.gpgsign=false", *args], check=True, capture_output=True, text=True).stdout.strip()


def metadata(role: str, *, tlp: str = MARKED, pap: str = "PAP:CLEAR", campaign_id: str = "c901-01",
             mode: str = "training") -> dict:
    return {
        "schema_version": "ardex-data.metadata/1",
        "scope": {"campaign_id": campaign_id, "campaign_key": campaign_id, "mode": mode, "case_id": f"{campaign_id}-s1"},
        "producer": {"role": role, "instance_id": "00000000-0000-4000-8000-000000000001"},
        "handling": {"tlp": {"status": "known", "effective_label": tlp}, "pap": {"status": "known", "effective_label": pap}},
        "enrichment": {"attack": {"mapping_status": "unknown", "entries": [], "reason": "catalog-unavailable"}},
        "provenance": {"created_at": "2026-01-01T10:00:00Z"},
        "lifecycle": {"temporary": False, "confirmation": "unconfirmed"},
    }


def write(root: Path, relative: str, value) -> None:
    path = root / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(value, bytes):
        path.write_bytes(value)
    elif isinstance(value, str):
        path.write_text(value)
    elif relative.endswith(".json"):
        path.write_text(json.dumps(value))
    else:
        path.write_text(yaml.safe_dump(value, sort_keys=False))


STIX_INCIDENT = "incident--11111111-1111-4111-8111-111111111111"
STIX_PATTERN = "attack-pattern--22222222-2222-4222-8222-222222222222"
STIX_REL = "relationship--33333333-3333-4333-8333-333333333333"
STIX_COA = "course-of-action--44444444-4444-4444-8444-444444444444"
AMBER_REF = "marking-definition--55d920b0-5e8b-4f79-9ee9-91f868d9b421"


def stix(kind: str, ident: str, **extra) -> dict:
    return {"type": kind, "spec_version": "2.1", "id": ident, "created": "2026-01-01T09:00:00Z",
            "modified": "2026-01-01T09:00:00Z", "object_marking_refs": [AMBER_REF], **extra}


@pytest.fixture
def repo(tmp_path):
    return build_repo(tmp_path / "data-repo")


def build_repo(root: Path) -> Path:
    """Synthetic ardex-data repository: scaffold main, data branch c901-01, empty branch c902-01."""
    root.mkdir()
    git(root, "init", "-q", "-b", "main")
    write(root, "AGENTS.md", "# Synthetic policy\n")
    write(root, "ardex-data.json", {"schema_version": "ardex-data.policy/1", "status": "scaffold"})
    write(root, "agents/detection/activity/.gitkeep", "")
    git(root, "add", "-A")
    git(root, "commit", "-q", "-m", "scaffold")
    git(root, "branch", "c902-01")
    git(root, "checkout", "-q", "-b", "c901-01")

    activity = {
        "schema_version": "ardex-data.activity-event/1", "event_id": "e1", "occurred_at": "2026-01-01T10:00:00.000Z",
        "action": "produced", "summary": "Synthetic collection wave", "goal": "collect-evidence",
        "input_refs": [], "output_refs": ["evidence/manifests/c901-01/edge--a.yaml"], "blocker": None,
        "metadata": metadata("detection"),
    }
    # PyYAML anchors/aliases, as written by the real campaign tooling.
    activity_text = yaml.safe_dump(activity, sort_keys=False).replace(
        "output_refs:\n- evidence/manifests/c901-01/edge--a.yaml",
        "output_refs: &id001\n- evidence/manifests/c901-01/edge--a.yaml") + "aliases_ok: *id001\n"
    write(root, "agents/detection/activity/2026-01-01/20260101T100000000Z--e1.yaml", activity_text)
    write(root, "agents/detection/alerts/2026-01-01/20260101T110000000Z--a1.yaml", {
        "template_only": False, "record_type": "alert", "alert_id": "a1", "detection_key": "unsigned-intake",
        "cycle": "1", "severity": "high", "status": "firing", "fired_at": "2026-01-01T11:00:00.000Z",
        "subject": {"username": "synthetic-role"}, "evidence_manifest_refs": ["evidence/manifests/c901-01/edge--a.yaml"],
        "metadata": metadata("detection"),
    })
    write(root, "agents/detection/detections/unsigned-intake/detection.yaml", {
        "schema_version": "ardex-data.lifecycle-item/1", "item_key": "unsigned-intake", "item_kind": "detection",
        "name": "Unsigned intake", "status": "deployed", "updated_at": "2026-01-01T10:30:00Z",
        "mitigates": {"stix_refs": [STIX_INCIDENT], "dna_node_refs": []}, "metadata": metadata("detection"),
    })
    write(root, "agents/detection/detections/unsigned-intake/transitions/t1.yaml", {
        "record_type": "lifecycle-transition", "item_ref": "agents/detection/detections/unsigned-intake/detection.yaml",
        "from_status": "developed", "to_status": "deployed", "decided_at": "2026-01-01T10:30:00Z",
    })
    write(root, "agents/investigation/analysis/elements/incident/x/qualification--q1.yaml", {
        "schema_version": "ardex-data.qualification/1", "verdict": "suspicious", "subject_refs": [STIX_INCIDENT],
        "summary": "Synthetic suspicious submission", "decided_at": "2026-01-01T10:20Z", "metadata": metadata("investigation"),
    })
    write(root, "agents/investigation/analysis/elements/incident/x/qualification--red.yaml", {
        "schema_version": "ardex-data.qualification/1", "verdict": "compromised", "subject_refs": [STIX_INCIDENT],
        "decided_at": "2026-01-01T10:21:00Z", "metadata": metadata("investigation", tlp="TLP:RED"),
    })
    write(root, "agents/investigation/analysis/elements/incident/x/qualification--scope.yaml", {
        "schema_version": "ardex-data.qualification/1", "verdict": "legitimate", "subject_refs": [STIX_INCIDENT],
        "decided_at": "2026-01-01T10:22:00Z", "metadata": metadata("investigation", campaign_id="c999-01"),
    })
    write(root, "agents/investigation/analysis/evidence-review/broken.yaml", "key: [unclosed\n  - nope: : :\n")
    write(root, "agents/investigation/analysis/timeline/main--t.json",
          yaml.safe_dump({"record_type": "timeline", "events": [
              {"event_id": "ev1", "time_utc": "2026-01-01T09:30:00Z", "kind": "submission", "summary": "Synthetic submission",
               "attribution": "observed", "evidence_refs": []}], "metadata": metadata("investigation")}))
    bundle = {"type": "bundle", "id": "bundle--55555555-5555-4555-8555-555555555555", "objects": [
        stix("incident", STIX_INCIDENT, name="Synthetic incident"),
        stix("attack-pattern", STIX_PATTERN, name="Synthetic pattern"),
        stix("relationship", STIX_REL, relationship_type="related-to", source_ref=STIX_PATTERN, target_ref=STIX_INCIDENT),
    ]}
    bundle_path = "agents/investigation/stix-contributions/66666666-6666-4666-8666-666666666666.json"
    write(root, bundle_path, bundle)
    from hashlib import sha256
    write(root, bundle_path.replace(".json", ".companion.yaml"), {
        "schema_version": "ardex-data.artifact/1", "location": {"kind": "git", "path": bundle_path},
        "sha256": sha256((root / bundle_path).read_bytes()).hexdigest(), "metadata": metadata("investigation"),
    })
    write(root, "agents/response/antigens/a/r1/stix.json", {"type": "bundle", "id": "bundle--77777777-7777-4777-8777-777777777777",
                                                           "objects": [stix("course-of-action", STIX_COA, name="Synthetic COA")]})
    write(root, "evidence/manifests/c901-01/edge--a.yaml", {
        "record_type": "evidence-manifest", "original_name": "http://synthetic.invalid/api", "original_byte_length": 4,
        "collection": {"collection_time": "2026-01-01T09:59:00Z", "outcome": "http-success", "http_status": 200},
        "storage": {"original_object_ref": "evidence/raw/c901-01/edge/2026-01-01/edge--a.json",
                    "custody_receipt_ref": "evidence/custody/c901-01/edge--a.yaml"},
        "metadata": metadata("detection", tlp="TLP:CLEAR"),
    })
    write(root, "evidence/custody/c901-01/edge--a.yaml", {"receipt_ref": "x"})
    # Raw evidence must never be read: deliberately not UTF-8 and not parseable.
    write(root, "evidence/raw/c901-01/edge/2026-01-01/edge--a.json", b"\xff\xfe\x00raw")
    write(root, "work/detection/run.json", {"unmarked": True})
    write(root, "MISSION-REPORT.md", "# Synthetic report\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n")
    git(root, "add", "-A")
    git(root, "commit", "-q", "-m", "synthetic campaign records")
    git(root, "checkout", "-q", "main")
    return root


GREEN = campaign.TRAINING_TLP


def test_projection_applies_markings_scope_and_bounds(repo):
    projection = campaign.build_campaign(campaign.GitSource(repo), "c901-01", now=NOW)
    assert projection["schema_version"] == "ardex.campaign/1"
    assert projection["status"] == "data" and projection["authority_verified"] is False
    assert projection["campaign"]["key"] == "c901-01" and projection["campaign"]["ref"] == "refs/heads/c901-01"
    assert projection["policy"]["schema_version"] == "ardex-data.policy/1"
    assert projection["policy"]["branch_copy"] == "identical-to-policy-ref"
    kinds = projection["counts"]["projected"]
    assert kinds["activity"] == 1 and kinds["alert"] == 1 and kinds["detection"] == 1
    # Training mode policy: everything is TLP:GREEN, a missing PAP is PAP:CLEAR.
    assert kinds["qualification"] == 2 and kinds["timeline-event"] == 1 and kinds["evidence-manifest"] == 1
    assert kinds["transition"] == 1 and kinds["stix"] == 4
    reasons = {(entry["path"].split("#")[0], entry["reason"]) for entry in projection["withheld"]}
    assert {reason for _, reason in reasons} == {"scope-mismatch"}
    assert any(path.endswith("qualification--scope.yaml") for path, _ in reasons)
    assert all(item["handling"]["tlp"] == GREEN for item in projection["items"])
    by_path = {item["id"]: item for item in projection["items"]}
    red = by_path["agents/investigation/analysis/elements/incident/x/qualification--red.yaml"]
    assert red["handling"] == {"tlp": GREEN, "pap": "PAP:CLEAR"} and red["marking_basis"] == "training-mode-policy"
    assert red["recorded_handling"] == {"tlp": "TLP:RED", "pap": "PAP:CLEAR"}
    unmarked = by_path["agents/detection/detections/unsigned-intake/transitions/t1.yaml"]
    assert unmarked["handling"] == {"tlp": GREEN, "pap": "PAP:CLEAR"}
    assert unmarked["marking_basis"] == "training-mode-policy (record unmarked)"
    assert unmarked["recorded_handling"] == {"tlp": None, "pap": None}
    coa = by_path[STIX_COA]
    assert coa["handling"] == {"tlp": GREEN, "pap": "PAP:CLEAR"}
    assert coa["marking_basis"] == "stix-marking+training-mode-policy"
    assert coa["recorded_handling"] == {"tlp": "TLP:AMBER", "pap": None}
    assert projection["unreadable"] == [
        {"path": "agents/investigation/analysis/evidence-review/broken.yaml", "reason": "campaign-invalid-yaml"}]
    items = {item["id"]: item for item in projection["items"]}
    activity = next(item for item in projection["items"] if item["kind"] == "activity")
    assert activity["body"]["aliases_ok"] == ["evidence/manifests/c901-01/edge--a.yaml"]
    assert "metadata" not in activity["body"] and activity["handling"] == {"tlp": GREEN, "pap": "PAP:CLEAR"}
    assert activity["recorded_handling"] == {"tlp": MARKED, "pap": "PAP:CLEAR"}
    qualification = next(item for item in projection["items"] if item["kind"] == "qualification")
    assert qualification["time"] == "2026-01-01T10:20:00.000Z"
    manifest = next(item for item in projection["items"] if item["kind"] == "evidence-manifest")
    assert manifest["source_group"] == "edge" and manifest["custody_present"] is True
    assert items[STIX_REL]["refs"] == sorted([STIX_PATTERN, STIX_INCIDENT])
    # Unmarked documents inherit the most restrictive displayed marking, labelled as such.
    report = next(doc for doc in projection["documents"] if doc["path"] == "MISSION-REPORT.md")
    assert report["handling"] == {"tlp": GREEN, "pap": "PAP:CLEAR"}
    assert report["marking_basis"].startswith("inherited")
    assert projection["handling"] == {"tlp": GREEN, "pap": "PAP:CLEAR"}
    assert projection["inventory"]["raw_evidence_by_source"] == {"edge/2026-01-01": 1}
    assert len(projection["commits"]) == 1 and projection["commits"][0]["subject"] == "synthetic campaign records"
    serialized = json.dumps(projection)
    assert "raw" not in {item["kind"] for item in projection["items"]} and "\\u00ff" not in serialized
    # The exporter only used read-only Git plumbing: no checkout, fetch, commit or write.
    assert exporter_subcommands() and exporter_subcommands() <= READ_ONLY_GIT


def test_outside_training_markings_stay_strict(repo):
    """Learning mode keeps the original rules: no relabel, unknown markings and ceilings withhold."""
    git(repo, "checkout", "-q", "-b", "c904-01", "main")
    learning = {"campaign_id": "c904-01", "mode": "learning"}
    write(repo, "agents/detection/activity/2026-01-01/l1.yaml", {
        "schema_version": "ardex-data.activity-event/1", "occurred_at": "2026-01-01T10:00:00Z", "action": "produced",
        "summary": "learning record", "metadata": metadata("detection", **learning)})
    write(repo, "agents/investigation/analysis/elements/incident/x/qualification--red.yaml", {
        "schema_version": "ardex-data.qualification/1", "verdict": "suspicious", "subject_refs": [STIX_INCIDENT],
        "decided_at": "2026-01-01T10:21:00Z", "metadata": metadata("investigation", tlp="TLP:RED", **learning)})
    write(repo, "agents/detection/detections/d/transitions/t1.yaml", {
        "record_type": "lifecycle-transition", "to_status": "deployed", "decided_at": "2026-01-01T10:30:00Z"})
    write(repo, "agents/response/antigens/a/r1/stix.json", {"type": "bundle", "id": "bundle--77777777-7777-4777-8777-777777777777",
                                                           "objects": [stix("course-of-action", STIX_COA, name="COA")]})
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "learning records")
    git(repo, "checkout", "-q", "main")
    projection = campaign.build_campaign(campaign.GitSource(repo), "c904-01", now=NOW)
    reasons = {(entry["path"].split("#")[0], entry["reason"]) for entry in projection["withheld"]}
    assert ("agents/investigation/analysis/elements/incident/x/qualification--red.yaml", "tlp-above-display-ceiling") in reasons
    assert ("agents/detection/detections/d/transitions/t1.yaml", "markings-missing") in reasons
    assert ("agents/response/antigens/a/r1/stix.json", "stix-pap-unknown-no-companion") in reasons
    [activity] = projection["items"]
    assert activity["handling"] == {"tlp": MARKED, "pap": "PAP:CLEAR"} and "recorded_handling" not in activity
    assert activity["marking_basis"] == "record-metadata"


def test_empty_campaign_branch_is_explicit(repo):
    projection = campaign.build_campaign(campaign.GitSource(repo), "c902-01", now=NOW)
    assert projection["status"] == "empty"
    assert projection["items"] == [] and projection["documents"] == [] and projection["commits"] == []
    assert projection["handling"] is None
    assert projection["campaign"]["base_commit"] == projection["campaign"]["commit"]["sha"]


def test_operational_mode_and_invalid_inputs_are_refused(repo, tmp_path):
    git(repo, "checkout", "-q", "-b", "c903-01", "main")
    write(repo, "agents/detection/activity/2026-01-01/x.yaml", {
        "schema_version": "ardex-data.activity-event/1", "occurred_at": "2026-01-01T10:00:00Z", "action": "produced",
        "summary": "x", "metadata": metadata("detection", mode="operation", campaign_id="c903-01")})
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "operation-mode record")
    git(repo, "checkout", "-q", "main")
    source = campaign.GitSource(repo)
    with pytest.raises(OfflineError, match="campaign-mode-not-synthetic"):
        campaign.build_campaign(source, "c903-01", now=NOW)
    for branch in ("-c", "a..b", "x.lock", "../main"):
        with pytest.raises(OfflineError, match="campaign-invalid-branch"):
            source.resolve(branch)
    with pytest.raises(OfflineError, match="campaign-ref-not-found"):
        source.resolve("c999-99")
    adversary = tmp_path / "ARTEX" / "data"
    adversary.mkdir(parents=True)
    with pytest.raises(OfflineError, match="adversary-path-denied"):
        campaign.GitSource(adversary)
    with pytest.raises(OfflineError, match="campaign-repository-missing"):
        campaign.GitSource(repo / "agents")


def test_timestamps_are_normalized_or_left_unresolved():
    assert campaign.normalize_instant("2026-12-09T21:34Z") == "2026-12-09T21:34:00.000Z"
    assert campaign.normalize_instant("2026-12-09T14:15:01.487079+00:00") == "2026-12-09T14:15:01.487Z"
    assert campaign.normalize_instant("2026-12-10T01:24:53+01:00") == "2026-12-10T00:24:53.000Z"
    assert campaign.normalize_instant("2026-12-09T21:34:00") is None
    assert campaign.normalize_instant("Thu, 10 Dec 2026 00:32:30 GMT") is None


def test_alias_expansion_is_bounded():
    bomb = "a: &a [x, x, x, x, x, x, x, x, x, x]\n" + "".join(
        f"{chr(98 + i)}: &{chr(98 + i)} [*{chr(97 + i)}, *{chr(97 + i)}, *{chr(97 + i)}, *{chr(97 + i)}, *{chr(97 + i)}, *{chr(97 + i)}, *{chr(97 + i)}, *{chr(97 + i)}, *{chr(97 + i)}, *{chr(97 + i)}]\n"
        for i in range(8))
    with pytest.raises(OfflineError, match="campaign-record-too-complex"):
        campaign.parse_document(bomb.encode(), "bomb.yaml")


def test_publication_watch_and_cli(repo, tmp_path):
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text("<!doctype html>")
    sleeps = []

    def advance(_seconds):
        sleeps.append(_seconds)
        git(repo, "checkout", "-q", "c902-01")
        write(repo, "agents/detection/activity/2026-01-01/20260101T120000000Z--e9.yaml", {
            "schema_version": "ardex-data.activity-event/1", "occurred_at": "2026-01-01T12:00:00Z", "action": "updated",
            "summary": "new", "metadata": metadata("detection", campaign_id="c902-01")})
        git(repo, "add", "-A")
        git(repo, "commit", "-q", "-m", "new activity")
        git(repo, "checkout", "-q", "main")

    result = campaign.run(repo, ["c901-01", "c902-01"], watch=2, web=web, cycles=2, sleep=advance)
    assert sleeps == [2]
    assert result["campaigns"]["c902-01"]["status"] == "data" and result["campaigns"]["c902-01"]["items"] == 1
    published = web / "published"
    index = campaign.SCRIPT_PREFIX, campaign.SCRIPT_SUFFIX
    data = (published / "campaigns.js").read_bytes()
    assert data.startswith(index[0]) and data.endswith(index[1])
    value = json.loads(data[len(index[0]):-len(index[1])])
    assert value["schema_version"] == "ardex.campaign-index/1" and value["watch_interval_seconds"] == 2
    entries = {entry["branch"]: entry for entry in value["campaigns"]}
    assert entries["c901-01"]["file"] == "campaign-c901-01.js" and entries["c902-01"]["status"] == "data"
    assert (published / "campaign-c902-01.js").read_bytes().startswith(index[0])

    output = tmp_path / "exports"
    output.mkdir()
    with pytest.raises(OfflineError, match="dashboard-inside-checkout"):
        campaign.export_json(campaign.build_campaign(campaign.GitSource(repo), "c901-01"), repo / "agents")
    assert main(["campaign", "--data-repo", str(repo), "--branch", "c901-01", "--no-publish",
                 "--output-directory", str(output)]) == 0
    exported = json.loads((output / "ardex-campaign-c901-01.json").read_text())
    assert exported["campaign"]["branch"] == "c901-01"
    assert main(["campaign", "--data-repo", str(repo), "--branch", "c999-09", "--no-publish",
                 "--output-directory", str(output)]) == 1


def test_standalone_report_embeds_everything_under_a_hash_only_policy(repo, tmp_path):
    import base64
    import re
    from hashlib import sha256 as digest

    projection = campaign.build_campaign(campaign.GitSource(repo), "c901-01", now=NOW)
    projection["items"][0]["summary"] = "</script><script>alert(1)</script>"
    document = campaign.build_report(projection, now=NOW).decode("utf-8")
    assert document.startswith("<!doctype html>") and "<title>ARDEX report | c901-01</title>" in document
    # Every executable or style element is allowed only by its exact SHA-256 hash; nothing is loaded.
    csp = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', document).group(1)
    assert "default-src 'none'" in csp and "connect-src 'none'" in csp and "unsafe-inline" not in csp
    style = re.search(r"<style>(.*?)</style>", document, re.S).group(1)
    scripts = re.findall(r"<script>(.*?)</script>", document, re.S)
    assert len(scripts) == 1
    for body, directive in ((style, "style-src"), (scripts[0], "script-src")):
        expected = base64.b64encode(digest(body.encode()).digest()).decode()
        assert f"{directive} 'sha256-{expected}'" in csp
    assert not re.search(r'(?:src|href)="(?!data:|#)', document)
    assert '<nav class="interface-links"' not in document
    # Embedded data is inert: gzip-compressed JSON in base64 by default, so no '<' can close the element early.
    match = re.search(r'<script type="application/octet-stream" id="ardex-embedded-campaign" data-encoding="gzip\+base64">(.*?)</script>',
                      document, re.S)
    assert match and re.fullmatch(r"[A-Za-z0-9+/=]+", match.group(1))
    embedded = json.loads(gzip.decompress(base64.b64decode(match.group(1))).decode("utf-8"))
    assert embedded["schema_version"] == "ardex.campaign-report/1" and embedded["generated_at"] == "2026-01-02T03:04:05.000Z"
    assert embedded["projection"]["items"][0]["summary"].startswith("</script>")
    # Reproducible: the same projection and clock give the same bytes.
    assert campaign.build_report(projection, now=NOW).decode("utf-8") == document
    # --uncompressed keeps plain JSON with '<' escaped, and the same report content.
    plain = campaign.build_report(projection, now=NOW, compress=False).decode("utf-8")
    data = re.search(r'<script type="application/json" id="ardex-embedded-campaign">(.*?)</script>', plain, re.S).group(1)
    assert "<" not in data and json.loads(data) == embedded
    assert len(document) < len(plain)


def test_report_command_and_watch_write_reports_outside_checkouts(repo, tmp_path):
    reports = tmp_path / "reports"
    reports.mkdir()
    assert main(["report", "--data-repo", str(repo), "--branch", "c901-01", "--output-directory", str(reports)]) == 0
    assert (reports / "ardex-report-c901-01.html").stat().st_size > 10000
    with pytest.raises(OfflineError, match="dashboard-inside-checkout"):
        campaign.write_report(campaign.build_campaign(campaign.GitSource(repo), "c902-01"), repo / "agents")
    web = tmp_path / "web"
    shutil.copytree(campaign.WEB_DIRECTORY, web, ignore=shutil.ignore_patterns("published"))
    later = tmp_path / "later"
    later.mkdir()
    result = campaign.run(repo, ["c902-01"], web=web, report_directory=later, publish=False)
    assert result["campaigns"]["c902-01"]["report"] == str(later / "ardex-report-c902-01.html")
    assert "ardex.campaign-report/1" in (later / "ardex-report-c902-01.html").read_text()


def window_review_record(item_ref: str) -> dict:
    """A record following the proposed ardex-data contract, with the real `ardex review-antigen` result."""
    from ardex.antigen_review import AntigenWindow

    window = json.loads((Path(__file__).parents[1] / "examples/synthetic/overlapping-count-rule.json").read_text())
    result = AntigenWindow.model_validate(window).review()
    return {
        "template_only": False, "record_type": "antigen-window-review",
        "review_id": "5b7d2f6e-0c1a-4d7e-9a3b-2f8e6c4d1a90", "supersedes": None, "item_ref": item_ref,
        "window": window, "result": {key: result[key] for key in (
            "business_function", "planned_variants", "independently_matched", "independently_interrupted",
            "path_interruption", "review", "hold_reasons")},
        "reviewer": {"role": "detection", "tool": "ardex review-antigen", "ardex_revision": "0" * 40},
        "reviewed_at": "2026-01-01T11:30:00Z", "metadata": metadata("detection"),
    }


def test_window_reviews_are_projected_with_their_review_status(repo):
    git(repo, "checkout", "-q", "c901-01")
    item_ref = "agents/detection/detections/unsigned-intake/detection.yaml"
    write(repo, "agents/detection/detections/unsigned-intake/window-reviews/r1.yaml", window_review_record(item_ref))
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "window review")
    git(repo, "checkout", "-q", "main")
    projection = campaign.build_campaign(campaign.GitSource(repo), "c901-01", now=NOW)
    review = next(item for item in projection["items"] if item["kind"] == "window-review")
    assert review["status"] == "hold" and review["time"] == "2026-01-01T11:30:00.000Z"
    assert review["body"]["result"]["path_interruption"] == "not-preventive"
    assert "no-evidenced-discriminator" in review["body"]["result"]["hold_reasons"]
    assert item_ref in review["refs"] and review["handling"] == {"tlp": "TLP:GREEN", "pap": "PAP:CLEAR"}  # training data is TLP:GREEN
