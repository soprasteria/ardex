# Continuous adversary-versus-ARDEX privilege assessment

ARDEX must continuously assess the adversary's evidenced privileges on defended
systems and compare them with its own technical permissions and authorized
defensive actions. Report this from initial case assessment through response,
verification and monitoring, not only after a suspected privilege change.
Attribute activity to ARTEX only when supported independently.

**Status: documentation requirements only.** No permission collector, evaluator
or continuous monitor is implemented. Use existing scoped records and the
[live situation view](../docs/live-situation-tracking.md); do not introduce a
tenth role, grant credentials, or perform live privilege tests from this repository.

## Compare a scope and capability, not a global rank

Bind each comparison row to campaign/mode/customer/case, asset/service, resource,
security domain/control plane, action or capability, access route, principal/
session context, relevant conditions, and observation window. Use opaque
references, not credentials or token contents. Preserve the
[original and reference timestamps](contracts/time.md).

Retain native privilege labels such as application reader, database owner,
local administrator, SYSTEM/root, or tenant administrator with their platform
meaning. They are descriptive, not a universal numbered ladder. Host root is
not automatically cloud administration; a tenant role does not imply access to
every host, and a role name does not prove effective permission.

Assess the dimensions relevant to the defended path:

| Dimension | Evidence-backed question |
| --- | --- |
| Data and application access | Which resources can this principal read, change or delete through the specified interface? |
| Host/workload control | Can it administer the host, workload or management layer under the stated constraints? |
| Identity and delegation | Which grants, sessions, identities or delegated capabilities can it manage? |
| Security enforcement | Can it change or disable the control intended to interrupt the attack path? |
| Visibility and audit | Can it read, suppress or alter the telemetry on which the assessment depends? |
| Recovery and infrastructure control | Which backup, recovery, network or independent management capabilities are accessible? |

Do not union unrelated identities, tenants, roles or sessions into a fictitious
superuser. Potential privilege expansion and reachability are separate
`exposure-assessment` hypotheses, not privileges already held.

## Keep both sides' evidence and authority distinct

**Adversary:** investigation qualifies observed actions and associated identities/
sessions using sightings, findings and context. Retain the native role/grant
when known, demonstrated capability, explicit scoped denials, inferred access,
supporting/refuting evidence, attribution limits and confidence.

A successful action establishes at least that capability in its observed
scope/window, not the adversary's maximum privilege or all current access.
A denied request establishes a bounded denial, not absence of another session,
route or higher privilege. Missing telemetry is unknown, not low privilege.
Stolen-credential suspicion or a vulnerability match alone does not establish
use or effective rights. Successful behavior conflicting with declared policy
must remain visible; do not discard it to make an inventory look consistent.
Separate genuine decoy interactions from fabricated success/privilege claims.

**ARDEX:** identify the actual principal holding each permission: model/role
runtime, read-only connector, orchestration service, policy/approval service,
or separate response executor. A model does not inherit the executor's identity.
Report these independently:

1. **Technical permissions:** declared grants and assessed effective access,
   including explicit denies, resource/tenant boundaries, delegation, session
   lifetime and conditional access. Retain ambient runtime/service privileges
   even if the current tool allowlist is narrower; excess privilege is a risk,
   not a defensive success metric.
2. **Usable capability:** supported connector/action, credential/session
   availability, target reachability, service health and evidence of operation.
   A broad role assignment alone does not prove the action can be performed.
3. **Execution authority:** authorized customer/mode scope, action allowlist,
   current [interaction policy](../docs/interaction-levels.md) and target ceiling
   versus the action's required level, independent policy result and exact
   human approval/expiry where required.
   Pending, denied, revoked or unknown authorization remains explicit even when
   technical access is available. The comparison itself cannot release an action.
4. **Trust in the measurement/control path:** source independence and evidence
   that the adversary can affect the relevant sensor, identity or enforcement
   plane. A potentially compromised source cannot certify its own integrity.

Use authorized read-only inventories, configuration/policy evaluations,
identity/session metadata and existing evidence. Active permission checks or
changes require their own scope and normal action gates; do not attempt
escalation, impersonation, credential acquisition or destructive probes to fill
a cell. No new collection authority follows from continuous reporting.

## Relative result and defensive gap

The relative result compares **evidenced technical access** for the same
capability and compatible scope/conditions. Display both underlying states,
their evidence status and confidence; an inferred result stays labeled inferred.
Execution readiness/authorization is a separate column, never folded into
technical privilege.

The interaction ceiling is not a native privilege level or relative result:
an administrator at L1 cannot write, and L5 does not confer administrator rights.
Show the policy reference, target ceiling and action-required level alongside
the separate authorization state.

