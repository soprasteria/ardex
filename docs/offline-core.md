# Synthetic-only offline core

The first executable increment uses the
[approved Python stack](decisions/0011-python-offline-core.md). It is an
engineering prototype, **not an activated training or operational runtime**.
Only public, fabricated fixtures may be used.
The separate [paperwork workflow](paperwork.md) adds bounded operator-fed written
sessions without broadening this replay format, its learning-mode validation
or its synthetic record store. It uses a different database and display schema.

## Implemented scope

- A CLI using argparse, Pydantic 2 validation, bounded PyYAML input and local
  SQLite persistence. No model calls, network client, subprocess dispatch,
  connectors, credential loading, ARTEX acquisition or response execution.
- Deterministic synthetic collector/investigation stubs: a YAML access-event
  fixture produces one evidence manifest and one investigative finding.
- A narrow contract-0.14 profile: `evidence-manifest` and `finding` only,
  synthetic-prefixed identities, public fabricated inputs with explicit TLP/PAP
  values, a learning fixture and standalone coordination. Unknown or unsupported inputs are denied,
  never converted to these defaults.
- Original source timestamps, explicit-offset RFC 3339 conversion to fixture
  UTC, and visible missing/ambiguous/invalid/unsupported states. No guessed
  source zone, IANA-zone conversion, leap-second support or precision truncation.
- Immutable record revisions, exact duplicate detection, expected-predecessor
  checks, same-scope evidence references and atomic batch publication.
- A one-shot `dashboard` export and packaged [read-only browser page](dashboard.md):
  public synthetic summaries only, no server or embedded CLI. Folder polling
  is browser-dependent; manual imports are explicitly historical.

The stubs preserve reported accepted/denied/unknown outcomes, benign alternatives
and unsupported attribution/impact. ATT&CK and CAPEC assessments remain explicitly
unknown because no reviewed catalog or sufficient behavioral context is supplied.
No score, alert, fixture or successful replay proves real defensive effectiveness.

The YAML profile explicitly supplies its synthetic clock, UTC reference,
source markings and scope. These are simulation inputs, **not authenticated
permissions, campaign registration or user timezone confirmation**. Record
validation reports schema validity only. Other mission modes, classifications,
handling profiles, record types and coordination modes are unavailable.
The pinned TLP 2.0 and PAP taxonomy values can vary between synthetic datasets
and immutable records. Replay preserves original/effective spelling and profile
references; dashboard projections retain per-record labels for exact filtering.
This models declared metadata only: recipient eligibility, restriction
intersection, source releases and PAP action enforcement are not implemented.
Changing a label never authorizes actual restricted data or a live action.

## Development setup

Use Python 3.11 or newer. Dependency installation needs the approved package
source; the resulting CLI and tests do not require runtime network access.

Linux/macOS:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -e '.[dev]'
.venv/bin/python -m pytest -q
.venv/bin/python -m ardex --help
```

Windows PowerShell:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m ardex --help
```

`ardex` is also installed as a console command inside that virtual environment.
Do not use host/provider credentials or configure a model to run this prototype.
No development command needs either sibling repository.

The initial implementation was checked on Linux with Python 3.12.3, Pydantic
2.14.4, PyYAML 6.0.4 and pytest 9.2.0. Their installed package metadata declares
MIT licensing. Native Windows/macOS verification and production dependency/
supply-chain review remain separate gates; version ranges are not a deployment
lockfile. The wheel was also installed and exercised outside the checkout.

## Replay and readback

Choose an existing, locally controlled directory **outside any Git checkout**
for the synthetic SQLite file. The example database path below is a placeholder;
replace it with that explicit location. Missing parent directories are not
automatically created. Use the virtual environment's interpreter on your platform.

```sh
.venv/bin/python -m ardex replay \
  --scenario examples/synthetic/access-review.yml \
  --database /absolute/local-synthetic-dir/replay.sqlite

.venv/bin/python -m ardex records \
  --scenario examples/synthetic/access-review.yml \
  --database /absolute/local-synthetic-dir/replay.sqlite

.venv/bin/python -m ardex validate /absolute/local-synthetic-dir/one-record.json
```

