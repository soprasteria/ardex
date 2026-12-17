# Contributing to ARDEX

Thank you for your interest in contributing to **ARDEX (Version 0.1)**!
Please read [`AGENTS.md`](AGENTS.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md),
[`docs/architecture.md`](docs/architecture.md), and
[`docs/data-handling.md`](docs/data-handling.md) before opening a pull request.

## Priority areas for contributions

We especially welcome focused, self-contained pull requests in these areas:

1. **Defensive Antigen Kits (`terraform/kits/`, `ansible/`):** Multi-cloud and
   platform preventive/alerting IaC kits (AWS, Azure, GCP, Kubernetes, Entra
   ID, Okta, Cloudflare, Linux/Windows). Follow [`terraform/kits/README.md`](terraform/kits/README.md)
   and use synthetic `example-*` defaults only.
2. **Synthetic Scenarios (`examples/synthetic/`):** Public, fabricated
   telemetry and Attack Path DNA examples modeling automated/AI-driven
   adversary behaviors (characteristic of ARTEX, PentAGI, PentestGPT, HexStrike
   AI, CAI, or standard MITRE ATT&CK techniques).
3. **LLM CLI Workflows (`docs/llm-cli-quickstart.md`):** Tested defensive prompt
   recipes for Claude Code, OpenCode, GitHub Copilot CLI, Codex CLI, Gemini CLI,
   and local models.
4. **Specialist Agents & Embedded Data Spec (`agents/`, `collaboration/`, `specs/ardex-data/`):**
   Improvements to role contracts, D3FEND/ATT&CK/CAPEC mappings, STIX 2.1
   schemas, and unbound templates.
5. **Local Utilities & Read-Only Console (`src/ardex/`):** Bug fixes,
   validation improvements, and UI enhancements adhering to
   [`docs/visual-style.md`](docs/visual-style.md).

## Safety and data boundaries (mandatory)

- **Public synthetic material only:** Never commit customer names, private
  discussions, real cloud project/account IDs, internal URLs, credentials,
  tokens, or raw incident evidence in code, docs, tests, issues, or PRs.
- **Strict adversary separation:** Follow [`docs/adversarial-separation.md`](docs/adversarial-separation.md).
  No code, helper, or test may acquire, clone, inspect, or execute offensive
  tooling or weaponized payloads.
- **No autonomous live execution:** Keep human authorization, target scoping,
  interaction ceilings (`L1`–`L5`), and independent approval gates intact.
- **Visual standard:** Every graphical page or asset must follow
  [`docs/visual-style.md`](docs/visual-style.md) and reuse shared `brand.css`
  tokens without external runtime downloads.

## Local verification workflow (no CI/CD)

ARDEX is designed as an LLM-CLI framework and intentionally ships without
automated CI/CD pipelines.

- **Documentation-only PRs:** Verify that all relative Markdown links resolve
  cleanly in a standalone checkout and that no sensitive strings were added.
- **Agent exchange catalog changes (`specs/ardex-data/definitions/agent-exchange.yaml`):**
  Keep `agents/*/README.md` synchronized with:

  ```sh
  .venv/bin/python tests/test_agent_exchange_contracts.py --write
  ```

- **Python utility or web console changes (`src/ardex/`):** Install dev
  dependencies in a Python 3.11+ virtual environment and run the local
  synthetic test suites:

  ```sh
  uv sync --extra dev
  uv run pytest -q
  uv run ruff check src tests
  node --test tests/*.test.cjs
  ```

  (Alternatively: `python3 -m venv .venv && .venv/bin/python -m pip install -e '.[dev]' && .venv/bin/python -m pytest -q`.)

  No Node.js runtime or Playwright installation is required to run `ardex ui` or
  use the framework.

## Architecture decisions

Record an Architecture Decision Record under `docs/decisions/` covering
context, options, data flow, trust boundaries, risks, rollback, and acceptance
criteria before introducing new runtime dependencies, connectors, credential
brokers, or execution capabilities.

## Copyright, authorship and commit identity

- ARDEX is Copyright © 2026, Sopra Steria, https://www.soprasteria.com. Sopra
  Steria is the copyright holder of the work of its employees on ARDEX; those
  employees are credited as authors (for example in
  [`MAINTAINERS.md`](MAINTAINERS.md) and [`CITATION.cff`](CITATION.cff)), not
  as copyright holders.
- **Sopra Steria employees** commit with their professional
  `@soprasteria.com` address and contribute under the Sopra Steria name.
- **External contributors** keep the copyright on their own contributions and
  license them under the project license (see Licensing below). They may add
  their own `Copyright` line below the existing one in a file they change
  substantially.
- Every new source file (`.py`, `.js`, `.cjs`, `.css`, `.html`, `.tf`) starts
  with the copyright and licence header, in the file's comment syntax:

  ```text
  Copyright © 2026, Sopra Steria, https://www.soprasteria.com
  SPDX-License-Identifier: AGPL-3.0-only
  ```

  Do not add it to data, schema or template files that users copy into their
  own records.

## Licensing

ARDEX contributions are provided under [GNU AGPL version 3 only](LICENSE)
(`AGPL-3.0-only`), the same license as the project (inbound = outbound; no
copyright assignment or CLA is required). Contribute only material you have the
right to license under those terms. The Sopra Steria logo remains under its
separate notice (see [`src/ardex/web/assets/NOTICE.md`](src/ardex/web/assets/NOTICE.md)).
Outputs generated with ARDEX are not covered by the ARDEX license (see
[`DISCLAIMER.md`](DISCLAIMER.md#7-generated-outputs-are-not-covered-by-the-ardex-license));
submitting one here makes it a contribution under these terms.
Report security concerns privately via [`SECURITY.md`](SECURITY.md).

## Governance

Pull requests are reviewed and merged by the maintainers listed in
[`MAINTAINERS.md`](MAINTAINERS.md), following [`GOVERNANCE.md`](GOVERNANCE.md).
