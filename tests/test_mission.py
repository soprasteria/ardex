# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import json
import shutil
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path

import pytest
import yaml

from ardex.cli import main
from ardex.errors import OfflineError
from ardex.mission import MISSION_NAME, build_mission, export_mission

FIXTURE = Path(__file__).parents[1] / "examples" / "synthetic" / "mission"
NOW = datetime(2025, 3, 4, tzinfo=timezone.utc)
COMPANIONS = Path("agents/threat-intelligence/stix/companions")
OBJECTS = Path("agents/threat-intelligence/stix/objects")


@pytest.fixture
def data(tmp_path):
    root = tmp_path / "data"
    shutil.copytree(FIXTURE, root)
    return root


def companion(root, kind):
    return sorted((root / COMPANIONS / kind).glob("*.yaml"))[0]


def edit_yaml(path, change):
    value = yaml.safe_load(path.read_text())
    change(value)
    path.write_text(yaml.safe_dump(value, sort_keys=False))


def first_record(root):
    return sorted((root / "agents" / "detection" / "activity").rglob("*.yaml"))[0]


def rejected(root, code):
    with pytest.raises(OfflineError) as caught:
        build_mission(root, now=NOW)
    assert str(caught.value) == code


def test_export_writes_synthetic_projection(data, tmp_path):
    output = tmp_path / "display"
    output.mkdir()
    size = export_mission(data, output)
    mission = json.loads((output / MISSION_NAME).read_text())
    assert size == (output / MISSION_NAME).stat().st_size
    assert mission["schema_version"] == "ardex.mission/1"
    assert mission["environment_kind"] == "synthetic"
    assert mission["authority_verified"] is False
    assert mission["context"]["mode"] in {"learning", "training"}
    assert mission["integrity"]["dangling_refs"] == []
    assert mission["source"]["file_count"] == len(mission["source"]["files"])
    assert all(item["handling"]["tlp"] and item["handling"]["pap"] for item in mission["stix"] + mission["records"])
    curated = [item for item in mission["stix"] if item["curated"]]
    assert curated and any(not item["curated"] for item in mission["stix"])
    assert {record["kind"] for record in mission["records"]} >= {
        "activity", "qualification", "dna", "lifecycle", "victim-infrastructure"}
    assert build_mission(data, now=NOW) == build_mission(data, now=NOW)


def test_adversary_path_is_denied(tmp_path):
    root = tmp_path / "ARTEX" / "data"
    shutil.copytree(FIXTURE, root)
    rejected(root, "adversary-path-denied")


def test_missing_or_unknown_markings_are_rejected(data):
    record = first_record(data)
    original = record.read_text()
    edit_yaml(record, lambda value: value["metadata"]["handling"].pop("pap"))
    rejected(data, "data-markings-required")
    record.write_text(original)
    edit_yaml(record, lambda value: value["metadata"]["handling"]["tlp"].update(status="unknown"))
    rejected(data, "data-markings-required")
    record.write_text(original)
    edit_yaml(record, lambda value: value["metadata"]["handling"]["tlp"].update(effective_label="TLP:WHITE"))
    rejected(data, "unsupported-data-marking")


def test_companion_digest_must_match_curated_object(data):
    path = companion(data, "attack-pattern")
    stix = data / OBJECTS / "attack-pattern" / path.name.replace(".yaml", ".json")
    stix.write_bytes(stix.read_bytes() + b"\n")
    rejected(data, "mission-companion-digest-mismatch")


def test_scope_must_be_identical_and_synthetic(data):
    record = first_record(data)
    original = record.read_text()
    edit_yaml(record, lambda value: value["metadata"]["scope"].update(attack_key="other-attack"))
    rejected(data, "scope-binding-mismatch")
    record.write_text(original)
    for path in data.rglob("*.yaml"):
        value = yaml.safe_load(path.read_text())
        scope = value.get("metadata", {}).get("scope") if isinstance(value, dict) else None
        if isinstance(scope, dict):
            scope["mode"] = "operation"
            path.write_text(yaml.safe_dump(value, sort_keys=False))
    rejected(data, "mission-mode-not-synthetic")


def test_dangling_references_are_reported(data):
    path = companion(data, "attack-pattern")
    stix = data / OBJECTS / "attack-pattern" / path.name.replace(".yaml", ".json")
    bundle = json.loads(stix.read_text())
    missing = "identity--00000000-0000-4000-8000-00000000dead"
    bundle["objects"][0]["created_by_ref"] = missing
    stix.write_text(json.dumps(bundle, indent=2))
    edit_yaml(path, lambda value: value.update(sha256=sha256(stix.read_bytes()).hexdigest()))
    mission = build_mission(data, now=NOW)
    assert {"from": bundle["objects"][0]["id"], "ref": missing} in mission["integrity"]["dangling_refs"]


def test_cli_reports_mission_page_and_refuses_unsafe_outputs(data, tmp_path, capsys):
    output = tmp_path / "display"
    output.mkdir()
    assert main(["mission", "--data-root", str(data), "--output-directory", str(output)]) == 0
    result = json.loads(capsys.readouterr().out)
    assert result["status"] == "synthetic-only"
    assert result["snapshot"] == MISSION_NAME
    assert result["authority_verified"] is False
    assert result["dashboard_url"].startswith("file://")
    assert result["dashboard_url"].endswith("/web/mission.html")
    inside = data / "out"
    inside.mkdir()
    assert main(["mission", "--data-root", str(data), "--output-directory", str(inside)]) == 2
    assert json.loads(capsys.readouterr().err)["error"] == "mission-output-inside-data"
    checkout = tmp_path / "checkout"
    (checkout / ".git").mkdir(parents=True)
    (checkout / "display").mkdir()
    assert main(["mission", "--data-root", str(data), "--output-directory", str(checkout / "display")]) == 2
    assert json.loads(capsys.readouterr().err)["error"] == "dashboard-inside-checkout"
    assert not (checkout / "display" / MISSION_NAME).exists()


def test_yaml_anchors_and_aliases_written_by_campaign_tooling_are_read(data):
    record = first_record(data)
    original = build_mission(data, now=NOW)
    value = yaml.safe_load(record.read_text())
    # A shared object is written by PyYAML as an anchor (&id001) and an alias (*id001), as the campaign tooling does.
    value["aliases_ok"] = value["metadata"]["scope"]
    record.write_text(yaml.safe_dump(value, sort_keys=False))
    assert "*id001" in record.read_text()
    mission = build_mission(data, now=NOW)
    path = record.relative_to(data).as_posix()
    entry = next(item for item in mission["records"] if item["path"] == path)
    assert entry["record"]["aliases_ok"] == value["metadata"]["scope"]
    assert len(mission["records"]) == len(original["records"])


def test_alias_expansion_is_bounded(data):
    record = first_record(data)
    bomb = "a: &a [x, x, x, x, x, x, x, x, x, x]\n" + "".join(
        f"{chr(98 + i)}: &{chr(98 + i)} [{', '.join(['*' + chr(97 + i)] * 10)}]\n" for i in range(6))
    record.write_text(bomb + yaml.safe_dump({"metadata": yaml.safe_load(record.read_text())["metadata"]}))
    rejected(data, "mission-record-too-complex")
