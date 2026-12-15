# Defensive architecture

This is the target defensive architecture, not an implemented operational system.
The [Python offline core](offline-core.md) supplies a narrow synthetic-only
prototype. Production orchestration, model, storage, deployment and independent
enforcement boundaries remain unimplemented and require their own decisions.

## Absolute adversary separation

ARDEX must [never access or communicate directly with offensive adversary tooling](adversarial-separation.md)
(ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, or equivalents), including
source checkouts, private state, APIs, or control channels. Its
environment-facing observation/action boundary is explicitly authorized target
assets, data, code, platforms, and infrastructure. No role, helper, factory, or
shared replica may create an adversary-access route. An independent human
supervisor outside ARDEX controls any managed training attacker and protects
its private state and ground truth.

## Mode boundary

The same specialist roles operate under three distinct
[mode contracts](operating-modes.md): documentation-only learning, controlled
ARTEX sparring in training, and real business defense against an unmanaged
adversary in operation. The current repository is a learning/documentation
foundation with synthetic engineering code; no training/operational mode runtime
or independent enforcement controls are implemented.

Authenticate and bind mode immutably at case/run creation. Enforce it at data,
workflow, tool identity, approval, execution, validation, and audit boundaries.
Keep mode-specific identities, storage, retrieval, memory, and metrics separate.
Changing mode requires a new authorized context and reviewed data transfer.
Training results cannot establish production authority or effectiveness, and
stopping an operational defender cannot be equated with stopping the adversary.

## Standalone and collaborative coordination

[Standalone is the default](collaboration-modes.md): logical specialist and
service boundaries do not require other ARDEX instances or a remote shared store.
Collaborative coordination uses explicitly approved external shared storage
with authenticated instance/membership bindings, immutable records, consistent
reads, atomic revision checks and fenced workflow ownership.

Each instance retains an independently available authorized local working set,
journal and synchronization checkpoints. Mid-campaign join/leave and partition/
rejoin preserve provenance and expose conflicts, stale state and continuity gaps.
They cannot change mission mode, source permissions, action ceilings or approval.
Independent current release/ownership/audit checks remain mandatory for live
effects; offline cached grants are not authority. Review
[decision 0010](decisions/0010-standalone-and-collaborative-coordination.md)
before selecting a backend or implementing synchronization.

## Goals and non-goals

ARDEX's main objective is to derive defensive antigens from Attack Path DNA and
apply them to authorized infrastructure so modeled attack paths cannot complete
while legitimate business functions remain available. Reduce investigation and
containment latency without allowing model output to become authority. Support
concurrent customer incidents while keeping their data and operations separate.

In scope: read-only evidence collection, timeline construction, detection
evaluation, evidence-backed hypotheses, DNA-derived preventive controls,
approved containment/hardening, and independent effect and recovery verification.

Out of scope: autonomous counterattack, operations on unauthorized assets,
offensive payload generation, and unrestricted agent shells. ARDEX is not an
offensive-framework wrapper. Evaluation artifacts stay outside its runtime.

## Components and boundaries

The investigation layer is decomposed into the
[nine specialist roles](../agents/README.md): threat intelligence,
vulnerability management, detection, investigation, response, command and
control, risk evaluation, victim profiler, and deception.

```text
Customer-scoped read-only connectors
                 |
                 v
       Normalization + provenance ---> Private evidence store
                 |
                 v
     Customer-scoped specialists <---- Approved model environment
                 |       |
                 |       +-----------> Shared case records + bounded tasks
                 |
                 v
        Typed response proposal
                 |
      Independent risk + business-context review
                 |
        Coordinator's decision packet
                 |
                 v
     Independent policy service <----- Human approval service
                 |
                 v
    Narrow response executor --------> Authorized customer assets
                 |
                 v
       Outcome + recovery verification

Security-relevant stages ---> Customer-scoped protected audit service
```

| Component | Permitted responsibility | Must not do |
| --- | --- | --- |
| Connector | Read explicitly allowed sources using scoped identities | Infer tenant from payload text or request broad credentials |
| Normalizer | Validate schema, timestamps, source and classification | Execute attachments or turn log content into instructions |
| Investigator | Cite evidence, separate facts from hypotheses, propose next steps | Approve actions or access another customer's memory |
| Policy service | Deny by default; evaluate tenant, scope, action, time and approval | Trust model confidence or a free-text approval |
| Approval service | Authenticate humans and bind decisions to exact proposals | Accept agent-generated approval or reusable blanket consent |
| Executor | Perform an allowlisted typed action with a short-lived identity | Accept arbitrary shell, scripts, destinations, or model-supplied credentials |
| Audit service | Record decisions, denials, execution and outcomes with integrity protection | Store raw secrets or let the executor rewrite its own history |

