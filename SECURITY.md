# Security and Confidential Reporting

**ARDEX Version 0.1** is an **experimental** open-source defensive framework
for LLM CLIs paired with synthetic-only local utilities, intended for test and
research use only by cybersecurity researchers and cybersecurity professionals
(see [`DISCLAIMER.md`](DISCLAIMER.md)). It is **not** a production
incident-response appliance and does not provide automated containment
guarantees. Do not rely on this repository to stop an active intrusion.

## Reporting a vulnerability privately

**Do not open public GitHub issues, pull requests, or discussions** containing
security vulnerabilities, exploit details, customer identities, real incident
evidence, credentials, or offensive artifacts.

Please report security issues privately using one of these channels:

1. **GitHub Private Vulnerability Reporting** (recommended): use the
   **"Report a vulnerability"** button on the repository's **Security** tab
   (`https://github.com/soprasteria/ardex/security/advisories/new`).
2. **Sopra Steria Security Contact:** if Private Vulnerability Reporting is not
   enabled or accessible, contact the repository maintainers through Sopra
   Steria's official security disclosure channel without attaching sensitive
   evidence until an approved encrypted exchange is established.

Include in your initial report:
- A sanitized description of the issue and affected file/component or commit.
- Potential security impact and trust boundary affected.
- Safe reproduction steps using **synthetic data only**.

## If sensitive information is accidentally exposed

1. **Stop further sharing immediately** and notify the data owner and security
   team through your organization's private incident channel.
2. **Revoke or rotate exposed credentials promptly** — deleting a file or
   editing a commit does not revoke a leaked secret.
3. **Assess blast radius:** check Git history, clones, forks, caches, and
   issue/PR text.
4. **Coordinate remediation** with repository administrators before any
   history rewrite so legal or forensic preservation obligations are respected.

> `.gitignore` is only an accidental-add safeguard. It does not protect tracked
> files, redact LLM context, or replace access controls and GitHub secret
> scanning / push protection.
