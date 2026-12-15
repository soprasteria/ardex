# Operational record payloads

All types use [the shared envelope](envelope.md). No type grants authority merely
by existing. Enforce [the architecture's response boundary](../../docs/architecture.md)
independently of these document contracts.

Every payload inherits the envelope's immutable `mode`. Bind the same mode into
proposal/packet digests, human decisions, executor identity, tool destinations,
and validation records. Learning permits written drafts only, not executor
dispatch or live approvals. Training authorizations cannot be replayed in
operation, even for an identically named asset or action.

Also bind `campaign_id` into the same workflow, proposals, decisions, execution,
and audit; a common campaign grants no additional customer access. Pin the
`time_policy_ref` used to render each record. All timestamps, windows, and
deadlines use [lossless time values](time.md); durations retain source units.
Use resolved UTC instants for expiry checks, not displayed local wall times.

Situation reports must identify whether the adversary is absent (learning), a
managed lab participant (training), or unmanaged (operation). Assessments must
separate document quality, scenario performance, and real defensive effects.
A training stop/reset is not evidence of operational eviction.

Every payload also inherits `interaction_policy_ref` under
[the interaction-level contract](../../docs/interaction-levels.md).
Mode and interaction ceiling are separate; an L5 ceiling never supplies
technical permissions or replaces action approval. Keep level-policy decisions
in the independent authorization service, not an agent-authored record.

Every payload also inherits its producer-instance and coordination-context
references under [the coordination contract](../../docs/collaboration-modes.md).
Pin the originating proposal/task-owner context and ownership-release references
through action packets, decisions and execution results, separately from each
record's actual producer. Recheck current non-conflicting ownership at dispatch;
a replicated approval, stale lease or restored local journal cannot grant it.
Changes invalidate affected pending releases without rewriting prior outcomes.

## `mission-task`

Include objective/question, decision consumer, intended effect, assigning
case lead or coordinator, exact authoritative case-context revision, assignee
role/identity, authorized scope and sources/tools, input record revisions,
dependencies, priority/rationale, deadline, time/query/resource budgets,
acceptance/effect-verification criteria, outputs, escalation, and reviewer.

Identify the assignee instance, authenticated incarnation, exact coordination
context, expected task-state revision and trusted claim/lease/fencing references.
Record required local continuity inputs, last consistent shared checkpoint,
unpublished/conflicting work and readiness gaps. Offline candidates cannot
reassign shared tasks; authoritative acceptance requires current revision checks.

For [factory-assisted work](../../docs/defensive-factory.md), include the
[planning section](../../docs/templates/defensive-factory.md): bottleneck and
reuse alternatives, exact input/plan revisions, requested versus available
capacity, resource/spend/time limits, responsible owners and separate factory/
defended-target scope. Assignment is not permission to provision or deploy.

Task events include `assigned`, `accepted`, `in-progress`, `blocked`,
`review-requested`, `completed`, `cancelled`, and `expired`. Record the authenticated
actor, prior state, event time, reason, output references, and remaining limits.
Only a policy-authorized case lead or coordinator assigns/reassigns within the
existing scope; only the authorized assignee claims work or reports progress;
the designated reviewer accepts completion. Task completion cannot substitute
for action approval, incident closure, or independently verified effects.

## `action-proposal`

Include campaign/mode/customer/case and target bindings, exact allowlisted action/parameters,
supporting evidence, expected benefit, business impact, preconditions,
dependencies, reversibility, rollback/recovery, expiry, idempotency key,
observation/verification plan, and stop conditions.

Pin `handling_policy_ref`, contributing TLP/PAP restrictions, intended recipients
and processing destinations, and the reviewed action's disclosure/network/
observability effects. Apply the [handling gates](../../docs/tlp-pap.md) to
derived inputs as well as explicit parameters. A PAP-eligible action still
requires TLP-compliant disclosure and every ordinary authorization gate.

Include a [D3FEND mapping section](../taxonomy-mapping.md) for the exact proposed
mechanism, or explicit `unknown` with reasons. Pin the catalog, evidence and
freshness; a semantic match does not establish execution, effectiveness,
interaction level, a supported connector or approval.

Identify operational posture, observation window and exit triggers if applicable,
customer-specific orchestration, bounded atomic action, supported procedure,
independent verification, and services that must remain available. Failed
execution cannot authorize a wider fallback. Record consequences of response
as well as the expected effect on the adversary.

Attach exact `subject-context` and `risk-assessment` revisions in a decision
packet before approval. The original proposal and risk opinion remain separate;
an immutable packet binds them together without circular record references.
The integrity-protected proposal/packet must match what policy and the executor
evaluate. Changed parameters or material dependencies require a fresh packet
and approval.

For antigen deployment, pin the exact `kill-chain-antigen` and `security-kit` revisions, control
entry, platform mapping, configuration/content digests, and target-state
preconditions. Propose one bounded atomic action; package membership does not
authorize other actions or targets. Dependency and stage gates must be explicit.

State the minimum required capability, actual permission-holding component/
principal, target/control plane and exact current permission/context evidence.
Keep technical access, supported/reachable action and policy/human authority
separate under [the privilege method](../privilege-assessment.md).
Identify dependencies and trust/permission gaps; no wider identity or fallback
is authorized merely because the attacker has greater access.

Pin `interaction_policy_ref`, reviewed action/catalog revision, actual-effect
classification and minimum required level, with current ceilings/exclusions
resolved for every target. A higher-level option may be proposed for review,
but cannot dispatch before a separate policy change and exact action approval.
For L2/L3 retain reversal evidence; for L3 also urgency and bounded containment/
recovery conditions. L4 needs exact reviewed change artifacts; L5 needs the
destructive/redesign boundaries, exceptional authority, preservation requirements,
accepted irreversible consequences and recovery/replacement evidence.

For factory creation, resizing or retirement, bind exact parent/target scope,
resource specification/count delta and recipe/image/dependency digests, current
quota/budget reservations, cost window/assumptions, inventory/idempotency
references, readiness checks and drain/cleanup/hold conditions. Preserve
uncertain allocations until reconciled. Factory provisioning approval cannot
release a build job or target deployment outside its exact approved effects.

## `kill-chain-antigen`, `security-kit` and `posture-item`

Response authors these records using
[the antigen lifecycle](../defensive-antigens.md). They replace the former
single `defensive-antigen` record
([decision 0015](../../docs/decisions/0015-continuous-stix-graph-and-role-data-products.md)):

- `kill-chain-antigen`: the platform-independent part, which covers the DNA
  revision, the kill-chain links to break, the required defensive effect, the
  D3FEND techniques, residual paths and business limits.
- `security-kit`: the platform-specific package for one infrastructure and
  platform, which carries the control entries, ordering, rollout and recovery
  described below.
- `posture-item`: one plan, script, playbook, configuration, command, patch,
  detection content, hardening or procedure. It has a name, a detailed
  description and links to the attacker elements it mitigates.

None of them is an execution request or an approval. Use the shared envelope's
object/revision identity. The rules below apply to each record for the part it
carries.

Include exact DNA revision and node/edge/path references, the intended
interruption, causal evidence and uncertainty, known branches, scope limits,
and residual/pre-existing access. Distinguish preventive controls from supporting
monitoring; a detected sequence or removed observable is not a prevented path.

Control entries have stable local IDs, supported platform/capability mappings,
exact subject-context/exposure dependencies, applicability evidence, typed
configuration/content references and integrity digests, required privileges,
target constraints, preconditions, conflicts, and intended postconditions.
Record ordered atomic changes, dependencies, rollout limits, stop conditions,
owner-confirmed business limits, and rollback/recovery including restored exposure.
No arbitrary executable payloads or model-selected privileges are permitted.

Assess D3FEND per control mechanism using [the taxonomy section](../taxonomy-mapping.md).
Link the exact DNA nodes' separate ATT&CK/CAPEC assessments and unknowns.
Taxonomy relationships do not establish a causal interruption or replace the
platform mapping and independent acceptance plan.

Identify the minimum interaction level/catalog mapping per planned control
action and rollout stage, not one package-wide permission grant. Mark controls
above the current target ceiling as not authorized for deployment; definition
and evaluation do not change that ceiling.

Include the independent acceptance plan: baseline and changed-state evidence,
held-out variants, alternate paths, legitimate-function checks, source health,
observation window, reviewer, and failure criteria. Record maintenance owner,
review/expiry, drift and material-change triggers, and source/release restrictions.
All time values follow the shared time contract.

For factory-produced artifacts, retain exact mission/job references and trusted
source/recipe/dependency/worker provenance, immutable output digests and
references to already available independent checks. Later checks remain separate
records, not updates to this definition. A candidate cannot overwrite a reviewed
artifact; build success does not establish deployment readiness or path interruption.

Keep evaluations, risk opinions, proposals, decisions, executions, and later
validation as separate records pinning the exact antigen revision. A definition
does not claim deployment status or rewrite itself to contain future results.
The status (`todo`, `designed`, `developed`, `deployed`, `tested`) lives in a
separate current-state lifecycle item. `deployed` and `tested` must reference
the exact release, execution and independent validation records.
Scope or configuration changes require a new revision and renewed assessment;
shared DNA does not make an antigen universally applicable or authorized.

Require a reporting-policy reference and accountable assessment owner for
[continuous success confidence](../antigen-confidence.md). Confidence revisions
remain separate from this immutable definition.

## `antigen-confidence`

Risk evaluation authors this independent success assessment under
[the continuous reporting rules](../antigen-confidence.md). Bind exact DNA,
antigen/control/mapping/configuration revisions, target scope, required paths
and legitimate functions, phase (`predeployment` or `deployed`), assumptions,
and forecast horizon. Retirement ends active use, not historical traceability.

Include `success_confidence` (`high`, `medium`, `low`, or `unknown`), the reviewed
assessment-method revision, rationale, and component levels/evidence for path
interruption, legitimate function, and applicability/enforcement. Keep actual
validation outcome and deployment state separate. Pin supporting/refuting
evidence and validation revisions, source health, coverage/denominators,
exclusions, contradictions, unresolved failures, and reviewer independence.
Predeployment is at most `medium`; confidence is not an uncalibrated probability.

Include assessment/as-of and evidence-through times, review deadline, expiry,
reporting-policy reference, bounded refresh/update requirements, recipient
scope, gap owners, next action, and escalation deadline. Use lossless time
values and exact prior assessment/change rationale for immutable revisions.
Delivery/audit events reference the assessment separately rather than updating
its content after publication.

The current projection checks source/review/horizon/record deadlines and
dependency invalidations independently of the publisher. Missing, stale,
unavailable, or invalidated assessment displays current `unknown` with reason
and historical last-known level, never a carried-forward current rating.
Aggregation cannot exceed the weakest required known level; any unknown
required constituent yields `unknown`. Known failures remain explicit and
cannot become overall success through aggregation or expiry.

## `risk-assessment`

Include the event or exact proposal revision assessed, time horizon, affected
business dependencies, likelihood rationale, consequence dimensions, confidence,
assumptions, and limits. Compare action, alternatives, delay, and inaction;
include disruption/blast radius, expected benefit, residual risk, reversibility,
and review triggers/expiry.

Include asset/window-specific A/C/I/T questions and `yes`, `no`, or
`no-data-available` answers with evidence/coverage; unperformed checks stay
pending. Link owner-confirmed business needs separately. Missing data is not
zero impact. Identify response-caused consequences and unvalidated assumptions;
do not invent financial values or a severity formula.

Use [the local impact assessment method](../../docs/impact-assessment.md) and
[impact section template](../templates/impact-assessment.md). Include assessment
unit/window and observed/suspected versus hypothetical status, causation limits,
method version/scale digest, per-metric states and evidence-qualified full values,
AV/TR/IN/CF codes and weights, canonical vector, local maximum or `N/A`,
numeric-weight count, unknown/absent dimensions, calculation/selection rationale,
reviewer status and next review. Preserve A/C/I/T questions separately.
Split incompatible scopes or scenarios rather than inventing a single score.

An agent may prepare this assessment from permitted evidence and deterministically
calculate the defined score; it cannot use the score to grant authority. STIX
serialization follows the [export profile](../../docs/stix-interoperability.md),
not this internal payload. Export blockers do not erase internal unknown states.

Keep ordinal scales and calibrated numeric estimates distinct. Uncertainty,
disagreement, or an unfavorable opinion must remain available to the human
approver; a recommendation is not organizational risk acceptance.

## `situation-report`

Include current objectives, affected/possibly affected scope, incident timeline
summary, known/possible attack paths, control coverage/effectiveness, telemetry
health, agent readiness, active/blocked missions, evidence gaps, decisions due,
response options, business tradeoffs, and residual risk. Include the accountable
case lead, current intended effect, next decision/owner/deadline, and accepted
handover references. The report reflects authoritative workflow state; it does
not itself assign case ownership.

Pin supporting revisions and specify an as-of time/expiry. A derived situation
view cannot overwrite a specialist's claim or serve as sole evidence for itself.

Show configured standalone/collaborative mode separately from actual coordination
status, instance/context identity, local continuity readiness, last shared
checkpoint/as-of, synchronization gaps, unpublished work, conflicts and blockers.
Peer visibility is permission-filtered; stale/unknown presence is not stopped.
Deduplicate origin records across replicas and preserve historical versus
current claims during disconnected-local work and reconciliation.

For antigens, show exact DNA/package revisions and distinguish proposed,
evaluated, approved, applied, and independently verified effects per target.
Report residual paths, failed/untested mappings, drift, and business disruption;
do not summarize an installation count as immunity.

Always include current `antigen-confidence` references, levels, scoped claims,
phase, freshness/as-of/expiry, evidence basis, limitations, and next review.
Show pending/unknown/stale and failed targets as well as favorable assessments.
Reports must declare whether they are current views or time-bounded snapshots.

Show current impact assessment revisions and scoped AV/TR/IN/CF values, vector,
local score, completeness, confidence and freshness beside affected services,
including response-caused harm. Missing/stale assessment is not zero impact;
impact score is not antigen confidence, execution success or protection level.

Live projections follow [the screen specification](../../docs/live-situation-tracking.md):
retain scope/as-of, source health, synchronization gaps and reporting limits;
separate execution, independently verified effect and legitimate function.
A screen is a read-only projection, not another authoritative record or approver.

For active factory missions, show requested/approved/observed capacity,
pending/unknown allocations and reservations, queue age, budget/resource limits
and freshness, isolation health, artifact/check lineage, separate infrastructure/
target decisions and cleanup blockers. Distinguish throughput, build outcome,
deployment outcome, verified defense and antigen confidence.

Project current [taxonomy assessments](../taxonomy-mapping.md) per activity/DNA
unit and defensive action/control: verified IDs and catalog versions, subject
claim/outcome, mapping confidence/rationale, explicit unknown reasons, historical
last mapping, freshness and gap owners. Keep ATT&CK, CAPEC and D3FEND counts
separate, include missing/stale assessments, and never equate mapping completeness
with detection coverage or success. Do not retag trusted execution/decision records.

Maintain the [privilege-comparison section](../templates/privilege-assessment.md):
stable target/capability row IDs; principal/session/control-plane bindings;
native and evidenced adversary/ARDEX privileges; per-side evidence/confidence;
technical access versus usable capability and execution authority; source trust;
relative result/rationale; exact context/findings/trusted-service revisions;
required defensive capability and gaps; DNA/antigen dependencies; source/as-of/
expiry/review times, reporting policy, owner and notification/escalation state.
Missing or stale input displays current `unknown` and historical last evidence,
not reduced attacker access or continued defender advantage.

Show current per-target interaction ceilings and exact policy revisions/expiry,
requested changes, action-required levels, exclusions and pending/blocking
decisions separately from technical privilege and execution. Policy expiry or
unavailable authorization cannot leave a remembered high ceiling labeled current.

## `decision-packet`

Include exact action-proposal, risk-assessment, subject-context, and supporting
finding revisions; alternatives including inaction; expected benefit versus
disruption; dissent; residual unknowns; required human authority; validation
owners; and expiry.

The coordinator assembles but does not approve this immutable record. Bind its
integrity-protected digest into the human decision. Publication does not freeze
the world: policy rechecks current authorization, material dependencies, and
target state before execution.

For antigen changes, retain the exact package/control mapping and evaluation
references bound by the action proposal, including rollout dependencies,
business acceptance, and rollback exposure. Evaluation is not release authority.

For antigen changes, pin the exact `antigen-confidence` revision and
reporting-policy reference. Recheck its current validity before dispatch;
a stale mandatory assessment blocks release, and a high rating never replaces
independent approval.

Bind required privilege/context evidence and the relevant scoped comparison
with its uncertainties. The independent control plane rechecks current rights,
scope, trust-critical preconditions and approval at dispatch; a comparison is
neither permission nor sole evidence of readiness. Unknown attacker scope
remains a decision gap, not an automatic ban on every otherwise justified action.

Pin the exact interaction policy, action/catalog classification, minimum
required level, resolved target ceilings and level-specific prerequisites.
Changing the policy invalidates affected release bindings; an old packet cannot
authorize a newly expanded ceiling. A policy-level approval is not this action's
approval or a release of every step in a broader engagement plan.

Pin exact handling-policy, source-marking and permission revisions plus the
TLP/PAP eligibility assessment. Their material change invalidates the affected
packet/release; the coordinator cannot relax an upstream restriction.

## `agent-assessment`

Include assessed role/task, evaluation window, capability dependencies,
authorized tools/source coverage, readiness (`ready`, `degraded`, `blocked`, or
`unknown`), constraints, evidence, benchmarks/baselines, and denominators.

Distinguish efficiency metrics (latency, cost, duplicated work, backlog) from
effectiveness (validated objectives, evidence quality, coverage, false positives,
independent outcome verification). Record evaluator independence, self-reported
versus externally observed data, improvement tasks, and reassessment conditions.
The coordinator's own assessment requires an independent human/security reviewer.

Keep per-behavior/platform capability evidence separate from role readiness:
`not-applicable`, `uncovered`, `untested`, `verified-within-scope`, or `unknown`.
Link actual tests/observations, scope and age. Do not convert installation,
taxonomy coverage, task counts, or a model's confidence into verified capability.

Link task-specific [privilege comparison](../privilege-assessment.md) rows and
separate missing technical permission, unsupported/unreachable action,
authorization gaps and untrusted/stale sources. Native admin status does not
make a role ready; the coordinator cannot attest its own grants or borrow
another component's identity.

## `deception-plan`

Include defensive objective and necessity, behavior hypothesis and uncertainty,
owned/authorized decoy assets, synthetic content inventory and digests, apparent-
success cues, bounded interaction path, denied onward paths, and expected
observables. Identify production/third-party separation, no real credentials or
data, default-deny egress, resource/time limits, telemetry, operator stop,
independent isolation checks, cleanup, and evidence-provenance labeling.

Record risk dependencies, affected legitimate users/services, alternatives to
deception, and exact configuration/expiry. No deployment is authorized by this
record. Response must bind its exact revision into a separate action proposal
and decision packet before any placement, exposure, routing, or configuration
change. Material plan changes require renewed assessment and approval.

## `deception-assessment`

Include exact plan/deployment/execution references, observation window,
interaction evidence, synthetic cues emitted, and observed continuation or
diversion. State what is measured versus inferred about attacker belief, intent,
human involvement, or automation; ARTEX attribution needs independent evidence.

Record containment/telemetry health, legitimate-user interactions, residual
production activity, third-party impact, resource use, useful new observations,
adaptation, and stop events. Use `engaged-within-scope`, `not-observed`,
`inconclusive`, or `stopped`; none means production is safe or eviction complete.
Link independent detection/investigation/vulnerability validation and identify
which observations came from decoys versus customer systems.

## `validation-result`

Include exact action/execution and scenario/check references, validating identity,
independence from execution, authority, tested scope, method, observation window,
expected/observed effects, telemetry health, and outcome: `passed-within-scope`,
`failed`, `inconclusive`, or `blocked`.

List recurrence, residual exposure, coverage gaps, side effects, and follow-up.
No alerts during an incomplete observation window cannot establish eviction.
Testing exploitability must follow the same active-test/lab authorization rules
as vulnerability management.
Include the before-state, independently observed after-state, tested versus
untested assets/platforms/paths, preserved legitimate functions, and reviewer.
An API success readback or one failed connectivity check is insufficient proof
of a general containment or hardening effect.

For antigen evaluation, pin exact DNA/antigen/control/mapping and scenario
revisions. Inert predeployment evaluation marks deployment/execution references
not applicable with a reason only when no change was executed. Evaluations
with authorized lab changes retain actual lab action/execution references and
training scope; they cannot claim an operational effect.
Postdeployment validation also pins actual action/execution and target state.
Compare intended path interruption, alternate/surviving access, IOC-independent
variants, and required legitimate workflows. Report scope and gaps using the
existing outcomes; business-function failure cannot yield `passed-within-scope`.
Separate construction evidence from held-out evaluation; training results are
not operational protection evidence.

## `decision-record`

Only the authenticated human approval service can issue this record. Include
human identity and verified authority, `approved`/`denied`/`revoked` decision,
exact proposal and decision-packet digests, campaign/mode/customer/case/targets, restrictions,
rationale including accepted residual risk, timestamp, expiry, and revocation
reference. Refer to the private authorization record.

Bind `interaction_policy_ref`, the classified action/catalog revision, minimum
required level and resolved per-target ceilings into the protected decision.
This approves only the exact action/packet, not a change to the mission ceiling.

Bind the exact `handling_policy_ref` and input restriction/permission revisions
assessed for this action. Human action approval is not source permission to
relax TLP/PAP; current handling checks remain mandatory at dispatch.

Coordinator recommendations, model confidence, task completion, or risk scores
cannot mint this record. Policy must still independently allow the action.

## `execution-result`

Only the constrained executor can issue this record. Include action/approval/
policy-decision references, exact applied proposal digest, executor identity,
idempotency key, attempted targets, start/end times, actual effects, partial
results, audit references, and outcome:
`succeeded`, `failed`, `partial`, `unknown`, or `not-started`.

Retain the interaction-policy revision and action classification/target ceilings
actually checked at dispatch, including level-related denials, revocation and
partial/in-flight reconciliation. A later policy change cannot rewrite that
history or imply that earlier effects were undone.

Retain the handling-policy and source-restriction revisions checked at dispatch,
including disclosure/use denials and unknown markings, without leaking restricted
content in diagnostic text. Results inherit applicable input restrictions.

A transport timeout is `unknown`, not `failed` with permission to retry.
Execution success is not independent proof of containment, eviction, or recovery;
link subsequent validation and reconcile uncertain outcomes first.
