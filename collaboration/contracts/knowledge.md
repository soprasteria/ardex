# Knowledge record payloads

All types use [the shared envelope](envelope.md). The fields below are the
minimum content requirements. The [offline core](../../docs/offline-core.md)
implements only a limited synthetic evidence/finding profile, not this full catalog.

All records belong to an authenticated campaign/mode/customer/case. Every time
field uses [the lossless time contract](time.md), retaining source value,
zone/offset, precision, uncertainty, and the campaign-reference representation.
Unresolved source times remain explicit; ingestion time is not event time.

## Taxonomy annotation sections

Use [the mapping payload and procedure](../taxonomy-mapping.md) on each attacker
activity claim in profiles, DNA action nodes, sightings, findings and hunt
hypotheses: separate ATT&CK/domain and CAPEC assessments, each `mapped` or
`unknown` with reasons. Exposure records may annotate evidenced attack behavior,
but CVE/CWE identifiers alone do not establish an attack-pattern match.

Include D3FEND assessments for defensive actions described by these records,
such as a hunt's method, separately from the behavior it seeks. Pin source
profiles and entry identities, semantic rationale, exact supporting/refuting
references, subject claim/outcome, mapping confidence, review/update deadlines
and owned gaps. These annotations do not replace target-specific hunt mappings,
graph predicates or activity evidence. Missing enrichment is visibly unknown.

## `evidence-manifest`

Authored by the trusted evidence service, not an agent claiming to have collected
something. Include original source, collection authority/method/operator, event
and collection times, original digest, custody events, transformation lineage,
classification, and an opaque private-store reference.

For decoy material, preserve [deception source context](envelope.md), exact
deployment/plan references, defender-authored content, and actual interaction
records separately. Collection from a real decoy is not automatically synthetic
evidence merely because its bait was fabricated.

Raw bytes remain in the evidence system. A manifest reference does not entitle
every reader to raw evidence; access and permitted processing are checked again.

## `subject-context`

Include asset/service/role IDs, business functions and criticality, data classes,
owners, dependencies and trust relationships, authorized exposure, normal
operating constraints, recovery objectives, and source verification dates.

Include owner-confirmed A/C/I/T security needs, acceptable disruption, recovery
time/data-loss tolerances, backup/rebuild evidence, and response authority.
Mark missing decisions explicitly; do not infer business needs from event logs.
Reconcile asset/component identities and dated dependencies before linking paths.

For each existing control, record its owner, intended protection, installed/
configured state, scope, telemetry health, latest authorized effectiveness
evidence, limitations, and freshness. Unknown states remain unknown. Separate
declared inventory, observed configuration, and independently tested effects.

For [privilege assessment](../privilege-assessment.md), retain native roles and
permission semantics, principal/component and resource bindings, security domains,
trust/delegation boundaries, conditional grants/denies and source validity.
ARDEX runtime, connector and executor identities stay separate. Reference
trusted permission/authorization facts; this context cannot itself grant rights.

Relationships must name their endpoints, type, source, validity period, and
confidence. Context does not authorize interaction with a discovered asset.

## `adversary-profile`

Include objectives, behavioral/technique hypotheses, relevant indicators and
expiry, targeted weakness categories, observed capabilities, evidence-backed
infrastructure relationships, likely adaptations, and attribution limitations.

Include the intelligence question, consumer/decision/deadline, local relevance,
prerequisites, predicted observables, refuting observations, and consumer feedback.
An unconsumed report or stale indicator does not establish defensive value.

For each human/agentic assessment, identify the specific action/decision,
execution mode and decision-authority assessment separately, supporting/
contradicting evidence, confidence, and alternatives. Allowed mode labels are
`human-directed`, `automated`, `human-supervised-automation`, and `unknown`.
An automated action does not establish autonomous planning or a human identity.

Record source reliability and independence. Repeated copies of one report are
not independent corroboration. Distinguish public, permitted confidential,
and incident-derived contributions without exposing restricted source identities
to unauthorized consumers.

Qualify privilege/capability claims by principal/session, target, control plane,
route, conditions and observation window, with native labels when known.
Link investigation evidence; inferred expansion is not observed privilege.
Keep ARTEX attribution separate from the observed adversary's access.

## `attack-path-dna`

Investigation builds and consolidates this versioned behavioral model from
its evidence-qualified paths, detection's tracking decisions and hunt feedback,
and threat intelligence's intelligence on variants. Each revision embeds the
exact pinned ATT&CK/CAPEC context of its mapped nodes
([mission data](../../specs/ardex-data/definitions/mission-data.md)). Follow
[the DNA method](../attack-path-dna.md); it is not an IOC list, universal detector,
or proof of a unique actor. Use the envelope's object/revision identity rather
than a new identifier scheme.