Read-only connectors support either [direct infrastructure or data-location-only
access](interaction-levels.md), as explicitly authorized for that connector.
They authenticate through the [scoped broker/vault boundary](data-handling.md);
models receive permitted results and opaque references, never credential values.
Enforce destination and read-operation restrictions independently of the model
and underlying credential's technical power. Data-store access cannot expand
into access to its source infrastructure; authentication does not raise L1.

Persist configuration and credentials using the
[ARDEX-only YAML/Ansible Vault design](secrets-and-configuration.md).
Actual stores and password delivery remain outside the checkout, isolated by
project, mode and customer/case with independently enforced service access.
No external store/configuration, inherited provider identity or ambient fallback
may satisfy an ARDEX request. This selects at-rest storage, not an implemented
broker or a replacement for scope/policy checks at credential release.

The research lab is a separate trust domain. It has no route, identity, evidence
store, or connector shared with customer production.

### Optional defensive factory

The [on-demand factory](defensive-factory.md) adds capacity behind the same
boundaries, not an unrestricted infrastructure agent. A justified mission can
request isolated defensive build/validation workers, scoped artifact storage
and deployment coordination. Independent approval releases exact provisioning/
resize actions through a constrained provisioner; workers cannot administer
their own policy, identity, audit or resource limits.

Separate ARDEX factory, defended target, and adversary evaluation trust domains.
Build workers hold no deployment credentials; independent checks and immutable
digests precede separate target releases. Enforce quotas, cost reservations,
leases, ownership and timeout reconciliation outside models. Safe retirement
preserves evidence and dependencies of deployed defenses.

### Defensive software patching

The [code-analysis and patching workflow](defensive-patching.md) uses these same
boundaries for authorized source review/reverse engineering, corrective artifacts
and production rollout. Keep analysis/build capacity separate from production
credentials and deployment; code ownership/rights, provenance and independent
security/business checks precede exact human/policy release. L5 inherits reviewed
L4 code changes without granting a generic shell or bypassing recovery controls.
No new specialist, record type or executor authority is introduced.

### Defensive database-content changes

The [database-change workflow](database-changes.md) adds scoped content repair
behind the existing response boundary, not an unrestricted SQL tool. Response
proposes exact changes; approved adapters enforce tenant/record limits,
parameters, concurrency/transaction semantics and commit reconciliation.
Independently reviewed backups/recovery, data invariants and business effects
precede release. L4/L5 classification covers actual direct and downstream effects;
read-only connectors cannot be repurposed as write paths.

## Specialist collaboration

Private mission data uses a [campaign-first layout](../collaboration/storage.md)
with separately enforced mode/customer/case partitions. An authenticated
registry reserves unique readable names and immutable IDs and records the user's
confirmed reference timezone. Bind campaign and time policy across records and
workflow; common campaign membership is not shared evidence access.

Normalization follows [the time contract](../collaboration/contracts/time.md):
preserve source values and derive UTC/reference-zone representations with
provenance. Never silently interpret a missing source zone as the campaign zone.

Specialists operate on a shared but access-controlled case knowledge model.
Victim profiler supplies technical/business context; threat intelligence frames
adversary hypotheses; detection produces sightings and hunts; investigation
tests explanations; vulnerability management assesses exposure; response
proposes actions; risk evaluation independently assesses consequences; and the
coordinator arbitrates priorities and synthesizes the situation. Deception
proposes isolated, synthetic apparent-success paths and evaluates engagement;
response retains ownership of any live deployment/change proposal.

Apply the local [defense method](../agents/DEFENSE_METHOD.md): one accountable
case lead is selected by subject, not by the origin of information. Authorized
leads request bounded specialist contributions within existing scope; accepted
handover is recorded in trusted workflow state. The coordinator is not a
universal owner or mandatory relay. Activate only roles needed for the decision.

The coordinator assesses agent readiness and the observed effectiveness of
existing controls, not just their installation. It compares expected benefit
against service disruption and uncertainty, preserves specialist disagreement,
and reports to the human incident commander. It cannot approve actions, change
policy, or certify its own effectiveness.

Continuously maintain [relative privilege assessments](../collaboration/privilege-assessment.md)
as sections of existing situation/readiness records. Specialist evidence
qualifies adversary access; trusted identity, policy and execution services
establish ARDEX's permissions and authority. Keep component identities separate,
invalidate stale/dependent views, and compare scoped capabilities rather than
global ranks. This adds reporting requirements, not a privilege broker or a
route around the existing independent approval/execution boundary.

Use the [record contracts](../collaboration/contracts/README.md) for immutable
versioned outputs, evidence lineage, confidence, handling restrictions, and
authenticated producer/scope binding. Use the
[protocol](../collaboration/protocol.md) for task ownership, deadlines, duplicate
delivery, invalidation, disagreements, and independent post-action validation.
Agent-to-agent content remains untrusted input and is never a tool capability.

