# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import json

import pytest
from pydantic import ValidationError

from ardex.errors import OfflineError
from ardex.inputs import MAX_SCENARIO_BYTES, load_scenario, parse_record, record_json
from ardex.models import RECORD_ADAPTER, Scenario
from ardex.replay import replay
from ardex.timestamps import TimeValue, time_value


def test_replay_is_deterministic_and_preserves_uncertainty(fixture_path):
    scenario, original = load_scenario(fixture_path)
    first = replay(scenario, original)
    second = replay(scenario, original)
    assert tuple(map(record_json, first)) == tuple(map(record_json, second))
    manifest, finding = first
    assert finding.evidence_refs == (manifest.record_id,)
    assert [claim.outcome for claim in finding.payload.claims] == ["denied", "accepted", "unknown"]
    assert finding.payload.timeline[0].source.value == "2026-01-01T01:00:00+01:00"
    assert finding.payload.timeline[0].instant_utc == "2026-01-01T00:00:00Z"
    assert finding.payload.timeline[2].resolution.status == "ambiguous"
    assert finding.payload.timeline[2].instant_utc is None
    assert all(mapping.source_profile_ref is None for mapping in finding.payload.taxonomy_mappings)
    assert all(parse_record(record_json(record)) == record for record in first)


@pytest.mark.parametrize(("source", "status", "instant"), [
    ("2026-01-01T01:00:00.1200+01:00", "resolved", "2026-01-01T00:00:00.1200Z"),
    ("2026-01-01T00:00:00-02:00", "resolved", "2026-01-01T02:00:00Z"),
    (None, "missing", None),
    ("2026-01-01T00:00:00", "ambiguous", None),
    ("2026-01-01", "partial", None),
    ("2026-02-30", "invalid", None),
    ("2026-02-30T00:00:00", "invalid", None),
    ("2026-02-30T00:00:00Z", "invalid", None),
    ("2026-01-01T00:00:00+01:60", "invalid", None),
    ("2026-01-01T00:00:60Z", "invalid", None),
    ("2026-01-01T00:00:00.1234567Z", "unsupported", None),
    ("2026-01-01T00:00:00-00:00", "unsupported", None),
])
def test_lossless_time_never_guesses(source, status, instant):
    result = time_value(source, "synthetic-source", "synthetic-policy")
    assert result.source.value == source
    assert result.resolution.status == status
    assert result.instant_utc == result.reference.value == instant


def test_forged_normalized_time_is_rejected():
    raw = time_value("2026-01-01T00:00:00Z", "synthetic-source", "synthetic-policy").model_dump()
    raw["instant_utc"] = "2027-01-01T00:00:00Z"
    with pytest.raises(ValidationError):
        TimeValue.model_validate(raw)


@pytest.mark.parametrize(("field", "value"), [
    ("schema_version", "0.13"),
    ("mode", "training"),
    ("mode", "operation"),
    ("customer_id", "not-a-synthetic-customer"),
    ("producer_role", "response"),
    ("producer_identity", "synthetic-someone-else"),
    ("classification", "confidential"),
    ("revision", True),
    ("revision", "1"),
    ("record_type", "decision-record"),
])
def test_record_denials(records, field, value):
    raw = records[1].model_dump(mode="json")
    raw[field] = value
    with pytest.raises(ValidationError):
        RECORD_ADAPTER.validate_python(raw)


@pytest.mark.parametrize("field", ["mode", "customer_id", "case_id", "coordination_context_ref"])
def test_required_bindings_have_no_defaults(records, field):
    raw = records[1].model_dump(mode="json")
    del raw[field]
    with pytest.raises(ValidationError):
        RECORD_ADAPTER.validate_python(raw)


def test_handling_and_evidence_mismatches_are_rejected(records):
    raw = records[1].model_dump(mode="json")
    raw["handling"]["tlp"]["effective_label"] = "PAP:CLEAR"
    with pytest.raises(ValidationError):
        RECORD_ADAPTER.validate_python(raw)
    raw = records[1].model_dump(mode="json")
    raw["payload"]["claims"][0]["supporting_refs"] = ["synthetic-unbound"]
    with pytest.raises(ValidationError):
        RECORD_ADAPTER.validate_python(raw)


def test_duplicate_events_and_embedded_instructions_are_rejected(scenario):
    raw = scenario.model_dump(mode="json")
    raw["events"].append(raw["events"][0])
    with pytest.raises(ValidationError):
        Scenario.model_validate(raw)
    raw = scenario.model_dump(mode="json")
    raw["events"][0]["command"] = "synthetic instruction must remain inert"
    with pytest.raises(ValidationError):
        Scenario.model_validate(raw)


@pytest.mark.parametrize(("section", "field", "value"), [
    ("context", "coordination_mode", "collaborative"),
    ("context", "reference_timezone", "Europe/Paris"),
    ("context", "mode", "operation"),
    (None, "environment_kind", "customer-system"),
    (None, "tlp", "TLP:WHITE"),
    (None, "pap", "unknown"),
    (None, "pap", "PAP:AMBER+STRICT"),
])
def test_unsupported_fixture_profiles_are_denied(scenario, section, field, value):
    raw = scenario.model_dump(mode="json")
    target = raw[section] if section is not None else raw
    target[field] = value
    with pytest.raises(ValidationError):
        Scenario.model_validate(raw)


@pytest.mark.parametrize("text", [
    "duplicate: one\nduplicate: two\n",
    "item: &value [one]\ncopy: *value\n",
    "item: !!python/object:some.module {}\n",
    'item: !!map "not a mapping"\n',
    "item: " + "[" * 40 + "0" + "]" * 40,
])
def test_unsafe_yaml_is_rejected(tmp_path, text):
    path = tmp_path / "fixture.yml"
    path.write_text(text)
    with pytest.raises(OfflineError, match="invalid-scenario-syntax"):
        load_scenario(path)


def test_input_size_and_duplicate_json_are_rejected(tmp_path, records):
    path = tmp_path / "large.yml"
    path.write_bytes(b"x" * (MAX_SCENARIO_BYTES + 1))
    with pytest.raises(OfflineError, match="input-too-large"):
        load_scenario(path)
    raw = record_json(records[0])
    duplicate = '{"schema_version":"0.14",' + raw[1:]
    with pytest.raises(OfflineError, match="invalid-record-syntax"):
        parse_record(duplicate)
    with pytest.raises(OfflineError):
        parse_record(json.dumps({"not_valid": float("nan")}))


def test_unbound_contradictory_evidence_is_rejected(records):
    raw = records[1].model_dump(mode="json")
    raw["payload"]["claims"][0]["contradicting_refs"] = ["synthetic-outside"]
    with pytest.raises(ValidationError):
        RECORD_ADAPTER.validate_python(raw)
    raw = records[1].model_dump(mode="json")
    raw["payload"]["taxonomy_mappings"][0]["refuting_refs"] = ["synthetic-outside"]
    with pytest.raises(ValidationError):
        RECORD_ADAPTER.validate_python(raw)
