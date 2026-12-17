# Platform and infrastructure interaction levels

ARDEX has five **cumulative interaction ceilings**, separate from
[operating mode](operating-modes.md) and [technical privilege](../collaboration/privilege-assessment.md).
A higher ceiling permits consideration of lower-level action categories; it
does not grant permissions, authorize every action, or bypass exclusions.

**Status: documentation-only requirements.** No selector, policy engine,
connector or executor is implemented. No real platform interaction is authorized
by this document. The user's level-2 category means managing the victim
platform's allow/deny lists, not changing ARDEX's own authorization policy.

## Five levels

Use the stable IDs below; the L1-L5 labels express their order, not maturity,
urgency, success confidence or an OS/IAM privilege rank.

| Ceiling | Stable ID | Additional interaction category | Required limits |
| --- | --- | --- | --- |
| L1 - Read only | `read-only` | Retrieve existing telemetry, configuration, inventory and status from infrastructure directly or from authorized data locations, using scoped credentials when required | No intentional platform-state change, collector deployment, active execution or disruptive probe disguised as a read |
| L2 - Blacklist / whitelist | `list-management` | Add, remove or expire bounded entries in existing victim-platform allow/deny lists, such as supported network or application lists | Reviewed list semantics, exact entries and scope, preserved before-state and a verified reversal path; no change to policy logic, rule precedence, role grants or default enforcement |
| L3 - Urgent reversible actions only | `urgent-reversible` | Urgent, temporary containment: suspend an instance, temporarily block/isolate network traffic, or suspend execution through a supported control | Documented urgency, bounded disruption/duration, verified reversibility and recovery access; suspend is not terminate, delete or rebuild |
| L4 - Deep interaction | `deep-interaction` | Change defended-platform configuration and policies; modify and deploy reviewed application/code changes; perform bounded recoverable database-content repairs | Exact diffs/artifacts/data-change scope and dependencies, business-impact review, staged change, integrity validation and recovery plan; destructive replacement or architecture/topology redesign belongs to L5 |
| L5 - Full engagement | `full-engagement` | Destroy and rebuild explicitly authorized resources; destructive database erasure/replacement; redesign architecture or topology; other approved defensive transformation categories | Exact targets, exceptional review for destructive/irreversible effects, evidence/hold protection, owner-accepted consequences and a verified recovery or replacement plan |

L2 includes L1, L3 includes L1-L2, and so on, **subject to every action's own
conditions and explicit restrictions**. L3's "urgent reversible only" restriction
applies to the additional containment actions; inherited reads/list maintenance
remain bounded by their own conditions. A higher ceiling does not make an
urgent-reversible action non-urgent or dispense with its reversal checks.

"No limit" at L5 means **no additional interaction-category ceiling inside the
explicitly authorized defensive scope**. It never means no customer/asset
boundary, arbitrary shell, unlimited blast radius, unrestricted credentials,
permission to attack third parties, or authority to disable ARDEX's audit,
approval, isolation or other mandatory controls. Unsupported actions stay
unsupported even at L5. **In `operation` mode, every action on any platform
(across `L1`–`L5`) must be explicitly validated by an authorized human before
execution** — no autonomous platform action or blanket release is permitted.

## L1: credentialed infrastructure or data-location access

Read-only does **not** mean credential-free or limited to uploaded files.
An authorized L1 scope may permit either route, or both:

| Access route | Examples | Scope boundary |
| --- | --- | --- |
| Direct infrastructure reads | Existing cloud/platform management APIs, identity directories, security consoles, or supported host/network management interfaces | Only named assets/control planes and reviewed read operations; no arbitrary remote shell or collector installation |
| Data-location-only reads | Approved log stores, SIEM queries, evidence repositories, object storage, database views or supplied exports | Only approved locations, datasets and query bounds; access does not extend to the systems that produced the data |

Both routes may authenticate using an owner-authorized service identity, token,
certificate or other approved credential mechanism. Record the permitted route,
exact targets/sources, operations, connector identity, opaque credential
reference, validity and query limits in private authorization state. Possession
of a credential is not authorization, and a data-location-only grant cannot be
expanded by following hostnames, links or credentials found in the data.

Credentials are supplied to the constrained connector through the
[approved broker/vault boundary](data-handling.md), not to the model.
Use dedicated least-privilege identities and platform-enforced read permissions
where supported, plus independently enforced read-operation and target limits.
Excess technical privilege never permits writes at L1. If read-only behavior
cannot be enforced, block the integration and request a constrained access path
or authorized data export; do not silently switch to administrator access.

