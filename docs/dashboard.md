# Read-only browser dashboard

## Start the web interface (recommended)

From the `ardex` checkout, on any operating system:

```sh
uv run ardex ui                # or: python -m ardex ui
```

On Windows without `uv`, run `.venv\Scripts\python.exe -m ardex ui`.

The interface opens in your default browser at **<http://127.0.0.1:8768/>**.
If that port is busy it uses the next free one and prints the URL. If an ARDEX
interface is already running there, the command reuses it. Under WSL, the
Windows browser opens the same URL. Press Ctrl+C to stop.

- **Always ready.** The page works before any data exists. It shows an explicit
  waiting state: no `ardex-data` checkout yet, no campaign branch yet, a
  scaffold-only branch, or a campaign being loaded. New repositories, branches
  and commits appear by themselves. You never need to reload or restart.
- **Live.** The server checks `ardex-data` every 2 seconds (`--interval`) using
  read-only Git plumbing. A projection is rebuilt only when a commit changes.
  The page polls a small index and downloads a campaign again only when its
  digest changes.
- **Shows the current checkout.** The console shows exactly the branch that is
  checked out in `ardex-data`, at its last commit. `git switch <campaign>` in
  `ardex-data` switches the page within seconds. Another campaign's data is
  never presented as the current one, and uncommitted files are not shown.
  `--all-branches` lists every campaign trunk (`cNNN-NN`,
  `taNNN-campaignNNN-attackNNN-main`), and worker drafts stay hidden.
  `--branch` shows an exact list instead.
- **Finding data.** The server looks in this order: `--data-repo PATH`,
  `$ARDEX_DATA_REPO`, `./ardex-data`, `../ardex-data`, then the sibling of the
  source checkout.
- **Boundaries.** The server listens on loopback only and accepts `GET`/`HEAD`
  only. It has no command, upload or write channel. It refuses foreign `Host`
  headers and cross-site data reads, and it does not log requests. Training
  projections are TLP:GREEN: you may share them within the community, but they
  are not for public release. Any local user can reach a loopback port. See
  [decision 0018](decisions/0018-loopback-web-interface.md).

### One shell on every page

Every page, and the standalone report, shares one application bar
([decisions 0019](decisions/0019-application-shell-and-navigation.md) and
[0023](decisions/0023-three-pages-and-global-settings.md)):

- **Three pages:** **Campaign view**, **Mission data** and **Console**. The
  current page is highlighted.
- **Three global selectors**, applied on every page:
  - **TLP** and **PAP**: ceilings. Records above them, or with an unknown
    marking, are hidden, and the Console never sends them to a model. Options
    above the server's `--max-tlp` are disabled. "All" sets no ceiling. Reset
    filters on a page keeps them.
  - **Mode**, the running mode: **Paperwork** (no action on any system, only
    data and repository files), **Training** (full interaction with the lab
    built for ARDEX) or **Operation** (production: every action needs your
    approval). See [decision 0022](decisions/0022-paperwork-training-operation-modes.md).
    The selector never grants authority: it tells the Console how ARDEX
    should work, and the server checks it against the campaign's recorded
    mode.

  The selections live in the address (`?tlp=`, `?pap=`, `?mode=`) and follow
  the page links, without browser storage. The report shows only the TLP and
  PAP selectors and never writes its address.
- **Go to… (Ctrl+K or ⌘K):** lists the pages and sections and filters them
  as you type. Arrow keys and Enter move to the chosen destination; Escape
  closes the list. It only navigates: nothing is run, sent or approved from
  it.
- **Shortcuts (?):** lists the keyboard shortcuts for the current page. It
  does not open while you are typing in a field.
- **View state in the address:** the campaign view keeps `?tab=`, `?item=`
  (the inspected record) and `?q=` (search) in the address, alongside
  `?campaign=` and `?layout=`, so a view can be shared or reopened. These
  parameters select what is displayed and nothing else. An `item` that this
  projection does not contain, or that the filters hide, opens nothing and is
  reported in a notice.
- **Context strip:** it shows **Reference timezone**, **Time policy** and
  **Coordination**. Projections do not record them yet, so they read "not
  recorded" and "standalone". Times are shown in UTC and never guessed from
  this computer.
- **Not pages any more:** the situation view (`index.html?view=situation`)
  and the paperwork session page (`paperwork.html`) still open from their
  addresses and from `ardex paperwork`, because paperwork publications feed
  them. They are not in the bar. The former Operations page is removed; the
  server's status stays in the campaign view's live line and in
  `/api/campaigns`.

### Console page

The **Console** page is a conversation with ARDEX about one campaign. By
default it runs on the **OpenCode service installed on this computer**
([decision 0024](decisions/0024-console-engine-opencode.md)). Start the
interface as usual:

```sh
ardex ui                 # --console opencode to require it, --console off to disable it
```

Open the Console address that `ardex ui` opens or prints. It ends with
`#session=…`, and only that tab may send prompts.

