# Operator-fed paperwork sessions

ARDEX can retain written-session activity, prompt/response threads and model
turns, and continuously publish a bounded read-only native view. This uses the
existing Python/SQLite stack and local-file browser interface. It does not start
agents, call a model, deliver prompts to an agent, execute proposed code/actions,
contact target infrastructure or certify defensive performance.

The [implementation decision](decisions/0013-operator-fed-paperwork.md) separates
actual written-record activity from modeled consequences and training authority.
Only reviewed **public synthetic scenario material**, with explicit TLP/PAP
values from the [supported simulated profiles](tlp-pap.md), is supported.
These values are record metadata, not permission to process actual restricted
material. Do not supply customer data, credentials,
sealed evaluator material or restricted peer context. Schema checks are not a
secret scanner. A session's `mode: live|example` describes the origin of its
written records, not an activated mission mode.

## Strict integration hierarchy

An external exercise supervisor may supply authorized actor-local input files or invoke ARDEX's local
interface from its own boundary. ARDEX accepts only exact `actor: ardex`,
campaign/session/native-work bindings. ARDEX never accesses adversary tooling or supervisor private state:
no source inspection, mounts, credentials, APIs, callbacks or supervisor output
paths. Reads are also prohibited. Lexical path guards reject explicit reserved
components before filesystem inspection; alias and host isolation remain
deployment responsibilities.

The exported `ardex-paperwork.json` stays in ARDEX-owned storage. External
readers must retrieve it on their own initiative using the native format
documented below. Never downgrade it to a legacy export by dropping
paperwork/model-clock labels.

## Run the inert practice example

Use the existing virtual environment, from the ARDEX repository. Select a fixed
shared database for all sessions in a deployment, outside every Git repository,
on owner-only POSIX storage. The existing learning-fixture database is a different
format; it cannot be reused or silently migrated.

```sh
install -d -m 700 "$HOME/.local/state/ardex/paperwork"
install -d -m 700 "$HOME/.local/state/ardex/paperwork-display"

.venv/bin/python -m ardex paperwork init \
  --database "$HOME/.local/state/ardex/paperwork/history.sqlite" \
  --session examples/paperwork/session.json \
  --output-directory "$HOME/.local/state/ardex/paperwork-display"
```

Initialization records preparing state and publishes a complete snapshot.
It returns the **main situation dashboard** as `dashboard_url`; open it manually:
[`src/ardex/web/index.html`](../src/ardex/web/index.html).
The page now loads the CLI-selected session without a picker and polls its
native local publication every two seconds. The publisher supplies only sanitized
display data under `web/published/`, never private message bodies or journal paths.
Those generated assets are excluded from Git and packages; they share the same
durable publication budget as the canonical JSON. No HTTP listener, browser
launcher, browser storage or browser security override is used.

For a previously initialized session, run `paperwork publish` with its normal
database/campaign/session arguments and **`--connect-dashboard`** once, then
reload the main page. This binds its UI publication without resetting the
deadline or rewriting its records. If the original budget has expired, use the
retained JSON through manual historical import instead.

