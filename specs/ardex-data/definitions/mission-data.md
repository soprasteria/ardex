# Mission data model

This definition states **what data ARDEX handles, where each item lives, who
writes it, who consumes it and in which format**. It applies to every
`<attack-key>-main` and worker branch, and to the supervised training
campaign branch `<campaign>-<increment>` (which plays the attack-`-main`
role for its whole campaign, per the campaign branch rule). Root `main` only
carries the empty folders and the unbound templates named here.

The overall goal of all roles is to **cure the victim from the attack and make
it resistant to the attacker's next attack without impacting the victim's
legitimate business activity**. Every data product below exists to serve that
goal. Producing a file is never by itself an approval, a deployment or proof
of defensive success.

All other rules still apply unchanged: [data contract](data-contract.md),
[identifiers](identifiers.md), [Git workflow](git-workflow.md),
[handling](handling.md), [standards](standards.md) and
[acceptance gates](acceptance.md).

## Agents work in parallel through storage

Roles run continuously and concurrently, possibly as several ARDEX instances.
They never call each other directly. They collaborate only through this
repository:

1. Read the pinned attack-main snapshot, plus an explicit own-worker overlay.
2. Detect new or changed inputs using `indexes/` and the other roles'
   `activity/` events.
3. Produce or update their own data products in their own role folder.
4. Commit each logical change on the owned worker branch and write one activity
   event describing it.
5. Promote confirmed data to attack-main so the other roles and instances
   consume it.

A role writes **only** inside `agents/<own-role>/`, plus the shared areas it is
explicitly listed as writer for below. To change another role's data, submit
your own record (contribution, correlation, request, challenge or feedback) and
let the owning role integrate it. Role objectives, standing tasks and the
request, response, feedback and handover records are defined in
[agent exchange](agent-exchange.md).

## Layout of an attack branch

```text
evidence/raw/ manifests/ custody/      collected raw data and its integrity (evidence-service)
agents/
  threat-intelligence/
    stix/objects/<type>/<id>.json       canonical STIX 2.1 graph, one object per file
    stix/companions/<type>/<id>.yaml    repository metadata for each canonical object
    stix/curation/<contribution>.yaml   decision taken on each STIX contribution
    profile/                            adversary profile and intelligence sources
  investigation/
    analysis/                           complete detailed analysis and qualifications
    dna/<dna-key>/<revision>/           Attack Path DNA revisions with embedded context
  detection/
    detections/<detection-key>/         detections developed and deployed
    alerts/<date>/<alert>.yaml          alerts gathered from deployed detections
    tracking/<track-key>/               live tracking of the attacker with decisions
    hunts/<hunt-key>/                   DNA-based hunts and their results
  response/
    posture/<item-key>/                 defense posture: plans, scripts, playbooks...
    antigens/<antigen-key>/<revision>/  Attack Kill Chain Antigens (D3FEND)
    kits/<infra-key>/<platform-key>/<kit-key>/   security kits to inoculate
  victim-profiler/
    profile/                            victim structure, business and legitimate activity
  <every-role>/
    activity/<YYYY-MM-DD>/<event>.yaml  visible agent activity, one file per event
    stix-contributions/<uuid>.json      STIX bundles proposed to threat intelligence
    exchange/requests/ responses/ feedback/ cursors/   asks, returns, feedback, read positions
```

Other roles (`vulnerability-management`, `risk-evaluation`, `deception`,
`command-and-control`) keep their existing artifact areas from the
[artifact catalog](artifact-types.csv) and also publish `activity/`,
`stix-contributions/` and `exchange/`.

## Shared keys

| Key | Owner | Rule |
| --- | --- | --- |
| `<infra-key>` | victim-profiler | Lowercase slug of a defended infrastructure: a site, network, data center, cloud tenant/account or OT zone |
| `<platform-key>` | victim-profiler | Lowercase slug of a technology platform where behavior executes: directory service, endpoint OS family, cloud control plane, hypervisor, business application, OT controller family |
| `<dna-key>`, `<detection-key>`, `<hunt-key>`, `<track-key>`, `<item-key>`, `<antigen-key>`, `<kit-key>` | owning role | Lowercase slug, unique within the attack branch; never reused for a different subject |
| STIX ID | creator | `type--UUID`. SCOs **must** use the deterministic UUIDv5 from their ID-contributing properties (a STIX 2.1 recommendation made mandatory here), so concurrent instances observing the same IP/file/account converge on one ID. UUIDv4 for SDOs/SROs |
| Revision folder or file | owning role | `<revision-uuid>`; immutable once committed |

