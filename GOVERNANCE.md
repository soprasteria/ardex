# Governance

This document describes how the ARDEX project is run and how decisions are
made. ARDEX is made by Sopra Steria Cybersecurity and published under the
[`soprasteria`](https://github.com/soprasteria) GitHub organization.

## Ownership

**Sopra Steria owns ARDEX**: it owns the
[`soprasteria/ardex`](https://github.com/soprasteria/ardex) repository and
holds the copyright on the work of its employees. Maintainers, including the
lead maintainer, act on Sopra Steria's behalf and do not own the project, its
repository or its copyright. Repository ownership and organization
administration stay with Sopra Steria.

## Model

ARDEX is a **maintainer-led** project. The maintainers listed in
[`MAINTAINERS.md`](MAINTAINERS.md) are responsible for its direction, quality
and safety boundaries. While the project has a single maintainer, that
maintainer makes the final decision; once there are several, decisions follow
the process below. A maintainer who uses several GitHub accounts counts as one
maintainer.

## Roles

| Role | Who | Can |
| --- | --- | --- |
| **User** | Anyone using ARDEX | Ask questions, report bugs, propose ideas |
| **Contributor** | Anyone who opens an issue, discussion or pull request | Propose changes under [`CONTRIBUTING.md`](CONTRIBUTING.md) |
| **Maintainer** | People listed in [`MAINTAINERS.md`](MAINTAINERS.md) | Review and merge pull requests, triage, handle security reports, release |

Everyone follows the [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

## Decision making

- **Everyday changes** (fixes, documentation, kits, synthetic scenarios): one
  maintainer approval on the pull request. Maintainers seek lazy consensus: a
  proposal stands unless someone raises a reasoned objection.
- **Significant changes** — new runtime dependencies, connectors, credential
  handling, execution capabilities, changes to the operating modes, interaction
  ceilings (`L1`–`L5`), TLP/PAP handling or adversary separation — need an
  Architecture Decision Record under [`docs/decisions/`](docs/decisions/) before
  merging, as required by [`CONTRIBUTING.md`](CONTRIBUTING.md#architecture-decisions).
  With several maintainers, they also need the approval of a majority of them.
- **Safety boundaries are not negotiable by vote.** A change that weakens human
  approval gates, adversary separation or the public-synthetic-data rule is
  declined, whatever its support.
- If consensus cannot be reached, the lead maintainer decides and records the
  reason on the pull request or issue.

## Contributions and licensing

- ARDEX is Copyright © 2026, Sopra Steria, https://www.soprasteria.com.
  Sopra Steria holds the copyright on the work of its employees, who are
  credited as authors and commit with their `@soprasteria.com` address.
  External contributors keep the copyright on their contributions
  ([`CONTRIBUTING.md`](CONTRIBUTING.md#copyright-authorship-and-commit-identity)).
- Contributions are accepted under the project license,
  [`AGPL-3.0-only`](LICENSE) (inbound = outbound). No copyright assignment or
  contributor license agreement is required.
- Outputs generated with ARDEX are not covered by the ARDEX license (see
  [`DISCLAIMER.md`](DISCLAIMER.md#7-generated-outputs-are-not-covered-by-the-ardex-license)).
- The Sopra Steria logo is not licensed under AGPL-3.0-only
  ([`NOTICE.md`](src/ardex/web/assets/NOTICE.md)).
- Changes to the project license, this governance or the logo notice require
  the lead maintainer's approval after consulting Sopra Steria's Open Source
  Program Office.

## Becoming a maintainer

A contributor with a record of sustained, high-quality contributions and sound
judgment on ARDEX's safety boundaries may be nominated by a maintainer. The
nomination is accepted by the lead maintainer (or, with several maintainers, a
majority of them) and recorded by a pull request that updates
[`MAINTAINERS.md`](MAINTAINERS.md).

A maintainer may step down at any time, and is moved to the emeritus list after
six months without activity or at their request. A maintainer may be removed for
a Code of Conduct breach, by the same process as a nomination.

## Security

Vulnerabilities are handled privately by the maintainers as described in
[`SECURITY.md`](SECURITY.md), through GitHub Private Vulnerability Reporting.

## Releases

Maintainers cut releases from `main`, tag them (`vMAJOR.MINOR.PATCH`) and
record the changes in [`CHANGELOG.md`](CHANGELOG.md). ARDEX is experimental:
until version 1.0, any release may change interfaces and contracts.

## Changes to this document

This document is changed by pull request and follows the "significant change"
rule above.
