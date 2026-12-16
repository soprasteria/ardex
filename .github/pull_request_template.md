## Summary

<!-- Describe what this pull request changes and why. -->

## Type of change

- [ ] Defensive Antigen Kit (`terraform/kits/`, `ansible/`)
- [ ] Synthetic scenario or example (`examples/`, `collaboration/`)
- [ ] LLM CLI instructions / specialist agent contract (`AGENTS.md`, `agents/`, `docs/`)
- [ ] Embedded `ardex-data` specification (`specs/ardex-data/`)
- [ ] Local Python utility or read-only web console (`src/ardex/`, `tests/`)
- [ ] Documentation fix or improvement

## Verification performed locally

<!-- ARDEX intentionally has no CI/CD. List the local checks you ran. -->

- [ ] Checked relative Markdown links and formatting
- [ ] Ran `uv run pytest -q` (or `.venv/bin/python -m pytest -q`) *(if code/specs changed)*
- [ ] Ran `node --test tests/*.test.cjs` *(if web UI changed)*
- [ ] Verified Terraform kits with `terraform fmt` / `terraform validate` *(if IaC changed)*

## Safety & public-repository checklist (required)

- [ ] Contains **public, synthetic material only** (no customer names, private discussions, real cloud IDs, credentials, or raw evidence)
- [ ] Strictly defensive scope — preserves human approval gates and [strict adversary separation](https://github.com/soprasteria/ardex/blob/main/docs/adversarial-separation.md)
- [ ] Contributed under the repository's license ([`LICENSE`](https://github.com/soprasteria/ardex/blob/main/LICENSE)) without infringing third-party or brand notices
- [ ] New source files start with the copyright and `SPDX-License-Identifier: AGPL-3.0-only` header ([`CONTRIBUTING.md`](https://github.com/soprasteria/ardex/blob/main/CONTRIBUTING.md#copyright-authorship-and-commit-identity))
- [ ] Sopra Steria employees: commits use the professional `@soprasteria.com` address