- **Choose on the page:**
  - The campaign.
  - The **session**: an existing ARDEX session, or **New session**, created
    when you send. Only sessions located in ARDEX checkouts or `ardex-data`
    are listed; never adversary-tool, supervisor or other projects.
  - The **model**: any enabled OpenCode model, or the OpenCode default.
  - The **effort**: the model's levels, such as low, medium, high or max.
- **Mode rules:** before each prompt, the session gets the bar's running-mode
  rules.
  - Paperwork asks before shell commands and web fetches.
  - Training interacts fully with the lab.
  - Operation is refused.
  - Every mode denies adversary-tool (ARTEX) and supervisor paths.
  - Actions that ask appear above the conversation with **Allow once** and
    **Reject**.
- **Campaign checks:**
  - Training needs a training campaign.
  - Campaigns above TLP:GREEN are refused, because OpenCode reads files
    directly and may send them to its model provider.
- **What you see:** replies, reasoning and every tool call (name, status, the
  command or file, input and output) as plain text, plus **Stop** while it
  runs. Conversations are normal OpenCode sessions: they persist and also
  appear in the OpenCode terminal and apps.

#### ARDEX's own read-only assistant (alternative)

With an assistant configuration, the Console uses ARDEX's read-only assistant
instead ([decision 0021](decisions/0021-browser-prompts-over-loopback.md)):

```sh
ardex ui --assistant-config /secure/ardex/assistant.yml
```

- **Configuration:** copy `config/assistant.example.yml` into private storage
  outside every checkout, choose the profiles and models, and put the API keys
  in an Ansible Vault next to it:

  ```sh
  ansible-vault create --vault-password-file vault-password assistant.vault.yml
  ```

  Without a password file, `ardex ui` asks for the vault password on the
  terminal at start-up.
- **Models:**
  - `openai`: OpenAI and every OpenAI-compatible API, including DeepSeek,
    Kimi, GLM, vLLM and Ollama.
  - `anthropic`.
  - `google` (Gemini).

  A local model without a key needs no vault.
- **Session:** the browser that `ardex ui` opens carries a private session in
  its address; the terminal also prints that address.
  - The tab keeps it while you move between pages (tab-only session storage,
    cleared when the tab closes).
  - Other tabs, and tabs opened after a restart, are read-only and say so.
  - Prompts and replies are kept in the server's memory until it stops.
- **Campaign and settings:** choose the campaign on the page. The running
  mode and the TLP/PAP ceilings come from the bar and travel with each prompt.
  - Paperwork works with every paperwork or training campaign.
  - Training needs a training campaign.
  - Operation is shown but blocked: it needs an approval for every action,
    and that approval service does not exist yet.
- **What it can do:** read the chosen campaign through five tools
  (overview, record search, record, document, commits) and answer, citing
  record ids. Mentioned records open in the campaign view.
- **What it cannot do:** change data, run commands, contact other systems or
  approve anything, in every mode for now. A reply is model output, not a
  verified finding.
- **Data leaving the computer:** what it reads goes to the selected provider:
  never above TLP:GREEN, and never above your TLP/PAP ceilings. It refuses
  operation data.
- **Not in reports:** the standalone report has no Console.


## Opening the files directly (fallback)

You can still open [`src/ardex/web/index.html`](../src/ardex/web/index.html)
directly in an installed browser, without the server, embedded CLI, frontend
build or frontend dependencies. In that mode the console reads files published
by `ardex campaign --watch`. The HTML, CSS and JavaScript files must stay
together. They are also included in the Python package.

Both browser interfaces follow [the Sopra Steria visual standard](visual-style.md):
light corporate surfaces, shared brand tokens, Tahoma-first typography, restrained
hexagon/gradient accents and readable status labels. Compact gutters, cards and
tables leave more room for data without shrinking control targets. The situation
workspace fills the available desktop width and height, with local pane scrolling;
short or narrow windows reflow without hiding warnings or controls.
Keep `brand.css` alongside the other packaged assets; no fonts or brand imagery
are downloaded.

This is the synthetic-only slice of [UI profile 2](user-interfaces.md), selected
in [decision 0012](decisions/0012-synthetic-browser-dashboard.md). It shows scoped
record summaries, reported claims, original/UTC timestamps, evidence references,
TLP/PAP restrictions and freshness. It does not contact adversary tooling or a live
service. Do not load customer or adversary material.

## Campaign view (ardex-data branches)

The **Campaign view** was called the campaign console before
[decision 0023](decisions/0023-three-pages-and-global-settings.md); element ids
keep the `cc-` prefix. Served by `ardex ui`, `index.html` always opens on it.
Opened as a file, it does so whenever a campaign publication exists next to it,
and otherwise shows the situation view described below. The header links
**Campaigns** / **Situation** switch views without a reload.
[Decision 0017](decisions/0017-campaign-console-from-ardex-data.md) records the
data flow and its limits.

Publish one or more campaign branches from the designated `ardex-data` checkout:

