# `ardex-data` Specification (Embedded)

ARDEX embeds the complete `ardex-data` specification directly in this repository
under `specs/ardex-data/` so users and LLM CLIs can initialize and operate an
independent private data repository without relying on an external published
`ardex-data` repository.

> **Privacy boundary:** Real operational evidence, customer metadata, and
> private campaign records belong in a separately governed, access-controlled
> private Git repository or encrypted evidence store — never in the public
> ARDEX source repository.

## Embedded specification contents

| Component | Location | Purpose |
| --- | --- | --- |
| Policy manifest | [`ardex-data.json`](ardex-data.json) | Machine-readable `ardex-data.policy/1` rules, branch templates, handling defaults, and schema map |
| Core data contract | [`definitions/data-contract.md`](definitions/data-contract.md) | Envelope, provenance, immutability, and append-only custody rules |
| Mission data model | [`definitions/mission-data.md`](definitions/mission-data.md) | Per-role folder layout, STIX 2.1 canonical graph, qualifications, detections, DNA, and antigens |
| Agent exchange contract | [`definitions/agent-exchange.md`](definitions/agent-exchange.md) and [`definitions/agent-exchange.yaml`](definitions/agent-exchange.yaml) | Inter-role requests, responses, feedback, cursors, and supervised training-campaign pipeline |
| Identifiers & registry | [`definitions/identifiers.md`](definitions/identifiers.md) | Stable opaque IDs, human keys, aliases, and instance keys |
| Git workflow | [`definitions/git-workflow.md`](definitions/git-workflow.md) | Protected branch classes (`main`, `registry-main`, `<attack-key>-main`, worker branches, clean promotions) |
| Handling & TLP/PAP | [`definitions/handling.md`](definitions/handling.md) | Classification, TLP 2.0, PAP v3, and training-mode handling rules |
| Standards & lock | [`definitions/standards.md`](definitions/standards.md), [`definitions/artifact-types.csv`](definitions/artifact-types.csv), [`references/sources.lock.yaml`](references/sources.lock.yaml) | Pinned STIX 2.1, OASIS common objects, CACAO 2.0, ATT&CK, CAPEC, and D3FEND references |
| Acceptance gates | [`definitions/acceptance.md`](definitions/acceptance.md) | Verification criteria for data-repository adapters and workflows |
| JSON Schemas | [`schemas/`](schemas/README.md) | 14 JSON Schema files validating policy, metadata, artifacts, qualifications, lifecycle items, and exchanges |
| Unbound templates | [`templates/`](templates/README.md) | Starter YAML/JSON/CSV templates for records, STIX 2.1 objects, CACAO 2.0 playbooks, and actions |

## Recommended data-repository layout

```text
ardex-data/
├── ardex-data.json                # policy manifest (from specs/ardex-data/ardex-data.json)
├── README.md                      # custody rules and branching model
├── actions/
│   ├── proposals/                 # prop-NNN-*.yaml — defensive proposals (never executed without a release)
│   ├── releases/                  # rel-NNN-*-approved.yaml — operator release records
│   └── executions/                # exec-NNN-*.yaml — execution receipts, one per attempt
├── agents/<role>/                 # role-owned products, activity events, and exchange records
├── campaigns/<campaign-id>/       # per-campaign working records, manifests, receipts
├── evidence/                      # manifests, custody logs, and approved synthetic raw bytes
├── manifests/                     # collected platform evidence manifests (read-only copies)
└── MISSION-REPORT.md              # final closure snapshot (at campaign close)
```

## Record metadata example (`ardex-data.metadata/1`)

```yaml
record_type: action-execution
execution_key: exec-001-cloud-prop-001-attempt1
title: "Execution Attempt 1 of prop-001 — BLOCKED (Insufficient IAM Scope)"
status: blocked
start_time: '2026-01-15T10:19:12Z'      # UTC, never future-dated
end_time:   '2026-01-15T10:19:22Z'
release_ref: actions/releases/rel-001-cloud-prop-001-approved.yaml
proposal_ref: actions/proposals/prop-001-cloud-alerting.yaml
summary: "Observed result, APIs invoked, and residual scope."
metadata:
  schema_version: ardex-data.metadata/1
  metadata_id: meta-synth-0001
  record_ref: actions/executions/exec-001-cloud-prop-001-attempt1.yaml
  scope:
    namespace_id: ardex-training
    threat_actor_key: ta001
    campaign_key: campaign001
    campaign_id: camp-synth-0001
    mode: training
    customer_id: synth-org-001
    case_id: case-synth-0001
    context_ref: campaigns/campaign001/briefing.md
```

## Custody rules

1. **No raw secrets.** Records reference secrets by opaque ID or fingerprint only. Any object containing a live credential value is withheld at collection, not redacted after the fact, and the withholding is counted (`withheld` count in `MISSION-REPORT.md`).
2. **Append-only history.** Records are never edited after commit; corrections are new records referencing the superseded one.
3. **Every attempt is recorded** — including blocked and failed attempts (for example, `attempt1` blocked by RBAC followed by `attempt2` after scoped grant).
4. **Timestamps in UTC**, matching the platform event times, never future-dated.
5. **Same-cycle visibility.** Release and execution receipts are committed in the same reporting cycle as the action.
6. **Pin integrity.** At campaign close the data branch head commit is pinned in the closure record and remains reachable.

## Branching model (per attack campaign)

- `main` — the specification, custody rules, schemas, unbound templates, and folder skeleton only (no campaign evidence).
- One branch per attack campaign (e.g., `ta001-campaign001-attack001-main` or `<campaign>-<increment>`) carrying that campaign's confirmed records.

## `MISSION-REPORT.md` conventions (campaign close)

Include an executive summary; per-wave detection results; per-platform inoculation and independent verification results; **residual open items** explicitly separated into in-scope vs. out-of-scope; and final counts (projected items / documents / withheld / unreadable).
