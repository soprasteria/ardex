<div align="center">

<img src="src/ardex/web/assets/sopra-steria-logo-on-white.png" alt="Sopra Steria" width="244">

*Made by Sopra Steria Cybersecurity*

# ARDEX

**Artificial intelligence Response and Defense Execution**

*Open-source defensive agentic AI framework for LLM CLIs — built to defend authorized environments against AI-driven and automated offensive tooling (**ARTEX**, **PentAGI**, **PentestGPT**, **HexStrike AI**, **CAI**, and equivalents).*

[![Version](https://img.shields.io/badge/version-0.1_(first_developed_version)-4d1d82?style=flat-square)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-AGPL--3.0--only-ee7402?style=flat-square)](LICENSE)
[![LLM CLI Native](https://img.shields.io/badge/LLM_CLI-Claude_Code_%7C_OpenCode_%7C_Copilot_%7C_Codex-2b1055?style=flat-square)](docs/llm-cli-quickstart.md)
[![Python](https://img.shields.io/badge/utilities-Python_3.11%2B-3776ab?style=flat-square)](docs/offline-core.md)
[![Standards](https://img.shields.io/badge/standards-STIX_2.1_%7C_ATT%26CK_%7C_D3FEND_%7C_CACAO_2.0-1f6f54?style=flat-square)](specs/ardex-data/SPEC.md)

[Quick Start](#60-second-quick-start) · [Architecture](#architecture) · [9 Specialist Agents](#nine-specialist-defensive-roles) · [Antigen Kits](#defensive-antigen-kits-terraform-iac) · [Dashboard](#read-only-campaign-console-ardex-ui) · [Embedded `ardex-data` Spec](#embedded-ardex-data-specification) · [Contributing](#contributing) · [Disclaimer](#disclaimer) · [Docs Index](docs/INDEX.md)

</div>

> [!CAUTION]
> **Experimental Version (`0.1`) — Test & Research Use Only.**
> ARDEX is an experimental framework intended **strictly for testing, research,
> and controlled evaluation by qualified cybersecurity researchers and
> cybersecurity professionals** in isolated, synthetic, or explicitly
> authorized lab environments. It is **not** production-ready and must not be
> used against unauthorized systems or relied upon to stop an active incident.
> LLM outputs require independent human review and approval before any action.
> Read the full **[Disclaimer](DISCLAIMER.md)** before use.

---

## Why ARDEX?

Autonomous and LLM-assisted offensive tools — **ARTEX**, **PentAGI**, **PentestGPT**, **HexStrike AI**, **CAI**, and emerging equivalents — let attackers chain reconnaissance, exploitation, lateral movement, and exfiltration at machine speed. Traditional, static blue-team playbooks struggle to keep pace.

**ARDEX (Version 0.1 — first developed version)** is a **defensive agentic AI framework designed to be driven directly through your LLM CLI** (Claude Code, OpenCode, GitHub Copilot CLI, Codex CLI, or any equivalent terminal agent) with no proprietary orchestrator or cloud lock-in.

Its core objective is to transform raw security observations into **Attack Path DNA** (portable behavioral graphs independent of brittle IOCs) and derive **Defensive Antigens** — versioned, platform-specific preventive and alerting controls deployed through **human approval gates** and validated for **both attack-path interruption and preserved legitimate business function**.

> **Version 0.1 Status:** First developed public version. ARDEX ships the complete LLM-CLI defensive framework (9 specialist agent contracts, defensive method, collaboration & TLP/PAP/L1–L5 governance, embedded `ardex-data` specification, starter multi-cloud Terraform kits) plus optional local Python utilities (`ardex ui`, `ardex report`, synthetic replay/validation). It is **not** an autonomous live-response product: **in `operation` mode, every action on any platform must be explicitly validated by an authorized human before execution.**

---

## Architecture

ARDEX keeps **strict adversary separation**: it observes and defends an environment *only* through explicitly authorized target assets and telemetry, never by accessing offensive tooling or external supervisor state.

```mermaid
flowchart LR
    classDef threat fill:#7f1d1d,stroke:#b91c1c,color:#ffffff
    classDef target fill:#f3f0f8,stroke:#4d1d82,color:#1f1633
    classDef ardex fill:#4d1d82,stroke:#ee7402,stroke-width:2px,color:#ffffff
    classDef gate fill:#ee7402,stroke:#b45309,color:#ffffff
    classDef store fill:#f8fafc,stroke:#475569,color:#0f172a

    ADV["AI / Automated Adversary<br/>(ARTEX · PentAGI · PentestGPT<br/>HexStrike AI · CAI · equivalents)"]:::threat
    ENV["Authorized Target Environment<br/>(AWS · Azure · GCP · On-Prem · Apps)"]:::target

    subgraph CLI ["ARDEX Framework in Your LLM CLI (AGENTS.md / CLAUDE.md)"]
        direction TB
        OBS["Investigation & Detection<br/>Telemetry -> Qualifications -> Attack Path DNA"]:::ardex
        TI["Threat Intel & Victim Profiler<br/>Canonical STIX 2.1 Graph & Business Baselines"]:::ardex
        RESP["Response & Risk Evaluation<br/>D3FEND Defensive Antigens + IaC Kits + Confidence"]:::ardex
        OBS --> TI --> RESP
    end

    GATE{"Human Approval Gate<br/>& Interaction Ceiling (L1–L5)"}:::gate
    DATA[("Private ardex-data Store<br/>(Embedded Spec: specs/ardex-data/)")]:::store
    UI["Read-Only Console<br/>ardex ui & ardex report"]:::store

    ADV -. "Attack activity" .-> ENV
    ENV -- "Authorized telemetry & evidence" --> OBS
    RESP -- "Typed proposal & risk opinion" --> GATE
    GATE -- "Approved inoculation & self-readback" --> ENV
    CLI <--> DATA
    DATA --> UI
```

---

## Read-Only Campaign Console (`ardex ui`)

ARDEX includes a zero-dependency, **loopback-only read-only web console** (`http://127.0.0.1:8768/`) and standalone HTML report exporter (`ardex report`) built with the [Sopra Steria visual standard](docs/visual-style.md). It renders STIX 2.1 relationships, Attack Path DNA, ATT&CK/CAPEC/CWE/D3FEND flows, timeline replay, per-role activity, and data-bound TLP/PAP filters directly from any `ardex-data` Git branch.

### Relationship Graph (STIX 2.1 & Qualification Rings)

<p align="center">
  <img src="docs/assets/ardex-ui-relationship-graph.png" alt="ARDEX campaign view showing the Relationship Graph of a three-cloud training campaign, columns by stage" width="100%">
  <br>
  <em><code>ardex ui</code> showing the Relationship Graph of a supervised three-cloud (AWS, Azure, GCP) training campaign: 92 nodes and 321 links laid out by stage — STIX knowledge, Attack Path DNA, findings and hunts, defenses, decisions and executions, signals — with qualification rings and the TLP/PAP banner.</em>
</p>

### Attack Path DNA (Behavioral Graph & Cross-Platform Coverage)

<p align="center">
  <img src="docs/assets/ardex-ui-attack-path-dna.png" alt="ARDEX campaign view showing an Attack Path DNA revision with observed stages and per-platform coverage" width="100%">
  <br>
  <em><code>ardex ui</code> showing an Attack Path DNA revision (<code>runbook-secret-exposure-to-integration-abuse</code>): six observed behavioral stages with their typed edges and defensive coverage, cross-platform observed/blind coverage, invariants, alternative explanations, refutation conditions, coverage limits and explicit unknowns.</em>
</p>

### MITRE View (ATT&CK, CAPEC, CWE, D3FEND)

<p align="center">
  <img src="docs/assets/ardex-ui-mitre.png" alt="ARDEX campaign view showing the MITRE tab: ATT&CK kill-chain flow with CAPEC, CWE and D3FEND links" width="100%">
  <br>
  <em><code>ardex ui</code> showing the MITRE tab: only the identifiers the campaign records reference (8 ATT&amp;CK techniques, 6 CAPEC, 21 CWE linked via CAPEC, 6 D3FEND), laid out as an ATT&amp;CK kill-chain flow with Attack Path DNA sequence arrows. Names and tactics come from hash-verified pinned catalogs; no full matrix is drawn.</em>
</p>

### Timeline (Role Swimlanes & Replay)

<p align="center">
  <img src="docs/assets/ardex-ui-timeline.png" alt="ARDEX campaign view showing role swimlanes and the attack-side timeline with the replay cursor" width="100%">
  <br>
  <em><code>ardex ui</code> showing campaign swimlanes per role (detection, response, command and control, alerts, qualifications, decisions, evidence, data commits) and the attack-side timeline, with the time cursor and replay bar.</em>
</p>

---

## 60-Second Quick Start

### Track 1 — Use ARDEX directly in your LLM CLI (Primary Workflow)

```sh
git clone https://github.com/soprasteria/ardex.git
cd ardex
```

Open the repository in your preferred LLM CLI — instructions load automatically:
- **OpenCode / Codex CLI:** reads [`AGENTS.md`](AGENTS.md)
- **Claude Code:** reads [`CLAUDE.md`](CLAUDE.md) → [`AGENTS.md`](AGENTS.md)
- **GitHub Copilot CLI / VS Code:** reads [`.github/copilot-instructions.md`](.github/copilot-instructions.md) → [`AGENTS.md`](AGENTS.md)

Paste a starter prompt to run your first synthetic defensive analysis:

```text
Act as the ARDEX Investigation role (agents/investigation/README.md) following
AGENTS.md and agents/DEFENSE_METHOD.md. Analyze examples/synthetic/access-review.yml:
preserve source and UTC timestamps, qualify each observed entity with evidence,
and propose an initial Attack Path DNA graph without inventing ATT&CK IDs.
```

See **[`docs/llm-cli-quickstart.md`](docs/llm-cli-quickstart.md)** for full prompt playbooks covering Investigation, Defensive Antigens + Terraform kits, Privilege Assessment, and initializing a private `ardex-data` store.

### Track 2 — Launch the Optional Local Read-Only Dashboard & CLI Utilities

Requires **Python 3.11+**. No hosted API key, external network, or Node.js runtime is required.

```sh
# With uv (uses locked uv.lock)
uv sync --extra dev
uv run ardex --help
uv run ardex ui

# Or with standard venv + pip
python3 -m venv .venv
.venv/bin/python -m pip install -e '.[dev]'
.venv/bin/python -m ardex ui
```

Run synthetic replay and antigen window review from the CLI:

```sh
uv run ardex review-antigen examples/synthetic/overlapping-count-rule.json
```

---

## Nine Specialist Defensive Roles

Activate only the roles required for the defensive decision at hand. Every role has an explicit mission, inputs, outputs, handoffs, boundaries, and exchange contract under [`agents/`](agents/README.md):

| Specialist Role | Mission | Key Outputs |
| --- | --- | --- |
| **[Investigation](agents/investigation/README.md)** | Analyze collected evidence, qualify elements (`legitimate` / `suspicious` / `compromised`), and extract **Attack Path DNA** | Qualifications, findings, `attack-path-dna` |
| **[Detection](agents/detection/README.md)** | Author and deploy detections, monitor alerts, live-track adversary progression, and run DNA-based hunts | Detections, sightings, hunts, tracking decisions |
| **[Response](agents/response/README.md)** | Derive D3FEND **Defensive Antigens** and platform IaC/security kits; coordinate approved inoculation and recovery | `kill-chain-antigen`, `security-kit`, `action-proposal` |
| **[Threat Intelligence](agents/threat-intelligence/README.md)** | Profile adversary tooling/behaviors (public research only for external queries) and curate the canonical **STIX 2.1 graph** | Canonical STIX 2.1 graph, `adversary-profile` |
| **[Vulnerability Management](agents/vulnerability-management/README.md)** | Assess exploited or targeted weaknesses and prioritize exposure reduction | `exposure-assessment` |
| **[Risk Evaluation](agents/risk-evaluation/README.md)** | Independently assess business impact (AV/TR/IN/CF) and continuous **antigen success confidence** | `risk-assessment`, `antigen-confidence` |
| **[Victim Profiler](agents/victim-profiler/README.md)** | Model defended business activities, infrastructures, platforms, and legitimate-activity baselines | Victim profile, `subject-context` |
| **[Command & Control](agents/command-and-control/README.md)** | Defensive mission coordination, prioritization, relative privilege tracking, and effectiveness review | `situation-report`, `mission-task`, `agent-assessment` |
| **[Deception](agents/deception/README.md)** | Design isolated, synthetic-only decoys with preserved provenance (never confused with real compromise) | `deception-plan`, `deception-assessment` |

---

## Defensive Antigen Kits (Terraform IaC)

ARDEX packages reusable platform controls as reviewable, `terraform plan`-testable IaC under **[`terraform/kits/`](terraform/kits/README.md)**:

- **[`aws-directory-intrusion-alerting/`](terraform/kits/aws-directory-intrusion-alerting/)** — CloudWatch Logs metric filter + alarm on directory intrusion patterns
- **[`azure-sas-curl-alert/`](terraform/kits/azure-sas-curl-alert/)** — Azure Monitor Log Analytics scheduled query rule on SAS / scripted `curl` storage access
- **[`gcp-backup-exfil-alerting/`](terraform/kits/gcp-backup-exfil-alerting/)** — Cloud Logging metric + Cloud Monitoring alert policy on unauthorized backup bucket exfiltration/tampering

All kits enforce **mandatory post-apply self-readback** by resource ID/ARN and keep high-impact containment actions (such as credential revocation) behind separate human approval gates.

---

## Embedded `ardex-data` Specification

To keep operational evidence and campaign records strictly private, **`ardex-data` is not published as a separate repository**. Instead, its **complete normative specification is embedded in [`specs/ardex-data/`](specs/ardex-data/SPEC.md)**:

- Policy manifest ([`ardex-data.json`](specs/ardex-data/ardex-data.json))
- 10 normative definitions (`definitions/` — mission data model, agent exchange catalog, Git workflow, TLP/PAP handling, identifiers, standards, acceptance gates)
- 14 JSON Schemas (`schemas/`)
- Unbound YAML, JSON, STIX 2.1, and CACAO 2.0 templates (`templates/`)
- Minimal local scaffold (`ardex-data/`)

Use `specs/ardex-data/` to initialize your own private, access-controlled `ardex-data` Git repository outside this checkout.

---

## Version 0.1 — Implemented Today vs. Roadmap Boundaries

| Area | Included in Version 0.1 | Future Roadmap ([`docs/roadmap.md`](docs/roadmap.md)) |
| --- | --- | --- |
| **LLM CLI defensive framework** | Complete 9-agent contracts, defense method, handoff protocol, `AGENTS.md` / `CLAUDE.md` / Copilot entrypoints, prompt quickstart | Community prompt skills and extended multi-CLI recipes |
| **Governance & safety architecture** | Operating modes (`learning`/`training`/`operation`), L1–L5 ceilings, TLP 2.0 / PAP v3, strict adversary separation, 18 ADRs | Independently enforced runtime policy engine & credential broker |
| **Data model & standards** | Embedded `specs/ardex-data/` (policy, schemas, templates, STIX 2.1, CACAO 2.0, ATT&CK/CAPEC/D3FEND) | Native Git persistence adapter & multi-instance replication |
| **IaC Antigen Kits** | Starter AWS, Azure, and GCP Terraform alerting kits + contributor template | Expanded cloud, Kubernetes, IdP, EDR, and network antigen kits |
| **Local Python utilities & UI** | Synthetic CLI (`replay`, `records`, `validate`, `review-antigen`, `paperwork`), loopback `ardex ui` console, standalone `ardex report` | Read-only live connectors, authenticated projections, interactive browser bridge |
| **Autonomous live response** | **Not included** — human authorization and independent execution gates are mandatory | Narrowly scoped, human-approved pilot executor |

<details>
<summary><strong>Repository structure (click to expand)</strong></summary>

```text
AGENTS.md                   Canonical AI agent & LLM CLI instructions
CLAUDE.md                   Claude Code entrypoint (delegates to AGENTS.md)
.github/                    Copilot instructions, issue & PR templates (no CI/CD)
agents/                     Nine specialist defensive role contracts & defense method
ansible/                    ARDEX-only Ansible Vault configuration & blank credential template
ardex-data/                 Minimal local folder scaffold (real data stays in a private store)
collaboration/              Attack Path DNA, Defensive Antigens, contracts, templates & synthetic examples
config/                     Empty infrastructure configuration template
docs/                       Architecture, boundaries, LLM CLI quickstart, ADRs (0001–0018) & docs index
examples/                   Public synthetic offline-core, paperwork, and mission fixtures
specs/ardex-data/           Complete embedded ardex-data specification (policy, definitions, schemas, templates)
src/ardex/                  Optional synthetic-only Python CLI, validators, loopback UI & report exporter
terraform/kits/             Versioned multi-cloud Terraform Defensive Antigen Kits
tests/                      Local Python & Node synthetic verification suites
```

</details>

---

## Contributing

Contributions from blue teams, incident responders, security engineers, and AI-security researchers are welcome! See **[`CONTRIBUTING.md`](CONTRIBUTING.md)** for full details, and **[`GOVERNANCE.md`](GOVERNANCE.md)** / **[`MAINTAINERS.md`](MAINTAINERS.md)** for how decisions are made and who reviews them.

### Priority areas for Pull Requests

- **Terraform / Ansible Defensive Antigen Kits** (`terraform/kits/`, `ansible/`) — AWS, Azure, GCP, Kubernetes, Entra ID, Okta, Cloudflare, Linux/Windows controls
- **Synthetic Attack-Path Scenarios** (`examples/synthetic/`) — public synthetic telemetry modeling TTP chains characteristic of PentAGI, PentestGPT, HexStrike AI, CAI, ARTEX, or MITRE ATT&CK techniques
- **LLM CLI Playbooks & Adapters** (`docs/llm-cli-quickstart.md`) — tested defensive prompt workflows across Claude Code, OpenCode, Copilot CLI, Codex CLI, Gemini CLI, and local open-weight models
- **Taxonomy & STIX 2.1 / D3FEND Mappings** (`collaboration/`, `specs/ardex-data/`) — verifiable schema and mapping improvements
- **Read-Only Console & Report Enhancements** (`src/ardex/web/`) — accessibility, graph clarity, and export features following [`docs/visual-style.md`](docs/visual-style.md)

### Local verification (no CI/CD)

ARDEX is an LLM-CLI framework and intentionally ships without CI/CD pipelines. When modifying the optional Python or web utilities, run the local synthetic checks before opening a PR:

```sh
uv run pytest -q
node --test tests/*.test.cjs
```

---

## Citation

If you reference ARDEX in research, benchmarks, or defensive architecture work, use GitHub's **"Cite this repository"** button ([`CITATION.cff`](CITATION.cff)) or:

```bibtex
@software{cabrol_ardex_2026,
  author  = {Cabrol Perales, Alexandre},
  organization = {Sopra Steria},
  title   = {{ARDEX}: Artificial intelligence Response and Defense Execution},
  version = {0.1.0},
  year    = {2026},
  url     = {https://github.com/soprasteria/ardex},
  license = {AGPL-3.0-only}
}
```

---

## Disclaimer

**ARDEX Version 0.1 is experimental software provided for test and research
purposes only.** It is intended exclusively for **cybersecurity researchers and
cybersecurity professionals** operating in isolated, synthetic, or explicitly
authorized environments, with mandatory human oversight and independent review
of all LLM-generated outputs. Provided **"AS IS"** without warranty of any kind.
See **[`DISCLAIMER.md`](DISCLAIMER.md)** for full terms and limitations.

---

## Security & License

- **Security reporting:** Never post vulnerabilities, customer identities, credentials, or raw incident evidence in public issues or PRs. Follow **[`SECURITY.md`](SECURITY.md)**.
- **Copyright:** Copyright © 2026, Sopra Steria, https://www.soprasteria.com. Source files carry this notice and an `SPDX-License-Identifier: AGPL-3.0-only` header.
- **Software license:** Licensed under **[GNU Affero General Public License v3.0 only (`AGPL-3.0-only`)](LICENSE)**.
- **Generated outputs are not under the ARDEX license:** investigations, Attack Path DNA, reports, IOCs, Defensive Antigen proposals, IaC and any other output you produce with ARDEX are **not** released, licensed or submitted under AGPL-3.0-only by ARDEX. See **[`DISCLAIMER.md`](DISCLAIMER.md#7-generated-outputs-are-not-covered-by-the-ardex-license)**.
- **Logo notice:** ARDEX has no logo of its own. The only logo displayed is the official Sopra Steria logo; the Sopra Steria name and logo are trademarks and are **not** licensed under AGPL-3.0-only; see **[`src/ardex/web/assets/NOTICE.md`](src/ardex/web/assets/NOTICE.md)**.
- **Author & maintainers:** Alexandre Cabrol Perales ([alexandre.cabrol@soprasteria.com](mailto:alexandre.cabrol@soprasteria.com)), Sopra Steria Cybersecurity, GitHub [@acabrol](https://github.com/acabrol) and [@acpssg](https://github.com/acpssg) — credited as author and lead maintainer; Sopra Steria owns the project and is the copyright holder. See **[`MAINTAINERS.md`](MAINTAINERS.md)** and **[`GOVERNANCE.md`](GOVERNANCE.md)**.

<div align="center">

**[Star this repository](https://github.com/soprasteria/ardex)** · **[Fork & contribute](https://github.com/soprasteria/ardex/fork)** · **[Browse all docs](docs/INDEX.md)**

</div>
