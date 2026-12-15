# Shared record envelope

Every record uses this envelope plus its type-specific payload. Actual values
belong in approved private systems. IDs are opaque references, not credentials,
private URLs, customer names, or permission grants.

## Required fields

| Field | Meaning and constraint |
| --- | --- |
| `schema_version` | Version of the envelope and type contract; unknown versions are rejected |
| `record_type` | One of the types in the contract catalog |
| `record_id` | Unique, immutable identity for this exact revision |
| `object_id`, `revision` | Stable logical object and monotonically increasing revision |
| `supersedes` | Prior exact record ID, or explicit absence for the first revision |
| `campaign_id` | Immutable campaign binding from authenticated context, resolved through the private registry |
| `time_policy_ref` | Exact confirmed campaign time-policy revision used for this record's reference-time representations |
| `customer_id`, `case_id` | Both bound by authenticated services; never inferred from model text |
| `mode` | Authenticated immutable case/run mode: `learning`, `training`, or `operation`; no default |
| `scope_ref` | Approved mission/source/action scope reference, checked independently |
| `interaction_policy_ref` | Exact independently authorized target-scoped interaction-policy revision applicable to the record; not a permission grant or model-selected level |
| `handling_policy_ref` | Exact trusted TLP/PAP interpretation, audience/use restrictions and source-permission policy revision for this scoped record; not action approval |
| `producer_role`, `producer_identity` | Actual authenticated author; service-bound, not trusted from payload |
| `producer_instance_id` | Authenticated ARDEX or trusted-service instance that originally produced the record; not the peer forwarding a copy |
| `coordination_context_ref` | Exact trusted producer coordination-context revision, binding instance/incarnation, standalone/collaborative configuration, stores and scoped membership; not a permission grant |
| `created_at` | Lossless time value: trusted service clock's original UTC value, resolved instant, and campaign-reference representation |
| `valid_until` | Lossless review/expiry time value; requires an unambiguous instant for decision use and does not delete evidence |
| `classification` | `public`, `internal`, `confidential`, or `restricted` |
| `handling` | Structured `tlp` and `pap` descriptors under the handling profile, other source-use restrictions, permitted processing/recipients, retention and legal-hold reference |
| `source_refs` | Provenance source references; explicit empty list only where no source claim is made |
| `evidence_refs` | Authorized evidence-manifest references for observations |
| `derived_from` | Exact record revisions used to produce this record |
| `payload` | Required fields for the declared record type |

Use the [lossless time contract](time.md) for every timestamp, including payload
fields and interval endpoints. Type payloads containing events also record event
time or interval, ingestion time, and known clock uncertainty. Unknown event
time must be explicit; creation time is not substituted for it. Draft templates
are not valid bound records.

## Campaign and reference-time binding

Follow [campaign setup](../campaigns.md). A unique readable `campaign_name` is
registry metadata, not an authorization key. Bind the immutable `campaign_id`
into case/run state and all references, tasks, approvals, and audit events.
Reject missing/mismatched bindings; a campaign does not combine customer scopes.

Validate each timestamp's reference timezone and policy against the pinned
`time_policy_ref`. Referenced historical records may pin older policy revisions;
do not rewrite them or reinterpret their source times. New reference views
identify their policy explicitly and cannot move absolute approval deadlines.
Changing a case's campaign requires a reviewed new destination context and
provenance-preserving import, not an in-place reassignment or reused authority.

## Mode boundary

Follow [the mode contract](../../docs/operating-modes.md). Bind mode from the
authorized context, not the submitted payload. Records, referenced data, tasks,
tools, approvals, and destinations must match it before access or action.
Missing/unknown mode and mismatches fail closed.

Mode cannot change through a new revision or ownership handover. A cross-mode
transfer requires explicit release review and a new destination context/record,
preserving `origin_mode`, `release_ref`, source identity, classification, and
evidence limits in provenance. Direct cross-mode dereferencing is denied;
an imported derivative is not a route into the source workspace.

Learning records describe documents and hypothetical plans, never actual
execution or live approval. Training results remain scenario-specific evidence;
operational findings require evidence from the real authorized environment.
`environment_kind` describes source provenance, not execution permission.

## Instance and coordination binding

Follow [the coordination contract](../../docs/collaboration-modes.md).
`standalone` is the default coordination configuration, not a default for the
envelope's mission `mode`. Trusted services bind instance identity and context;
models, paths and peer payloads cannot enroll an instance or grant membership.

Replicate accepted records without changing their IDs, producer, original
coordination context, timestamps or restrictions. Record transfer receipts
separately. Historical standalone/disconnected records may be admitted into
the same authorized shared case after current access and provenance checks;
this never imports their former task claims, approvals or source permissions.

Coordination transitions create new context revisions for subsequent work,
not relabeled historical records. Reject forged/mismatched instance/scope
bindings and fence superseded ownership. Shared-store revisions use atomic
expected-prior checks; divergent offline candidates are not accepted canonical
successors until reconciled. Earlier contracts need reviewed origin bindings
for current use, not instance identities invented from paths or timestamps.

## Interaction-policy binding

