# Changelog

All notable changes to ARDEX are documented in this file.

## Unreleased

### Documentation

- Sopra Steria is stated as the copyright holder (Copyright © 2026, Sopra
  Steria, https://www.soprasteria.com) in the README, `CITATION.cff`,
  `CONTRIBUTING.md` and `GOVERNANCE.md`; employees are credited as authors and
  commit with their `@soprasteria.com` address. Every source file now carries
  the copyright line and `SPDX-License-Identifier: AGPL-3.0-only`.
- Added [`GOVERNANCE.md`](GOVERNANCE.md) and [`MAINTAINERS.md`](MAINTAINERS.md):
  Sopra Steria owns the project; the lead maintainer is listed with both
  GitHub accounts (`@acabrol`, `@acpssg`) of the same person.
- Author and maintainer contact (Alexandre Cabrol Perales,
  alexandre.cabrol@soprasteria.com) in `CITATION.cff`, `pyproject.toml` and the
  README citation; "Made by Sopra Steria Cybersecurity" under the README logo.
- Stated that outputs generated with ARDEX are not covered by the ARDEX license
  ([`DISCLAIMER.md`](DISCLAIMER.md#7-generated-outputs-are-not-covered-by-the-ardex-license)).
- Clarified that ARDEX has no logo of its own: the only logo is the official
  Sopra Steria logo ([`NOTICE.md`](src/ardex/web/assets/NOTICE.md)).

## [0.1] (`0.1.0`) — First Developed Version

First public release of **ARDEX (Artificial intelligence Response and Defense
Execution)**, an open-source defensive agentic AI framework built for use with
LLM CLIs to counter automated and AI-assisted offensive frameworks (including
ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, and equivalents).

### Included in Version 0.1

- **LLM-CLI-native defensive framework:**
  - Canonical AI agent instructions in `AGENTS.md`, plus entrypoints for Claude
    Code (`CLAUDE.md`) and GitHub Copilot (`.github/copilot-instructions.md`).
  - Copy-paste LLM CLI quick-start guide (`docs/llm-cli-quickstart.md`).
- **Nine specialist defensive roles (`agents/`):**
  - Threat Intelligence, Vulnerability Management, Detection, Investigation,
    Response, Command & Control, Risk Evaluation, Victim Profiler, and
    Deception — backed by a self-contained defensive methodology
    (`agents/DEFENSE_METHOD.md`) and supervised training-campaign pipeline.
- **Collaboration & governance architecture (`collaboration/`, `docs/`):**
  - Attack Path DNA behavioral modeling, DNA-derived Defensive Antigens,
    continuous antigen confidence, continuous relative privilege assessment,
    independent ATT&CK/CAPEC/D3FEND taxonomy mapping, STIX 2.1 interoperability,
    lossless timestamps, TLP 2.0 / PAP v3 handling, three operating modes
    (`learning`, `training`, `operation`), and five cumulative interaction
    ceilings (`L1`–`L5`).
  - Architecture Decision Records (`docs/decisions/0001`–`0018`).
- **Embedded `ardex-data` specification (`specs/ardex-data/`):**
  - Self-contained policy manifest (`ardex-data.json`), 10 normative
    definitions, 14 JSON Schemas, unbound YAML/JSON/CSV templates, and pinned
    standards references so teams can initialize private data stores without an
    external published data repository.
- **Versioned Terraform Defensive Antigen Kits (`terraform/kits/`):**
  - Starter multi-cloud alerting IaC kits for AWS CloudWatch, Azure Monitor
    (Log Analytics scheduled query), and GCP Cloud Logging & Monitoring.
- **Optional local Python utilities & read-only web console (`src/ardex/`):**
  - Synthetic record validation, replay, antigen window review, and operator-fed
    paperwork rehearsal CLI (`ardex replay`, `ardex records`, `ardex validate`,
    `ardex review-antigen`, `ardex paperwork`).
  - Zero-dependency loopback web console (`ardex ui`) and standalone HTML
    campaign report generator (`ardex report`) following the Sopra Steria visual
    standard.

### Known boundaries in Version 0.1

- Version 0.1 is a framework for LLM CLIs paired with synthetic-only local
  utilities; it does not ship an autonomous live-response runtime, hosted model
  backend, live SIEM/EDR/cloud connectors, or automated CI/CD pipelines.
- Human authorization, scoped target credentials, independent approval gates,
  and post-change verification remain mandatory outside the model.
