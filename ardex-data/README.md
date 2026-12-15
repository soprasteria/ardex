# `ardex-data` — Local Scaffold

This directory provides a minimal, git-versioned folder skeleton aligned with
the embedded specification in [`specs/ardex-data/SPEC.md`](../specs/ardex-data/SPEC.md).

> **Keep real evidence out of the public ARDEX repository.** On `main`, this
> directory contains only empty placeholders. Initialize a separate private Git
> repository (or an isolated private branch in your own fork) using
> [`specs/ardex-data/`](../specs/ardex-data/) for actual training or authorized
> mission records.

## Layout

```text
actions/proposals/    prop-NNN-*.yaml — defensive proposals (never executed without a release record)
actions/releases/     rel-NNN-*-approved.yaml — operator release records
actions/executions/   exec-NNN-*.yaml — execution receipts, one per attempt (blocked attempts included)
campaigns/            per-campaign working records
manifests/            collected platform evidence manifests (read-only copies)
MISSION-REPORT.md     created at campaign close (root)
```

## Core custody rules (see `specs/ardex-data/` for full details)

1. **No raw secrets** — opaque IDs and fingerprints only; withheld objects are counted, not silently dropped.
2. **Append-only** — never edit a committed record; corrections are new records.
3. **Every attempt recorded** — blocked and failed attempts included.
4. **UTC timestamps** — never future-dated; verify the local clock before commit.
5. **Same-cycle visibility** — commit release and execution receipts in the same reporting cycle as the action.
6. **Close pin** — record the final data-branch commit SHA in the campaign closure summary.