Apply the [five cumulative ceilings](../../docs/interaction-levels.md)
independently of mode, technical privilege and per-action approval. Resolve
`interaction_policy_ref` through trusted private mission/policy state and bind
campaign/mode/customer/case, covered targets, ceilings, exclusions, validity and
action-catalog revision. Missing/unknown/forged policy or an uncovered target
blocks platform dispatch; there is no implicit read-only or full-engagement grant.

Pin the reference through task/events, proposal/packet digests, decisions,
execution, validation and audit. Assess minimum required level for the exact
action/parameters on every target; the highest ceiling elsewhere cannot cover
a lower-ceiling target. Explicit denies and all other scope/approval gates remain.

Policy changes create independently approved revisions, not a model update to
its own rights. Re-evaluate and invalidate affected pending release bindings;
renew affected packets/approvals before dispatch. Historical records and
referenced sources retain their original policy provenance and remain readable
only under current data-access authority, not old execution permissions.
Learning templates may describe hypothetical levels but cannot authorize use.

## TLP/PAP handling binding

Use the [handling profile](../../docs/tlp-pap.md) for `handling.tlp` and
`handling.pap`: resolution status, original source labels/versions and assigning
authority, interpretation-profile revision, effective restrictions, bound
audiences/processing and source permission references. `unknown` and `conflicting`
are statuses, not protocol colors. Preserve explicit absence of source markings.

Bind `handling_policy_ref` from trusted scope/policy state, not untrusted payload
text. Preserve transitive contributing restrictions through `source_refs` and
`derived_from`; evaluate their real audience and permissible-use intersection,
not just color ordering. Missing or unresolved constraints block dependent use.

Pin the handling policy and input restrictions through tasks, proposals,
decision-packet digests, decisions, execution and export. Check current validity
at each boundary; a historical reference cannot retain withdrawn use or sharing
rights. A source-authorized relaxation needs verified provenance plus any
separate customer release/action approval. No automatic classification, mode,
customer or L1-L5 change follows from a TLP/PAP label.

## Claims and uncertainty

Each material claim within a payload identifies:

- The statement and whether it is `observed`, `reported`, `inferred`, or
  `proposed`. A profile may contain several kinds; do not label the whole profile
  as proven.
- Supporting and contradicting evidence/source/record references, confidence
  (`low`, `medium`, `high`, or `unknown`), and the basis for that confidence.
- Alternative explanations, coverage limits, unresolved questions, and the
  observation or condition that would require revision.

Observed claims require evidence references; reported claims require original
source references; inferred claims require premises and reasoning; proposed
actions require assumptions and expected outcomes. Missing evidence is a gap,
not an empty citation that makes a claim valid. Confidence is not a probability
unless a separate calibrated method is documented.

## Integrity and access

The receiving service must bind author, campaign, mode, and scope from
authenticated context, verify write permission for the record type, and check
every referenced record and evidence object for permitted customer/case access.
Valid identifiers or schema-valid content do not grant access or prove factual
correctness.

Cross-customer references are denied even within one campaign. Cross-case or
cross-campaign reuse requires explicit, purpose-bound access and a new
destination-case record retaining provenance and restrictions; no shared
retrieval by default.

Derived data inherits the most restrictive applicable source controls. If
restrictions conflict or cannot be resolved, block the handoff. Only a separate
authorized release process can declassify or expand recipients. A public source
combined with confidential incident context yields a restricted derived use,
not a public research query.

## Deception provenance

For deception-related sources, preserve a per-source `source_context` with
`environment_kind` (`customer-system`, `deception`, `lab`, or `synthetic`),
the exact `deception_plan_ref` when applicable, and `content_origin`
(`defender-authored`, `observed-interaction`, `mixed`, or `unknown`).
For mixed content, identify which parts were fabricated and which were observed.

Carry this context into derived claims, sightings, findings, and situation
reports. An observed interaction with a decoy can be genuine evidence of activity;
the fake data or success response inside that interaction is not proof of real
data access, exploitation, attacker belief, or business impact. If provenance
cannot be separated, report uncertainty and block unsupported conclusions.

Synthetic content is not automatically public once it contains customer context
or a live deployment's fingerprints. Source restrictions and release review
still apply.

## Revisions, disputes, and freshness

Records are immutable once accepted. A correction adds a revision with a new
`record_id`, prior `supersedes`, and reason. Use compare-and-set on the expected
prior revision to prevent concurrent silent overwrites. Original evidence is
not rewritten.

References pin exact revisions. Current views and search indexes are rebuildable
projections, not authority. Dispute/retraction events retain the challenged
record, author, reason, and supporting references; authorized review determines
the view state without deleting inconvenient evidence.

Material changes to evidence, business context, risk, or target state invalidate
dependent current views and prompt reassessment. Expired, retracted, disputed,
or superseded critical inputs cannot silently support execution; policy requires
fresh reviewed dependencies and an unchanged approved proposal.

Immutable history remains subject to authorized retention, legal hold, and
deletion policy. Removal after retention must cover derived copies and indexes
and leave only an appropriately sanitized audit disposition.