Normal authentication/session establishment and incidental access/audit records
are compatible with L1 when their effects are understood and bounded. Account
enrollment, permission/consent changes, password resets, MFA bypass, persistent
configuration changes and other intentional mutations are not L1 reads.
Classify the actual operation, not an API verb or a tool's "read-only" label.
Limit query load, locking, retrieval volume and authentication retries; stop and
report denied, expired or revoked access without broadening scope or credentials.

Collected results may be written to ARDEX's separately authorized private
evidence/case/audit stores; this does not permit changing the source data or
defended platform. Preserve provenance and handling restrictions.
L1 is an interaction ceiling, not a fourth operating mode: paperwork still has
no live customer access, training uses isolated lab identities, and reading
real customer systems or stored evidence requires operational authorization.

## Classify actual effects, not reassuring names

Maintain a reviewed action catalog outside model write authority. Each typed
action/version declares supported platforms, exact parameter constraints,
minimum interaction level, state changes, preconditions, impact limits,
reversibility classification, required privileges and independent verification.
Response may propose a classification; the trusted policy service validates it.
Unknown action semantics or an absent catalog mapping blocks dispatch.

Assess the actual target/context and all intended effects. Select the level
required by the most intrusive effect; split work into separately approved
atomic actions where appropriate. Do not hide a high-level effect in a script,
batch, "read-only" tool, list entry or rollback command.

Examples of classification boundaries:

- Reading stored events is L1; installing a collector or changing its settings
  is not. Incidental access logging does not make a read a write action, but
  query load, locks, privacy and other side effects still need limits.
- A bounded reversible entry update in an existing enforcement list is L2,
  even when requested urgently. Changing default-deny to default-allow,
  modifying rule logic or broadening trust is not mere list maintenance.
  Wildcards and large-scope entries cannot evade impact limits through syntax.
- A supported temporary isolation operation is L3 when its urgent/reversible
  conditions are met. Removing a process, deleting an instance or changing
  persistent configuration is not made L3 by calling it "suspension."
- Policy changes inside an existing architecture are L4; changing the underlying
  architecture, trust topology or destructive replacement requires L5.
  Changes to ARDEX's own permission/approval control plane are not actions an
  agent can authorize at any level.
- If an L3 action fails its reversibility or urgency prerequisites, stop that
  proposal. A different L4/L5 change requires its own reviewed catalog mapping,
  assessment and approval, never automatic relabeling or a broader fallback.

Permission level, interaction ceiling, action readiness and actual effect are
different. Having administrator rights does not raise an L1 ceiling; an L5
ceiling does not supply missing rights, a connector or evidence of success.

Apply the same rules to [defensive factory infrastructure](defensive-factory.md):
creation, resizing, configuration and retirement are real effects, not L1 reads
or exempt "internal work." Classify exact changes, including L4/L5 implications
of configuration/topology changes, and bind separately approved factory targets.
A factory ceiling, capacity budget or build result never raises the defended
defended target's ceiling or authorizes its deployment.

## Authenticated target-scoped policy

The independent authorization/policy services maintain an immutable, versioned
interaction policy in private mission state, referenced as
`interaction_policy_ref`. It is not a new agent-authored collaboration record.
Use the [blank policy template](templates/interaction-policy.md).

Bind policy identity/revision to campaign/mode/customer/case, exact target
selectors resolved to authorized assets/control planes, ceiling per scope,
explicit action/parameter permits and exclusions, approved action-catalog
revision, business-impact limits, start/expiry, authoritative decision and
revocation/stop controls. No unassigned or default tenant/level is permitted.
Overlapping applicable limits use the most restrictive ceiling; explicit denies
win. Do not borrow another target's higher ceiling or silently broaden selectors.

Carry the exact policy reference through record envelopes, case/task context,
proposal/packet digests, decisions, execution, validation and audit. Bind each
action's catalog mapping, minimum required level and resolved per-target ceiling
to its release. Records may retain old policy references as historical provenance;
they never preserve expired authority.

The future release check requires **all** of:

- Bound mode and customer/asset scope permit the interaction.
- Current, authentic, unexpired policy covers every target; the action's minimum
  level is within each applicable ceiling and no exclusion forbids it.
- The exact typed action/parameters are separately allowlisted in ARDEX's
  executor catalog. This allowlist is not the victim's L2 enforcement list.
- Required technical permissions, target state, trusted sources, service health,
  impact/recovery conditions and protected audit are satisfied.
- Current [TLP disclosure and PAP use restrictions](tlp-pap.md), including all
  contributing sources and processing destinations, permit the actual action.
  An L1 read may still violate PAP; L5 cannot override either protocol.
- Exact human approval for the state-changing action, proposal/packet integrity,
  freshness, expiry, cancellation and idempotency checks all pass.

An eligible category is only a prerequisite for release, not approval. Reads
still need authorized sources, identities, classification and query budgets.
Models, coordinators, dashboards and incoming evidence cannot choose a higher
ceiling or author its approval.

