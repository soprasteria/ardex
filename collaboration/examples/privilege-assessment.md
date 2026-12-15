# Synthetic continuous privilege comparison

**Learning documentation only.** All principals, assets, policies and outcomes
below are fabricated. No permission was inspected, granted or exercised.
These are expected report states, not full records or passed runtime tests.
Apply the [privilege method](../privilege-assessment.md).

## Initial comparison

Assume one hypothetical training case whose user has confirmed UTC. At
`2026-12-04T18:00:00Z`, assume fresh, independent evidence supports the bounded
states below. ARTEX attribution remains unknown. Each named adversary principal
is a particular evidenced session, not all access the adversary could possess.

| Row and capability | Adversary technical access | ARDEX technical access | Relative result | ARDEX execution/defensive gap |
| --- | --- | --- | --- | --- |
| R1: change protected security settings on `HOST-A` | `ADV-H1` demonstrated local SYSTEM-equivalent control | `ARD-COLLECTOR` is read-only and has a verified denial for this capability | `attacker-advantaged` | Host changes unavailable through this connector; assess an independent containment plane |
| R2: revoke the specified session in `TENANT-A` | `ADV-T1` is constrained by a verified permission evaluation denying session administration under these conditions | `ARD-EXEC1` has verified scoped session-revocation permission | `ardex-advantaged` | Supported action, but human approval is pending; no dispatch |
| R3: read a specific evidence directory on `HOST-B` | `ADV-H2` has evidenced read access to that directory | `ARD-COLLECTOR` has independently evidenced read access to the same directory | `comparable-within-scope` | Authorized read scope only; no inference about write or administrative rights |
| R4: host administration versus upstream network isolation | `ADV-H1` has host control | `ARD-NET1` has scoped network-control permission on a separate plane | `not-comparable` | Different capabilities; a separately approved isolation action might constrain the path, subject to independent verification |
| R5: application role administration on `APP-A` | Suspected use of a privileged identity, but no verified effective rights or use | `ARD-APP1` has verified scoped administrative permission | `unknown` | Do not infer ARDEX advantage merely because attacker evidence is incomplete |

The report contains five comparison rows: one attacker-advantaged, one
ARDEX-advantaged, one comparable, one not-comparable and one unknown.
These are not five distinct assets or a "20% advantage" score.
R2 does not imply that every attacker session lacks administrative rights, and
R4 does not prove containment. No union of ARDEX identities becomes a model-held
superuser credential.

## Revocation, expiry and recovery

At `2026-12-04T18:01:00Z`, a trusted event revokes `ARD-EXEC1`'s R2 permission.
Invalidate the old comparison immediately and show current `unknown / updating`
with the revocation and dependent dispatch block prominent. After current
permission evaluation confirms both named principals are denied, R2 becomes
`comparable-within-scope / both denied`, not defender advantage or readiness.
An approval arriving later cannot override that technical denial.

Suppose R1's attacker evidence becomes stale at `2026-12-04T18:02:00Z` under
the fixture's explicit policy, with no new observation. Its current comparison
becomes `unknown / stale`; the demonstrated SYSTEM-equivalent access stays
historical with an unresolved hostile-access warning. It must not be relabeled
"user-level," revoked or evicted. These times are fixture values, not default
ARDEX reporting intervals.

A replay of R2's earlier permission snapshot or a heartbeat from R1's sensor
cannot restore the old comparison. Reassessment needs current dependencies.
If the attacker can modify that sensor, a positive self-report cannot by itself
restore trust; request independently sourced evidence within existing authority.

## Future acceptance cases

| Condition | Required result |
| --- | --- |
| Attacker succeeds despite a declared policy denial | Preserve observed capability and contradictory policy; investigate, not silently report no access |
| One denied attacker request but another route/session is unassessed | Denial remains bounded; no global attacker ceiling or ARDEX superiority |
| ARDEX has an admin role but an explicit resource deny | Report effective denial for that resource, not role-name superiority |
| ARDEX has permission but lacks approval, reachability or a supported action | Keep technical privilege separate from blocked/unknown execution readiness |
| Same capability but a required condition or source is unknown | `unknown`, not `not-comparable` to hide missing evidence |
| Publisher stops or client sleeps past the earliest deadline | Reader marks affected current comparison unknown without waiting for a new event |
| Permission or approval is revoked; old events arrive later | Dependent dispatch remains blocked; replay cannot restore authority |
| Deception emits an apparent administrator-success message | Fabricated success does not establish real administrative privilege |
| Attacker can tamper with the shared sensor/control plane | Expose trust risk and seek independent evidence; no self-certification |
| Filter hides attacker-advantaged/unknown rows | Preserve required-scope gaps and counts without exposing unauthorized rows |
| Lower host privilege but an independently managed response plane exists | Evaluate that scoped defensive option, not automatic role escalation |
| Training ground truth reveals unknown operational-style privilege | Keep ground truth and observed assessment distinct; do not transfer proof across modes |
| Antigen control relies on a permission or integrity assumption that changes | Reassess/invalidate the dependent claim, not every unrelated control |
| Connector credential expires after deployment | Block dependent operations; do not infer that the installed control ceased enforcing |
| Missing tenant binding or a proposed cross-customer credential union | Deny access/comparison; never choose a default tenant or share authority |

Use deterministic clocks and inert permission fixtures when a runtime exists.
No live probes, privilege escalation or customer systems are part of these cases.
