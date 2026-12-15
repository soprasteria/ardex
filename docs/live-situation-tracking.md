# Live situation tracking: screen specification

**Status: full situation screen specification.** A
[limited synthetic dashboard](dashboard.md) now displays offline claims and
record summaries, three graph tabs and a synchronized source-time
timeline/inspector with a latest-output agent rail. The
[implemented graph semantics and limits](dashboard.md#graph-workspace-and-shared-timeline)
are narrower than the full DNA, topology and operational screens below.
No live feed, connector, approval interface or operational
tracking runtime is implemented; the broader screens below remain requirements.
This design uses ARDEX's existing contracts and synthetic examples, not an
imported incident report. No external report code, layout, or customer data was
read or copied for this specification.

## Purpose and data boundary

Give authorized defenders one evidence-linked view of adversary activity,
countermeasure application and outcomes, victim and attacker profiles, Attack
Flow DNA, antigens, and inoculation locations/status. Use **ARTEX**, the project
term, while keeping attribution explicitly unconfirmed unless evidenced.

Repository documents supply role definitions, record contracts, rendering
requirements, and fabricated walkthroughs. They contain no live incident data.
The future screen reads authorized projections from
[private campaign services](../collaboration/storage.md), not Git, filled
repository templates, or a giant HTML file with embedded evidence.

The situation view is read-only. It may navigate to a separately authorized
decision workflow; it cannot approve, execute, retry, deploy, or roll back a
countermeasure. Opening a profile or graph never expands collection authority.

The [UI profiles](user-interfaces.md) determine how this view is delivered:
profile 1 provides terminal summaries; profile 2 uses a simple page polling a
dedicated private projection folder every configurable X seconds while prompts
stay in the CLI; profile 3 adds a separate browser-to-CLI prompt channel through
native IPC. Situation panels remain read-only in both browser profiles. No local
web server is required. The implemented synthetic slice has no prompt channel.

## Main screen

Use a stable overview with linked detail screens and an evidence drawer.
Keep scope, reporting health, unresolved failures, and confidence visible rather
than burying them in a graph or relying on animation to indicate activity.

Show [TLP and PAP](tlp-pap.md) separately in the overview and record details,
including effective restrictions, unknown/conflicting states and profile/policy
references. Scope filtering and handling checks precede delivery; a banner cannot
protect already disclosed data. Mixed views preserve per-record restrictions.

```text
+------------------------------------------------------------------------+
| ARDEX | Campaign / customer / case | MODE (bound) | Reference timezone  |
| Scope + as-of | Feed state / source health | Last update / next review  |
| TLP + PAP | Handling status / policy | Audience / use restrictions     |
+------------------------------------------------------------------------+
| Known activity | Action outcomes | Verified effects | Gaps / decisions  |
| Antigen confidence: level + scope + freshness + unresolved failures     |
| Privileges: native levels / relative access / authority / freshness     |
| Interaction ceilings by target | Policy revision / expiry / exclusions |
+--------------------+--------------------------------+------------------+
| Overview           | ATTACK PATH DNA                 | SELECTED RECORD  |
| Activity timeline  | semantic nodes and edges        | Exact revision   |
| Countermeasures    | observed / inferred / gaps      | Claims / basis   |
| Victim profile     | preventive control overlays     | Source times     |
| Attacker profile   +--------------------------------+ Validation       |
| DNA                | ACTIVITY AND DEFENSE TIMELINE   | Confidence       |
| Antigens           | linked observations and results | Gaps / next owner|
| Inoculation        +--------------------------------+------------------+
| Privileges         | INOCULATION BY LOGICAL LOCATION                    |
|                    | Target | Control | Execution | Effect | Confidence |
+--------------------+---------------------------------------------------+
```

Navigation preserves authorized scope and explicit filters. The header shows
the readable campaign name and stable ID, customer/case, authenticated mode,
case lead, confirmed reference timezone/time-policy revision, and observation
window. Switching context loads a separately authorized view; it is not an
in-place mode change or a cross-customer query.

Also show [coordination mode](collaboration-modes.md), actual shared/disconnected
status, instance/context identity, local continuity readiness, shared checkpoint
age, unpublished work and conflicts. Peer health is scope-filtered and may be
unknown; a disconnected instance must not label a local snapshot globally current.
Deduplicate original records across replicas rather than inflating activity counts.

The overview summarizes the selected scope, not global immunity. Show each
metric's unit, time window, denominator, exclusions, and freshness. Distinguish
event counts, unique observed entities, action attempts, and verified target/path
pairs. Do not label a sighting count "attackers" or a successful API call "evicted."

## Screens and authoritative inputs

All links pin exact revisions and retain source access checks. The screen is
a derived view, not another specialist or a new source of evidence.

| Screen | Information and interactions | Existing inputs |
| --- | --- | --- |
| Overview | Current objectives, known harm, qualified activity, response progress, residual paths, owned blockers and decisions due; select a tile to see its contributing records | `situation-report`, `mission-task`, `agent-assessment`, plus the scoped records below |
| Activity timeline | Behavior, target/entity, attempted/denied/successful/unknown outcome, event and ingestion times, first/last observation, sensor health, claim status, and attribution limits; filter by source, entity, time, or DNA node | `sighting`, `hunt`, `finding`, authorized `evidence-manifest` summaries |
| Countermeasures | Exact proposal/target/control, approval and policy context, execution attempts, independent effect, legitimate-function results, stop/rollback status and owner; open the evidence chain | `action-proposal`, `decision-packet`, `decision-record`, `execution-result`, `validation-result`, trusted workflow/audit state |
| Victim profile | Business functions, service owners, criticality, dependencies, assets/identities, normal constraints, current exposures, declared versus verified controls, and known A/C/I/T impacts or gaps | `subject-context`, `exposure-assessment`, `finding`, `risk-assessment` |
| Attacker profile | Objectives, behavioral hypotheses, supported capabilities, human/automation assessments by action, source reliability, competing explanations, and attribution confidence; view IOCs separately from DNA | `adversary-profile`, supporting findings/sightings |
| Attack Path DNA | Exact graph revision, semantic nodes/typed edges, observed versus inferred links, branches, gaps, required predicates, and target hunt mappings; select a node to see evidence and candidate interruption points | `attack-path-dna`, `finding`, `hunt`, `kill-chain-antigen`, `security-kit` |
| Antigens | Exact DNA/control mappings, supported platforms, compatibility, configuration digests, prerequisites, rollout stages, business constraints, recovery plan, validation and confidence history | `kill-chain-antigen`, `security-kit`, context/exposure dependencies, proposals, validation and `antigen-confidence` |
| Inoculation | Where each control is intended/applied and what is actually verified; target-level location, rollout, execution, effect, service continuity, confidence and drift | Antigen target mappings, `subject-context`, trusted workflow, execution, validation and confidence records |
| Privileges | Adversary versus ARDEX native privilege levels and scoped capabilities, effective rights, separate action authority/readiness, source trust, unknowns and owned gaps | `situation-report` comparison section, `subject-context`, findings/sightings, `agent-assessment`, trusted identity/policy/approval facts |
| Defensive factory, when active | Capacity need, requested/approved/observed resources, reserved/unknown allocations, queues, budgets, deadlines, isolation health, immutable artifacts/checks and separate provisioning/deployment/retirement decisions | Scoped factory `mission-task`, proposals, `agent-assessment`, trusted inventory/accounting/job receipts, execution, validation and `situation-report` |

Factory details follow [the factory design](defensive-factory.md). Label stale
resource/accounting inputs and unresolved allocations explicitly; do not infer
protection from worker health, throughput or a successful build. Show dependencies
that prevent retirement. The screen cannot provision capacity, alter quotas,
approve deployment or control an ARTEX run.

### Taxonomy mappings and unknowns

Apply [the continuous mapping contract](../collaboration/taxonomy-mapping.md)
across the timeline, attacker profile and DNA nodes (ATT&CK and CAPEC separately),
and countermeasures, antigens and inoculation details (D3FEND per action/control).
Show `mapped` or explicit `unknown`, reason, canonical ID/label, catalog/domain
and version, subject claim/outcome, semantic rationale, evidence and assessment
freshness. Candidate and historical labels must be visibly qualified, never
rendered as current matches.

Invalidate on evidence/catalog changes and expired review deadlines, even if no
new feed message arrives. Drill-down exposes last historical mappings, source
restrictions, alternatives, gap owner and next review. Show separate scoped
mapped/unknown subject counts per taxonomy, including missing enrichment and
stale/disputed reasons, with permitted denominators and exclusions. A filtered
view must not hide unknown units or imply taxonomy completeness is detection
coverage, ARTEX attribution, authorization or antigen success.

### Impact in the situation picture

Use the [local impact assessment](impact-assessment.md) in the overview, victim
profile and countermeasure side-effect details. For each asset/service/window,
show AV/TR/IN/CF values, canonical vector, local maximum score or `N/A`,
numeric-weight count out of four, unknown/absent dimensions, evidence/review
status, method version and freshness. Link to the exact risk/context/findings.
Keep observed or suspected harm distinct from projected consequences.

Never label a partial zero as "no impact," equate the local score with STIX
confidence or antigen confidence, or turn an unavailable assessment into a
zero-valued tile. Include response-caused disruption. A schema/export blocker
does not hide the internal assessment or its unknown dimensions.

### Attribution and provenance

Attacker identity, ARTEX use, and autonomous decision-making remain separate
claims. Do not infer them from speed, shared IOCs, a graph match, or a customer
case label. Keep decoy interactions and defender-authored apparent successes
visibly distinguished from actual production effects.

### DNA and evidence navigation

Render abstract action/prerequisite roles as graph nodes, not literal IOCs.
Label edges by their contract type and evidence status; do not turn temporal
precedence into a causal arrow. A control overlay distinguishes **proposed
interruption** from **verified interruption within scope**, with target and
validation revision attached. One target's verified edge cannot color every
platform protected.

Provide an equivalent node/edge table, bounded graph expansion, and explicit
counts of omitted elements within the viewer's permitted scope. Selection links
DNA -> antigen/control -> target -> proposal/decision -> execution -> validation
-> confidence, with gaps represented rather than invented joins.

### Synchronized activity views

Provide linked action-instance, entity/resource, and behavior/technique views
over the same authorized window and snapshot. Selection exposes the underlying
event summaries permitted to the viewer and preserves filters, source times,
coverage gaps, and exact revisions.
Keep unknown taxonomy visible. Grouping actions into techniques or hypothesized
phases must not invent temporal order or hide per-target fan-out and overlap.
Apply the [DNA analysis semantics](../collaboration/attack-path-dna.md).

Show recurrence with a named counting unit, observation window, and coverage:
events, attempts, distinct targets, and complete paths are different measures.
If node size or edge width encodes frequency, give it a legend and textual
equivalent; it must not also imply confidence, impact, or verified interruption.
Duplicate feed delivery must not inflate recurrence.

Keep attempted, denied, successful, and unknown outcomes explicitly labeled.
An unknown result is neither adversary failure nor no impact; a decoy's apparent
success remains distinct from actual access. Color alone cannot carry these
distinctions. Preserve separate confidence and impact attributes rather than
making a frequent or visually prominent path appear better understood.

### Countermeasure success is not one status

Use separate columns; never collapse these dimensions into a green badge:

| Dimension | Display rule |
| --- | --- |
| Proposal/workflow | Show proposed, awaiting decision, released/in progress, stopped, or other recorded workflow state only when supported by authoritative workflow events |
| Interaction policy | Show current target ceiling, exact policy/catalog revisions, action-required level, exclusions and pending ceiling requests separately; category eligibility is not approval |
| Human decision | Preserve `approved`, `denied`, or `revoked`, scope and expiry; a historical approval is not current release authority |
| Execution | Preserve `succeeded`, `failed`, `partial`, `unknown`, or `not-started`; absent result is "no execution result," not success |
| Independent effect | Preserve `passed-within-scope`, `failed`, `inconclusive`, or `blocked`; an unperformed check is "pending," not a fabricated validation record |
| Legitimate function | Show checked/preserved, failed, or unassessed with exact evidence and scope; business acceptance failure prevents overall success |
| Confidence | Show current risk-authored level and freshness separately from the observed result |

Execution can succeed while prevention fails. A transport timeout remains
unknown until reconciled; viewing it must not trigger a retry. Rollback is a
separate linked action with its own execution/effect, never deletion of the
original failure. "Acknowledged" only records notification handling, not closure.

### Inoculation location and status

Use an authorized logical hierarchy, for example business service -> environment
-> region/zone -> platform -> asset or identity. Locations come from verified
`subject-context`; missing values stay unknown. No IP-derived geography,
third-party map service, or inferred topology is needed.

Each row binds target, antigen/control revision, platform mapping, DNA path,
and configuration state within the current campaign/mode/customer/case.
Show intended versus observed location, deployment attempt, effective control
state and drift, last independent verification, residual paths, next owner,
and current confidence. An intended target is not an inoculated target.

Group by platform/service for navigation, but calculate status at target/control/
path granularity. Show distinct asset counts separately. Keep unsupported,
not-applicable-with-reason, pending, failed, and unknown scope visible. Filtering
changes a labeled view, not the mandatory scope of a protection claim; required
failures/gaps remain in the claim summary. Never omit unauthorized records and
then advertise the remaining subset as a complete campaign assessment.

### Interaction ceilings

Show the [five cumulative levels](interaction-levels.md) per selected authorized
target, not a campaign-wide maximum. Separate current approved ceiling from a
requested change and from the minimum level of each proposed action. Include
policy revision/expiry, restrictions, missing prerequisites and required owner
decision alongside technical privilege, action approval and observed effect.

On policy activation, downgrade, expiry or revocation, update affected rows
and release blockers; missing/unavailable authority is not a remembered L5 or
default L1. Historical views retain the policy used then, not current authority.
The screen cannot grant or raise a ceiling; navigation to the independent
authorization workflow never bypasses its checks. Full engagement is displayed
with its exact authorized scope, not an unrestricted-control badge.
See the [synthetic interaction cases](../collaboration/examples/interaction-levels.md).

### Continuously visible privilege comparison

Apply the [privilege assessment method](../collaboration/privilege-assessment.md).
Show both native privilege labels and evidenced technical capabilities per
target/principal/control plane/action, not a global ARTEX-versus-ARDEX rank.
Display the scoped relative result and rationale, evidence/confidence, ARDEX
permission-holding component, usable action and separate authorization state.
Link required defensive capability, source-trust concerns, DNA/antigen
dependencies, gaps, next owner/decision, as-of/expiry and bounded review time.

Event invalidation or expiry shows current `unknown` with last evidenced access
labeled historical; it does not lower attacker privileges or clear unresolved
hostile access. Show known revocations/dispatch blocks immediately, and retain
gaps through filtering. Role labels, a heartbeat or an old approval cannot
restore readiness. The view has no grant-role or auto-escalation control.
See the [synthetic privilege cases](../collaboration/examples/privilege-assessment.md).

### Permanently visible confidence

Apply [continuous antigen confidence](../collaboration/antigen-confidence.md).
For each relevant target/path show `high`, `medium`, `low`, or `unknown`, phase,
claim scope, basis/limitations, evidence-through/as-of time, expiry, and next
review. Missing assessment produces an explicit pending/unknown row.

Freshness failure or invalidation displays current `unknown` and the last
assessed level as historical, retaining known failures. No client-authored
upgrade, arbitrary percentage, averaging away weak targets, or automatic
restoration on a heartbeat. The existing weakest-required-component rule applies;
partial access makes a complete required-scope summary unavailable.

## Live projection and update rules

These are transport-neutral requirements, not implemented API endpoints.
Record the approved reporting/latency/freshness policy; do not choose a network
transport, default refresh cadence, or hosting platform without the stack decision.
Profile 2 requires configurable folder polling, not a streaming service.

| Projection metadata | Requirement |
| --- | --- |
| Bound context | Campaign/mode/customer/case, authenticated audience, authorization and handling-policy revisions, TLP/PAP restrictions, confirmed time policy, and reporting-policy reference |
| Basis | View/contract version, exact contributing record revisions, dependencies, and explicit unavailable inputs |
| Synchronization | Snapshot identity, durable cursor or consistency watermark, event IDs/revisions and gap detection |
| Time and health | Snapshot/as-of, received-through position, source evidence-through times, freshness deadlines, connection state and source-specific health |
| Presentation | Filters, requested window, count units, exclusions, permitted pagination and whether the view is current, paused, or historical |

1. Authorize and build a consistent snapshot plus cursor or consistency watermark;
   accept only updates bound to that same context. Scope checks occur before data
   reaches the client, including counts, graph endpoints, search, notifications,
   and evidence links.
2. Where deltas are used, apply them by event ID and authoritative revision,
   not browser arrival time. Duplicate deliveries do not duplicate actions/counts.
   Conflicting or missing revisions produce a visible gap and bounded
   resynchronization.
3. Apply dependency invalidation, retractions, expiry and telemetry loss to
   affected panels and aggregate claims. Keep historical failures and source
   references; do not silently replace them with an optimistic current state.
4. On streaming reconnect, resume only from a valid authorized cursor. If history
   is no longer available or a gap cannot be closed, obtain a fresh consistent
   snapshot and mark the intervening history incomplete.
5. Recheck deadlines even without new messages. Source freshness, feed health,
   and transport connection are separate: a connected stream can carry stale
   telemetry. Client clock uncertainty cannot extend trusted-service validity.
6. On scope change, revocation, or session expiry, cancel subscriptions and
   invalidate rendered data/caches before displaying another context. Late
   responses from the old context must not repopulate the new view.

For [folder polling](user-interfaces.md), each read obtains a complete validated
snapshot and consistency watermark rather than applying deltas or requiring an
event stream. Reopening/resuming obtains a fresh snapshot and rechecks validity
before showing current state. Partial writes, invalid context, expired access
or denied browser permission are visible failures. Local copies are approved
exports with explicit validity and revocation limitations, not a substitute for
live authorization checks where those are required. Polling cannot establish
source freshness or completeness of activity between reads.

Use explicit connection labels: `initializing`, `connected`, `reconnecting`,
`disconnected`, or `unavailable`. Show source-specific stale/gap warnings
independently. "Connected" never means attack-free or protected. Missing health/
policy information prevents a claim that the view meets its live-update limits.

Pausing auto-scroll does not stop ingestion or reporting. A deliberate historical
snapshot has a persistent **Historical / as-of** banner and a distinct return-to-
current control; it cannot advertise current confidence. If live reception
continues while browsing history, current warning notifications remain separate.
Browser suspension/disconnection must never leave a stale high level labeled live.

## Time, interaction, and accessibility

Display campaign-reference timestamps with explicit zone/offset and original
source values alongside them in timeline/detail views and exports. Follow the
[time contract](../collaboration/contracts/time.md); STIX preserves these through
the permitted companion provenance rather than nonstandard timestamp fields.
Keep unresolved source time
in an "unplaced events" section, not silently positioned by ingestion time.
Order resolved event instants, retain clock uncertainty, and distinguish delayed
arrival from new activity. Service event ordering does not establish causation.

Campaign setup asks for UTC first, confirmed local IANA zone second, or another
zone under [the campaign procedure](../collaboration/campaigns.md). A viewer
cannot silently change that policy by selecting a browser-local display option.

Use clear headings, readable contrast, labeled text/icons in addition to color,
keyboard navigation, visible focus, accessible table/graph alternatives, and
reduced-motion behavior. At narrow widths stack the overview, retaining context,
warnings and confidence before detail. Keep selection/focus stable during
updates; offer a "new events" indicator rather than forcing scroll jumps.
Batch screen-reader announcements; do not announce every changing timestamp.

Empty states distinguish no records in the authorized window, active filters,
unavailable telemetry, and denied access. Explain safe next steps and gap owners
without revealing other tenants or restricted identifiers. Never insert demo
data or zero-valued success tiles as an operational fallback.

## Rendering, exports, and authority

Render record text as untrusted inert content; do not execute embedded HTML,
scripts, URLs, tool calls, or instructions. Use reviewed safe link navigation.
No third-party analytics/fonts/maps, raw incident bundles, or unapproved browser
persistence. Browser caches, downloads, diagnostics and screenshots inherit
source restrictions; apply approved retention and access-revocation behavior.

Exports require scope/release checks and carry snapshot/as-of, timezone,
classification, exclusions, and freshness limits. They are private snapshots,
not live dashboards or evidence that old approval is still valid. Never export
raw restricted evidence through a convenient all-record HTML download.

Any STIX export follows the [STIX 2.1/common-object profile](stix-interoperability.md),
with pinned definitions, correct Impact mappings, schema/semantic validation,
and explicit completeness/blocker reporting. A download is not compliant merely
because its filename ends in `.json`; local impact scores are not standard
confidence values. No export endpoint or download runtime is implemented here.

See the [synthetic screen walkthrough](../collaboration/examples/live-situation.md)
and [proposed view decision](decisions/0003-live-situation-projections.md).
Implementation, event transport, operational policy values, and runtime
acceptance remain blocked on their respective reviewed decisions.