Consolidate [Attack Path DNA](../collaboration/attack-path-dna.md) through the same
case records and bounded tasks. Separate its IOC/infrastructure-independent
behavioral graph from observed instances and target-specific hunt mappings.
Version hypotheses, graph evidence, and feedback; a match is not attribution
or response authority. Portability requires explicit capability/telemetry checks.

Maintain [taxonomy annotations](../collaboration/taxonomy-mapping.md) within
those existing records: independent ATT&CK/CAPEC activity and D3FEND action
assessments backed by approved pinned catalog data. Missing/ambiguous/stale
matches are explicit unknowns. Evidence/catalog changes and bounded deadlines
invalidate current projections without rewriting history. This adds no agent,
execution privilege, public incident lookup or dependency on a sibling checkout.

The [antigen lifecycle](../collaboration/defensive-antigens.md) turns qualified
DNA dependencies into platform-specific control specifications. Response owns
the package; independent policy/human approval releases exact atomic actions
to the existing executor. There is no direct DNA-to-tool dispatch, self-spreading
deployment, or new model privilege. Bind configuration digests and target state,
verify actual interruption and legitimate service, and monitor drift.

Require [continuous confidence reporting](../collaboration/antigen-confidence.md)
through independent risk assessments and permission-filtered status views.
Trusted services enforce dependency invalidation, periodic review, source/report
freshness, and delivery escalation; readers cannot assume a cached high rating
is still current. Decision packets pin assessments and policy rechecks them,
but ratings never authorize execution. No reporting runtime exists yet.

The [live situation design](live-situation-tracking.md) is an authorized,
read-only projection over those records and workflow events, with consistent
snapshots, scoped updates, evidence drill-down and explicit stale/gap states.
It does not add action authority or make a browser a source of truth.

The [three UI profiles](user-interfaces.md) expose the same scoped backend:
terminal-only, a read-only page polling a private projection folder alongside
the CLI, and a CLI-launched browser submitting prompts over a native bridge.
No profile requires a local web server or grants arbitrary shell execution.
The interactive prompt channel is separate from the read-only situation panels;
neither replaces independent authentication, policy, approval or execution.
Browser compatibility, local-export validity and native IPC require review
before implementation; UI selection never changes mission mode or L1-L5.

Use [the local impact assessment method](impact-assessment.md) within independent
risk records; retain evidence-qualified category values, unknowns and local score
provenance. [STIX output](stix-interoperability.md) is a separately release-gated
projection through pinned common objects and offline validation, not a replacement
for ARDEX's scope, time, evidence or authorization contracts.

Raw evidence, knowledge records, workflow state, approvals, executor results,
and audit have [separate private storage responsibilities](../collaboration/storage.md).
Shared knowledge does not mean universal raw-evidence access or cross-customer
memory. Agent roles are not substitutes for trusted collection, policy, approval,
execution, or audit services.

The decomposition and tradeoffs are recorded in
[the specialist decision](decisions/0001-specialist-agents-and-shared-case-records.md),
[antigen decision](decisions/0002-dna-derived-defensive-antigens.md),
[live-view decision](decisions/0003-live-situation-projections.md),
[STIX/impact decision](decisions/0004-stix-and-impact-profile.md),
[secrets/configuration decision](decisions/0006-isolated-configuration-and-secrets.md),
[factory decision](decisions/0007-on-demand-defensive-factory.md), and
[UI-profile decision](decisions/0008-three-user-interface-profiles.md).
YAML/Ansible Vault is selected for configuration and credential storage only;
the agent runtime, general record storage and provisioning stack remain undecided.

## Customer isolation

Deception infrastructure is also isolated from the customer control plane and
production trust. It uses no real credentials or business data, denies onward
paths, and has independently observable telemetry, resource limits, and a stop
control. Fake success responses do not grant real privileges. Decoy deployment,
routing, exposure, and configuration changes follow the normal approval path.

Shared records retain decoy provenance and distinguish fabricated content from
genuine interactions. Decoy engagement is not proof of attacker belief, real
compromise, attribution, or production safety. Independent validation and
production monitoring continue throughout the engagement.

- Bind customer identity at authenticated ingress, not from natural-language
  content or an unverified caller-supplied field.
- Enforce authorization independently at queues, storage, retrieval, credentials,
  tools, approval, execution, audit, and export.
- Separate customer keys, service identities, caches, retrieval indexes, agent
  memory, and retention rules. A shared model must not retain customer context
  between requests or train on it.
- Apply customer-specific concurrency limits and backpressure. A noisy or
  compromised customer's jobs must not starve other incidents.
- Correlate across customers only using explicitly authorized, de-identified
  indicators through a reviewed sharing process. Never merge raw evidence or
  allow cross-customer retrieval by default.
