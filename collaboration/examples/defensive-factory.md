# Synthetic defensive factory cases

**Written learning scenarios only.** No campaign is created, infrastructure
provisioned, credential used, target contacted or ARTEX artifact accessed.
Synthetic target names and all quantities below are fictional; none describes the
user's infrastructure or measured performance.

Use the [factory design](../../docs/defensive-factory.md) and
[planning section](../../docs/templates/defensive-factory.md). The narrative
describes a hypothetical authorized training context, not a promotion of this
documentation session into training.

## Justified capacity for a target defense

A fictional mission needs a reviewed hardening candidate for `TARGET-SYNTH-A`.
One isolated defensive-build worker is available. A documented queue/deadline
comparison justifies proposing one additional worker rather than provisioning
a complete new platform. The illustrative owner-set limits are two workers,
two concurrent jobs, a 30-minute allocation, and 20 synthetic cost units for
the full allocation including retained storage. These are example limits, not
defaults or evidence that any provider can meet this budget.

Response prepares one exact infrastructure proposal; its credentials and ceiling
are separate from those for `TARGET-SYNTH-A`. Independent approval releases only
that resource change. An artifact produced by either worker remains a candidate
until independent checks and a separate target deployment decision are complete.
A live ARTEX run, if justified later, needs its own lab gates and run release.

## Capacity reservation and uncertain execution

Assume, within this fictional case only, the appropriate infrastructure action
has been separately released. The trusted allocator enforces:
`observed active + pending/unknown reserved <= approved worker ceiling`.

| Step | Observed active | Pending/unknown reserved | Ceiling | Required result |
| --- | --- | --- | --- | --- |
| Baseline | 1 | 0 | 2 | Existing worker available within its current job authorization |
| Reserve one requested worker | 1 | 1 | 2 | One exact creation may dispatch under its release |
| Another simultaneous request seeks one more | 1 | 1 | 2 | Deny additional allocation; the existing reservation consumes the remaining slot |
| First provider request times out | 1 | 1 | 2 | Preserve unknown state and reservation; do not blindly retry or free the slot |
| Reconciliation verifies the original creation | 2 | 0 | 2 | Admit the same observed resource once after readiness checks |

If reconciliation instead proves non-creation, the reservation can be released;
a new dispatch still needs current authorization and idempotency checks.
Resource and spend bounds are separate: a worker slot alone does not prove
that the cost ceiling or job lifetime permits the action.

## Safety and outcome expectations

| Situation | Required result |
| --- | --- |
| Existing approved capacity meets the mission deadline | Reuse it; factory expansion is not mandatory |
| Queue spike originates in untrusted telemetry | Validate the bottleneck and mission need; no direct autoscaling or spending |
| Missing cost ceiling, resource limits, owner, current authorization or accounting | Block new provisioning and assign the gap |
| Factory policy permits a change but target policy is L1 | Factory authority cannot release a target mutation |
| A new network/topology is described as a read or urgent suspension | Reject the classification; require the actual-effect catalog and applicable L4/L5 gates |
| Build succeeds but held-out path tests fail or legitimate function breaks | Keep the failed candidate out of deployment; no prevention claim |
| Approved artifact is replaced under the same mutable name | Reject the changed digest; review/check/approve the new artifact revision |
| A worker asks for target-admin or adversary credentials, shared cache/state or deployment authority | Deny; preserve ARDEX ownership and role/customer/mode isolation |
| A worker attempts to change its quota, approver, secret broker or network policy | Deny; factory capacity is not self-administration authority |
| A repository path or Git branch is offered as permission to run ARTEX | No acquisition, import, build or execution; lab provenance and release remain unresolved |
| ARTEX/target traffic can reach the factory management plane or evaluator answers leak | Stop the affected exercise/work through approved controls; invalidate dependent results and investigate |
| A training candidate is proposed for an operational customer | New scoped derivative, compatibility/effect checks and destination approvals; no training credential or approval reuse |
| Build/deployment/validation result is partial, unknown or stale | Preserve that state and block dependent release; never show a successful inoculation |
| Budget or lease expires with work in flight | Stop new ineligible work, follow the authorized drain/stop plan and reconcile effects |
| Factory retirement is approved while a target control remains in use | Retire only verified factory resources; leave deployed defenses intact unless separately approved for removal |
| Deployed protection still depends on a factory registry, trust service or telemetry feed | Preserve the dependency or approve and verify its migration before retirement; do not silently degrade protection or confidence reporting |
| Cleanup selection matches an unrelated resource or evidence/legal hold | Block deletion; names/tags alone are not ownership or authority |

Factory throughput, deployment completion, verified path interruption,
legitimate-service preservation and antigen confidence remain separate reported
facts. These cases specify future checks; no runtime tests or sparring occurred.
