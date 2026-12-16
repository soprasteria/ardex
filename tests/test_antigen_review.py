# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import json
from pathlib import Path

import pytest

from ardex.cli import main


EXAMPLE = Path(__file__).resolve().parents[1] / "examples/synthetic/overlapping-count-rule.json"


@pytest.fixture
def window():
    data = json.loads(EXAMPLE.read_text())
    data["business"]["matched_by_rule"] = 0
    data["discriminator_evidence_ref"] = "synthetic-reviewed-field-difference"
    del data["variants"]["synthetic-case-b"]
    return data


@pytest.fixture
def review(tmp_path, capsys):
    def run(data, expected_code):
        path = tmp_path / "window.json"
        path.write_text(json.dumps(data))
        assert main(["review-antigen", str(path)]) == expected_code
        output = capsys.readouterr()
        return json.loads(output.err if expected_code == 2 else output.out)

    return run


def test_healthy_count_mode_can_match_all_business_without_protecting_it(review):
    result = review(json.loads(EXAMPLE.read_text()), 1)
    assert result["business_function"] == "preserved-within-window"
    assert result["path_interruption"] == "not-preventive"
    assert result["review"] == "hold"
    assert set(result["hold_reasons"]) == {
        "no-evidenced-discriminator", "rule-matches-legitimate-transactions", "variant-match-coverage-incomplete",
    }
    assert (result["independently_matched"], result["planned_variants"]) == (1, 2)


@pytest.mark.parametrize("mode", ["count", "block"])
def test_qualified_review_never_grants_authority(window, review, mode):
    window["mode"] = mode
    if mode == "block":
        window["variants"]["synthetic-case-a"]["path_effect"] = "interrupted-by-rule"
    result = review(window, 0)
    assert result["authority_verified"] is False
    assert result["review"] == "eligible-for-independent-review"
    assert result["independently_interrupted"] == int(mode == "block")


@pytest.mark.parametrize("update", [None, {"source": "defender-probe"}, {"attempted": 0, "verified": 0},
                                    {"verified": 11, "unobserved": 1}])
def test_proxy_missing_empty_or_incomplete_producer_is_not_a_pass(window, review, update):
    window["mode"] = "block"
    window["variants"]["synthetic-case-a"]["path_effect"] = "interrupted-by-rule"
    window["business"] = None if update is None else {**window["business"], **update}
    result = review(window, 1)
    assert result["path_interruption"] == "passed-within-scope"
    assert result["business_function"] == "unknown"


@pytest.mark.parametrize("outcome", ["failed", "incorrect"])
def test_producer_harm_is_retained_even_when_rule_interrupts_path(window, review, outcome):
    window["mode"] = "block"
    window["business"].update(verified=11, **{outcome: 1})
    window["variants"]["synthetic-case-a"]["path_effect"] = "interrupted-by-rule"
    result = review(window, 1)
    assert result["path_interruption"] == "passed-within-scope"
    assert result["business_function"] == "disrupted"
    assert result["business_sample"][outcome] == 1


def test_unknown_overlap_and_missing_discriminator_hold_even_with_coverage(window, review):
    window["business"]["matched_by_rule"] = None
    window["discriminator_evidence_ref"] = None
    result = review(window, 1)
    assert set(result["hold_reasons"]) == {"producer-rule-overlap-unknown", "no-evidenced-discriminator"}


@pytest.mark.parametrize(("observation", "expected"), [
    ({"path_effect": "continued"}, "failed"), ({"path_effect": "unknown"}, "inconclusive"),
    ({"source": "defender-probe", "path_effect": "interrupted-by-rule"}, "inconclusive"),
    (None, "inconclusive"),
])
def test_match_is_not_proof_of_interruption(window, review, observation, expected):
    window["mode"] = "block"
    if observation is None:
        window["variants"].clear()
    else:
        window["variants"]["synthetic-case-a"].update(observation)
    result = review(window, 1)
    assert result["path_interruption"] == expected


@pytest.mark.parametrize("invalid", [{"verified": 11}, {"matched_by_rule": 13}, {"failed": -1}, {"failed": False}])
def test_invalid_counters_rejected(window, review, invalid):
    window["business"].update(invalid)
    assert review(window, 2)["error"] == "schema-validation-failed"


def test_count_mode_cannot_claim_credit_for_an_interruption(window, review):
    window["variants"]["synthetic-case-a"]["path_effect"] = "interrupted-by-rule"
    assert review(window, 2)["error"] == "schema-validation-failed"