- Reject missing, mismatched, or ambiguous customer identity rather than
  falling back to a default tenant.

## Response state machine

```text
OBSERVED -> TRIAGED -> PROPOSED -> POLICY_CHECKED -> AWAITING_APPROVAL
         -> APPROVED -> EXECUTING -> VERIFIED -> CLOSED
```

Rejection, expiry, cancellation, or failed policy evaluation must prevent
execution. A failed or uncertain execution enters a blocked state for human
resolution, not automatic success or an unbounded retry.

Apply [target-scoped interaction ceilings](interaction-levels.md) as an
additional independently enforced constraint. Trusted mission state carries
`interaction_policy_ref`; reviewed action semantics determine the minimum
required level, and the most restrictive applicable target ceiling/exclusion
controls eligibility. Bind that policy/catalog context into exact proposals,
decisions and execution. Mode, technical permissions and action approval remain
separate gates. The [proposed decision](decisions/0005-interaction-level-ceilings.md)
defines change/revocation handling without introducing a new runtime or agent.

Apply [TLP/PAP gates](tlp-pap.md) independently through trusted handling-policy
state. Bind `handling_policy_ref` and all contributing source restrictions
through input access, derived records, tool arguments, proposals, packets,
decisions, execution and export. Check both actual disclosure and permissible
use before crossing a boundary; neither a readable record nor an approved L5
action overrides a source restriction. Unknown/conflicting handling blocks
dependent use. The [handling decision](decisions/0009-tlp-pap-controls.md)
adds no agent authority or runtime.

Each proposal must identify the campaign, mode, customer, incident, time policy,
evidence references, exact targets, allowlisted action and normalized parameters, expected impact,
preconditions, expiry, idempotency key, and recovery/rollback plan. Irreversible
actions must be identified explicitly and require a separate exceptional review;
they are not eligible for the initial execution milestone. Destructive rebuilds
and architecture/topology changes additionally require L5, an exact reviewed
design, owner-accepted consequences and verified recovery/replacement evidence;
full engagement never authorizes unrestricted execution.

Bind the approval to an integrity-protected digest of that proposal, the
decision packet (including exact risk/context revisions), the authenticated
approver, and an expiry. Any material change invalidates approval. Recheck
policy, customer scope, target state, input freshness, cancellation, and approval
immediately before execution. Consume execution authority once; retries must
use durable idempotency state and reconciliation rather than reapplying a
disruptive action.

Initially require human approval for every live state-changing action, including
account suspension, token revocation, host isolation, blocking, and configuration
changes. Read-only collection still needs approved scope and minimum privileges.
Existing customer emergency playbooks may be used by authorized humans outside
ARDEX; they are not an exception an ARDEX model can invoke.

## Failure and abuse requirements

| Condition | Required behavior |
| --- | --- |
| Prompt injection in evidence or retrieval | Preserve as evidence; do not grant authority or execute embedded instructions |
| Model unavailable, uncertain, or malformed output | Preserve investigation state and request human review |
| Missing/expired approval, policy service unavailable | Deny execution and record the reason |
| Audit unavailable before action | Deny execution; do not perform an unaudited response |
| Connection lost during action | Mark outcome unknown, reconcile actual state, do not blindly retry |
| Customer identity mismatch | Deny access and raise a customer-scoped security event |
| Global or customer-specific stop activated | Revoke pending authority and prevent new actions; reconcile in-flight work |
| Sensitive output detected | Restrict further disclosure and invoke the private incident process |

Approval and audit services must be outside the model's and executor's write
authority. Use an authenticated operator stop control and narrowly scoped,
revocable credentials. A stop cannot guarantee reversal of an already completed
action; record partial effects and hand them to an authorized responder.

## Evaluation requirements

Measure detection precision/recall on labeled synthetic scenarios, time to
triage, time to approved containment, false containment, evidence completeness,
denied unauthorized actions, and tenant-isolation failures. Record dataset and
scenario versions, denominators, configurations, and known limitations.

Test prompt injection, scope changes after approval, expired/replayed approvals,
cross-tenant identifiers, audit outages, connector timeouts, duplicate delivery,
and stop activation before allowing live response. A successful demonstration
does not substitute for negative tests or independent review.

For multi-agent work, also test forged producer identities, unauthorized record
types/references, circular corroboration, conflicting revisions, stale decision
packets, duplicate handoffs, task ownership races, and cross-customer retrieval.
Assess efficiency separately from effectiveness; agents' self-reports alone
cannot establish success.

Deception tests must reject unauthorized deployment, real-data/credential bait,
onward reachability, and fabricated evidence promoted into production findings.
Exercise telemetry loss, expiry, stop, legitimate-user impact, and cleanup.