Slugs use `^[a-z0-9]+(?:-[a-z0-9]+)*$` and at most 64 characters. They are
readable handles, not authorization or STIX identities.

## Two kinds of files

| Kind | Examples | Update rule |
| --- | --- | --- |
| **Immutable revision** | qualification, tracking decision, correlation, alert, hunt run, test result, status transition, DNA and antigen revisions, curation decision, activity event, STIX contribution | Never edited after commit. Corrections create a new file with `supersedes` |
| **Current-state document** | canonical STIX object file and its companion, `analysis.md`, `evidence-review/<manifest-id>.yaml`, `track.md`, `detection.yaml`, `hunt.yaml`, `item.yaml`, `kit.yaml`, victim profile files (`organization.md`, `activity.yaml`, `infrastructure.yaml`, `platform.yaml`, `baseline.yaml` and their `.md`) | Edited in place by its owning role only. Each accepted state is preserved by the attack-main promotion history; lifecycle items and companions carry an incrementing `revision` and the previous digest |

Current-state documents are the explicit exception to the data contract's "one
immutable revision per file" rule. They exist so that readers, the web UI and
`cti-stix-visualization` always find the current state at a stable path.
Every status change of a current-state document also writes an immutable
transition or decision record. The history of a decision is therefore never
only in Git commits.

## 1. STIX knowledge graph (threat-intelligence)

The canonical knowledge about the attack is a **pure STIX 2.1 graph**. It covers
the actor, campaign, attack, behavior, victim, observations, detections,
qualifications, impacts, DNA, antigens, defense posture and kits.

**Writer:** `threat-intelligence` only. It creates, updates, deduplicates and
keeps the graph accurate and referentially complete. **Contributors:** every
role, through `agents/<role>/stix-contributions/`. **Consumers:** all roles,
the ARDEX web Relationship Graph and `cti-stix-visualization`.

### Storage format: same layout as cti-stix-common-objects

```text
agents/threat-intelligence/stix/objects/<stix-type>/<stix-id>.json
```

- Each file is a STIX `bundle` containing **exactly one** object, which is
  the current version of that object. This is the layout and file shape of the
  pinned OASIS `cti-stix-common-objects` repository.
- Required OASIS common objects (TLP 2.0 marking definitions and extension
  definitions such as Incident Core, Event, Impact and Task) are copied
  byte-for-byte from the pinned source into the same path. They are never
  edited and never re-identified.
- Relationships are objects too: `objects/relationship/<relationship-id>.json`.
- **Pure STIX:** only properties defined by STIX 2.1 or by a pinned and declared
  Extension Definition. No `x_` properties, no ARDEX envelope, no comments and
  no repository metadata inside the object. Repository metadata (scope, TLP/PAP
  companion, producer instance, contributing records, evidence references,
  ATT&CK/CAPEC/D3FEND assessments, lifecycle) lives in
  `stix/companions/<stix-type>/<stix-id>.yaml`, which follows
  `schemas/artifact.schema.json`.
- Every object carries `object_marking_refs` to its TLP 2.0 marking. Relationships
  are marked too.

The union of all `objects/**/*.json` files is the attack graph. A
projection publisher concatenates their objects into
`indexes/stix/<attack-key>.bundle.json`. Any authorized analyst can load that
bundle into `cti-stix-visualization` together with the Incident suite's
`stix-viz-config.json` and icons. It is a rebuildable view, never edited by hand.

### Versioning and concurrent modification

- `created_by_ref` is the single STIX `identity` of the defending ARDEX
  deployment, registered once per repository. All ARDEX instances act as that
  producer, which allows any of them to version an object as STIX requires.
  The individual role and instance are recorded in the companion, not in STIX.
- An update keeps `id` and `created` and sets `modified` strictly later than
  the version it replaces. The companion records the replaced digest.
- Never delete an object. Withdraw it with `revoked: true` in a new version.
- Concurrent edits are expected. Instances only write their own worker
  branches, and SCO IDs are deterministic. When a promotion finds that the
  target already holds a different version of the same object than the
  candidate's base, it **stops**. Threat intelligence then writes a reconciling
  version whose `modified` is later than both, with a curation record
  explaining the merge. Never select a winner by timestamp, by instance or by
  automatic text merge.
- Two files with the same `id` and `modified` but different content are a
  blocking integrity error.

### Contributions and curation

