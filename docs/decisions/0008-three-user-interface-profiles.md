# 0008: Three user-interface profiles without a required local web server

**Status:** proposed implementation design; maintainer and security review
required before runtime work. The three interfaces are requested requirements,
but the stack, browser bridge and compatibility matrix remain undecided.
The later [decision 0012](0012-synthetic-browser-dashboard.md) selects and bounds
the synthetic-only profile-2 implementation; it does not approve the complete
profiles or choose an interactive bridge.
[Decision 0018](0018-loopback-web-interface.md) replaces the no-local-server
requirement for the read-only profile 2 with a loopback-only `ardex ui` server.

## Problem

ARDEX needs full terminal operation, a simple live browser dashboard alongside
the terminal, and a shell-launched browser interface that submits prompts to the
CLI and displays its results. Some hosts prohibit local web servers. Minimize
operator installations without pretending that ordinary pages can access a
shell or arbitrary folders.

## Options

| Option | Assessment |
| --- | --- |
| CLI only | Required profile 1 and fallback; no browser dependency |
| Plain page polling a user-granted projection folder | Proposed profile 2; simple and read-only, subject to browser/origin/permission limits |
| Native CLI bridge using an isolated browser's OS pipe | Candidate for profile 3; no TCP listener, but launcher and browser support require verification |
| Extension plus Native Messaging | Alternative native bridge; requires explicit extension/host installation and policy approval |
| Local HTTP/WebSocket server | Not a baseline dependency; incompatible with the no-listener requirement |
| Standalone WebView application | Possible separately reviewed packaging alternative, not equivalent to the requested ordinary-browser interface |
| Page evaluates commands or drops shell scripts into a watched folder | Rejected: no ordinary browser shell capability and no acceptable generic command-execution boundary |

## Proposed decision and data flow

Adopt the [three-profile specification](../user-interfaces.md). Keep one scoped
ARDEX backend and its existing authority model; do not add an agent or executor.
Profile selection is independent of mission mode and target interaction level.

For profile 2, an authorized writer publishes a minimal complete snapshot into
an approved private folder; a plain page reads it at configurable X-second
intervals. This supplements the transport-neutral
[live-view decision](0003-live-situation-projections.md) with full-snapshot polling,
not a mandatory event service. Local-file compatibility must be verified; denied
or unsupported folder access is a visible limitation, not a bypass opportunity.

For profile 3, the shell starts the CLI/bridge and browser. Browser prompts travel
through session-bound native IPC to the CLI; responses and permitted projections
return over that channel. Evaluate the pipe candidate first for approved Chromium
deployments, and record any Native Messaging installation requirements before
choosing it. No native bridge or dependency ecosystem is introduced by this ADR.

## Trust and authorization implications

The browser is neither an approval authority nor a generic shell. Bind audience,
context and freshness before exporting/rendering; prevent cross-context reuse.
Local snapshots remain confidential derivatives subject to approved storage,
retention and bounded revocation limits. A folder grant does not authorize its
contents, and offline clients cannot guarantee immediate central revocation.

An interactive prompt remains a request to ARDEX, not execution authority.
Independent policy, authenticated approval and constrained executors keep their
existing roles. Disconnection does not establish cancellation or reversal.

## Consequences and acceptance

The CLI remains usable on restricted hosts. The simple dashboard avoids a
required service but accepts browser compatibility and timer limitations.
Full browser interaction needs native integration; a universal zero-install
ordinary-page shell wrapper is not claimed.

Review the stack, exact snapshot format/provenance checks, native protocol,
browser/OS matrix, packaging and local-data policy before implementation.
Acceptance requires the [profile-specific synthetic cases](../user-interfaces.md),
existing projection/isolation gates, and verification of no unintended listeners.
No working CLI, browser runtime or compatibility test result is implied.
