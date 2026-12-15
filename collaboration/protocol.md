# Specialist collaboration protocol

This describes future runtime behavior. The shared contracts and this protocol
are not an implemented orchestrator or permission system.

Use [standalone coordination by default](../docs/collaboration-modes.md); the
same specialist protocol applies inside one instance. Collaborative operation
adds explicit external shared storage, authenticated peer membership, concurrent
readers/writers and a durable local working set for each instance. This changes
coordination, never mission mode or action authority.

## 1. Open and bound the mission

Any specialist can request case creation. First select an authorized existing
campaign or follow [campaign setup](campaigns.md) to reserve a unique readable
name and ask the user for the reference timezone: UTC by default, confirmed
user-local IANA zone next, then another IANA zone. No silent timezone choice.

An authenticated human/service establishes the campaign, confirmed time policy,
mode, customer, case, human incident owner, scope, processing boundary, and
overall limits. Select one accountable specialist lead by the
[nature of the subject](../agents/DEFENSE_METHOD.md), not the source of the alert.
The authorized case lead or coordinator assigns only the bounded `mission-task`
contributions needed. Assignees check access, capability, freshness, and budgets.

The trusted workflow service maintains versioned case metadata: campaign ID,
time-policy reference, subject, lead role/identity, intended effect, decision
consumer/deadline, authorization references, current state, and owned follow-up.
These are workflow records, not a model's private memory. Task assignments
reference the exact case-context revision and cannot expand its authority.

Bind mode immutably in that context and each task/event. Reject missing or
mismatched modes before data access or tool dispatch. A handover does not change
mode. Learning stops at documentation; training requires the lab run gates;
operation uses real business authority and assumes an unmanaged adversary.
Moving between modes requires a new authorized context, not relabeling a case.

Bind an independently authorized, target-scoped
[interaction policy](../docs/interaction-levels.md) in mission state as
`interaction_policy_ref`, with exact revision, ceilings, exclusions and validity.
Carry it through task/events and record envelopes. Assignment or leadership
cannot change it; learning still has no platform dispatch at any level.

Bind trusted [TLP/PAP handling policy](../docs/tlp-pap.md) as
`handling_policy_ref`, with source markings, audience/use restrictions and
permission revisions. Check both disclosure and permissible use before a role,
model, tool or destination receives data; mission assignment grants neither.

Bind producer instance identity and an exact trusted `coordination_context_ref`,
including its active incarnation, store/membership scope and coordination mode.
Task assignments identify the assignee instance and current claim/lease/fencing
references as well as its role. Shared ownership requires atomic acceptance;
neither a peer announcement nor a cached task copy grants it.

Transfer ownership explicitly when the subject changes: record old/new leads,
reason, evidence/decision context, pending work, deadline, and authenticated
acceptance. Until acceptance the old lead remains accountable. Use atomic
revision checks to prevent two leads or no lead during concurrent handovers.

Victim profiler establishes dependency/context gaps; detection establishes
telemetry coverage. Missing context can be investigated in parallel, but no role
may assume an unknown asset is authorized. Block and escalate scope ambiguity.

## 2. Publish and hand off

Specialists read permitted records, perform scoped analysis, and publish their
own typed outputs with the shared envelope. Notify relevant roles using record
IDs, not copied raw evidence. Events contain campaign/mode/customer/case binding,
time-policy reference, producer, record revision, event ID, correlation/causation
references, and minimal payload. Preserve source timestamps and reference-zone
values using [the time contract](contracts/time.md); unresolved time stays visible.
Metadata and queues have the same confidentiality rules as the case.

Carry producer-instance and coordination-context references through events.
Replicated records retain original IDs and authors; synchronization receipts
identify transport separately. Publish complete revisions/checkpoints, persist
required local dependencies and use revision checks, not blind folder copying.

Handoffs preserve TLP/PAP and transitive source restrictions. Resolve actual
recipient and permitted-use intersections, not color alone; conflicting or
unknown bindings block affected delivery. Models cannot silently relabel outputs.

Typical handoffs:

