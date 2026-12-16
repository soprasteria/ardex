# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
from hashlib import sha256
from uuid import NAMESPACE_URL, uuid5

from .inputs import canonical_json
from .models import (
    Claim,
    CustodyEvent,
    EvidencePayload,
    EvidenceRecord,
    FindingPayload,
    FindingRecord,
    Handling,
    Marking,
    Scenario,
    SourceContext,
    UnknownMapping,
)
from .timestamps import time_value


def synthetic_id(scenario: Scenario, kind: str) -> str:
    identity = canonical_json(
        {
            "context": scenario.context.model_dump(mode="json"),
            "scenario_id": scenario.scenario_id,
            "kind": kind,
        }
    )
    return f"synthetic-{uuid5(NAMESPACE_URL, identity)}"


def replay(scenario: Scenario, original_bytes: bytes) -> tuple[EvidenceRecord, FindingRecord]:
    context = scenario.context
    created = time_value(scenario.generated_at, "synthetic-clock", context.time_policy_ref)
    expiry = time_value(scenario.valid_until, "synthetic-clock", context.time_policy_ref)
    times = tuple(
        time_value(event.timestamp, event.event_id, context.time_policy_ref)
        for event in scenario.events
    )
    marking_common = {
        "status": "known",
        "assigning_authority": scenario.source_authority,
        "source_ref": scenario.scenario_id,
        "audience": ("public-synthetic",),
        "permitted_processing": ("local-synthetic-engineering",),
        "permission_refs": (scenario.source_permission_ref,),
    }
    handling = Handling(
        tlp=Marking(
            **marking_common,
            original_label=scenario.tlp,
            effective_label=scenario.tlp,
            source_version="2.0",
            profile_ref="first-tlp-2.0",
        ),
        pap=Marking(
            **marking_common,
            original_label=scenario.pap,
            effective_label=scenario.pap,
            source_version="3",
            profile_ref="misp-pap-v3-6980dc6a84d2",
        ),
        source_use_restrictions=("Synthetic engineering only; no live authority.",),
        permitted_processing=("local-synthetic-engineering",),
        permitted_recipients=("public-synthetic",),
        retention_ref=scenario.retention_ref,
        legal_hold_ref=None,
    )
    origin = SourceContext(
        environment_kind="synthetic", deception_plan_ref=None, content_origin="defender-authored"
    )
    common = {
        **context.model_dump(exclude={"coordination_mode", "reference_timezone"}),
        "schema_version": "0.14",
        "revision": 1,
        "supersedes": None,
        "created_at": created,
        "valid_until": expiry,
        "classification": "public",
        "handling": handling,
        "source_refs": (scenario.scenario_id,),
    }
    manifest = EvidenceRecord(
        **common,
        record_type="evidence-manifest",
        record_id=synthetic_id(scenario, "manifest:1"),
        object_id=synthetic_id(scenario, "manifest"),
        producer_role="evidence-service",
        producer_identity="synthetic-evidence-service",
        evidence_refs=(),
        derived_from=(),
        payload=EvidencePayload(
            original_source=scenario.scenario_id,
            collection_authority_ref=scenario.source_permission_ref,
            collection_method="synthetic-fixture-read",
            collection_operator="synthetic-evidence-service",
            event_times=times,
            collection_time=created,
            original_digest=sha256(original_bytes).hexdigest(),
            digest_algorithm="sha256",
            custody_events=(
                CustodyEvent(
                    actor_ref="synthetic-evidence-service",
                    action="read-public-synthetic-fixture",
                    timestamp=created,
                ),
            ),
            transformations=("Parsed the synthetic YAML fixture; source timestamps retained.",),
            classification="public",
            store_ref=scenario.scenario_id,
            source_context=origin,
        ),
    )
    claims = []
    mappings = []
    for event, event_time in zip(scenario.events, times, strict=True):
        claims.append(
            Claim(
                claim_id=event.event_id,
                statement=(
                    f"Synthetic fixture reports {event.outcome} access for "
                    f"{event.principal_id} to {event.resource_id}."
                ),
                status="reported",
                outcome=event.outcome,
                supporting_refs=(manifest.record_id,),
                contradicting_refs=(),
                confidence="unknown",
                confidence_basis="Fabricated input is not independent evidence of an intrusion.",
                alternatives=("The represented activity could be legitimate administration.",),
                coverage_limits="Only the listed fabricated events; no real telemetry.",
                revision_trigger="New independently checked evidence or corrected source.",
            )
        )
        for taxonomy in ("attack", "capec"):
            mappings.append(
                UnknownMapping(
                    mapping_id=synthetic_id(scenario, f"{event.event_id}:{taxonomy}"),
                    subject_claim_id=event.event_id,
                    taxonomy=taxonomy,
                    domain="unknown",
                    source_profile_ref=None,
                    mapping_status="unknown",
                    entries=(),
                    rationale="No pinned catalog or sufficient behavioral context was supplied.",
                    supporting_refs=(manifest.record_id,),
                    refuting_refs=(),
                    mapping_confidence="unknown",
                    unknown_reasons=("catalog-unavailable", "insufficient-evidence"),
                    candidates=(),
                    assessor="synthetic-investigation",
                    review_ref=None,
                    as_of=created,
                    evidence_through=event_time,
                    source_valid_until=None,
                    review_due_at=expiry,
                    valid_until=expiry,
                    update_deadline=expiry,
                    reporting_policy_ref="synthetic-reporting-policy-1",
                    prior_mapping_ref=None,
                    change_reason="Initial synthetic assessment.",
                    invalidation_triggers=("Source or catalog change; review deadline reached.",),
                    gap_owner="investigation",
                    next_action="Review permitted context and pinned catalogs before mapping.",
                    escalation_deadline=expiry,
                )
            )
    finding = FindingRecord(
        **common,
        record_type="finding",
        record_id=synthetic_id(scenario, "finding:1"),
        object_id=synthetic_id(scenario, "finding"),
        producer_role="investigation",
        producer_identity="synthetic-investigation",
        evidence_refs=(manifest.record_id,),
        derived_from=(manifest.record_id,),
        payload=FindingPayload(
            investigative_question="What access outcomes are reported, and what remains unproven?",
            claims=tuple(claims),
            supporting_evidence=(manifest.record_id,),
            contradicting_evidence=(),
            timeline=times,
            entity_refs=tuple(sorted({value for event in scenario.events for value in (
                event.principal_id, event.resource_id
            )})),
            relationship_refs=(),
            competing_hypotheses=(
                "Legitimate administration and unauthorized activity cannot be distinguished.",
            ),
            clock_uncertainty="unknown",
            affected_scope=tuple(sorted({event.resource_id for event in scenario.events})),
            confidence="unknown",
            unresolved_questions=(
                "Real compromise, ARTEX attribution, impact and defensive effect are unestablished.",
                "Unresolved source times cannot establish chronology.",
            ),
            source_context=origin,
            taxonomy_mappings=tuple(mappings),
        ),
    )
    return manifest, finding
