# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
from collections.abc import Iterator
from typing import Annotated, Literal, Self

from pydantic import Field, StrictInt, StrictStr, StringConstraints, TypeAdapter, model_validator

from .markings import PAP_LABELS, TLP_LABELS, PAPLabel, TLPLabel
from .timestamps import StrictModel, TimeValue, resolved_instant, time_value

Identifier = Annotated[
    StrictStr, StringConstraints(pattern=r"^synthetic-[a-z0-9:-]{1,100}$")
]
Text = Annotated[StrictStr, StringConstraints(min_length=1, max_length=2000)]
Digest = Annotated[StrictStr, StringConstraints(pattern=r"^[0-9a-f]{64}$")]
Outcome = Literal["accepted", "denied", "unknown"]


class Bindings(StrictModel):
    campaign_id: Identifier
    time_policy_ref: Identifier
    customer_id: Identifier
    case_id: Identifier
    mode: Literal["learning"]
    scope_ref: Identifier
    interaction_policy_ref: Identifier
    handling_policy_ref: Identifier
    coordination_context_ref: Identifier
    producer_instance_id: Identifier


class FixtureContext(Bindings):
    coordination_mode: Literal["standalone"]
    reference_timezone: Literal["UTC"]


class AccessEvent(StrictModel):
    event_id: Identifier
    timestamp: Annotated[StrictStr, StringConstraints(max_length=100)] | None
    principal_id: Identifier
    resource_id: Identifier
    outcome: Outcome


class Scenario(StrictModel):
    profile: Literal["ardex.synthetic-replay/1"]
    environment_kind: Literal["synthetic"]
    classification: Literal["public"]
    scenario_id: Identifier
    context: FixtureContext
    generated_at: Text
    valid_until: Text
    source_authority: Identifier
    source_permission_ref: Identifier
    retention_ref: Identifier
    tlp: TLPLabel
    pap: PAPLabel
    events: Annotated[tuple[AccessEvent, ...], Field(min_length=1, max_length=100)]

    @model_validator(mode="after")
    def check_fixture(self) -> Self:
        start = time_value(self.generated_at, "synthetic-clock", self.context.time_policy_ref)
        end = time_value(self.valid_until, "synthetic-clock", self.context.time_policy_ref)
        if not self.generated_at.endswith("Z") or not self.valid_until.endswith("Z"):
            raise ValueError("fixture clock values must explicitly use UTC")
        if resolved_instant(end) <= resolved_instant(start):
            raise ValueError("fixture validity must end after creation")
        if len({event.event_id for event in self.events}) != len(self.events):
            raise ValueError("duplicate source event identity")
        return self


class Marking(StrictModel):
    status: Literal["known"]
    original_label: TLPLabel | PAPLabel
    source_version: Literal["2.0", "3"]
    assigning_authority: Identifier
    source_ref: Identifier
    profile_ref: Literal["first-tlp-2.0", "misp-pap-v3-6980dc6a84d2"]
    effective_label: TLPLabel | PAPLabel
    audience: tuple[Literal["public-synthetic"], ...]
    permitted_processing: tuple[Literal["local-synthetic-engineering"], ...]
    permission_refs: Annotated[tuple[Identifier, ...], Field(min_length=1)]

    @model_validator(mode="after")
    def check_profile(self) -> Self:
        expected = (
            ("2.0", "first-tlp-2.0")
            if self.original_label in TLP_LABELS
            else ("3", "misp-pap-v3-6980dc6a84d2")
        )
        if (
            (self.source_version, self.profile_ref) != expected
            or self.effective_label != self.original_label
            or self.audience != ("public-synthetic",)
            or self.permitted_processing != ("local-synthetic-engineering",)
        ):
            raise ValueError("inconsistent synthetic handling profile")
        return self