Include a readable name, defensive question/consumer, objective hypotheses,
abstract capability prerequisites, and a graph with stable local node/edge IDs.
Nodes identify semantic action, actor/resource roles, pre/postconditions,
attempted/denied/successful/unknown outcome, and required/optional status.
Edges identify endpoints, relationship type (`precedes`, `enables`, `alternative`,
or `repeats`), conditions, entity-continuity/delegation predicates, and justified
order/window constraints. References must resolve to defined graph elements.

Every node/edge claim retains its evidence status, source/instance references,
supporting and refuting observations, confidence, benign alternatives, and gaps.
Include observed variants, inferred branches, attribution limits, recurrence
scope, and the evidence needed to revise them. Temporal order alone cannot
establish an enabling edge or human/agentic decision authority.

State required match predicates, optional variants, disqualifying observations,
and partial-match/missing-data treatment. Keep exact IOCs, infrastructure
identities, and product-specific fields in referenced instances/mappings, not
core requirements. Abstract entity-role labels are variables, not account names.

Pin originating findings/sightings/evidence, hunt/mapping/evaluation feedback,
reviewer, expiry, and revision rationale. A hypothesis or previous DNA revision
is not independent supporting evidence. Evidence restrictions and original/
reference times survive abstraction; no global cross-customer model is implied.

## `exposure-assessment`

Include asset/context references, weakness or validated CVE/CWE if known,
affected conditions, reachability, authentication/privilege prerequisites,
attack-path evidence, existing compensating controls, and status:
`confirmed-exploited`, `candidate`, `mitigated-within-tested-scope`, or `unknown`.

Record the verification method, authorization, safety limits, expected and actual
results, residual uncertainty, recommended mitigations, and retest criteria.
Separate a version match from exploitability and lab reproduction from observed
customer exploitation. Keep active testing authority outside the record.

Retain applicability/deduplication evidence, the versioned decision rule and
inputs used for prioritization, mitigation owner/blockers, affected attack paths,
and technical plus functional retest requirements. Record the separate question
of exploitation before remediation; a fixed weakness does not prove eviction.

## `sighting`

Include observed behavior, time range, source events, entity references,
correlation/deduplication keys, source reliability, coverage/latency, severity
rationale, benign alternatives, and links to the hunt or detector revision.

Record urgent-signal versus hunting-observation routing and its reviewed rationale,
customer handling obligations, and evidence of blocked versus accepted access
where a control is involved. Routing is not authority to ignore an urgent event.

Separate observed events from actor association. A sighting is neither an
attribution decision nor authority for automatic containment.
Flag decoy origin and distinguish fabricated success cues from observed activity.

For a DNA-based sighting, pin the exact DNA and hunt/mapping revisions and list
matched, missing, and contradicted nodes/edges/predicates with original evidence.
Explain entity joins, timing uncertainty, and whether the candidate flow is
complete or partial. A similarity score alone cannot establish a match or actor.

## `hunt`

Include hypothesis, authorized asset/data scope, source/query or detector
references, observation window, expected signals, benign controls, telemetry
health, cost/time limits, findings, coverage gaps, and disposition:
`supported`, `not-observed-within-coverage`, `inconclusive`, or `blocked`.

Absence of a signal is not absence of an attacker, particularly when coverage or
sensor health is inadequate. Production queries must have bounded cost.

Record the decision the hunt serves, source-signal/query revisions, and what
new context triggered any retrospective analysis. Legitimate exceptions need
an owner, scope, rationale, expiry, and conditions for reopening; they do not
authorize deletion of evidence or suppression of required alerts.

For a DNA-based hunt, pin the exact `attack-path-dna` record and a versioned
target mapping: capability applicability, sources/fields, semantic translations,
entity joins, outcome meanings, query references, window and cost limits,
coverage/readiness, and benign/negative cases. Required unknown predicates make
the full-flow result inconclusive, not supported; absent telemetry cannot justify
`not-observed-within-coverage`. Preserve partial observations as qualified
sightings. Mapping support is platform/scenario-specific, never universal.

## `finding`

Include the investigative question, material claims, supporting/contradicting
evidence, timeline and entity/relationship references, competing hypotheses,
clock uncertainty, affected-scope bounds, confidence, and unresolved questions.

Explain which observations discriminate among alternatives. Record root cause,
entry, persistence, data access, or impact only with the corresponding evidence;
unknown or provisional conclusions must remain visible to downstream roles.

For impact claims, include question, asset/window, required/checked sources,
`yes`, `no`, or `no-data-available` answer, supporting evidence, and gap owner.
Unperformed checks remain pending. Keep decision narrative, reconstructed chain,
and reproducible artifact references together without treating an alert's
anticipated consequences as actual harm.

For privilege claims, record the exact action/resource/principal/session,
native privilege semantics, demonstrated access or bounded denial, source and
time, contradictions, inferred limits and uncertainty. One success is not a
maximum privilege; one denial does not exclude other sessions/routes.
Identify whether the adversary could affect the measurement source and retain
decoy provenance. Feed the [continuous comparison](../privilege-assessment.md)
without certifying ARDEX permissions or approval on a model's assertion.
