# Multi-customer incident response

ARDEX is not operational yet. Use each customer's established incident-response
plan and authorized security tools now; do not wait for framework development.
This document provides coordination requirements, not authority to act.

This is the [`operation` mode](operating-modes.md) process: the organization and
infrastructure are real, and the adversary is not managed by the defender.
There is no assumed attacker pause, reset, or safe replay. An ARDEX stop halts
its own activity, not the attack; maintain an authorized responder handoff and
reconcile any partial defensive effects.

The future [nine specialist roles](../agents/README.md) support this process
through [customer-scoped records and handoffs](../collaboration/README.md).
The command-and-control agent assists, but never replaces, the accountable human
incident commander. None of these agents is operational yet.

## Establish a separate incident boundary per customer

Select or register the [attack campaign](../collaboration/campaigns.md) with a
unique readable name and stable ID. At creation ask for its reference timezone:
UTC first (recommended), then confirmed user-local IANA zone, then another zone.
Bind that choice and revision to each authorized customer case; do not infer
an event's source timezone from the campaign selection.

Assign an incident commander and system owners. Record authorization, asset
scope, severity, business impact, approved communications, evidence location,
response authority, and legal/contractual notification duties in the private
incident system. Do not put active incident details in repository issues.

Separate customer workspaces, identities, evidence, timelines, communications,
and action queues. For a shared campaign, coordinate only explicitly approved,
de-identified indicators. An action or approval for one customer never applies
to another.

## Preserve and triage

Use scoped read-only collection first. Preserve relevant identity, endpoint,
network, DNS, cloud control-plane, application, and security-tool logs as
available and authorized. Preserve exact source times, zones/offsets, precision,
and clock uncertainty, alongside UTC instants and campaign-reference values
under [the time contract](../collaboration/contracts/time.md). Flag unresolved
times rather than guessing; protect original evidence and custody records.

Correlate high-volume activity, unusual outbound connections, security-tool
disabling, public-facing exploitation, API authorization anomalies, credential
exposure, and identity compromise. These are investigation leads, not proof of
ARTEX. Prioritize affected critical services and verified attack paths rather
than relying on a tool label.

## Contain and recover

An authorized human selects customer-tested playbooks and assesses business
impact before isolating hosts, revoking access, blocking traffic, patching, or
changing configuration. Preserve evidence where feasible without delaying
necessary authorized containment. Record expected effects, approval, actual
outcome, and a recovery plan.

Verify containment independently, reconcile unknown or partial results, restore
services from trusted baselines, rotate affected credentials, and monitor for
recurrence. Do not blindly retry disruptive actions or promise that isolation
reversed an action already completed.

## Coordinate at scale

Use separate customer queues and priorities, with explicit handoffs and capacity
limits. Keep incident commanders informed of delayed or blocked actions.
Security-tool unavailability or automation failure must lead to a visible human
handoff, not a success-shaped result.

Maintain concise, evidence-backed updates through approved private channels.
After recovery, capture root causes, detection gaps, containment latency,
business impact, and lessons learned. Bring back only release-approved
synthetic scenarios or sanitized improvements to ARDEX.