Any role proposes STIX content by committing a **native STIX 2.1 bundle** to
`agents/<role>/stix-contributions/<contribution-uuid>.json`, plus its artifact
companion. Threat intelligence consumes it and writes
`stix/curation/<contribution-uuid>.yaml` with one of these outcomes:

- `merged`: lists the created or updated canonical IDs.
- `duplicate-of`: lists the existing IDs.
- `rejected`: gives the reason.
- `deferred`: names the missing evidence or authorization.

Contributions are never edited after submission. A consumer that needs the
data before curation may read it visibly labelled as uncurated.

### Mapping of ARDEX concepts to STIX objects

| ARDEX concept | STIX 2.1 representation |
| --- | --- |
| Tracked adversary, campaign | `threat-actor` / `intrusion-set`, `campaign` (attribution qualified, never derived from a branch name) |
| One attack | `incident` with the Incident Core extension (`determination`), linked to the `campaign` by `associated-with` |
| What happened | Incident-suite `event` objects (`status`, `event_types`, `start_time`, `sighting_refs`, `next_event_refs`) referenced from the `incident` |
| Collected observation | SCOs plus `observed-data`; raw bytes stay in `evidence/` |
| Behavior | `attack-pattern` with `external_references` to the exact ATT&CK and CAPEC entries; `malware`, `tool`, `infrastructure` (attacker side) |
| Victim | `identity` (organization, `identity_class`), `infrastructure` per `<infra-key>` and per `<platform-key>`, `location`, SCOs of assets/accounts |
| Element qualification | `note` by investigation, see section 2 |
| Impact of a compromise | Incident-suite `impact` objects under the [0004 impact profile](../../../docs/decisions/0004-stix-and-impact-profile.md), with `impacted_refs` to the element; `event` `causes` `impact` |
| Detection | `indicator` (`pattern_type` such as `stix`, `sigma`, `yara`, `snort`, `suricata`) `indicates` `attack-pattern` |
| Alert / hit | `sighting` of the `indicator` or `attack-pattern`, with `observed_data_refs` and `where_sighted_refs` |
| Live tracking decision | `note` by detection, see section 3 |
| Hunt | Incident-suite `task` (`task_types` containing `hunt`, `outcome`), with `sighting` results |
| Attack Path DNA | `grouping` (`context: suspicious-activity`) with `object_refs` to its `attack-pattern` nodes and their relationships, see section 4 |
| Defense posture item, antigen | `course-of-action` with D3FEND `external_references`, `mitigates` the attacker elements |
| Deployment / test of a posture item | Incident-suite `task` that `uses` the `course-of-action` and `blocks` the `event` it is meant to counter (`outcome` reflects the actual result) |
| Security kit | `grouping` (`context: unspecified`) of the kit's `course-of-action` objects and target `infrastructure` |

**DNA order relationships.** Use STIX relationship types `precedes`, `enables`,
`alternative-to` and `repeats` between DNA `attack-pattern` nodes. They are
custom relationship types, which STIX 2.1 permits. Avoid any other custom type
unless it is added here first.

**Status vocabularies.** ARDEX status vocabularies appear in STIX only as
`labels` using these exact prefixes: `qualification:<verdict>`,
`posture-status:<status>`, `test-outcome:<outcome>` and the kind labels
`attack-path-dna`, `kill-chain-antigen`, `security-kit`. These are open STIX
labels, not new properties.

## 2. Raw evidence and complete analysis (investigation)

### Raw evidence

Every collected item gets an `evidence/manifests/` record (hash, size, original
format, source, collection time, custody) and, only when approved
public/synthetic, its original bytes in `evidence/raw/`. Real originals stay in
the protected evidence service. Collectors are detection (alerts, telemetry),
victim-profiler (inventories, configurations) and investigation (targeted
collection), always through the evidence service.

### Analysis folder

```text
agents/investigation/analysis/
  story/<revision-uuid>.md                  decision-facing account of what happened
  timeline/<timeline-key>--<revision-uuid>.json  (+ .csv)
  evidence-review/<manifest-id>.yaml        review state of every evidence manifest
  elements/<stix-type>/<stix-id>/
    analysis.md                             detailed analysis of this element (current-state)
    qualification--<revision-uuid>.yaml     verdict revision (immutable)
```

- **Everything collected is analysed.** Each evidence manifest has exactly one
  current `evidence-review` record with state `pending`, `in-analysis`,
  `analysed` or `out-of-scope`, plus the reason and the elements it produced.
  Investigation owns the backlog. A `pending` review older than its deadline
  is a visible gap.