```sh
.venv/bin/python -m ardex campaign --data-repo ../ardex-data \
  --branch <campaign>-<increment> --branch <other-campaign> --watch 5
```

The exporter reads each branch at a pinned commit through Git objects. It
never checks out, fetches or writes anything in the data repository. Omit
`--watch` for a one-shot snapshot; add `--output-directory DIR` to also write
`ardex-campaign-<branch>.json` outside any checkout, for later
**Open historical export**. Training-mode records are shown as **TLP:GREEN**,
including unmarked ones, and a missing PAP is shown as PAP:CLEAR
([training-mode rule](tlp-pap.md#training-mode-everything-is-tlpgreen)).
The inspector keeps the recorded label under **Recorded marking**. Outside
training, records without their own known TLP/PAP markings are withheld and
listed with a reason. In every mode, records outside the campaign scope or above
`--max-tlp` (default `TLP:AMBER+STRICT`) are withheld and listed too. Raw evidence and `work/` files are counted,
never read. Any operation-mode record refuses the export.

The console gives one shared time cursor to every view:

- **Overview**: the nine roles' recorded activity with sparklines, a
  live feed of activity, alerts, decisions, lifecycle changes, findings, the
  attack-side timeline and data commits, the defense pipeline by stage, alerts
  per watcher cycle and open questions with due times.
- **Roles**: one card for each of the nine roles in the
  [agent catalog](../agents/README.md). Each card shows the role's
  responsibility, its activity and blocked or failed events at the cursor,
  the latest recorded blocker, and its primary outputs counted from records.
  Outputs the console does not project yet read "not projected yet"; outputs
  with no records read "none recorded". It also lists the role's latest
  records and has a button that filters every view to the role. A card is not
  an installed agent, a health check or a permission.
- **Relationship graph**: a dependency-free force layout of STIX objects, DNA
  nodes, qualifications (verdict rings), detections, posture items, antigens,
  kits, proposals, C2 decisions, releases, executions, and alert and evidence
  groups. The default **Columns by stage** layout reads left to right: STIX
  knowledge, Attack Path DNA, findings and hunts, defenses, decisions and
  execution, then signals and evidence. Column placement groups element types;
  it is not a sequence or proof of an attack path. Rows keep a minimum height,
  so labels never overlap, and each element shows its type under its label.
  Elements are ordered to keep linked elements level. Crowded columns split
  into sub-columns while the width allows, then the stage grows taller rather
  than shrinking the text. In this layout the page scrolls with the mouse
  wheel and Ctrl + wheel zooms. **Force-directed** remains available
  (`?layout=force`) and spreads to the stage's aspect ratio. The stage fills
  the screen between the sticky bars and the time bar. Layer toggles, a
  legend menu, fit, zoom, pan, neighbour highlighting and **Focus view**
  remain. An **Accessible node and link table** lists the same elements, their
  data markings and an inspect control.
- **Attack Path DNA**: observed and hypothesis nodes with typed edges, the
  defensive items referencing each node, and the cross-platform coverage
  matrix, invariants, alternatives and refutation conditions.
- **Timeline**: zoomable swimlanes (attack-side events, each role, alerts,
  transitions, qualifications, decisions, evidence collection and commits).
  Clicking moves the cursor. The swimlanes have one keyboard tab stop: arrow
  keys move between events (left/right in a lane, up/down across lanes) and
  Enter or Space inspects the focused event. **Unplaced source times** lists
  the records without a resolved source time, which never receive an ingestion
  or commit time.
- **Detection**: detection cards, a detection × watcher-cycle heatmap
  and a filterable alert table.
- **Defense**:
  - **Antigen confidence:** one card per kill-chain antigen. Each shows the
    recorded ordinal level (high, medium, low or unknown, never a percentage)
    with its claim scope, basis, as-of time, review deadline, reassessment
    triggers and what is not claimed. A passed or unreadable review deadline
    makes the current level unknown and keeps the assessed level as
    historical. An antigen without an assessment reads "unknown · assessment
    pending". A combined level is the weakest constituent, or unknown if any
    constituent is unknown. It is always visible in the context strip.
  - **Countermeasure chain:** one stepper per proposal: C2 decision, human
    release, execution, independent validation, effect on the attack path and
    legitimate function retained. Recorded gaps, such as a missing protected
    approval service or independent validator, are shown as written. Steps
    without records read "not recorded"; an approval or a successful execution
    never fills the effect.
  - **Authority, interaction ceilings and privilege:** states that the
    projection holds no L1–L5 ceiling or relative-privilege record. It lists
    the authority written on each proposal and release, as text rather than
    verified policy.
  - **Count/block window reviews:** one row per `ardex review-antigen` result
    recorded under `agents/<role>/.../window-reviews/<uuid>.yaml`. This follows
    the *proposed* `antigen-window-review` contract (ardex-data branch
    `proposal/antigen-window-review`, not yet on `main`). Each row shows the
    reviewed item, rule mode and window, business function, independent
    variant counts, path interruption, the review (**HOLD** or *eligible for
    independent review*) and the hold reasons. *Eligible* is not a test, an
    approval or proof of prevention outside the window, and a count rule never
    prevents. The latest review at the cursor also appears on the item's
    lifecycle card.
  - **Lifecycle board:** a todo → tested board replayed from recorded
    transitions.
- **Findings** also shows **taxonomy coverage**: for ATT&CK, CAPEC and
  D3FEND, the records with a mapping block, their counts by status, the
  distinct identifiers and the grouped reasons for unmapped records (for
  example, no pinned catalog on this host). It lists **victim and threat
  profiles** and **validations and defense tests**, or states that none are
  recorded.
- **Findings, Evidence, Report, Provenance**: the latest
  qualification per subject, evidence sources and manifests, the inert
  Markdown reports, and the pinned commit, policy, withheld and unreadable
  files, and the commit log.

**Replay campaign** steps through every recorded instant. **Jump to now** and
**Follow live** return to the latest generation. When a new commit is
published, a notice summarizes the new and changed records, the indicators
animate and the new entries are highlighted. The live state shows the
publisher's heartbeat, not the health of sensors, agents or defenses.
**REBUILD ERROR** replaces **LIVE** when the newest commit could not be
projected: the last valid generation stays on screen, labelled as not current,
with the error code. **READ ERROR** means the server answered but its response
was rejected; **DISCONNECTED** means it did not answer (no response within
10 s counts as no answer). The page runs at most one read at a time and
discards a response for a branch that is no longer selected. Screen readers
hear feed-status changes only, not the once-a-second clock updates. The
inspector shows each record's markings, marking basis, source path, Git blob,
taxonomy mapping status with its recorded reason, and every resolvable
reference.

### MITRE tab (ATT&CK, CAPEC, CWE, D3FEND)

The **MITRE** tab shows only the identifiers that the displayed records
reference, never a full matrix
([decision 0025](decisions/0025-mitre-view-from-pinned-catalogs.md)):

- **Attack flow:** ATT&CK tactics in kill-chain order (numbered), each holding
  the observed techniques.
  - Arrows follow the recorded Attack Path DNA edges; dashed means inferred.
  - Each technique card shows:
    - its parent technique and other tactics
    - the CAPEC patterns recorded with it (on one STIX object or DNA node), or
      linked to it by the CAPEC catalog
    - their CWE weaknesses
    - the D3FEND techniques that records apply against it
- **Defense flow:** D3FEND tactics in catalog order (Model → Harden → Detect →
  Isolate → Deceive → Evict → Restore), each holding the observed techniques.
  Each card lists the records that carry the technique and the ATT&CK
  techniques it counters.
- **Honesty markers:**
  - **Candidates:** identifiers that the data itself marks as unasserted are
    shown dashed with **CANDIDATE · not a mapping**, and can be hidden.
  - **Not in the catalog:** identifiers missing from the pinned catalog keep
    their recorded name and are flagged.
  - **CWE:** CWE has no pinned catalog. Weaknesses appear only as catalog
    links from observed CAPEC patterns, and can be hidden.
  - **Unknown mappings:** a strip counts the records whose mapping is
    recorded as unknown, with the reasons.
- **Catalogs:** names, tactics and CAPEC links come from the catalogs pinned in
  `ardex-data/references/sources.lock.yaml`. They are looked up through each
  entry's `local_checkout_hint` (next to the data repository) and used only
  when their SHA-256 matches. Without them, names and tactics are unknown and
  techniques sit under **No tactic**. The page itself loads nothing.
- Select any identifier for its details and every referencing record, which
  opens in the inspector. The time cursor and the TLP/PAP/role filters apply
  through those records.

### Standalone report (end of cycle)

At the end of each campaign cycle, produce one self-contained HTML report from
the branch's final commit:

```sh
.venv/bin/python -m ardex report --data-repo ../ardex-data \
  --branch <campaign>-<increment> --output-directory <folder-outside-any-checkout>
```

This writes `ardex-report-<branch>.html`, the same console with every style,
script, the logo and the projection embedded. It opens from any disk without
the ARDEX checkout, a server or a network connection. It shows **FINAL REPORT**
with its generation time and pinned commit, and is never refreshed.
Its Content-Security-Policy allows only the embedded script and style by their
SHA-256 hashes and permits no network access. The embedded data is
gzip-compressed JSON in base64, which the browser decompresses locally with
`DecompressionStream`, within a 32 MiB limit, and then validates again. The
data is about one fifth of its JSON size: a 580-record campaign report fell from 2.6 MB
to 0.7 MB. A browser without `DecompressionStream` shows an explicit error and
displays nothing. `ardex report --uncompressed` embeds plain JSON instead, for
such browsers. Reports are reproducible: the same commit and clock give the
same bytes. During a live watch, add
`--report-directory <folder>` to `ardex campaign`: the report is rewritten for
every newly published commit, so the last one written is the cycle's final
state. Reports carry the campaign's data markings; share them only as those
markings allow.

Generated `web/published/campaign-*.js` and `campaigns.js` files can contain
training-lab identifiers. They are ignored by Git and excluded from packages;
keep them local.

## Training campaign feed

The main page defaults to **Training paperwork** and consumes the native
`ardex-paperwork.json` produced by the [paperwork workflow](paperwork.md).
Every written campaign uses this same initialization/acceptance/publication path,
without a campaign-specific import, a legacy conversion or a second publisher.
`ardex paperwork` returns this main page as its `dashboard_url`; the older
`paperwork.html` remains an optional detail view, not the campaign's only UI.

**Opening or reloading the main page automatically loads the session selected
by the native paperwork CLI.** Initialization connects new sessions. An existing,
previously unconnected session needs one bounded publication:

```sh
.venv/bin/python -m ardex paperwork publish \
  --database "$HOME/.local/state/ardex/paperwork/history.sqlite" \
  --campaign-id YOUR-CAMPAIGN --session-id YOUR-SESSION --connect-dashboard
```

This does not restart training, renew a budget or rewrite source events. Its
original publication budget must still permit the connection. Legacy expired
sessions remain available through their retained JSON and manual selection.

The native publisher writes the same sanitized projection into a session-specific
local script envelope under `web/published/`. A small operator-selected manifest
identifies the exact context; it is UI configuration, not another data producer.
The browser reads only this manifest and the matching instance file, validates
the native schema and polls that instance every two seconds. No private paths,
message bodies, database reads, HTTP server, `fetch`, browser storage or folder
permission are involved. The existing CSP stays unchanged. Snapshot text remains
inert data inside the fixed publisher-generated envelope.

An open tab pins its session and never follows a later manifest selection.
Reload or choose **Show published session** to select the CLI's new session.
Alternatively, **Local snapshot connection** still supports explicit read-only
folder selection and historical JSON import. Folder access needs a browser grant;
the page does not discover folders or remember handles. Manual import recognizes
either declared filename and always remains historical.

The visible banner identifies campaign/session/native work, latest feed state,
model turn, EXAMPLE/LIVE/HISTORICAL PAPERWORK, MODELED and NOT DISPATCHED.
The audit retains all written records, pending prompts, revisions, reference
timezone, source/acceptance/publication clocks, generation, watermark and durable
publication limits. Private bodies are never exported. Last successful read and
last generation rendered are separate from source and publisher freshness.
Completed or stale retained campaigns remain historical; importing or polling
them does not restart the session or refresh its original timestamps.

## Graph workspace and shared timeline

The top tabs select **Relationship Graph**, **Attack Flow** and
**Infrastructure Flow**. The left rail lists all nine specialist roles, with a
latest recorded output only when one exists at the cursor; other action areas
stay empty. This is not runtime agent status. The right inspector shows selected
nodes, links, source times, evidence, restrictions and uncertainty.

- Relationship Graph shows explicit finding/claim/evidence references for offline
  fixtures, or native written records and their reply/correction links for paperwork.
- Attack Flow shows reported principal -> action -> resource bindings. It does
  not infer causal chains, adversary identity, techniques or Attack Path DNA.
- Infrastructure Flow groups reported access by principal, resource and outcome.
  It does not invent hosts, network routes, protocols or infrastructure topology.

All three views, the agent rail and the inspector share one bottom timeline.
For offline fixtures, each step is a distinct resolved source timestamp or record-creation timestamp.
Simultaneous events share a step. Graphs accumulate the timed elements through
the cursor; unresolved events remain in a separate **Unplaced source times**
list and never receive a guessed timestamp.

For paperwork, the timeline instead uses **accepted-record timestamps**, never
substituting them for original source time or modeled turns. Late corrections
appear when recorded, not retroactively at their older source time; original
records remain visible. The contributor rail identifies the paperwork operator
without attributing their records to autonomous specialists. Attack and
infrastructure views explicitly remain empty because the native paperwork
contract contains no structured endpoint observations; no flow is inferred
from summaries, evidence-reference strings or a claimed written success.

**Play / now** jumps to the latest available snapshot and follows subsequent
validated folder updates. Its **Pause** state freezes the entire displayed
generation. Scrubbing pauses playback too. **Replay** advances from the selected
position to the end of that pinned snapshot, at **one second per step** by
default; the interval accepts 0.1-60 seconds. Replay stops at the end rather than
looping or silently switching to a newer export. Play returns to the latest
snapshot even if updates arrived while paused. Backgrounding the page pauses
replay; resuming it requires an explicit control action.

Timeline pause does not stop folder validation: malformed updates, changed
scope or lost permissions still clear pinned data. **Pause reads** in connection
settings separately stops polling. Manual files remain historical; "now" never
means fresh evidence or operational protection. A current folder-backed
paperwork feed means current written records only, never live infrastructure.

For offline fixtures this is **source-time reconstruction of the latest exported claims**, not a
record of what an investigator knew at a past instant. Later-created records
may appear solely as provenance for an earlier source-time claim; the inspector
labels this explicitly. Agent outputs use record-creation time, not claim time.
Selecting a future element and scrubbing before its appearance clears its
inspector. The snapshot audit is separately labeled outside the timeline cursor;
its tables and provenance dialog obey the same data-marking filters.

Dark-purple outlines distinguish elements and selection. Newly displayed or
changed elements pulse briefly during follow-latest/replay, never to imply
verified activity. **Pulse new elements** disables animation; reduced-motion
preferences disable it automatically. Tabs, nodes, links and playback support
keyboard operation. An equivalent table and bounded graph pages expose counts
of displayed/omitted nodes and links; no omitted elements imply a negative finding.

### Data-bound TLP/PAP filters

TLP and PAP are values on the data, **not a classification of the viewer or its
operator**. The shared timeline toolbar filters exact TLP and PAP values independently,
combining them with AND on each item. An empty selection means all values;
**Reset filters** clears both. Counts distinguish matching data from total data.
The graph, contributor outputs, inspector, unplaced claims and audit tables use
the same criteria. A filtered-out dependency is not silently restored to fill
a graph; its inspection control is disabled, and hidden endpoints have no links.
Selection details clear when the selected item no longer matches.

Filtering changes timeline contents, not the original clock, steps, source
timestamps or model turns. A paused generation stays pinned, live updates retain
the chosen filters, and **Play / now** applies them to the latest generation.
Empty results are not evidence of no activity. Filters never edit a record,
relabel retained history or grant disclosure/action permission.

New projections preserve `handling: {"tlp": "...", "pap": "..."}` on each record
summary or written event. Offline claims inherit their owning finding's values;
derived graph elements show the labels of their displayed contributors. The
inspector, provenance dialog, accessible graph table and audit rows read those
values. The separate paperwork page also displays and filters per-event markings.
The dataset `handling` pair is a label-only summary, not a complete effective
policy or viewer-wide tag. Individual labels, including `PAP:WHITE`, are retained.

The supported simulated values follow [the pinned profiles](tlp-pap.md):
TLP CLEAR, GREEN, AMBER, AMBER+STRICT and RED; PAP CLEAR, WHITE, GREEN, AMBER and RED.
WHITE remains distinct in exact-match filters even though the pinned PAP profile
gives it the same use restriction as CLEAR. Missing, invalid or inconsistent new
markings reject the projection; they never default to CLEAR. Legacy projections
inherit the explicit CLEAR markings in their own data envelope.
This remains public-synthetic engineering: the labels do not implement recipient
authentication, source permission, restriction inheritance or operational PAP
enforcement. Real restricted material is still unsuitable for this viewer.

## Mission data views

The campaign console above now implements the agent activity feed, role data
products, Attack Path DNA and a relationship graph over campaign branches. The
full `cti-stix-visualization`-style canonical graph with an uncurated toggle
remains specified below and is not implemented.


[Decision 0015](decisions/0015-continuous-stix-graph-and-role-data-products.md)
and the [mission data model](../specs/ardex-data/definitions/mission-data.md)
require these read-only views over an authorized, pinned attack-main snapshot.
Status: the campaign console covers the activity feed, role data products,
Attack Path DNA and a relationship graph. `mission.html`, fed by
`ardex mission --data-root <tree> --output-directory <folder>`, is an offline
viewer for the stricter mission data contract: every record carries known
markings and a companion, and one scope binds the whole tree. It reads YAML
anchors and aliases like the console, but it does not apply the training-mode
TLP:GREEN rule and cannot read campaign branches. The full canonical graph
below (icons, uncurated toggle, label colouring) is not implemented.

- **Agent activity.** A merged, time-ordered feed of every role's `activity/`
  events: action, goal, summary, inputs and outputs (as links), and blockers.
  The feed is filterable by role and by instance. The agent rail shows each
  role's latest event, still without claiming runtime liveness.
- **Role data products.** Investigation analysis and qualifications
  (`legitimate`, `suspicious`, `compromised`; elements not yet qualified are
  shown as `unqualified`), with impact. Detection live tracking with decisions
  and rationale, detections and hunts. Response posture items, kill-chain
  antigens and security kits with their lifecycle (`todo` to `tested`) and
  test outcome. Attack Path DNA with its embedded ATT&CK/CAPEC context. Victim
  profile.
- **STIX Relationship Graph.** It renders every object of the canonical STIX
  graph (`agents/threat-intelligence/stix/objects/`) like
  `cti-stix-visualization`. Nodes are typed with icons, including the Incident
  suite icons for `incident`, `event`, `impact` and `task`. Edges come from
  `relationship` objects, `sighting` references and embedded `*_ref`/`*_refs`
  properties. A type legend hides and shows types, and selecting an object shows
  its STIX JSON. Nodes are colored by their `qualification:` and
  `posture-status:` labels. Uncurated contributions appear only behind an
  explicit, labelled toggle. Missing references are shown as dangling, not
  invented. The graph shares the timeline, using `created`/`modified` and the
  objects' own time properties without guessing missing times.

These views remain local and read-only and introduce no network fetch. They
apply the same TLP/PAP filters as the existing views before rendering.

## Export a snapshot

Use the [offline-core setup](offline-core.md#development-setup). Create a dedicated
local projection folder **outside any Git checkout**, separate from UI assets
and the SQLite store. These examples use fabricated data only and an explicit
home-directory location. Use another locally controlled path if that location
is redirected, network-mounted or otherwise not appropriate.

Linux/macOS:

```sh
mkdir -p "$HOME/ardex-synthetic/dashboard"
.venv/bin/python -m ardex replay \
  --scenario examples/synthetic/access-review.yml \
  --database "$HOME/ardex-synthetic/replay.sqlite"
.venv/bin/python -m ardex dashboard \
  --scenario examples/synthetic/access-review.yml \
  --database "$HOME/ardex-synthetic/replay.sqlite" \
  --output-directory "$HOME/ardex-synthetic/dashboard"
```

Windows PowerShell:

```powershell
$work = Join-Path $HOME "ardex-synthetic"
New-Item -ItemType Directory -Force (Join-Path $work "dashboard") | Out-Null
.\.venv\Scripts\python.exe -m ardex replay `
  --scenario examples/synthetic/access-review.yml `
  --database (Join-Path $work "replay.sqlite")
.\.venv\Scripts\python.exe -m ardex dashboard `
  --scenario examples/synthetic/access-review.yml `
  --database (Join-Path $work "replay.sqlite") `
  --output-directory (Join-Path $work "dashboard")
```

The command prints a `dashboard_url` for the installed page and writes exactly
`ardex-dashboard.json`. Its URL selects `?profile=offline`. Open it yourself; no browser process or listener is
started by ARDEX. In the page, select the dedicated `dashboard` folder or choose
the JSON file with **Open historical snapshot**. When opening `index.html`
directly, select **Offline learning fixture** before choosing an offline folder.

The bundled fixture deliberately uses fixed January 2026 timestamps. Its source
validity is expired; the page correctly shows historical data. Re-exporting it
must not make the observations fresh. No current campaign is created and no
timezone confirmation is inferred from this synthetic fixture.

## Updates and browser behavior

Folder mode reads only the selected profile's declared file, never directory
listings or other files. It requests read permission only. Local publication mode
reads only the selected native instance's generated UI asset. Polling defaults to
five seconds for offline fixtures or two for paperwork, and accepts whole numbers
from 1 to 300. Changing profiles clears the old selection and pending picker.
At most one read is active, including during feed-profile changes;
timers are best-effort and may be throttled by the browser.

The offline exporter is **one-shot**. Rerun `ardex dashboard` after the offline store
changes to publish a new complete snapshot. The page never watches or reads the
SQLite database and never prompts or executes a command. A fresh browser read
does not prove the writer, sensors or peer instances are healthy.

Directory picking depends on the browser, local-file origin and enterprise
policy. API detection is not proof that a grant will succeed. If unavailable or
denied, use explicit manual file selection; that view is always labeled
historical and never automatically refreshed from disk. No extension, local
server or browser security override is required or installed.

Pause reads stops automatic reads and marks the view historical. Resume/focus checks
freshness again. **Clear & disconnect** discards the page's data and handles;
it does not revoke OS/browser grants or erase operator-owned files. A new explicit
selection clears the previous context. Within one folder or publication selection, changed scope,
older/conflicting generations, missing permissions or invalid files clear the
display and show a blocker.

Export age and source expiry are separate. Offline exports older than 60 seconds are
stale, regardless of successful polls; the earliest included source expiry also
remains binding. Source health, observation-window completeness, independent
effect, confidence and authorization remain unknown or unavailable. No status
means operational protection. Paperwork instead uses its native source and
heartbeat thresholds, terminal state and persistent publication deadline.

## Limits and trust boundary

New offline snapshots use the strict `ardex.dashboard/3` projection format, not arbitrary
record JSON. Versions 1 and 2 remain readable. Version 1 has no invented endpoint bindings.
Version 2 adds a nullable structured `access` binding to each claim. The CLI
joins the explicit synthetic fixture only when its evidence manifest matches
the stored source record exactly and the claim and source timestamp still
match the deterministic replay. A source mismatch blocks the export; corrected
or otherwise unbound claims have unknown endpoints. No entity is parsed from
claim prose, no database migration is needed, and no stored records are changed.
Re-export an existing matching fixture/store to obtain these bindings.
Version 3 additionally preserves each record's TLP/PAP pair. A retained record ID
cannot change its markings during polling; use a new immutable revision rather
than rewriting it. The data label summary must agree with the included records.

Files are limited to 2 MiB, with at most 1,000 record summaries and
1,000 claims. Export uses a temporary file in the destination directory followed
by atomic replacement; a failure preserves the previous complete file.
Filesystem atomicity/crash durability still requires deployment verification.

The offline profile accepts only public synthetic, learning-fixture, standalone,
UTC inputs with known simulated marking values. The separate native `ardex.paperwork/2` validator
preserves its exact campaign/session/run, revisions, mode, timezone, append-only
history and publication budget; it does not loosen the offline validator.
Native version 1 remains readable using its explicit inherited CLEAR markings.
New native projections attach markings to every written event; an upgrade may
make inherited values explicit but cannot relabel retained history.
Paperwork history is capped at 500 records and 2 MiB. Its canonical JSON and local
script envelope share the native publisher's durable attempt/byte/deadline budget;
both writes must succeed before publication is complete. Generated
`web/published/` files contain only reviewed public-synthetic display data, are
ignored by Git and excluded from packages. Private journals and canonical
display directories remain outside Git. Do not copy real/customer data into the
generated UI assets, or treat them as authenticated evidence.
Labels, identifiers, source digests and the consistency
watermark are not authenticated. The browser validates structure and references,
not signatures or the truth of claims. All imported text is inert; the page has
no uploads, remotely loaded assets, analytics, browser storage or command channel.

Python rejects explicit ARTEX paths before filesystem inspection and rejects
known aliases. A browser cannot inspect a selected handle's ancestor paths or
establish OS/network isolation. Never select ARTEX storage or disguise it as a
projection source. [Strict adversary separation](adversarial-separation.md)
applies unchanged. Customer exports, immediate revocation, protected persistence
and autonomous training/operation remain unavailable.

## Development checks

The pages have no build step. Shared code is loaded as plain scripts, in this
order:

| Script | Role |
| --- | --- |
| `ardex-ui-core.js` | The only definition of TLP/PAP labels, the nine roles and their catalog of duties and outputs (Python parity is tested); safe DOM helpers; progressive **Show more** lists |
| `shell.js` / `shell.css` | Application bar with three pages and the global TLP, PAP and running-mode selectors, navigation palette and shortcut sheet (decisions [0019](decisions/0019-application-shell-and-navigation.md) and [0023](decisions/0023-three-pages-and-global-settings.md)) |
| `campaign-core.js`, `campaign-graph.js` | Campaign projection model and dependency-free graph engines |
| `campaign-panels-graph.js`, `campaign-panels.js`, `campaign-panels-defense.js`, `campaign-panels-roles.js`, `campaign-panels-analysis.js` | Console tab renderers. Each receives a declared context from `campaign-view.js` |
| `campaign-view.js` | Console core: loading, state, header, inspector and controls |
| `console.js` / `console.css` | Console page: chat with the read-only ARDEX assistant ([decision 0021](decisions/0021-browser-prompts-over-loopback.md)) |

Long lists show their first page and a **Show N more (M not shown)** button,
instead of hiding the rest. The number shown is remembered for each list
while the campaign stays the same. `tests/test_web_modules.py` checks
vocabulary parity, script order and that every panel receives the core
functions it calls.

Run Python and dependency-free JavaScript checks from the repository:

```sh
uv run ruff check src tests
uv run pytest -q
node --test tests/*.test.cjs
```

Node is only a test runner, not an operator requirement. Optional local-file
browser checks use Playwright in the development environment:

```sh
.venv/bin/python -m pip install -e '.[dev,browser-test]'
.venv/bin/python -m playwright install chromium
.venv/bin/python -m unittest tests.browser.check_ui tests.browser.check_campaign tests.browser.check_dashboard \
  tests.browser.check_paperwork tests.browser.check_mission tests.browser.check_visual
```

ARDEX ships without an automated CI/CD pipeline ([decision 0020](decisions/0020-ruff.md)):
run these checks locally before opening a pull request.

`tests.browser.check_visual` compares eight synthetic views with reviewed
screenshots of one environment, because the pages use the host's fonts. It
skips, and says why, unless `ARDEX_VISUAL_ENV` names an environment with
baselines in `tests/browser/baselines/<environment>/`. No baselines are
published: create them with `ARDEX_VISUAL_UPDATE=1`, review them, then compare
later changes against them. Any intended visual change needs new baselines.

The browser needs its normal OS libraries and sandbox support. Do not disable
host/browser protections to make tests pass. Browser checks use only synthetic
inputs, offline contexts and a debugging pipe, not a local HTTP/debugging server.
The folder adapter is simulated: this does not certify native directory picking.
Native Windows/macOS, Safari/Firefox and actual picker/enterprise-policy
compatibility still require separate verification.

This increment was exercised on Linux with Python 3.12.3, Node 22.22.1 and
headless Chromium 159.0.8154.6 through Playwright 1.65.3, with the Chromium
sandbox enabled. Local-file manual imports, simulated folder updates and denial,
source expiry, inert markup, mobile layout and installed-wheel export/readback
were checked. The browser required additional native libraries staged privately
for development; these are not dashboard dependencies or evidence of native
Windows/macOS compatibility.
