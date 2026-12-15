# Confidential data handling

These are required operating controls, not controls installed by this repository.
The organization must assign a data owner, approved storage, processing boundary,
private reporting channel, retention schedule, and access reviewers first.

Use [ARDEX-owned configuration and Ansible Vault files](secrets-and-configuration.md),
with independent password delivery and no external or shared-store fallback.
Real configuration is private customer metadata even when it contains no secrets.

## Classification and permitted locations

| Class | Examples | Permitted handling |
| --- | --- | --- |
| Public / synthetic | Public advisories, fabricated events and identities | Repository, approved CI, public research; still inspect for embedded secrets |
| Internal | Nonpublic design, operational procedures | Organization-approved internal systems only; do not assume repository visibility is sufficient |
| Confidential customer | Logs, hostnames, topology, ticket text, reports, customer identifiers | Customer-scoped encrypted evidence and processing systems only |
| Restricted | Credentials, tokens, memory images, offensive artifacts, unredacted forensic captures | Dedicated vault or evidence/quarantine system with explicit access and handling approval |

Unknown customer-origin material is confidential until the data owner decides
otherwise. Pseudonyms, hashes, and redaction do not automatically make a dataset
public; combinations of timestamps and indicators can reidentify a customer.
Raw incident evidence and offensive artifacts never belong in this checkout,
even if encrypted or ignored by Git.

## TLP disclosure and PAP use restrictions

**Training mode is TLP:GREEN.** Supervised training holds no confidential data
by policy. Unmarked training data is TLP:GREEN, and a missing
PAP is PAP:CLEAR. See [the training-mode rule](tlp-pap.md#training-mode-everything-is-tlpgreen).
Everything below still governs learning and operation, and customer data in
particular.

Apply [the TLP/PAP profile](tlp-pap.md) in addition to classification and source
rights. TLP limits recipients; PAP limits actions using the information. Neither
declassifies confidential data, permits external model processing or expands
customer access. Preserve both protocols, source context and additional
restrictions in original and derived records, tool parameters, caches and exports.

Bind `handling_policy_ref` and check current disclosure/use restrictions before
processing or transmission, not after rendering or tool dispatch. Unknown,
conflicting or unverified markings block dependent use pending trusted handling
resolution. Any relaxation requires the applicable source authority as well as
separate customer release/action approval. See the
[synthetic acceptance cases](../collaboration/examples/tlp-pap.md).

## Collection and provenance

Before collection, record customer authorization, asset scope, lawful purpose,
operator, classification, permitted recipients, processing location, and retention
or legal-hold requirements. Collect the minimum necessary material.

Use an approved evidence system to record an opaque evidence ID, source,
collection method and time, original digest, custody events, and transformations.
Preserve originals under restricted access; analyze working copies. A digest
establishes integrity relative to a recorded value, not authenticity or legality.

Keep customer-specific records and signed approvals in the private system, not
in repository templates or PRs. Only fabricated examples or explicitly
release-approved public summaries may be committed.

## LLMs, agents, and tools

- No confidential or restricted material in external LLMs, remote searches,
  browser query strings, hosted notebooks, external error reporting, or CI.
- Confidential model processing requires an approved local/on-premises
  deployment inside the customer's authorized boundary. Verify networking,
  prompt logging, telemetry, retention, operator access, caches, and training
  behavior; a "local" client connected to a remote API is not local processing.
- Restricted artifacts are not model context. Use approved sanitized behavior
  summaries or synthetic telemetry rather than raw binaries or memory dumps.
- Keep instructions separate from evidence and validate every proposed tool
  action independently. A prompt is not an access-control boundary.
- Review complete tool arguments and outputs, attachments, conversation history,
  retrieval indexes, crash reports, and environment variables for data exposure.
- Do not use production credentials in tests, models, or the research lab.
  Future connectors obtain short-lived identities through a scoped broker;
  agents never receive reusable secrets in prompt context.

## Credentials for read-only collection

[L1 read-only access](interaction-levels.md) may authenticate to infrastructure
directly or only to approved data locations. These are independently scoped
access routes, not authority to connect everywhere a credential happens to work.
The approved owner provisions the identity/grant through the private access
process. Credentials encountered in evidence are restricted findings, not
authorization to use them for authentication.

Keep reusable secrets in the approved vault and deliver short-lived scoped
credentials/sessions to the authorized connector where supported. Bind broker
resolution to campaign/mode/customer/case, connector identity, approved
destination, operation and validity. Model requests use opaque references;
credential and token values, including short-lived tokens, must never enter
prompts, records, tool-result text, Git, ordinary logs or CI artifacts.

The selected at-rest mechanism is Ansible Vault, not an implemented broker.
Enforce independent ARDEX roots, passwords/keys, identities and scope partitions;
never inherit external project configuration, encrypted files or ambient cloud credentials.
Decrypt only within the trusted boundary described in the storage design.

Audit credential use through opaque identity/session references, not secret
values. Recheck scope, expiry and revocation for reads and any session renewal.
Failed authentication or inadequate permissions is a visible collection gap,
not empty evidence or permission to try broader credentials, bypass MFA or
change access policy. Data-source permission does not grant permission to
its originating infrastructure, another dataset, customer or processing location.

## Sanitization and sharing

Prefer generating synthetic data to modifying customer evidence. If a derived
dataset is necessary, use a documented transformation inside the approved
boundary and check for identities, secrets, paths, URLs, query parameters,
payload bodies, metadata, and identifying timing patterns.

The data owner and an independent reviewer must authorize release for the exact
destination and purpose. Record the decision privately. Until then, the derived
material retains the original restrictions. Do not reuse one customer's data
to improve another customer's investigation or model without explicit authority.

## Collaboration data is still customer data

Enforce [mode separation](operating-modes.md) as well as customer separation.
Learning uses permitted documents and release-approved summaries, not live
customer evidence. Training uses isolated synthetic targets and approved
scenario inputs, with restricted artifacts handled under the lab protocol.
Operation uses real customer evidence only inside the authorized private boundary.
Cross-mode exports require release review, new destination records, and preserved
origin/classification; mode never declassifies data or transfers authority.

Apply these rules to every [shared record](../collaboration/contracts/README.md):
asset/business profiles, adversary assessments, findings, tasks, risk opinions,
decision packets, control/agent assessments, and their metadata. Summaries,
embeddings, and inferred relationships can be as sensitive as original evidence.

Bind permissions to customer, case, source restrictions, and mission purpose.
Propagate the most restrictive applicable handling rules to derived records and
handoffs. Keep the public research lane separate from confidential analysis;
customer context must not become an internet query or external model prompt.

The [private workspace layout](../collaboration/storage.md) is outside Git.
Repository `agents/` and `collaboration/` directories contain design assets only.
Publishing a record to a shared case does not grant every specialist access to
its underlying evidence. Model memory must not outlive permitted retention or
cross case/customer boundaries without explicit authorization.

## Retention, isolation, and deletion

Use separate customer-scoped access policies, encryption keys, audit trails, and
retention settings. Include queues, embeddings, model caches, lab disks,
snapshots, backups, and exported reports in the data inventory.

The owner must set retention and legal-hold rules before collection; there is no
implicit indefinite retention. On expiry, verify deletion or approved
cryptographic erasure according to organizational policy, including replicas and
snapshots. Preserve legally required evidence and document exceptions privately.

Git ignores are not data-loss prevention. Configure repository access, secret
scanning, egress controls, and review processes independently. Do not force-add
ignored material. Follow [SECURITY.md](../SECURITY.md) if exposure occurs.
