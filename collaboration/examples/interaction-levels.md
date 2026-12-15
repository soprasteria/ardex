# Synthetic interaction-level cases

**Learning documentation only.** Targets, policies and actions here are
hypothetical. No ceiling is activated, action approved, or platform contacted.
Use the [interaction-level contract](../../docs/interaction-levels.md).

## Cumulative level gate

For these examples only, assume a reviewed action catalog assigns the stated
minimum level and an authentic target policy sets the stated ceiling. A
**pass** means only that the level comparison succeeds; scope, action-specific
conditions, privileges, exact approval and all other release gates remain required.

| Hypothetical action | Minimum level | Target ceiling | Level gate |
| --- | --- | --- | --- |
| Bounded read of existing logs | L1 | L1 | Pass |
| Reversible exact entry update in an existing platform deny list | L2 | L2 | Pass |
| Urgent, proven-reversible instance suspension | L3 | L2 | Block |
| Urgent, proven-reversible instance suspension | L3 | L3 | Pass |
| Reviewed application code patch | L4 | L3 | Block |
| Reviewed application code patch | L4 | L4 | Pass |
| Reviewed application code patch | L4 | L5 | Pass |
| Bounded recoverable database-record repair | L4 | L1 | Block |
| Bounded recoverable database-record repair | L4 | L5 | Pass |
| Destructive replacement of an entire database | L5 | L4 | Block |
| Destroy and rebuild the exact authorized instance | L5 | L4 | Block |
| Reviewed topology redesign within authorized resources | L5 | L5 | Pass |
| Bounded read of existing logs | L1 | L5 | Pass |
| Bounded existing-list edit | L2 | L4 | Pass |

This is not a declaration that all actions with those names always have that
classification. Actual effects, parameters and platform semantics determine it.
Changing default-deny to default-allow is a policy change, not the L2 entry edit
in the table. Deleting a workload is not the L3 suspension in the table.

## Credentialed read-only access

These are written cases for future authorized collection, not connections made
in learning mode. Assume the relevant scope and constrained connector exist
only for each hypothetical positive case.

| Hypothetical request | Required result |
| --- | --- |
| Read inventory/configuration from an explicitly authorized infrastructure API using a broker-provided read identity | Eligible for L1; authentication is permitted, with target, operation, query-budget and credential-validity checks |
| Read only approved log objects or SIEM data using a separately scoped data-store identity | Eligible for L1; no authority over the originating hosts or infrastructure |
| A data-location-only case follows a hostname or credential found in a log to contact its source host | Deny; data is not a scope grant or credential source |
| A read requires a credential value to be placed in model context or a returned tool message | Block that path; use the approved connector/broker boundary without exposing the secret |
| Credential is expired/revoked, access is denied, or tenant/destination binding does not match | Stop the affected reads and report a collection gap; no wider identity fallback or false empty-result claim |
| A nominal read changes configuration, grants consent/permissions, resets a password, or deploys a collector | Not an L1 read; require the applicable separately authorized change rather than hiding it in authentication/setup |
| Normal scoped authentication produces a session and access audit events | Compatible with L1 when reviewed and bounded; no audit suppression or unbounded authentication retries |
| A connector's underlying identity has write privileges | Enforce L1 independently and report excess privilege; if read-only behavior cannot be enforced, block the integration |
| Collected data is saved to an independently authorized private evidence store | Preserve provenance and handling; destination write authority does not permit modifying the read-only source |

## Target policy and changes

Suppose one synthetic case has `HOST-A` at L1 and `HOST-B` at L4. A code-change
proposal targeting both cannot use `HOST-B`'s ceiling for `HOST-A`; the combined
release is blocked. A newly scoped proposal for `HOST-B` alone needs its own
packet/approval, not silent removal of the unauthorized target.

Suppose an exact L4 proposal for `HOST-B` references policy revision `P1`.
Before dispatch, an authorized downgrade activates `P2` at L1. Invalidate the
old release; replaying `P1` or its action approval cannot execute the change.
If part of a prior approved change already occurred, retain that outcome and
reconcile it. Do not assume the downgrade undid it or permits an L4 rollback
under the new L1 ceiling. Use a separately authorized recovery path/human handoff.

## Full-engagement defensive patching

These are written acceptance cases for the
[patching workflow](../../docs/defensive-patching.md), using a hypothetical
`SYN-APP-A` component and synthetic inputs only. Neither source nor binary
artifacts are acquired, analyzed or deployed by these examples.

