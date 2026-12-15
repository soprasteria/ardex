# 0012: Dependency-free, synthetic-only browser dashboard

**Status:** the user explicitly selected this bounded implementation: plain
HTML/CSS/JavaScript, no server, no embedded CLI, no frontend dependencies, public
synthetic snapshots only. This is a profile-2 engineering slice, not approval for
customer exports, authenticated live projections or training. Independent
deployment/security review and native browser/OS verification remain required.

## Problem and choice

Provide the read-only interface from [decision 0008](0008-three-user-interface-profiles.md)
without choosing a frontend framework, hosted origin, native bridge or listener.
An ordinary browser cannot silently read a filesystem path. Use an explicit
read-only directory grant when available, otherwise a manually selected
historical JSON snapshot. Never work around browser/enterprise restrictions.

Package local HTML, CSS and classic JavaScript with the existing Python wheel.
Classic scripts avoid local-file ES-module origin restrictions. The page also
opens directly from the checkout; operators need only an installed browser.
Python supplies a one-shot `dashboard` projection export, not a background
service, browser launcher or prompt channel. Browser-test tooling is optional
development tooling, not an operator or frontend dependency.

## Data flow and format

```text
Explicit synthetic fixture context + matching read-only SQLite transaction
    -> bounded public synthetic projection
    -> same-directory temporary file + atomic replacement of ardex-dashboard.json
    -> explicitly selected directory / file
    -> validated, context-pinned, read-only browser view
```

`ardex.dashboard/3` includes the full fixture context, public-synthetic audience,
unverified producer label, separate TLP/PAP restrictions, export clock,
source-record revisions/digests, earliest source expiry and a consistency
watermark. It contains record summaries and the latest finding revision's
reported claims with original and UTC timestamps. Older record revisions stay
in the evidence index; they do not inflate current-claim counts. No real health,
coverage, attribution, effect, DNA, antigen or approval values are invented.

The user-requested graph workspace stays within this stack and trust boundary:
three top tabs, a nine-role output rail, a time-scoped inspector and one
play/pause/scrub/replay controller. Dependency-free SVG and an equivalent table
replace neither the original audit tables nor the record store. Version 1
snapshots remain readable. Version 2 adds nullable principal/resource access
bindings joined from the explicitly supplied fixture only when its manifest,
claim and original source time match the stored evidence. This avoids both prose
parsing and changing persisted records merely to draw an infrastructure view.
An unmatched source blocks export; unbound claims retain unknown endpoints.

The user's data-marking requirement adds per-record TLP/PAP pairs in version 3;
versions 1 and 2 retain their explicit envelope inheritance. Claims inherit their
owning finding's pair. Exact TLP and PAP filters intersect on each data item,
across the graph, contributor rail, inspector, timeline contents and audit.
Filtering a dependency never restores it through graph expansion or inspection.
Derived graph elements retain the markings of their displayed contributors.
Filters preserve the timeline's clock and steps, paused generations and immutable
source data. A retained record cannot be silently relabeled during polling.

The alternative of assigning fixed CLEAR badges to the viewer is rejected.
Dataset summaries describe labels only; comparing colors cannot establish an
audience or permit actions. Known non-CLEAR labels are supported as simulated
metadata on public fabricated inputs, not as authorization to import protected
data. Missing/invalid values are rejected, not downgraded to CLEAR. This does
not implement the independent TLP/PAP enforcement design.

The alternative of inventing causal edges from chronology or endpoint roles
from text is rejected. Relationship edges retain explicit reference semantics;
attack/infrastructure graphs display reported access, not verified DNA or
network topology. No customer incident HTML is read or copied.

The timeline reconstructs source-time membership in one exported generation,
not historical investigator knowledge. Unresolved times stay unplaced; later
record provenance is explicitly qualified. Agent outputs require record
creation at or before the cursor. Pause/replay pin the whole generation while
folder validation continues; invalidation clears both current and pinned data.
Play jumps to the latest validated snapshot. Replay advances from the cursor
to the pinned end at a configurable 0.1-60 seconds per step, default one second.
It stops there; it does not loop or auto-follow newer data. Graph rendering is
paged at 48 nodes with visible omitted-element/link counts, selectable references
and reduced-motion-aware, bounded activity pulses.

Limit the file to 2 MiB, 1,000 record summaries and 1,000 claims. Export failure
does not replace a prior complete generation. Output must be outside any Git
checkout, separate from UI assets, in an operator-created dedicated local folder.
Only the fixed filename is read; no enumeration, recursive discovery, uploads,
browser persistence, remotely loaded assets or shell dispatch. All imported strings
are rendered as text.

The page pins all context fields until explicit clear/reselection, rejects
out-of-order exports and inconsistent record references, and allows only one
read at a time. Polling is configurable from 1 to 300 seconds (default 5).
Poll success, export age and source expiry are separate; a stopped writer's
export becomes stale after 60 seconds. Source expiry is never renewed by a
fresh export. Manual imports are always historical. Errors clear the displayed
projection; paused views are explicitly historical. Resume/focus rechecks
freshness, and late reads from a previous selection cannot restore its data.

## Trust boundary and limitations

Identifiers, labels and hashes are simulation inputs, not authentication or
authorization. Unknown/non-public profiles and unsupported fields are rejected,
but schema checks cannot detect real data falsely labeled synthetic. Never
select actual customer, evidence, credential or ARTEX storage.

Python reuses the lexical-before-I/O adversary/path checks. The browser denies
ARTEX-named handles and reads only the declared filename; browsers do not reveal
ancestor paths or reliably expose aliases. A picker grant is not an isolation
boundary. [Independent OS/network separation](../adversarial-separation.md)
remains necessary; this prototype is unsuitable for protected material.

No signatures, protected audit, private-export permissions or revocation service
exist. The page does not claim current operational state even for an unexpired
synthetic export. Unknown services stay unknown, not zero or healthy.

## Acceptance and rollback

Use synthetic Python export tests, dependency-free Node tests for browser state
and validation, and optional Playwright local-file smoke tests. Check atomic
publication, bounded input, isolation, stale/resume behavior, failed reads,
context switches, inert markup, unsupported/denied folder access, packaged
assets and no network requests. A mocked directory handle is not native picker
compatibility evidence. Document the combinations actually exercised.

Graph acceptance also covers all three views using the same cursor, empty agent
actions, source/record clocks, unresolved times, selection invalidation,
pause/update/resume and replay end/speed behavior, failed reads while paused,
legacy endpoint gaps, inert inspector strings and keyboard/mobile access.
Marking acceptance covers mixed values, PAP:WHITE preservation, combined filters,
hidden references, empty matches, legacy inheritance, live updates and clearing
previously selected details without rewriting history.

Rollback removes the dashboard assets/command through reviewed changes. It
does not delete operator-owned snapshots or SQLite records. No live action or
database migration is introduced.