- **Every element is qualified.** An element is any STIX object for a defended
  entity or an activity, such as an account, host, process, file, connection,
  session, mailbox, application or `event`. Its folder holds its analysis and
  its qualification revisions. Qualification follows
  `schemas/qualification.schema.json`:

| Verdict | Meaning | Required content |
| --- | --- | --- |
| `legitimate` | Activity or state explained by authorized business use | Evidence, matching legitimate-activity profile reference when one exists, alternatives considered |
| `suspicious` | Not explained as legitimate and not proven attacker-controlled | Evidence, what is unexplained, the observation that would decide it, deadline |
| `compromised` | Evidence shows attacker access, control or alteration | Evidence, attacker elements involved, **impact assessment** |

  An element without a qualification is shown as `unqualified`, not as
  legitimate. A verdict changes only through a new revision that supersedes the
  previous one.
- **Impact for compromised elements.** Use the local AV/TR/IN/CF method and its
  scales ([0004](../../../docs/decisions/0004-stix-and-impact-profile.md),
  [impact assessment](../../../docs/impact-assessment.md)). The qualification stores the local vector
  and the IDs of separate STIX `impact` objects, one per category and scope.
  Unknown values remain unknown. Categories whose value the pinned schema
  cannot represent (`IN:U`, `TR:UA`) stay internal and are listed as export
  blockers. A suspicious element may carry potential or suspected impacts.
- **STIX projection.** Each qualification revision is contributed as a new
  version of one `note` per element: `object_refs` contains the element,
  `labels` contains `qualification:<verdict>`, `abstract` holds the one-line
  verdict and `content` holds the rationale. Impacts and `event`s are
  contributed in the same bundle.

## 3. Detections, alerts, live tracking and hunting (detection)

```text
agents/detection/
  detections/<detection-key>/
    detection.yaml          lifecycle item (current-state)
    detection.md            purpose, logic, expected true and false positives
    rule/                   native rule files (inert data)
    transitions/<uuid>.yaml status changes (immutable)
    tests/<uuid>.yaml       test results (immutable)
  alerts/<YYYY-MM-DD>/<alert-uuid>.yaml     normalized alert -> evidence manifest
  tracking/<track-key>/
    track.md                live narrative of the attacker's movement (current-state)
    correlations/<uuid>.yaml  alert/sighting/evidence/element linked with reason (immutable)
    decisions/<uuid>.yaml     verdict + rationale (immutable)
    decisions/<uuid>.md       detailed explanation of the rationale
  hunts/<hunt-key>/
    hunt.yaml               DNA revision, platforms, period, hypothesis (current-state)
    queries/<platform-key>/ native query per platform
    runs/<run-uuid>/result.yaml + result.md   matched, partial, contradicted, benign, gaps
```

- **Detections** use the lifecycle in section 6 (`todo` to `tested`). Deploying
  a rule into infrastructure is a state change. Detection designs it and
  response proposes its release through the approval and executor path. The
  `deployed` status requires the release and execution receipts.
- **Alerts** gathered from deployed detections are stored as raw evidence
  (manifest), then as one normalized immutable alert record per alert.
- **Live tracking** correlates alerts with any other correlatable data: other
  alerts, evidence, victim profile, legitimate-activity baselines, DNA and
  investigation elements. Each correlation states why the items are linked. Each
  tracking decision uses the same verdicts and schema as investigation
  (`decision_kind: tracking-decision`), with a detailed rationale in Markdown.
  Investigation consumes tracking decisions and may confirm them or reach a
  different element qualification. Both remain visible.
- **Hunting** uses an exact Attack Path DNA revision. Each run records which DNA
  nodes and edges matched, were missing or were contradicted, plus coverage
  limits per platform. Results feed investigation (new elements), threat
  intelligence (STIX sightings) and investigation's DNA (confirmations and
  refutations).

## 4. Attack Path DNA (investigation)

Attack Path DNA is the attacker's behavior that is **common across all attack
actions on all platforms and infrastructures**. It is independent of IOCs, tools
and hosting, so that the attacker can be found anywhere, anytime. Investigation
builds it from qualified elements, events, tracking decisions and hunt results.

