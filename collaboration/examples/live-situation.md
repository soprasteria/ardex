# Synthetic live situation screen walkthrough

**Learning documentation only.** This is a written screen fixture, not a live
feed, simulation run, actual approval, or measured protection. Every identity,
location, result and timestamp below is fabricated; short IDs are narrative
labels, not complete contract records.

Use the [screen specification](../../docs/live-situation-tracking.md) and the
[DNA-to-antigen example](defensive-antigen.md). The hypothetical campaign user
confirmed UTC as reference timezone; no real campaign/timezone was created.

## Opening view

The screen describes a hypothetical training case in a single synthetic tenant.
Its header must say **SYNTHETIC SNAPSHOT / NOT LIVE**, with bound scenario mode
`training`, reference timezone UTC, and as-of `2026-12-04T17:00:00Z`.
It is still learning documentation about a possible training case.

Victim profile `CTX1` describes a fictional document service with two file-service
assets and two application resources. Approved reading and authorized access
provisioning must continue. Site/zone names below are logical fixture labels.

Attacker profile `ADV1` describes a suspected authorization-change path;
identity, ARTEX attribution, and human/agentic decision authority are unknown.
No face, actor nationality, certainty percentage, or invented ARTEX version is
shown. Suspicious activity remains evidence-qualified.

DNA `DNA1` contains denied read A, applied grant B, and successful read C.
The `B enables C` dependency requires evidence independently of timing. Antigen
`ANT1` proposes a protected grant path, with file mapping `c-file` and application
mapping `c-app`. The graph points to the four target-specific rows below; it
must not mark the whole DNA interrupted based on one successful target.

## Inoculation and countermeasures

All four rows are required target/control/path pairs for the hypothetical claim,
each with one target and one illustrative action attempt. They share DNA path
`B-to-C` and the same antigen revision. A complete private record would pin exact
configuration, authority, execution, validation and confidence references.

| Target | Logical location | Control | Execution result | Independent effect | Legitimate function | Current success confidence |
| --- | --- | --- | --- | --- | --- | --- |
| `T1` | Document service / lab / zone-a / file-1 | `c-file` | `succeeded` | `passed-within-scope` | Preserved within checked scope | `high`, deployed, fresh |
| `T2` | Document service / lab / zone-a / app-1 | `c-app` | `succeeded` | `failed`: alternate grant path remains | Preserved within checked scope | `low`, deployed, fresh |
| `T3` | Document service / lab / zone-b / file-2 | `c-file` | `unknown`: result timed out | `blocked`: state reconciliation required | Unassessed | `unknown`, deployment state unresolved |
| `T4` | Document service / lab / zone-b / app-2 | `c-app` | `not-started`: awaiting approval | Pending; no validation record | Unassessed on target | `medium`, conditional predeployment prediction |

For this fixture, suppose risk's independent records support the stated levels,
all necessary approval/evidence references for the completed actions exist, and
`T4` has applicable independent evaluation supporting a conditional prediction.
These are narrative assumptions, not proof supplied by this table. No forecast
level is computed from the execution label alone.

The overview reports **4 required target/control/path pairs / 4 distinct targets**:
execution `succeeded` 2, `unknown` 1, `not-started` 1. Effects are passed 1,
failed 1, blocked 1, and pending 1. These counts are separate distributions.
It must not say "two targets protected" from the two successful executions.
Combined success confidence is **unknown**, with **one known failed effect**
prominently retained; no overall success claim is permitted.

Selecting `T2` opens the applied configuration, execution result, failed
validation and residual-path evidence. Selecting `T3` shows the timeout and
reconciliation owner; there is no automatic retry control. Filtering to `T1`
shows one visible row but leaves the required-scope failure/gap summary intact.

## Impact panel

For a separate fictional assessment slice, use the
[impact example](impact-assessment.md): vector
`SSG-STIX-IMPACT/2.1/AV:LDNC/TR:PA/IN:PMS/CF:SL`, local score 65, with four
numeric-weight dimensions. The panel retains suspected confidentiality loss
as suspected and links the exact assessment, service context and window.
It must not say "65% impact" or use 65 as an antigen confidence value.

A second slice with `AV:NI/TR:UA/IN:U/CF:U` has local score 0 but three unknown
dimensions. Display **incomplete impact assessment**, not "no harm." Its
traceability/integrity STIX export blockers are visible without removing the
unknown values from the internal view.

## Privilege panel

Use the separate [synthetic privilege comparison](privilege-assessment.md) to
exercise native levels, attacker-advantaged host access, technically
ARDEX-advantaged session administration awaiting approval, incomparable control
planes and unknown attacker rights. The screen links each row to its evidence
and exact target/capability, never joins it to an inoculation target by label
alone or treats technical advantage as executable authority.

Revocation immediately exposes dependent dispatch blocks; stale attacker
evidence retains last demonstrated access and an unresolved-access warning.
Neither event proves eviction or permits automatic ARDEX privilege escalation.

## Timeline and updates

The fabricated source value `2026-12-04T11:58:00-05:00` is displayed alongside its
UTC campaign rendering `2026-12-04T16:58:00Z`. If it arrived at
`2026-12-04T17:00:30Z`, it is a late arrival, not an event at ingestion time.
A separate source value `2026-12-04 16:59:00` without a verified zone remains
unresolved in the unplaced-events section.

Assume, for this narrative only, that `T1`'s current confidence expires at
`2026-12-04T17:05:00Z` under its recorded policy. That expiry is not a default
reporting cadence for ARDEX. At `2026-12-04T17:01:00Z`, a hypothetical telemetry-
loss event invalidates the supporting evidence earlier:

- `T1` shows current `unknown / evidence invalidated`; last assessed `high` and
  the original validation remain historical, not erased or displayed as current.
- Execution still says `succeeded`. Current verified-effect coverage falls from
  1 of 4 to 0 of 4; historical validation outcomes remain 1 passed, 1 failed,
  1 blocked, 1 pending. Evidence loss is not proof that the control stopped working.
- `T2`'s known failure persists. A heartbeat or replay of the old `T1` confidence
  revision cannot restore a current high rating or clear a failed target.

## Future acceptance cases

| Input or operator action | Required screen behavior |
| --- | --- |
| Duplicate execution update | Counts and action attempts remain unchanged |
| Late sighting with resolved event time | Insert at its event time with late-arrival label, without inventing causal order |
| Missing source timezone | Preserve original; keep event unplaced rather than assuming UTC |
| Feed cursor gap | Visible incomplete state, bounded resync, no claim of continuous coverage |
| Connected feed with stale source | Show connected transport and stale source separately; expire affected confidence |
| Browser sleeps past `T1`'s expiry | On return show unknown/stale before advertising a current assessment |
| Filter hides `T2` or viewer lacks required evidence | Do not turn the remaining subset into whole-scope success; preserve authorized gap/failure information without leaking restricted details |
| Session revoked or customer changed | Clear old scoped view/subscription; late old-context data cannot reappear |
| Attacker-controlled text contains markup or instructions | Display inert text, never execute it or mutate scope |
| Viewer opens historical snapshot or exports it | Prominent as-of and expiry; no live badge or reusable approval |
| Learning context has no live feed | Documentation/no-feed state, not fabricated activity or zero attacks |

These are acceptance expectations for a future implementation, not tests that
currently exist or have passed.
