# LLM CLI Quick Start

ARDEX (Version 0.1) is designed to be used directly with an **LLM CLI** —
such as **Claude Code**, **OpenCode**, **GitHub Copilot CLI**, **Codex CLI**,
or any equivalent agentic terminal client — without requiring a proprietary
runtime, cloud orchestrator, or CI/CD pipeline.

> **Authorization & data boundary:** Keep confidential customer material, raw
> credentials, and unredacted incident evidence out of external LLM providers.
> Use public synthetic examples when learning or developing; use only an
> explicitly approved processing boundary and human approval gates for real
> defensive operations.

## 1. Clone and open in your LLM CLI

```sh
git clone https://github.com/soprasteria/ardex.git
cd ardex
```

Launch your preferred LLM CLI from the repository root:

| LLM CLI | Instruction file loaded automatically | Launch command |
| --- | --- | --- |
| **OpenCode** | [`AGENTS.md`](../AGENTS.md) | `opencode` |
| **Codex CLI** | [`AGENTS.md`](../AGENTS.md) | `codex` |
| **Claude Code** | [`CLAUDE.md`](../CLAUDE.md) → [`AGENTS.md`](../AGENTS.md) | `claude` |
| **GitHub Copilot CLI / VS Code** | [`.github/copilot-instructions.md`](../.github/copilot-instructions.md) → [`AGENTS.md`](../AGENTS.md) | `gh copilot` / Copilot Chat |

## 2. Copy-paste starter prompts (synthetic practice)

### A. Investigate synthetic telemetry & extract Attack Path DNA

```text
Act as the ARDEX Investigation role (agents/investigation/README.md) following
AGENTS.md and agents/DEFENSE_METHOD.md.

Analyze the synthetic scenario in examples/synthetic/access-review.yml.
1. Preserve original source timestamps and UTC equivalents (keep missing/ambiguous zones unresolved).
2. Qualify each observed entity as legitimate, suspicious, or compromised — citing evidence only.
3. Propose an initial Attack Path DNA graph (collaboration/attack-path-dna.md) independent of fixed IOCs.
4. Keep ATT&CK / CAPEC mappings as "unknown" wherever catalog verification is unavailable.
Do not claim live access or execute any system changes.
```

### B. Draft a Defensive Antigen & Terraform IaC Kit

```text
Act as the ARDEX Response role (agents/response/README.md) paired with an
independent Risk Evaluation review (agents/risk-evaluation/README.md).

Given an automated AI-driven attack path (e.g., scripted credential discovery
followed by storage exfiltration characteristic of PentAGI / PentestGPT /
HexStrike AI / CAI / ARTEX):
1. Propose a platform-specific Defensive Antigen (collaboration/defensive-antigens.md)
   with explicit D3FEND reasoning and business-continuity checks.
2. Draft a Terraform alerting kit following terraform/kits/README.md (using
   synthetic example-* defaults only).
3. Assign an initial antigen-confidence rating (collaboration/antigen-confidence.md)
   and list the exact human approval and post-deploy readback steps required.
```

### C. Check Relative Privilege & Interaction Ceilings

```text
Act as the ARDEX Command and Control role (agents/command-and-control/README.md).

Using collaboration/privilege-assessment.md and docs/interaction-levels.md:
Compare an adversary's evidenced read/list access on a cloud storage bucket
against an ARDEX defender bound to L1 (read-only observation).
List the exact scoped L3/L4 IAM grants and human release approvals required
before containment or alerting deployment can proceed.
```

### D. Initialize a Private `ardex-data` Store for a Training Exercise

```text
Following specs/ardex-data/SPEC.md and docs/data-repository.md:
Guide me step by step to initialize a separate private Git repository for
ardex-data outside this checkout, copy the embedded policy manifest and schemas
from specs/ardex-data/, confirm my campaign reference timezone (UTC first, then
local IANA, then another IANA), and create a clean campaign branch.
```

## 3. Optional local helper CLI & read-only dashboard

If you want to validate synthetic records locally or visualize campaign data in
the loopback browser console:

```sh
# Using uv (recommended, uses uv.lock)
uv sync --extra dev
uv run ardex --help
uv run ardex ui

# Or standard venv + pip (Python 3.11+)
python3 -m venv .venv
.venv/bin/python -m pip install -e '.[dev]'
.venv/bin/python -m ardex ui
```

`ardex ui` starts a **read-only loopback server** at `http://127.0.0.1:8768/`
with no upload, write, or command channel. See [`docs/dashboard.md`](dashboard.md)
and [`docs/offline-core.md`](offline-core.md) for all local CLI subcommands.
