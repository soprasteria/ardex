# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import json
from datetime import datetime, timezone
from pathlib import Path

import pytest

from ardex.cli import main
from ardex.dashboard import MAX_SNAPSHOT_BYTES, SNAPSHOT_NAME, build_snapshot, export_dashboard
from ardex.errors import OfflineError
from ardex.inputs import canonical_json
from ardex.models import Scenario
from ardex.replay import replay


def test_projection_preserves_outcomes_source_times_and_scope(records, scenario):
    now = datetime(2026, 12, 5, tzinfo=timezone.utc)
    snapshot = build_snapshot(records, scenario.context, now=now)
    assert snapshot["context"] == scenario.context.model_dump()
    assert snapshot["authority_verified"] is False
    assert snapshot["generated_at"] == "2026-12-05T00:00:00Z"
    assert snapshot["source_valid_until"] == "2026-01-01T00:11:00Z"
    assert [event["outcome"] for event in snapshot["events"]] == ["denied", "accepted", "unknown"]
    first, _, last = snapshot["events"]
    assert first["time"]["original"] == "2026-01-01T01:00:00+01:00"
    assert first["time"]["utc"] == "2026-01-01T00:00:00Z"
    assert last["time"]["original"] == "2026-01-01T00:00:20"
    assert last["time"]["status"] == "ambiguous"
    assert last["time"]["utc"] is None
    assert len(canonical_json(snapshot).encode()) < MAX_SNAPSHOT_BYTES
    assert build_snapshot(tuple(reversed(records)), scenario.context, now=now) == snapshot


def test_graph_endpoints_require_exact_source_and_claim_binding(records, scenario, fixture_path):
    source = (scenario, fixture_path.read_bytes())
    snapshot = build_snapshot(records, scenario.context, source=source)
    assert snapshot["schema_version"] == "ardex.dashboard/3"
    assert snapshot["events"][0]["access"] == {
        "principal_id": "synthetic-user-1", "resource_id": "synthetic-service-1",
    }
    assert snapshot["events"][2]["access"]["principal_id"] == "synthetic-user-2"
    assert all(event["access"] is None
               for event in build_snapshot(records, scenario.context)["events"])
    manifest, finding = records
    claims = list(finding.payload.claims)
    claims[0] = claims[0].model_copy(update={"statement": "Corrected synthetic observation."})
    corrected = finding.model_copy(update={
        "payload": finding.payload.model_copy(update={"claims": tuple(claims)})
    })
    changed = build_snapshot((manifest, corrected), scenario.context, source=source)
    assert changed["events"][0]["access"] is None
    assert changed["events"][1]["access"] is not None
    with pytest.raises(OfflineError, match="dashboard-source-mismatch"):
        build_snapshot(records, scenario.context, source=(scenario, source[1] + b"\n"))


@pytest.mark.parametrize("tlp,pap", [
    ("TLP:GREEN", "PAP:WHITE"),
    ("TLP:AMBER+STRICT", "PAP:AMBER"),
    ("TLP:RED", "PAP:RED"),
])
def test_replay_exports_data_markings_with_original_profiles_and_no_authority(scenario, tlp, pap):
    raw = scenario.model_dump(mode="json")
    raw.update(tlp=tlp, pap=pap)
    marked = Scenario.model_validate(raw)
    original = canonical_json(raw).encode()
    records = replay(marked, original)
    snapshot = build_snapshot(records, marked.context, source=(marked, original))
    assert snapshot["handling"] == {"tlp": tlp, "pap": pap}
    assert all(record["handling"] == snapshot["handling"] for record in snapshot["records"])
    assert snapshot["authority_verified"] is False and snapshot["classification"] == "public"
    for record in records:
        assert record.handling.tlp.original_label == record.handling.tlp.effective_label == tlp
        assert record.handling.tlp.profile_ref == "first-tlp-2.0"
        assert record.handling.pap.original_label == record.handling.pap.effective_label == pap
        assert record.handling.pap.profile_ref == "misp-pap-v3-6980dc6a84d2"