| Relative result | Meaning within the stated row only |
| --- | --- |
| `attacker-advantaged` | The adversary has evidenced access and ARDEX has a supported denial/lack of that specific permission |
| `ardex-advantaged` | ARDEX has evidenced access and the specified adversary principal/session has a supported scoped denial/lack of it |
| `comparable-within-scope` | Both have the same supported allow/deny state for this capability and compatible conditions; not equal total privileges |
| `not-comparable` | Different control planes, capabilities or unresolved equivalence make an ordering inappropriate |
| `unknown` | A required side, condition, evidence source or current assessment is missing, stale or materially disputed |

An unobserved adversary capability cannot support `ardex-advantaged`; bounded
denials cannot establish a global upper limit. Missing required evidence yields
`unknown`, not `not-comparable` as a way to hide a gap. There is no global
ARTEX-versus-ARDEX score, percentage or automatic victory/eviction conclusion.
Aggregate only counts of these scoped results, with units, exclusions and gaps.

For each intended defensive effect, also record the minimum required capability,
which ARDEX principal/control plane could provide it, technical/authorization/
reachability/trust gaps, independent verification needs, residual paths, gap
owner and next decision. An independent containment plane may work without
matching the attacker's host privilege; effectiveness still requires proof.
Prefer the least privilege needed, not parity with the attacker.

## Ownership and record integration

The coordinator maintains a privilege-comparison section in `situation-report`
and links relevant capability gaps in `agent-assessment`. Use stable local row
IDs and exact input revisions; this is a derived section, not a new record type
or authoritative permission store.

Victim profiler maintains permission/trust-boundary context from authorized
system-owner and identity/control-plane sources. Detection supplies activity and
telemetry health; investigation qualifies adversary capability and conflicting
evidence. Vulnerability management relates possible expansion/bypass to DNA
prerequisites. Response states the capability needed for each proposed effect;
risk independently assesses disruption, shared-control-plane risks and relevant
[antigen confidence](antigen-confidence.md). Request only needed contributions.

Trusted services supply actual identity, policy, approval and execution facts.
The coordinator cannot self-attest grants or overwrite specialists' evidence.
Its own readiness remains subject to independent review. Changes append
immutable revisions with reasons, contradictions and history.

## Continuous refresh and visible uncertainty

At case/target registration, show an initial assessment or `unknown / pending`.
Pin an approved reporting policy with source freshness limits, maximum update
latency, bounded periodic reassessment, accountable owner, recipients and
escalation deadline. No infinite refresh, heartbeat-only renewal or implicit
cadence is permitted.

Reassess on observed privilege use/change, new identity/session or delegation,
grant/deny and conditional-access changes, credential/session expiry or
revocation, target/control drift, failed actions, reachability changes, policy/
approval changes, new bypass evidence, source compromise, telemetry loss/
recovery and correction/retraction. Also review at the bounded deadline without
new alerts. These updates never depend on an attacker announcing its privileges.

Invalidate affected current rows immediately when their dependencies change.
Expire them at the earliest applicable source, session, review or record
deadline; unresolved time/health cannot extend validity. Trusted readers check
freshness even if the publisher or browser stops. While reassessment is pending,
show current `unknown`, the reason, last evidenced privileges/time as historical,
and unresolved hostile access or defensive gaps. Evidence expiry does not
revoke an attacker session or prove a reduction in attacker privileges.

Duplicate, delayed or replayed events cannot renew permission evidence, restore
revoked ARDEX authority, or clear a known gap. A recovered heartbeat needs fresh
dependency assessment. Retain original event time separately from arrival time.
Notify authorized owners of adverse changes and reporting failures; retain
delivery/audit state rather than assume acknowledgement.

## Consequences without self-escalation

Use relevant rows to review DNA prerequisites, antigen applicability and the
ability of the attacker to disable a control or its verification. Invalidate
dependent confidence claims under their existing rules; do not mechanically
translate privilege advantage into an antigen confidence level.

Bind required capability/context revisions into proposals and decision packets.
The independent control plane rechecks actual permission, scope, trust-critical
preconditions and approval at dispatch; stale summaries cannot authorize use.
ARDEX permission loss blocks dependent actions, but does not by itself prove a
previously installed control has stopped working. Unknown adversary privilege
does not automatically stop every separately justified, authorized defensive
action; retain uncertainty and enforce that action's own prerequisites.

Escalate insufficient/excessive privileges and suspected control-plane compromise
to the authorized owner with a bounded alternative. Never grant roles, borrow
attacker credentials, bypass policy or activate break-glass access automatically
to improve the comparison. A separately authorized change needs a new context
assessment and normal approval; model instructions cannot supply either.

Learning contains hypothetical comparisons only. Training ground truth stays
separate from what ARDEX could observe; neither proves operational rights.
All actual assessments and access metadata remain in the approved private
customer boundary. Use the [blank section](templates/privilege-assessment.md)
and [synthetic cases](examples/privilege-assessment.md).