`replay` prints an insertion/count summary. Exact repeat delivery inserts zero
new records. Different content under an existing identity is a visible collision,
not an update; the CLI does not automatically rewrite or allocate new revisions.
`records` returns a JSON wrapper with the retained records and explicit
synthetic/non-training status. `validate` accepts one record object, not that
wrapper, and cannot authenticate its author or grant authority.

Reads require the same pinned fixture context as the store and never create a
missing database. An unrecognized database, foreign scope, conflicting revision,
missing dependency or integrity failure is denied. A failed batch is rolled back;
pending work is not evicted to make room. Errors use sanitized codes without
dumping input values or file paths.

Inputs are limited to 64 KiB/100 events per scenario and 2 MiB per serialized
record. A store is limited to 1,000 records and 16 MiB of serialized record bodies.
These small prototype limits are not a production capacity policy.

Keep the original synthetic YAML alongside your engineering artifacts when
reproducibility is needed: its digest and opaque source reference are retained,
but the prototype is not a protected evidence-byte store or complete continuity
replica. It does not collect or retain real evidence.

## Review a count or block window

`ardex review-antigen examples/synthetic/overlapping-count-rule.json` evaluates
one fabricated observation window under a zero-failed/incorrect transaction
criterion. In the example all 12 producer transactions succeeded in count mode,
but all 12 matched the candidate rule: the result is `hold`, exit **1**.

Supply one control revision and one window per fixture. Use a fresh window after
a mode change or rollback; do not combine restored service with earlier losses.
`business` is a summary of actual end-to-end outcomes (`producer-journal`), a
`defender-probe` sample, or `null` if missing. `matched_by_rule` counts distinct
producer transactions linked to this rule, **not** total rule hits. Use `null`
when unknown. `discriminator_evidence_ref` identifies the recorded difference
on fields actually evaluated by the rule; zero observed overlap alone is not
such evidence. Zero attempts, incomplete outcomes and a successful probe cannot
establish preserved business function.

List every variant in the predeclared scope, using `null` for unobserved ones.
A `rule_match` is a correlated match on that variant, not an alert or an inference
from an aggregate counter. `interrupted-by-rule` requires an end-to-end effect
attributed to this blocking rule; a denial from an unrelated control does not
qualify. Only independent observations count toward the match and interruption
totals. The report separates these from producer outcomes and the overall review.

Exit **0** means the supplied synthetic evidence is eligible for independent
review; **1** means hold (see `hold_reasons`); **2** means invalid input. The
checker reads bounded local JSON only. It cannot authenticate evidence, release
a block, or perform rollback.

## Separation and remaining gates

[Direct ARTEX access is forbidden](adversarial-separation.md), including through
helpers. The path guard rejects explicit ARTEX components before metadata access
and denies symlink/reparse-point or hard-linked input/database files. UNC/URL
paths are denied. Select canonical local paths without symlink components;
some OS temporary-directory aliases therefore need a different explicit path.

Application checks are defense in depth, not a race-proof filesystem sandbox.
Mount aliases, process permissions and network isolation require independent
deployment controls. SQLite digests detect accidental changes, not a malicious
writer who can rewrite the database and its hashes. Scope matching and producer
labels simulate bindings; they are not authentication, tenant authorization,
approval, protected audit or encryption.

Future environment-facing access must be restricted to explicitly authorized target
assets/data/code/platforms/infrastructure. Adversary-tool control and private state remain
with the independent supervisor outside ARDEX. Nothing here contacts either
sibling repository or any live asset.

The full record catalog, nine-role workflow, campaign registration, authenticated
mode/permission enforcement, secrets broker, collaboration replication, training
lab and execution control plane remain unimplemented. Follow the
[roadmap](roadmap.md); successful synthetic checks do not satisfy those gates.