def test_mixed_record_markings_survive_projection_without_relabeling_source(records, scenario):
    manifest, finding = records
    marked = finding.model_copy(update={
        "handling": finding.handling.model_copy(update={
            "tlp": finding.handling.tlp.model_copy(update={
                "original_label": "TLP:AMBER+STRICT", "effective_label": "TLP:AMBER+STRICT",
            }),
            "pap": finding.handling.pap.model_copy(update={
                "original_label": "PAP:WHITE", "effective_label": "PAP:WHITE",
            }),
        }),
    })
    before = marked.model_dump(mode="json")
    snapshot = build_snapshot((manifest, marked), scenario.context)
    by_id = {record["record_id"]: record for record in snapshot["records"]}
    assert by_id[manifest.record_id]["handling"] == {"tlp": "TLP:CLEAR", "pap": "PAP:CLEAR"}
    assert by_id[finding.record_id]["handling"] == {"tlp": "TLP:AMBER+STRICT", "pap": "PAP:WHITE"}
    assert snapshot["handling"] == {"tlp": "TLP:AMBER+STRICT", "pap": "PAP:CLEAR"}
    assert marked.model_dump(mode="json") == before
    assert finding.handling.tlp.effective_label == "TLP:CLEAR"


def test_latest_findings_only_but_retain_evidence_revisions(records, scenario):
    manifest, finding = records
    next_revision = finding.model_copy(update={
        "record_id": "synthetic-finding-next",
        "revision": 2,
        "supersedes": finding.record_id,
    })
    snapshot = build_snapshot((manifest, finding, next_revision), scenario.context)
    assert len(snapshot["records"]) == 3
    assert len(snapshot["events"]) == 3
    assert {event["record_id"] for event in snapshot["events"]} == {"synthetic-finding-next"}


def test_export_is_atomic_and_does_not_modify_records(tmp_path, records, scenario, monkeypatch):
    import ardex.dashboard as dashboard

    destination = tmp_path / SNAPSHOT_NAME
    destination.write_text("prior-complete-snapshot")
    real_replace = dashboard.os.replace
    replaced = []

    def observe_replace(source, target):
        assert target.read_text() == "prior-complete-snapshot"
        document = json.loads(Path(source).read_text())
        assert len(document["events"]) == 3
        assert Path(source).parent == target.parent
        replaced.append(True)
        real_replace(source, target)

    monkeypatch.setattr(dashboard.os, "replace", observe_replace)
    count = export_dashboard(records, scenario.context, tmp_path)
    assert replaced == [True]
    assert count == destination.stat().st_size
    assert list(tmp_path.iterdir()) == [destination]
    assert records[1].revision == 1


def test_failed_replace_preserves_previous_snapshot_and_cleans_temporary(
    tmp_path, records, scenario, monkeypatch
):
    import ardex.dashboard as dashboard

    destination = tmp_path / SNAPSHOT_NAME
    destination.write_text("prior-complete-snapshot")

    def fail_replace(*args):
        raise OSError("synthetic replacement failure")

    monkeypatch.setattr(dashboard.os, "replace", fail_replace)
    with pytest.raises(OSError):
        export_dashboard(records, scenario.context, tmp_path)
    assert destination.read_text() == "prior-complete-snapshot"
    assert list(tmp_path.iterdir()) == [destination]


def test_snapshot_quota_denies_before_replacement(tmp_path, records, scenario, monkeypatch):
    import ardex.dashboard as dashboard

    destination = tmp_path / SNAPSHOT_NAME
    destination.write_text("prior-complete-snapshot")
    monkeypatch.setattr(dashboard, "MAX_SNAPSHOT_BYTES", 100)
    with pytest.raises(OfflineError, match="dashboard-snapshot-too-large"):
        export_dashboard(records, scenario.context, tmp_path)
    assert destination.read_text() == "prior-complete-snapshot"
    assert list(tmp_path.iterdir()) == [destination]


