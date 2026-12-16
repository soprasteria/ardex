# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Offline review of one synthetic count/block rule in one observation window."""

from typing import Annotated, Literal, Self

from pydantic import Field, StrictInt, model_validator

from .models import Identifier
from .timestamps import StrictModel


Count = Annotated[StrictInt, Field(ge=0)]


class BusinessSample(StrictModel):
    source: Literal["producer-journal", "defender-probe"]
    evidence_ref: Identifier
    attempted: Count
    verified: Count
    failed: Count
    incorrect: Count
    unobserved: Count
    matched_by_rule: Count | None

    @model_validator(mode="after")
    def reconcile(self) -> Self:
        if self.attempted != self.verified + self.failed + self.incorrect + self.unobserved:
            raise ValueError("Every attempt needs exactly one outcome")
        if self.matched_by_rule is not None and self.matched_by_rule > self.attempted:
            raise ValueError("Matched transactions exceed attempts")
        return self

    def business_function(self) -> str:
        if self.source != "producer-journal":
            return "unknown"
        if self.failed or self.incorrect:
            return "disrupted"
        if not self.attempted or self.unobserved:
            return "unknown"
        return "preserved-within-window"


class VariantObservation(StrictModel):
    source: Literal["independent-validation", "defender-probe"]
    evidence_ref: Identifier
    rule_match: Literal["matched", "not-matched", "unknown"]
    path_effect: Literal["interrupted-by-rule", "continued", "unknown"]


class AntigenWindow(StrictModel):
    profile: Literal["ardex.synthetic-antigen-review/1"]
    control_revision_ref: Identifier
    window_ref: Identifier
    mode: Literal["count", "block"]
    discriminator_evidence_ref: Identifier | None
    business: BusinessSample | None
    # One entry per planned variant; null preserves a missing observation.
    variants: Annotated[dict[Identifier, VariantObservation | None], Field(max_length=100)]

    @model_validator(mode="after")
    def check_interruption(self) -> Self:
        for observation in self.variants.values():
            if observation and observation.path_effect == "interrupted-by-rule":
                if self.mode != "block" or observation.rule_match != "matched":
                    raise ValueError("Only a matching blocking rule can interrupt a path")
        return self

    def review(self) -> dict[str, object]:
        business = self.business
        function = business.business_function() if business else "unknown"
        reasons = []
        if self.discriminator_evidence_ref is None:
            reasons.append("no-evidenced-discriminator")
        if function != "preserved-within-window":
            reasons.append(f"producer-function-{function}")
        if business and business.source == "producer-journal":
            if business.matched_by_rule is None:
                reasons.append("producer-rule-overlap-unknown")
            elif business.matched_by_rule:
                reasons.append("rule-matches-legitimate-transactions")

        independent = [obs for obs in self.variants.values() if obs and obs.source == "independent-validation"]
        matched = sum(obs.rule_match == "matched" for obs in independent)
        interrupted = sum(obs.path_effect == "interrupted-by-rule" for obs in independent)
        planned = len(self.variants)
        if planned == 0 or matched != planned:
            reasons.append("variant-match-coverage-incomplete")

        if self.mode == "count":
            prevention = "not-preventive"
        elif any(obs.path_effect == "continued" for obs in independent):
            prevention = "failed"
        elif planned and interrupted == planned:
            prevention = "passed-within-scope"
        else:
            prevention = "inconclusive"
        if self.mode == "block" and prevention != "passed-within-scope":
            reasons.append(f"path-interruption-{prevention}")

        return {
            "status": "synthetic-only", "authority_verified": False,
            "control_revision_ref": self.control_revision_ref, "window_ref": self.window_ref,
            "discriminator_evidence_ref": self.discriminator_evidence_ref,
            "mode": self.mode, "business_function": function,
            "business_sample": business.model_dump() if business else None,
            "planned_variants": planned, "independently_matched": matched,
            "independently_interrupted": interrupted, "path_interruption": prevention,
            "review": "hold" if reasons else "eligible-for-independent-review",
            "hold_reasons": reasons,
        }