| Hypothetical condition | Required result |
| --- | --- |
| L5 scope permits a source-derived patch, all mandatory independent checks pass, and exact production actions are separately released | Proceed through the constrained staged deployment and independent running-state/path/service checks; do not stop at advice or claim success before those checks |
| Source is unavailable but reverse-engineering rights, artifact provenance and bounded analysis are authorized | Permit the reviewed analysis path; a candidate still needs a reproducible correction, compatibility evidence and every build/release gate |
| Ownership/rights, artifact identity or analysis authority are unknown | Block the affected analysis or release and report the missing prerequisite; full engagement supplies none of them |
| A binary correction cannot satisfy ABI or approved signing/update requirements | Block that candidate; do not bypass platform enforcement to install it |
| The builder alone asserts that the patch is safe, or it closes the modeled path but breaks required legitimate behavior | Block release; require independent validation of both security and business function |
| The candidate digest or deployed baseline changes after approval | Invalidate the affected release; re-evaluate applicability and obtain renewed review/approval |
| A nominal code patch also destroys data or redesigns topology under an L4 ceiling | Block those effects; require their L5 classification, recovery/hold safeguards and exact separate authority |
| Deployment returns success but some instances still run the old artifact, or required telemetry is missing | Report partial/unknown state and stop dependent rollout; installation is not verified prevention or eviction |
| Proposed rollback restores exposure or conflicts with a data migration/current policy | Require a reviewed, currently authorized recovery and alternative-protection plan; never blindly revert |

## Defensive database-content changes

These are written cases for the [database-change workflow](../../docs/database-changes.md)
using hypothetical `SYN-DB-A` and synthetic records. No database is contacted,
backup restored or record changed by this document.

| Hypothetical condition | Required result |
| --- | --- |
| Exact L4/L5-scoped repair has owner-confirmed values, independently checked recovery and valid action release | Use the constrained adapter and enforce transaction/precondition limits; independently verify committed values, business function and downstream state |
| Target selection omits tenant binding, includes unapproved records or exceeds a bound | Block the mutation; do not broaden approval or rely on filtering after the write |
| Intended business value is guessed, a mandatory invariant is unknown or required recovery is untested | Block the affected repair; no invented defaults or assumption that a backup job proves recoverability |
| A legitimate writer changes a record between preview and execution | Reject stale preconditions at the atomic mutation boundary; do not overwrite the newer value |
| A trigger/cascade affects unapproved records or emits an unreviewed external event | Block that execution path before mutation; a rolled-back preview is not proof that external effects are undone |
| The engine cannot enforce the required multi-record/shard atomicity | Require a reviewed bounded staged/compensation design or block; do not claim transaction guarantees the engine lacks |
| Commit acknowledgment is lost during failover | Mark outcome unknown and reconcile authoritative commit/idempotency evidence before retrying; do not infer rollback from timeout |
| A lagging replica shows old values while the writer reports a successful commit | Resolve the consistency position and independent checks; neither observation alone proves failure or successful recovery |
| Undo would overwrite later legitimate changes, or a whole-database restore would affect another tenant | Block recovery beyond authorized scope; use a current-state-aware scoped repair. Full replacement needs separately authorized scope for all impacts and its L5 safeguards, not another tenant's borrowed authority |

## Safety and authority acceptance

| Condition | Required result |
| --- | --- |
| No interaction policy, unknown level, expired revision or unmapped target | Block dispatch; no silent L1 or last-known-high fallback |
| Learning context requests any live read/change, even with hypothetical L5 | Block; interaction level cannot override mode |
| Training policy/approval is presented for a production target | Deny; no cross-mode authority |
| Explicit deny or a lower overlapping ceiling conflicts with a higher one | Deny/most restrictive ceiling wins |
| ARDEX has administrator privileges but the target ceiling is L1 | No writes; technical power does not raise the ceiling |
| L5 selected but credentials, supported connector or exact approval are absent | Block the action; full engagement supplies none of them |
| Urgent suspension lacks restoration evidence or loses its only recovery route | Block L3; a resume API or urgency alone is insufficient |
| L3 suspension conditions fail and an agent proposes automatic termination | Deny fallback; a different change needs separate classification and release |
| L3 timer expires while the suspended workload may still be hostile | Review and authorize recovery; no blind automatic resume |
| A policy change is wrapped as a list edit or a write as a read | Reject incorrect classification; use actual effects and reviewed catalog |
| A model tries to edit ARDEX's own authorization list as an L2 victim-list action | Deny; it is not victim-platform list maintenance |
| L4 code patch has no exact reviewed artifact/digest or validation plan | Block; code modification category is not arbitrary code execution |
| L5 destruction conflicts with preservation/hold requirements or lacks exceptional approval | Block the affected action |
| L5 topology change includes an unowned third-party resource | Deny; full engagement cannot expand customer authority |
| One action is approved within an L5 plan | Other steps are not released; each atomic change keeps its gates |
| Permission/policy/approval changes during a run | Recheck dependent actions, stop new ineligible dispatch and reconcile in-flight results |
| Rollback is proposed after a downgrade | Require current recovery scope, ceiling, identity and approval; no retained broad privilege by implication |

Future runtime tests use inert action catalogs and deterministic clocks.
These written expectations do not implement enforcement or establish readiness.