| Producer | Output or request | Next role |
| --- | --- | --- |
| Victim profiler | Context, dependencies, constraints, control coverage | All roles as permitted |
| Threat intelligence | Adversary profiles, the canonical STIX graph, targeted weaknesses, automation uncertainty | Detection, vulnerability management, investigation, all roles for the graph |
| Detection | Sightings, entity/time pivots, visibility gaps | Investigation, threat intelligence, coordinator |
| Investigation | Supported attack paths, element qualifications with STIX impacts, Attack Path DNA revisions, unresolved questions | Vulnerability management, response, risk, detection, threat intelligence |
| Vulnerability management | Exposure evidence, mitigations, retest criteria | Response, risk, detection |
| Response | Kill-chain antigens, security kits, defense posture items, exact deployment/response proposals, and verification needs | Risk, victim profiler, coordinator, validators |
| Risk evaluation | Consequences, alternatives, residual risk, and continuous antigen-confidence revisions | Response, coordinator, validators, human approver |
| Deception | Isolated decoy plans and evidence-qualified engagement assessments | Response, risk, detection, investigation, coordinator |
| Coordinator | Priorities, bounded tasks, capability gaps, improvement requests | Assigned specialists and human incident commander |
| Executor and independent validators | Actual effects, recurrence, residual gaps | Response, investigation, risk, coordinator |

In the data repository these handoffs are the exchanges `X-01` to `X-25` of the
[agent exchange contract](../specs/ardex-data/definitions/agent-exchange.md)
([decision 0016](../docs/decisions/0016-mdr-aligned-agent-objectives-and-exchange.md)).
Requests, challenges and handovers are immutable records in the requester's
`exchange/requests/`. The addressed role answers in its own
`exchange/responses/` with accepted, declined, in-progress, answered, blocked or
expired; a no-hit answer carries its visibility limits. Consumers record
feedback on the products they used. A handover completes only when the proposed
lead accepts it. Expired or repeatedly blocked requests escalate to the
coordinator.

The coordinator is not a mandatory relay or universal case owner. Tasks constrain
who can read/write and which follow-up work is already authorized. Leadership
does not change specialist record ownership or confer response approval.

## 3. Preserve disagreements and prevent loops

Publish challenges and contradicting evidence as linked records/events; never
overwrite another specialist's conclusion. Investigation evaluates factual
disputes; risk evaluation retains its independent judgment; the human owner
resolves policy or accepted-risk disputes. The coordinator cannot vote a
hypothesis into a fact.

References must identify the original supporting sources. Agents citing each
other's summaries in a loop do not create corroboration. Track causation and
limit repeated handoffs by task/time/resource budgets; escalate stalled loops.

## 4. Decide without merging authority

Response drafts an immutable action proposal. Risk evaluates that exact
revision; victim profiler/system owners validate relevant dependencies. The
coordinator assembles a versioned decision packet referencing these records,
alternatives, dissent, and expected benefit versus disruption.

Bind the reviewed action/catalog classification and minimum level to the exact
interaction policy and per-target ceilings. Higher-level options remain
unreleased until a separate authorized policy revision and action approval.
Urgency does not waive L3 reversibility checks; L5 remains exact-scope,
exceptionally reviewed where destructive, and subject to every action gate.

An authorized human decides through the independent approval service. Policy
rechecks scope, proposal/packet integrity, current inputs, preconditions, expiry,
revocation, and audit availability immediately before the separate executor acts.
No specialist, coordinator, score, shared folder, or chat message grants approval.

Pin and recheck the current handling policy, source permissions and TLP/PAP
eligibility for exact inputs, recipients and action effects. Changed restrictions
invalidate affected pending releases; source permission to relax a marking and
customer approval of an action remain separate.

Any material change requires reassessment and renewed approval. Expedited human
handling may use established incident procedures, but does not bypass controls
or give models emergency authority.

Policy activation, downgrade, expiry or revocation invalidates affected pending
release bindings. Re-evaluate current ceilings and renew affected approvals;
reconcile in-flight effects without inventing success or automatic rollback.
Recovery after a downgrade needs its own current scope/ceiling/approval or an
authorized human handoff, never implied retention of former broad authority.

## 5. Verify and learn

Executor results record attempted and actual effects, including partial/unknown
outcomes. Detection, investigation, and vulnerability management perform the
authorized independent validation appropriate to the action. A validation plan
is not permission to conduct an active probe.

Risk revisits consequences; victim profiler updates verified context; threat
intelligence revisits adversary hypotheses; the coordinator updates priorities
and evaluates effectiveness. Failed or inconclusive validation opens follow-up
work rather than a successful closure.

The case lead requests closure with proof of the defined effect, preserved
service checks, residual uncertainty/risk, and owned follow-up. An authorized
human accepts unresolved risk; elapsed time, a successful task, or a report
delivery cannot close the defensive question by themselves.

Operational learning means evidence-backed revisions and reviewed improvements,
not automatic model training, global memory, or changing authorization policy.
Only release-approved synthetic/sanitized improvements may return to Git.