Mode remains decisive ([decision 0022](decisions/0022-paperwork-training-operation-modes.md)):
paperwork permits only data and repository file changes, even with an L5
hypothetical plan; training confines every level to released isolated lab
targets, without per-action human approval inside that scope; operation requires
real customer authority and a human approval for every action. Changing level
never changes mode.

An analysis may propose a higher-level option for review while the current
ceiling remains lower. Mark it awaiting separate policy authorization; preparing
a proposal is not permission to perform its platform interactions.

## Urgent reversibility and deep/full-engagement safeguards

Before an L3 containment action, identify the before-state, exact undo operation,
bounded observation/review duration, reachable recovery identity/control path,
recovery owner and evidence that restoration preserves the required business
function. An available "resume" API is not sufficient proof: suspension can lose
in-flight work, violate service/safety limits or remove the management path.
Assess these consequences and preserve required evidence; unknown or unsupported
reversibility blocks the L3 proposal.

Reversibility concerns the supported state restoration and service recovery,
not erasure of every consequence of an outage or attacker activity. Report
residual risk explicitly. Do not auto-resume a malicious workload or unblock
traffic merely because a timer or action permission expired. Undo, extension
and rollback are separately authorized actions with current safety checks.

For L4 code/policy changes, pin exact reviewed diffs, configuration/artifact
digests, provenance, independent checks, deployment scope/stages and recovery
criteria. No arbitrary model-generated code runs merely because code modification
is a permitted category.

For L5, additionally record destructive boundaries, affected dependencies,
evidence preservation/legal holds, recoverable and irreversible losses,
owner-approved outage/data-loss tolerances, tested recovery or replacement
evidence, cutover/abort conditions and independent business acceptance.
Destroy/rebuild is not a rollback; architecture/topology changes require a
reviewed design and newly authorized scope for any added resources.
Unknown dependencies or missing exceptional authority block the affected change.
This does not expand the roadmap's initial reversible-action pilot.

### Full-engagement code analysis and production patching

When necessary at L5, ARDEX must support the
[complete defensive patching workflow](defensive-patching.md): read authorized
source or reverse engineer the defended software, produce a corrective patch,
independently validate it, and deploy the exact approved artifact to production.
Code rights, confidentiality, provenance, compatibility, safe validation and
recovery are prerequisites, not implied by full engagement.

L5 inherits L4's reviewed code deployment; a patch does not require L5 merely
because reverse engineering informed it. Classify the actual effects, including
any destructive migration, rebuild or architectural change. Source-read
authority does not release a build, dynamic analysis or production write.
Production rollout remains an operational action through the independent
approval/executor boundary, never direct execution by the analyzing agent.

### Database-content changes

Use the [database-change workflow](database-changes.md) for necessary production
or authorized training-data repairs. Bounded recoverable changes are L4 and
inherited by L5; destructive erasure, full-database replacement and redesign
require L5. Include cascades, triggers, replication/downstream effects and
concurrent writers in classification, scope and recovery evidence.

L1 database access is never write authority. A reviewed existing-list operation
retains its actual L2 semantics, not generic access to its backing database;
urgency alone does not classify a data repair as L3. Exact record/tenant limits,
tested recovery, independently enforced transaction/precondition checks and
separate human/policy release remain mandatory at every applicable ceiling.

## Level changes, revocation and reporting

An authorized human can request a ceiling change through the independent
policy-administration process. Record reason, exact affected targets, risk and
business context, new validity interval and authenticated decision in a new
policy revision. An agent may recommend, not approve, that change.
Upgrade requests never activate themselves through urgency, attacker privilege
advantage, failed execution or antigen confidence.

On activation, downgrade, expiry, revocation or changed exclusions, invalidate
affected pending release bindings and re-evaluate them against current policy.
Renew affected packets/approvals before dispatch; old approvals cannot be
replayed under a new ceiling. Reconcile in-flight effects and use the existing
stop mechanism when necessary. Revocation does not undo completed changes.

Recovery after a downgrade still needs a permitted current scope, ceiling,
identity and action approval. Prepare a separately authorized recovery path or
human handoff; do not silently keep the former broad authority for rollback.
Expiry is enforced by trusted services even without an agent update.

The situation view shows per-target **current approved ceiling**, policy
revision/expiry, requested ceiling changes, required level per proposed action,
technical privilege, readiness and actual execution/effect separately.
Unknown/unavailable authorization is shown as unassigned/stale/blocked, not
silently L1 or a remembered high level. Update on policy events and deadline
checks; historical reports keep their original binding.

See the [proposed design decision](decisions/0005-interaction-level-ceilings.md)
and [synthetic acceptance cases](../collaboration/examples/interaction-levels.md).
