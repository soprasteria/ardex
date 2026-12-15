# 0017 - Campaign console fed from pinned ardex-data branches

Status: implemented as a read-only, training/learning-only slice
(`ardex campaign`, `src/ardex/campaign.py`, the campaign console in
`src/ardex/web/index.html`). Graph rendering stays dependency-free by operator
decision. Durable publisher budgets, authenticated recipients and signature
verification are not implemented.

## Problem

Supervised training campaigns keep all ARDEX data on an `ardex-data` campaign
branch ([decision 0014](0014-data-repository-contract.md)). The primary
dashboard could only show paperwork and the offline fixture. The existing
`ardex mission` exporter failed on real campaign branches: their YAML uses
anchors and aliases, some files are not marked, some `.json` files contain
YAML, and alerts, C2 decisions, actions, timelines, evidence manifests and the
mission report had no projection. Operators had no live, navigable view of a
campaign.

## Options considered

1. Extend `ardex mission` over a checked-out working tree. This requires
   switching the data checkout per campaign and still rejects real records.
2. Read each campaign branch at a pinned commit through Git plumbing and
   publish a bounded projection next to the page (chosen).
3. Bundle a graph library such as vis-network. Rejected for now; the operator
   selected the dependency-free option.

## Data flow

`ardex campaign --data-repo <repo> --branch <campaign> [--watch N]`:

1. Rejects adversary-tool and supervisor path components before any repository inspection.
2. Resolves `refs/heads/<branch>`, falling back to `refs/remotes/origin/<branch>`,
   to one commit. It uses only `rev-parse`, `show`, `ls-tree`, `cat-file`, `log`
   and `merge-base`. It never checks out, fetches, merges, commits or writes in
   the data repository.
3. Reads `ardex-data.json` from the policy branch (`main`) and reports whether
   the branch's copies of the policy files differ. Missing policy blocks the
   export.
4. Classifies files by path. It parses records with bounded depth and bounded
   alias expansion. It never reads `evidence/raw/**` or `work/**`; these are
   only counted from the tree listing.
5. Projects only records whose own metadata carries known TLP and PAP labels,
   at or below the display ceiling (`--max-tlp`, default `TLP:AMBER+STRICT`).
   STIX objects need exactly one TLP marking and a companion file giving PAP.
   Unmarked, unknown, out-of-scope (`scope-mismatch`) or above-ceiling items
   are withheld, and unparseable files are reported as unreadable. Each has a
   path and a reason; none is defaulted to CLEAR.
   Training-mode policy: in training mode everything is
   TLP:GREEN. Training records, and unmarked records on all-training branches,
   are projected as TLP:GREEN, with PAP:CLEAR when no PAP is recorded. Their
   original labels are kept as `recorded_handling`.
6. Unmarked narrative documents (Markdown, rule specifications) are displayed
   under the most restrictive label among the displayed records. They are
   labelled `inherited-campaign-maximum`.
7. Any record outside `learning`/`training` mode refuses the whole export.
8. Writes `web/published/campaign-<branch>.js` and a small
   `web/published/campaigns.js` index. Both are inert script envelopes: Git
   ignores them and they are not packaged. A one-shot export can also write
   JSON outside any checkout. With `--watch`, the exporter republishes only
   when a branch commit changes, and refreshes the index heartbeat every cycle.

The page loads only those two generated files, by script element, under the
unchanged CSP. It polls the index every 3 seconds, validates both schemas, and
reports LIVE (fresh heartbeat), PUBLISHER STALE, SNAPSHOT (one-shot) or
HISTORICAL FILE (manual import).

## Standalone end-of-cycle report

`ardex report` (or `ardex campaign --report-directory`) renders the same
projection into one HTML file. The file reuses the console markup between the
`campaign-console` markers of `index.html` and inlines the CSS, JavaScript,
logo and data. Its CSP permits exactly the embedded script and style by
SHA-256 hash, `data:` images, and nothing else. Reports are written outside any
Git checkout by the tool. Committing a finished report to the campaign branch is
a separate, explicit step.

## Authorization implications

The projection sets `authority_verified: false`. Markings, Git blob IDs,
verdicts and lifecycle states are displayed as recorded claims, not as
authenticated evidence or approval. A LIVE state means that new commits are
being published to the page. It does not mean that sensors, agents or defenses
are healthy. The console has no command channel, upload or browser storage.

## Acceptance criteria

- A populated campaign branch exports with zero unreadable files. Every withheld
  file has a reason. A branch identical to the policy scaffold shows an explicit
  "initialized - no campaign records yet" state with zero campaign commits.
- `tests/test_campaign.py` covers markings, ceilings, scope mismatch,
  aliases, alias bombs, operation-mode refusal, path and branch denial,
  timestamp normalization, the empty branch, watch republishing, CLI exit codes
  and read-only Git subcommands.
- `tests/campaign.test.cjs` covers browser validation, links, DNA nodes,
  lifecycle replay, filters, diffs and inert Markdown.
- `tests/browser/check_campaign.py` covers a fresh load without manual import,
  all ten views, inspector references, cursor replay, live commit arrival, an
  empty branch and the situation fallback. The check runs offline, with no
  network requests and no page errors.

## Known gaps

- Training data on a campaign branch can contain lab identifiers (account IDs,
  resource names). The generated `web/published/` files must stay local. They
  are not public-synthetic fixtures and must not be committed or shared.
- No durable publisher budget comparable to paperwork. The projection size is
  bounded (24 MiB) and only changed commits are republished.
- Taxonomy columns show the records' own `unknown` mapping states. No ATT&CK,
  CAPEC or D3FEND catalog is evaluated here.
