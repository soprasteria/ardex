# Specialist record template

**Blank design template; not a valid runtime record or authorization.**

Complete actual records only in the approved private system. Select the payload
requirements from [the contracts](../contracts/README.md). Do not commit filled
customer records.

## Envelope

| Field | Value |
| --- | --- |
| `schema_version` | Unassigned; current proposed contract is 0.14 |
| `record_type` | Unassigned |
| `record_id` | Assigned by the trusted service |
| `object_id`, `revision`, `supersedes` | Unassigned |
| `campaign_id` | Authenticated binding to a registered campaign required |
| `time_policy_ref` | Unassigned; confirmed campaign reference timezone and policy revision required |
| `customer_id`, `case_id` | Authenticated binding required |
| `mode` | Unassigned; authenticated `learning`, `training`, or `operation`; no default |
| `scope_ref` | Not authorized |
| `interaction_policy_ref` | Unassigned; exact independently authorized target/ceiling policy required, no default level |
| `handling_policy_ref` | Unassigned; trusted scoped TLP/PAP interpretation and source-permission policy revision required |
| `producer_role`, `producer_identity` | Authenticated binding required |
| `producer_instance_id` | Unassigned; authenticated original producer instance, not a forwarding peer |
| `coordination_context_ref` | Unassigned; trusted instance/incarnation, coordination mode, store and scoped membership revision required |
| `created_at`, `valid_until` | Unassigned lossless time values: original, resolved UTC instant, and reference-zone representation |
| `classification`, `handling` | Unclassified; do not process real data |
| `handling.tlp`, `handling.pap` | Unresolved; record original labels/versions, assigning authority, profile, effective restrictions, audience/processing and permission references; no default color |
| `source_refs`, `evidence_refs`, `derived_from` | Unassigned |

## Payload and claims

Apply the [TLP/PAP profile](../../docs/tlp-pap.md) independently of classification
and action authority. Retain unknown/conflicting status and transitive source
restrictions; this blank template cannot assign source permissions.

For every timestamp, use [the time contract](../contracts/time.md): exact source
value/type/format/unit, source zone and precision, clock uncertainty, provenance,
resolution status/basis, UTC instant, and reference value/zone/policy/rules
version. Unknowns must be explicit; never replace the original or guess a zone.

Record the exact type-specific fields, event/observation interval and clock
uncertainty where relevant. For each material claim:

- Statement and `observed` / `reported` / `inferred` / `proposed` status.
- Supporting and contradicting source/evidence/record references.
- Confidence and its basis, alternatives, coverage gaps, and unknowns.
- Revision triggers and follow-up question or requested role.

For deception-related sources, include the required per-source
`environment_kind`, `deception_plan_ref`, and `content_origin`, distinguishing
fabricated content from genuine observed interaction.

For attacker activity or defensive actions, use the
[taxonomy section](taxonomy-mapping.md): independent ATT&CK/CAPEC assessments
for attacker units and D3FEND for ARDEX actions. Preserve explicit unknowns,
pinned sources, semantic rationale and bounded review/freshness.

For factory-assisted missions/actions use the
[factory planning section](../../docs/templates/defensive-factory.md):
capacity justification, exact scope, resource/spend limits, reservations,
artifact/check lineage and separate provisioning/deployment/retirement gates.

For risk impact evaluation use the [impact section](impact-assessment.md),
including fixed scale/version, evidence-qualified values, unknowns and local
vector/score. STIX files are separate validated projections under the
[output profile](../../docs/stix-interoperability.md), not this envelope.

For situation reports use the [privilege-comparison section](privilege-assessment.md),
including native privilege labels, scoped technical comparison, separate action
authority, trust, freshness and owned gaps. This is not a new record type.

## Handoff and review

Identify intended consumers and purpose, applicable source restrictions, current
input revisions, completion criteria, and any challenge/review needed. List
blockers rather than filling gaps with assumptions.

This is a content checklist, not a permission grant or implemented schema.