def test_scope_and_missing_evidence_are_denied(records, scenario):
    with pytest.raises(OfflineError, match="scope-binding-mismatch"):
        build_snapshot(records, scenario.context.model_copy(update={"customer_id": "synthetic-other"}))
    with pytest.raises(OfflineError, match="missing-record-dependency"):
        build_snapshot((records[1],), scenario.context)
    with pytest.raises(OfflineError, match="dashboard-duplicate-record"):
        build_snapshot((*records, records[0]), scenario.context)
    duplicate_revision = records[1].model_copy(update={"record_id": "synthetic-duplicate-revision"})
    with pytest.raises(OfflineError, match="dashboard-duplicate-revision"):
        build_snapshot((*records, duplicate_revision), scenario.context)
    with pytest.raises(OfflineError, match="dashboard-no-records"):
        build_snapshot((), scenario.context)


def test_unjoinable_claim_time_is_not_guessed(records, scenario):
    manifest, finding = records
    finding = finding.model_copy(update={
        "payload": finding.payload.model_copy(update={"timeline": (finding.payload.timeline[0],)})
    })
    with pytest.raises(OfflineError, match="dashboard-claim-time-unavailable"):
        build_snapshot((manifest, finding), scenario.context)


@pytest.mark.parametrize("change,code", [
    ({"source_refs": ("synthetic-access-review",) * 1001}, "dashboard-reference-limit"),
    ({
        "record_id": "synthetic-new-revision", "revision": 2**53,
        "supersedes": "synthetic-prior-revision",
    }, "dashboard-revision-out-of-range"),
])
def test_export_rejects_values_beyond_browser_limits(records, scenario, change, code):
    manifest = records[0].model_copy(update=change)
    # No finding references the changed identity in this projection.
    with pytest.raises(OfflineError, match=code):
        build_snapshot((manifest,), scenario.context)


@pytest.mark.parametrize("suffix", ["artex", "ARTEX. ", "artex/../display"])
def test_adversary_export_denied_before_metadata(tmp_path, records, scenario, monkeypatch, suffix):
    def denied(*args, **kwargs):
        raise AssertionError("adversary path inspected")

    monkeypatch.setattr(Path, "lstat", denied)
    monkeypatch.setattr(Path, "open", denied)
    with pytest.raises(OfflineError, match="adversary-path-denied"):
        export_dashboard(records, scenario.context, tmp_path / suffix)


def test_export_must_be_outside_checkout(tmp_path, records, scenario):
    (tmp_path / ".git").mkdir()
    with pytest.raises(OfflineError, match="dashboard-inside-checkout"):
        export_dashboard(records, scenario.context, tmp_path)
    assert not (tmp_path / SNAPSHOT_NAME).exists()


def test_export_rejects_alias_and_missing_directory(tmp_path, records, scenario):
    with pytest.raises(OfflineError, match="dashboard-directory-missing"):
        export_dashboard(records, scenario.context, tmp_path / "missing")
    alias = tmp_path / "alias"
    try:
        alias.symlink_to(tmp_path, target_is_directory=True)
    except (OSError, NotImplementedError):
        pytest.skip("symlink creation unavailable")
    with pytest.raises(OfflineError, match="path-alias-denied"):
        export_dashboard(records, scenario.context, alias)


def test_cli_export_requires_existing_store_and_reports_page(
    tmp_path, fixture_path, capsys
):
    database = tmp_path / "records.sqlite"
    projection = tmp_path / "projection"
    projection.mkdir()
    options = ["--scenario", str(fixture_path), "--database", str(database)]
    export = ["dashboard", *options, "--output-directory", str(projection)]
    assert main(export) == 2
    assert json.loads(capsys.readouterr().err)["error"] == "database-not-found"
    assert not database.exists()
    assert main(["replay", *options]) == 0
    capsys.readouterr()
    before = database.read_bytes()
    assert main(export) == 0
    result = json.loads(capsys.readouterr().out)
    assert result["snapshot"] == SNAPSHOT_NAME
    assert result["dashboard_url"].startswith("file:///")
    assert result["dashboard_url"].endswith("/web/index.html?profile=offline")
    assert result["authority_verified"] is False
    assert database.read_bytes() == before
    assert len(json.loads((projection / SNAPSHOT_NAME).read_text())["events"]) == 3
    assert json.loads((projection / SNAPSHOT_NAME).read_text())["events"][0]["access"] == {
        "principal_id": "synthetic-user-1", "resource_id": "synthetic-service-1",
    }