class Handling(StrictModel):
    tlp: Marking
    pap: Marking
    source_use_restrictions: tuple[Text, ...]
    permitted_processing: tuple[Literal["local-synthetic-engineering"], ...]
    permitted_recipients: tuple[Literal["public-synthetic"], ...]
    retention_ref: Identifier
    legal_hold_ref: Identifier | None

    @model_validator(mode="after")
    def check_protocols(self) -> Self:
        if (
            self.tlp.original_label not in TLP_LABELS
            or self.pap.original_label not in PAP_LABELS
            or self.permitted_processing != ("local-synthetic-engineering",)
            or self.permitted_recipients != ("public-synthetic",)
        ):
            raise ValueError("unsupported disclosure or processing profile")
        return self


class SourceContext(StrictModel):
    environment_kind: Literal["synthetic"]
    deception_plan_ref: None
    content_origin: Literal["defender-authored"]


class CustodyEvent(StrictModel):
    actor_ref: Literal["synthetic-evidence-service"]
    action: Literal["read-public-synthetic-fixture"]
    timestamp: TimeValue


class EvidencePayload(StrictModel):
    original_source: Identifier
    collection_authority_ref: Identifier
    collection_method: Literal["synthetic-fixture-read"]
    collection_operator: Literal["synthetic-evidence-service"]
    event_times: Annotated[tuple[TimeValue, ...], Field(min_length=1)]
    collection_time: TimeValue
    original_digest: Digest
    digest_algorithm: Literal["sha256"]
    custody_events: Annotated[tuple[CustodyEvent, ...], Field(min_length=1)]
    transformations: tuple[Text, ...]
    classification: Literal["public"]
    store_ref: Identifier
    source_context: SourceContext


class Claim(StrictModel):
    claim_id: Identifier
    statement: Text
    status: Literal["reported"]
    outcome: Outcome
    supporting_refs: Annotated[tuple[Identifier, ...], Field(min_length=1)]
    contradicting_refs: tuple[Identifier, ...]
    confidence: Literal["unknown"]
    confidence_basis: Text
    alternatives: Annotated[tuple[Text, ...], Field(min_length=1)]
    coverage_limits: Text
    revision_trigger: Text


class UnknownMapping(StrictModel):
    mapping_id: Identifier
    subject_claim_id: Identifier
    taxonomy: Literal["attack", "capec"]
    domain: Literal["unknown"]
    source_profile_ref: None
    mapping_status: Literal["unknown"]
    entries: tuple[()]
    rationale: Text
    supporting_refs: Annotated[tuple[Identifier, ...], Field(min_length=1)]
    refuting_refs: tuple[Identifier, ...]
    mapping_confidence: Literal["unknown"]
    unknown_reasons: Annotated[
        tuple[Literal["catalog-unavailable", "insufficient-evidence"], ...],
        Field(min_length=1),
    ]
    candidates: tuple[()]
    assessor: Literal["synthetic-investigation"]
    review_ref: None
    as_of: TimeValue
    evidence_through: TimeValue
    source_valid_until: None
    review_due_at: TimeValue
    valid_until: TimeValue
    update_deadline: TimeValue
    reporting_policy_ref: Identifier
    prior_mapping_ref: None
    change_reason: Text
    invalidation_triggers: tuple[Text, ...]
    gap_owner: Literal["investigation"]
    next_action: Text
    escalation_deadline: TimeValue