```text
agents/investigation/dna/<dna-key>/<revision-uuid>/
  dna.yaml          graph: semantic action nodes, typed edges, prerequisites,
                    per-platform/infrastructure observed instances, invariants,
                    variants, refutation conditions, supersedes
  dna.md            detailed explanation of each node, edge and invariant
  stix.json         STIX contribution: grouping + attack-pattern nodes + relationships
  context/
    attack/<T-id>.json     exact ATT&CK objects from the pinned source, unmodified
    capec/<CAPEC-id>.json  exact CAPEC objects from the pinned source, unmodified
    context.md             per node: tactics, description, prerequisites,
                           detection guidance, mitigations, related weaknesses
                           and CAPEC/ATT&CK cross-references, with citations
    context.lock.yaml      source pin, path and SHA-256 of every embedded file
```

- Embed **all related context** from the pinned MITRE ATT&CK/CAPEC catalog
  (`references/sources.lock.yaml`) for every mapped node: the exact source objects
  and their directly related mitigations, detections/data sources, CAPEC
  prerequisites and CWE weaknesses. Embedded originals keep their native STIX
  version (Enterprise ATT&CK is STIX 2.0) and are not part of the canonical STIX
  2.1 graph. The graph references them through `external_references`. Keep
  MITRE's terms of use and notices.
- Unmapped nodes keep an explicit `unknown` assessment with a reason.
- Other formats are allowed when useful (for example a Mermaid or GraphViz
  rendering in `dna.md`, or a CTID Attack Flow file once its schema is pinned).
  They are derived from `dna.yaml`, which stays authoritative.
- Consumers: detection hunts with it; response derives antigens from it;
  threat intelligence integrates it into the STIX graph.

## 5. Defense posture, antigens and security kits (response)

### Defense posture folder

```text
agents/response/posture/<item-key>/
  item.yaml              lifecycle item (current-state), schema lifecycle-item
  item.md                detailed description: purpose, behavior countered,
                         design, preconditions, business impact, rollback, test plan
  artifacts/             response plan, scripts, CACAO 2.0 playbooks, configurations,
                         commands, patches, detection content (inert data)
  transitions/<uuid>.yaml  status changes (immutable)
  tests/<uuid>.yaml        tests against expected attacker behavior (immutable)
```

Each item has a **name**, a **detailed description**, a `category`
(`response-plan`, `playbook`, `script`, `configuration`, `command`, `patch`,
`detection-content`, `hardening` or `procedure`), a **status**, and **links to
the attacker elements it mitigates**. Those links are STIX IDs of
`attack-pattern`, `malware`, `tool`, `infrastructure` and `indicator` objects,
and DNA node references. An item without at least one mitigated attacker element
is invalid.

### Attack Kill Chain Antigens

```text
agents/response/antigens/<antigen-key>/
  item.yaml        lifecycle item (current-state), item_kind kill-chain-antigen
  transitions/<uuid>.yaml, tests/<uuid>.yaml
  <revision-uuid>/
    antigen.yaml   DNA revision, kill-chain stages/nodes interrupted, D3FEND
                   techniques per stage (verified IDs from the pinned ontology),
                   required defensive effect, business constraints, posture items
    antigen.md     why each D3FEND technique breaks each DNA stage, residual paths
    stix.json      course-of-action (D3FEND external references) mitigates attack-patterns
```

The antigen's `deployed` and `tested` statuses are derived from its kits: it is
`deployed` when at least one kit implementing it is deployed, and `tested` only
when its kits were tested against the expected attacker behavior.

An antigen is platform-independent. It states which kill-chain links of the
DNA to break and with which D3FEND techniques.

### Security kits

```text
agents/response/kits/<infra-key>/<platform-key>/<kit-key>/
  kit.yaml       lifecycle item: antigen revisions, posture items, per-target status
  kit.md         installation order, prerequisites, verification, rollback
  transitions/<uuid>.yaml, tests/<uuid>.yaml
```

A kit is the platform- and infrastructure-specific package that inoculates one
`<platform-key>` within one `<infra-key>` against one or more antigens. It
assembles posture items. Applying it follows the normal proposal, independent
approval and separate-executor gates. A merged kit is not a deployed kit.

## 6. Lifecycle shared by detections, posture items, antigens and kits

`schemas/lifecycle-item.schema.json`:

| Status | Entry condition |
| --- | --- |
| `todo` | Need identified, linked to the attacker elements to counter |
| `designed` | Design written in the Markdown description, with test plan and expected attacker behavior |
| `developed` | Artifacts exist, are inert, hashed and reviewed |
| `deployed` | Exact approval/release and execution receipts referenced; per target for kits |
| `tested` | Independent test of whether the deployed defense **counters the expected attacker behavior** and keeps legitimate activity working, with outcome |