## Attack Path DNA consolidation loop

Apply [the DNA method](attack-path-dna.md) throughout the campaign, not only
after closure. Investigation builds supported/refuted graph relationships and publishes
immutable `attack-path-dna` revisions with embedded ATT&CK/CAPEC context;
threat intelligence contributes variants and reflects them in the STIX graph; detection
pins each revision in scoped platform mappings and returns evidence-qualified
matches, partial observations, benign cases, and coverage gaps.

New observations or attacker variations trigger reviewed consolidation and
reassessment of affected hunts. The coordinator tracks coverage and blockers.
Preserve source restrictions, time uncertainty, and deception provenance;
neither a common pattern nor an abstracted record permits cross-customer access,
actor attribution, automatic rule deployment, or response.

## Defensive antigen and inoculation loop

The main outcome of DNA consolidation is [preventive protection](defensive-antigens.md).
Vulnerability management and investigation qualify interruption points; victim
profiler verifies platform/business dependencies. Response publishes the exact
`kill-chain-antigen` and `security-kit` definitions and requests independent evaluation, then proposes
bounded atomic changes through the normal risk, human, and policy gates.

Pin package/control/configuration revisions and actual target preconditions
before execution. Each rollout stage checks its dependencies; partial/unknown
results or unavailable required evidence block further dependent dispatch.
Independent validators publish path-interruption and legitimate-service results,
not just deployment success. The coordinator tracks residual exposure and owners.

Recurrence, drift, or changed DNA triggers reviewed revisions and reassessment,
not automatic deployment. Retain existing protections unless an authorized
change removes them; rollback may restore exposure and requires its own gates.
Inoculation does not prove an already present adversary was evicted.

Throughout this loop, risk evaluation maintains [success confidence](antigen-confidence.md)
with evidence-backed levels and exact scope; the coordinator reports it from
proposal onward, even when unknown. Trusted services invalidate stale or changed
dependencies immediately and enforce bounded event updates/periodic review.
Pin the assessment in decision packets and recheck freshness before dispatch.
Confidence never grants approval or substitutes for independently verified effects.

## Deception engagement loop

Deception proposes a bounded plan using synthetic content and isolated owned
assets. Victim profiler checks dependencies and ownership; vulnerability
management checks exposure/pivot paths; detection defines independent
telemetry; risk evaluates spillover and disruption. Response binds the exact
plan into the normal proposal, decision, and approval workflow before any change.

After approved deployment, collection preserves genuine interactions separately
from defender-authored content and apparent-success cues. Detection publishes
decoy-marked sightings; investigation qualifies conclusions; deception publishes
an engagement assessment; the coordinator compares actual benefit with cost
and continuing production risk. No engagement is guaranteed and no decoy result
alone demonstrates eviction or an attacker's belief.

Reconfiguration, additional exposure, or an extended window requires valid
scope and renewed approval where material. Stop on containment/telemetry failure,
non-target impact, expired authority, or operator direction. Do not prolong
engagement at the expense of urgent authorized containment.

## Delivery, concurrency, and failure rules

- Use the [join/partition/rejoin/departure protocol](../docs/collaboration-modes.md)
  for mid-campaign coordination changes. Retain durable local work, expose
  unpublished/conflicting state and recheck current restrictions before replay.
  A lost share cannot silently discard local data or renew execution authority.
- Expect duplicate/out-of-order events. Use event IDs, immutable revisions,
  idempotent consumers, and explicit dependency checks; do not promise exactly
  once delivery.
- Workflow services enforce task claims/leases, allowed state transitions,
  compare-and-set updates, deadlines, cancellations, and per-customer quotas.
  Bind instance/incarnation and fencing generations; reject stale owners at
  workflow and executor ingress. Expired claims do not authorize a second live
  action, and missing heartbeats do not prove a peer stopped.
- Deduplication of messages is separate from executor idempotency and
  reconciliation. An ambiguous action result cannot be retried as ordinary work.
- Record why a task is blocked, the missing dependency, its owner, escalation
  deadline, and safe next step. Failed authentication, policy, or required audit
  blocks activity; no success-shaped fallback.
- A new critical finding, changed target/context, revoked scope, or stop event
  invalidates dependent plans and pending execution authority. Reconcile any
  in-flight effects; cancellation does not undo completed changes.
- Log handoff/decision provenance without raw secrets. On customer/source
  mismatch or attempted scope expansion, deny and raise a scoped security event.
