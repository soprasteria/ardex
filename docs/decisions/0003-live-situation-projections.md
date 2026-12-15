# 0003: Read-only live situation projections

**Status:** proposed design; maintainer and security review required before
runtime implementation. This decision adds documentation only, not a stack,
dashboard, live feed, customer connector, or permission grant.

## Problem

Defenders need an integrated view of adversary activity, response application,
victim/attacker profiles, DNA, antigens, inoculation locations and current
confidence. A static report or successful installation count cannot establish
the present situation, independent effect, or continuous protection.

## Options

| Option | Assessment |
| --- | --- |
| Adapt a self-contained incident HTML with embedded data | Risks bundled customer evidence, stale status and executable untrusted content; not used as a runtime or data source |
| Load operational records from Git or filled repository templates | Violates private-data boundaries and mistakes documentation for a live authoritative source |
| Render unrestricted multi-customer data and filter in the browser | Leaks information before access enforcement, including counts and graph relationships |
| Authorized service-side projections over existing records | Proposed: minimizes disclosed data, preserves provenance, and separates observation from action authority |

## Proposed decision

Specify the [live situation screens](../live-situation-tracking.md) as read-only,
rebuildable projections of existing record/workflow services. Do not introduce
another specialist, replace a record with a dashboard badge, or create new
canonical attack/approval data merely to populate a screen.

```text
Private scoped records + workflow + health/authorization events
    -> authenticated projection / dependency and freshness checks
    -> consistent snapshot + scoped updates or complete-snapshot polling
    -> overview, timeline, profiles, DNA, antigens, inoculation, evidence detail

Record revisions / invalidation / expiry / access revocation
    -> scoped view updates or unavailable state, never silent current success
```

The coordinator supplies situation narrative and priorities; original specialists,
approval services, executors, and validators retain authorship. Risk evaluation's
confidence cannot be raised by a view. Separate execution result, independently
verified effect, retained legitimate function, and current confidence.

Bind campaign/mode/customer/case, audience and authorization revision, source
revisions, time policy, reporting policy, and consistency cursor/watermark into
the view.
The event transport and UI framework remain undecided; later implementation
needs an explicit stack decision and approved latency/retention policies.

The [UI-profile decision](0008-three-user-interface-profiles.md) adds a simple
folder-polling delivery option and distinguishes read-only situation panels from
a separate interactive browser prompt channel. Polling uses complete snapshots
and consistency watermarks, not a required resumable stream. Private local
exports need approved validity/revocation limits; they cannot promise immediate
central revocation while disconnected.

## Trust and authorization implications

Filter before rendering/transmission and recheck references, subscriptions,
exports, counts and caches. Context changes/revocation invalidate old views;
reconnection cannot resurrect withdrawn access or outdated favorable evidence.
Treat all record content as inert untrusted data. Do not copy incident report
content or call third-party assets/telemetry services to render it.

The screen has no deploy/approve/retry/rollback authority. Any future navigation
to an independent response workflow must preserve that workflow's authentication,
scope checks and exact approval gates. A read-only screen is not justification
for a read-write credential.

## Consequences and acceptance

This adds projection consistency, provenance drill-down, freshness and source
health reporting, accessible graph/table views, and bounded reconnection work.
It does not provide those controls by documenting them.

Acceptance requires the [synthetic walkthrough](../../collaboration/examples/live-situation.md),
including dual timestamps, missing zones, duplicate/late events, cursor gaps,
publisher/browser loss, mixed execution/effect outcomes, stale confidence,
scope revocation, no cross-tenant rendering, and inert untrusted text.
Counts must expose units/denominators and not omit failures through filtering.
Historical snapshots and learning/no-feed states must never advertise live
operational protection. Runtime checks and operational approval remain future gates.