class FindingPayload(StrictModel):
    investigative_question: Text
    claims: Annotated[tuple[Claim, ...], Field(min_length=1, max_length=100)]
    supporting_evidence: Annotated[tuple[Identifier, ...], Field(min_length=1)]
    contradicting_evidence: tuple[Identifier, ...]
    timeline: Annotated[tuple[TimeValue, ...], Field(min_length=1)]
    entity_refs: Annotated[tuple[Identifier, ...], Field(min_length=1)]
    relationship_refs: tuple[()]
    competing_hypotheses: Annotated[tuple[Text, ...], Field(min_length=1)]
    clock_uncertainty: Literal["unknown"]
    affected_scope: Annotated[tuple[Identifier, ...], Field(min_length=1)]
    confidence: Literal["unknown"]
    unresolved_questions: Annotated[tuple[Text, ...], Field(min_length=1)]
    source_context: SourceContext
    taxonomy_mappings: Annotated[tuple[UnknownMapping, ...], Field(min_length=2, max_length=200)]

    @model_validator(mode="after")
    def check_claim_mappings(self) -> Self:
        claims = {claim.claim_id for claim in self.claims}
        pairs = {(mapping.subject_claim_id, mapping.taxonomy) for mapping in self.taxonomy_mappings}
        if (
            len(claims) != len(self.claims)
            or pairs != {(claim, taxonomy) for claim in claims for taxonomy in ("attack", "capec")}
            or len(pairs) != len(self.taxonomy_mappings)
            or len({mapping.mapping_id for mapping in self.taxonomy_mappings}) != len(pairs)
        ):
            raise ValueError("each distinct claim needs independent taxonomy assessments")
        return self


def contained_times(value: object) -> Iterator[TimeValue]:
    if isinstance(value, TimeValue):
        yield value
    elif isinstance(value, StrictModel):
        for name in type(value).model_fields:
            yield from contained_times(getattr(value, name))
    elif isinstance(value, tuple):
        for item in value:
            yield from contained_times(item)


class RecordBase(Bindings):
    schema_version: Literal["0.14"]
    record_id: Identifier
    object_id: Identifier
    revision: Annotated[StrictInt, Field(ge=1)]
    supersedes: Identifier | None
    producer_identity: Identifier
    created_at: TimeValue
    valid_until: TimeValue
    classification: Literal["public"]
    handling: Handling
    source_refs: Annotated[tuple[Identifier, ...], Field(min_length=1)]
    evidence_refs: tuple[Identifier, ...]
    derived_from: tuple[Identifier, ...]

    @model_validator(mode="after")
    def check_envelope(self) -> Self:
        if (self.revision == 1) != (self.supersedes is None):
            raise ValueError("revision and predecessor disagree")
        if self.record_id == self.supersedes:
            raise ValueError("a record cannot supersede itself")
        if resolved_instant(self.valid_until) <= resolved_instant(self.created_at):
            raise ValueError("record validity must end after creation")
        if any(
            value.reference.time_policy_ref != self.time_policy_ref
            for value in contained_times(self)
        ):
            raise ValueError("mixed time-policy bindings")
        return self

    def bindings(self) -> Bindings:
        return Bindings.model_validate(
            self.model_dump(include=set(Bindings.model_fields))
        )


class EvidenceRecord(RecordBase):
    record_type: Literal["evidence-manifest"]
    producer_role: Literal["evidence-service"]
    producer_identity: Literal["synthetic-evidence-service"]
    payload: EvidencePayload

    @model_validator(mode="after")
    def check_source(self) -> Self:
        if self.payload.original_source not in self.source_refs:
            raise ValueError("manifest source is outside its provenance")
        return self


class FindingRecord(RecordBase):
    record_type: Literal["finding"]
    producer_role: Literal["investigation"]
    producer_identity: Literal["synthetic-investigation"]
    payload: FindingPayload

    @model_validator(mode="after")
    def check_evidence(self) -> Self:
        evidence = set(self.evidence_refs)
        if not evidence or evidence != set(
            self.payload.supporting_evidence + self.payload.contradicting_evidence
        ):
            raise ValueError("finding must bind its supporting evidence")
        if not evidence.issubset(self.derived_from):
            raise ValueError("finding lineage must include its evidence")
        for claim in self.payload.claims:
            if not set(claim.supporting_refs + claim.contradicting_refs).issubset(evidence):
                raise ValueError("claim evidence is outside the finding")
        for mapping in self.payload.taxonomy_mappings:
            if not set(mapping.supporting_refs + mapping.refuting_refs).issubset(evidence):
                raise ValueError("mapping evidence is outside the finding")
        return self


Record = Annotated[EvidenceRecord | FindingRecord, Field(discriminator="record_type")]
RECORD_ADAPTER = TypeAdapter(Record)