A test record (`tests/<uuid>.yaml`) is written by the item's owning role but
only summarizes and references independent `validation-result` records from
`actions/validations/`, produced by a role other than the item author. An
author's own check never makes an item `tested`.

`test.outcome` is `not-tested`, `passed-within-scope`, `failed`, `inconclusive`
or `blocked`. `tested` with `failed` is a valid and visible state. Rework moves
the status back, for example to `designed`, through a transition record with a
reason. Every transition writes `transitions/<uuid>.yaml` and an activity event.

## 7. Victim profile (victim-profiler)

```text
agents/victim-profiler/profile/
  organization.md                              mission, structure, owners, constraints
  business-activities/<activity-key>/activity.yaml + activity.md
  infrastructures/<infra-key>/infrastructure.yaml + infrastructure.md
  platforms/<platform-key>/platform.yaml + platform.md
  legitimate-activity/<baseline-key>/baseline.yaml + baseline.md
```

- **Structure:** infrastructures, platforms, components, identities and roles,
  trust boundaries, dependencies, telemetry sources, existing controls.
- **Business activity:** business processes, criticality, owners, critical
  periods, tolerated disruption, recovery needs, owner-confirmed A/C/I/T needs.
- **Legitimate activity profiles:** observed normal behavior per platform and
  business activity, including who does what, from where, when, how often and
  through which tools. Each profile records its observation window, sources and
  known exceptions. Detection and investigation use them to justify
  `legitimate` verdicts. Response uses them to test that defenses do not break
  the business.
- Minimize personal data. Prefer roles to individuals. Declared inventory and
  observed state stay distinct.

## 8. Agent activity and web visibility

Every role writes one immutable event per meaningful action:

```text
agents/<role>/activity/<YYYY-MM-DD>/<YYYYMMDDTHHMMSSfffZ>--<event-uuid>.yaml
```

The record follows `schemas/activity-event.schema.json`. `action` is one of
`started`, `consumed`, `produced`, `updated`, `decided`, `requested`,
`handed-off`, `blocked`, `completed` or `failed`. The event also records the
input and output references, a one-line summary and the goal it contributes to.
One file per event means concurrent instances never edit the same file.

The ARDEX web interface (`ardex/src/ardex/web`) must show:

- the live activity of every agent, merged from all `activity/` folders;
- each role's data products: analysis and qualifications, live tracking and
  decisions, detections and hunts, posture, antigens and kits with their
  lifecycle, DNA, victim profile;
- a **Relationship Graph** of every STIX object of the attack from
  `agents/threat-intelligence/stix/objects/`, rendered like
  `cti-stix-visualization`: typed nodes with icons, edges from relationships and
  embedded `*_ref(s)`, a type legend that hides and shows types, and the
  object's JSON on selection. Qualification and posture-status labels are
  colored. Uncurated contributions appear only through an explicit toggle and
  are labelled.

See `ardex/docs/dashboard.md`. The web UI is read-only over this data and
never gains approval or execution authority from it.

## Data flow between roles

| Producer | Data product | Main consumers and use |
| --- | --- | --- |
| evidence-service | evidence manifests | investigation (analysis backlog), detection (alerts) |
| victim-profiler | profile, platforms, infrastructures, legitimate activity | investigation and detection (legitimate verdicts), response (kits, business impact), threat intelligence (victim STIX) |
| detection | detections, alerts, tracking decisions, hunt results | investigation (elements to qualify, DNA confirmations), threat intelligence (sightings), response (what to counter now) |
| investigation | analysis, qualifications, impacts, timeline | threat intelligence (graph), detection (pivots), response (scope to cure), risk evaluation (impact) |
| investigation | Attack Path DNA | detection (hunts), response (antigens), threat intelligence (graph) |
| threat-intelligence | canonical STIX graph, adversary profile | all roles, web Relationship Graph, cti-stix-visualization |
| response | posture items, antigens, kits | detection and investigation (independent tests), risk evaluation (impact on victim), command and control (decisions) |
| every role | activity events | web UI, command and control |
| every role | requests, responses, feedback | addressed role, requester, product owner, command and control (integration gaps) |

The complete matrix, with each consumer's use and the task that produces or
consumes each exchange, is [agent-exchange.yaml](agent-exchange.yaml).

## Main-branch scaffold

Root `main` contains only empty folders with `.gitkeep`, which document the
layout above, and unbound templates under `templates/agents/`. It never contains
STIX objects, analyses, profiles or activity events.