Every campaign/session must use this native feed, not only the optional
`paperwork.html` detail page. The main graph, timeline, contributor rail and
full audit read the same bounded projection. Initialization, accepted events,
heartbeats and closure publish through this path; there is no second publisher
or renewed publication budget. A new session still has its own declared output
folder and instance. An open tab keeps its selected instance; **Show published
session** or a reload selects the CLI's current session. Scope changes inside an
instance are rejected. Explicit folder selection and manual historical imports
remain available in **Local snapshot connection**; never select the journal.
See [the main-dashboard contract](dashboard.md#training-campaign-feed).

From another terminal, run the bounded publisher:

```sh
.venv/bin/python -m ardex paperwork publish \
  --database "$HOME/.local/state/ardex/paperwork/history.sqlite" \
  --campaign-id example-paperwork --session-id example-s01 --watch
```

Accept the example files in this order: `ready.json`, `prompt.json`,
`response.json`, `turn-1.json`, then `close.json`. For each file:

```sh
.venv/bin/python -m ardex paperwork accept \
  --database "$HOME/.local/state/ardex/paperwork/history.sqlite" \
  --campaign-id example-paperwork --session-id example-s01 \
  --event examples/paperwork/ready.json
```

Acceptance commits before publication. A successful command means that a local
record was retained and a display publication completed, **not** that an agent
received a prompt or a proposed control ran. The example response is explicitly
operator-authored. Fixed example source times remain unchanged and may be stale
despite fresh publisher heartbeats. Never re-date or relabel an example as live.

Inspect backlog, pending prompts, clocks and publication capacity:

```sh
.venv/bin/python -m ardex paperwork status \
  --database "$HOME/.local/state/ardex/paperwork/history.sqlite" \
  --campaign-id example-paperwork --session-id example-s01

.venv/bin/python -m ardex paperwork messages \
  --database "$HOME/.local/state/ardex/paperwork/history.sqlite" \
  --campaign-id example-paperwork --session-id example-s01
```

`messages` returns only thread IDs, public summaries and timestamps by default.
An authorized local operator can explicitly add `--include-content` to read
stored prompt/response bodies in the terminal. Do not capture that output into
display feeds, shared logs or another actor's context. All records retain
`prompt_delivery: not-dispatched`; an operator-written response does not imply
an authenticated agent response. No text tag routes a message elsewhere.

## Session and event contracts

The [example manifest](../examples/paperwork/session.json) pins campaign/session,
native ARDEX work ID, actor, origin mode, public-synthetic classification,
TLP/PAP, profile/project revisions, explicit IANA reference timezone and original
source timestamp. Obtain the campaign owner's timezone decision before authoring
a real session; the example's UTC setting is not a user confirmation.
Source timestamps require an explicit offset. Original values are retained;
acceptance/publication timestamps are separately recorded in UTC.

Every event uses `ardex.paperwork-event/1`, an immutable ID, the exact bound scope
and its own explicit handling labels, source time, safe public `summary` and opaque `evidence`
references. References and message bodies are never executed or followed.
TLP/PAP values may differ between events in one session; they are not part of its
campaign/session/run/actor identity. Session labels mark the initialization
record, not every future event or the UI. Neither label is optional, and invalid
values are rejected rather than inferred. For training rehearsals, use
`TLP:GREEN` (training mode defaults to `TLP:GREEN` by policy), with
`PAP:CLEAR` unless another PAP applies; the public `example` fixtures keep their
explicit labels. The pinned PAP profile permits WHITE
without rewriting it as CLEAR; TLP 2.0 does not permit WHITE.

| Kind | Additional fields and behavior |
| --- | --- |
| `activity` | `status`, `phase`: operator-reported preparing/ready/running/waiting/paused/blocked/completed/stopped/failed state |
| `turn` | `turn`: advances exactly once, only while the written session is running; never seconds or proof of effect |
| `prompt` | Private `content`; records an unanswered actor-local request, not agent delivery |
| `response` | Private `content`, `reply_to`: answers one still-pending prompt in the same session |
| `proposal`, `review` | Private `content`; summaries do not authorize actions or certify results |
| `observation` | Summary/evidence only; remains an operator-reported observation |
| `correction` | Private `content`, `corrects`: retains the earlier event and appends a correction; never rewrites history or advances the turn |

Unexpected or kind-incompatible fields fail explicitly. Identical event IDs and
content are idempotent; changed content under an existing ID is rejected.
Ordinary source times cannot move backwards; late records need an explicit
correction. Terminal sessions accept no new work. `completed` requires all
recorded prompts to have responses; `stopped`/`failed` preserve unresolved
requests. Completion does not certify training success. Ctrl+C stops the watcher
without fabricating session closure.

## Durable publication and failure handling

The shared SQLite store pins one immutable native-work/output binding and one
budget per campaign/session. Another output path or process restart cannot renew
that session. The trusted deployment must pin the database path and prevent
actors/operators from rewriting accounting or choosing another store to reset it.
This is application accounting, not independent custody.

Default ceilings are **5,400 seconds, 1,200 publication attempts and 128 MiB of
projection bytes per session**. Initialization freezes them. Lower them with
`--duration-seconds`, `--max-publications` or `--max-publication-bytes`. At least
two attempts and 8 MiB are required for a connected main dashboard to reserve
both files in the current and final checkpoint; legacy JSON-only bindings keep
their original 4 MiB minimum.
Preparation time counts. History is capped at 500 records per session, 100
registered sessions and 16 MiB of event bodies per store; projections at 2 MiB.
Oversized work is rejected before acceptance, never silently truncated.

The watcher polls every two seconds and coalesces unchanged state into
eight-second heartbeats. Heartbeats never advance turns, acceptance clocks or
source freshness. Publication is serialized, charged and committed before
atomic replacement, including failed writes. A connected publication charges
the actual bytes of both the canonical JSON and the matching generated script;
success is recorded only after both replacements complete. Source events are committed first.
Failures leave accepted work and the previous complete display; `status` reports
pending records. Fix the output problem and `publish` within the same remaining
budget, rather than rerunning the proposed action.

At exhaustion, new records are blocked and publication attempts one reserved,
counted final checkpoint. The watcher exits with an explicit error. If that
write fails, the ledger still records the stop and the old heartbeat expires;
no unlimited retry is allowed. Do not delete the database or reuse another store
to continue the same session. Reconcile under separately reviewed new scope.

Journals, SQLite sidecars, publication locks and canonical display files require owner-only
POSIX storage outside Git. The generated main-page copies are reviewed
public-synthetic UI assets, not private storage. Existing unsafe modes, symlinks, hard links and output
conflicts are rejected rather than repaired or overwritten. A publisher lock
is released by the OS when a process exits; concurrent publication fails visibly.
SQLite, digests and atomic replacement are not encrypted/protected evidence
custody, independent attribution or a deployment isolation guarantee.

Store format 2 adds the immutable main-dashboard destination. The current CLI
reads legacy format-1 journals and upgrades them transactionally when a UI binding
is added, preserving event bodies, identities, budgets and source clocks.
Older binaries cannot read upgraded stores; do not downgrade them or edit the
ledger to regain compatibility.

## Native display and supervisor-read contract

`ardex.paperwork/2` is deliberately separate from the offline dashboard format.
It exports the exact scope/revisions/instance, origin and handling labels,
operator-reported phase/status/turn, retained event IDs/sequences/corrections,
pending prompt IDs, source/acceptance/publication/heartbeat clocks, generation,
watermark and persistent publication limits. **Private content and filesystem
paths are excluded.** Only reviewed non-secret summaries and opaque references
belong in this operator view.
Each exported event carries its own `handling.tlp` and `handling.pap`; the
top-level pair summarizes labels only, not recipient eligibility or authority.
Both browser pages display these values and offer combined TLP/PAP filters.
The main graph, inspector, timeline contents and audit share the criteria.
Filters never rewrite the journal, move clocks, release restricted content or
dispatch an action. Original events and their markings remain immutable;
corrections append a separately marked record, not an in-place declassification.
Trusted source-policy changes and revocation still need an external control plane.

Version 1 display files remain readable using their explicit envelope markings.
Publishing an existing journal adds per-event values without rewriting its event
bodies, source clocks or budget. During a reader upgrade, inherited CLEAR values
may become explicit; changed markings on retained events remain a conflict.
External consumers must explicitly support display version 2 before reading it.

The main situation dashboard and optional detail reader validate fields, context, clocks, history, model turns and
budgets; it rejects changed context, older generations and rewritten events.
It separately shows EXAMPLE/LIVE/HISTORICAL PAPERWORK and MODELED effects,
source and heartbeat age, last successful read and local DOM render time.
Pause/background/manual/error states never claim automatic live visibility.
The main timeline uses acceptance order, with source time and model turn retained
separately; late corrections never appear before they were recorded. Reply and
correction edges reflect explicit native references. Written claims do not
populate Attack Flow or Infrastructure Flow without a structured telemetry
contract, and operator records do not become specialist-agent output.
Render observations are local, not durable authenticated receipts. Reader
watermarks are retained only for the current browser selection.

A future supervisor-owned reader must consume this actor-local format with exact
campaign/session/native-work/mode bindings, retain all fidelity/freshness labels
and never treat a prompt receipt, modeled turn or session completion as a win.
No actor may inspect supervisor private state to discover or implement that adapter.

## Remaining release gates

This enables an **operator-led written rehearsal**, not autonomous nine-agent
reasoning, full prompting CLI/interactive-browser bridging, a training
orchestrator, independent evaluator or response executor. External supervisor integration,
approved briefing/assessment material, owner/reviewer acceptance, protected
receipts/audit and enforced actor isolation remain prerequisites before any
supervised live exercise. Do not launch actors until independent
filesystem/process/network controls deny ARDEX access to both supervisor state
and offensive adversary tooling.

```sh
.venv/bin/python -m pytest -q
node --test tests/dashboard.test.cjs tests/paperwork.test.cjs
.venv/bin/python -m tests.browser.check_paperwork
```

The optional browser check uses actual temporary producer output and an injected
read-only folder adapter, offline with the Chromium sandbox enabled. It is not
proof that native folder picking works in every browser or deployment.
