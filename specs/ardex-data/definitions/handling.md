# Handling, evidence and access

## Data-bound controls

Every artifact and revision, including temporary work, has metadata with
classification, separate TLP and PAP descriptors, trusted policy references,
source restrictions, permitted audiences/processing and retention/hold references.
Labels are properties of the data, not a UI banner or an account preference.

| Protocol | Selected profile | Stored effective labels |
| --- | --- | --- |
| TLP | FIRST TLP 2.0 | `TLP:CLEAR`, `TLP:GREEN`, `TLP:AMBER`, `TLP:AMBER+STRICT`, `TLP:RED` |
| PAP | Pinned MISP PAP taxonomy version 3 | `PAP:CLEAR`, `PAP:WHITE`, `PAP:GREEN`, `PAP:AMBER`, `PAP:RED` |

### Training mode: everything is TLP:GREEN

**Supervised training campaigns contain no confidential data.** All data in
scope `mode: training` has the effective label `TLP:GREEN`. Unmarked training
data defaults to `TLP:GREEN` by policy rather than being treated as an unknown
marking. Training data with no PAP value defaults to `PAP:CLEAR`; explicit PAP
values are preserved unchanged. GREEN is not public release, and it does not
relax the secret, credential, raw-evidence or Git-audience rules below.
Learning and operation modes are unchanged: unknown markings still block
dependent use there, and customer-origin material is still confidential by
default.

Keep source label/version/authority separately from the selected effective
interpretation. Resolution is `known`, `unknown` or `conflicting`; the latter
two are not colors and must not be converted to CLEAR or invented RED.
Explicitly record an originally unmarked source. Prefer PAP:CLEAR for new
local assignment; preserve PAP:WHITE when received under its verified profile.

TLP limits sharing. RED is for designated individuals; AMBER+STRICT is for the
recipient organization; AMBER's client allowance is not cross-customer access.
GREEN is not public release. CLEAR still preserves all other restrictions.

PAP constrains use of information. Under the selected profile RED limits use
to non-detectable analysis of already-held logs; AMBER describes passive
cross-checks; GREEN allows otherwise-authorized active defensive uses;
CLEAR/WHITE add no PAP-specific restriction. None grants target access or
action approval. A URL/DNS lookup or external model request can disclose data
even when described as read-only.

For complete ARDEX semantics retain its TLP/PAP profile and shared-record
contract. Repository structure and JSON Schema cannot authenticate sources,
resolve audiences or enforce these controls.

## Before every boundary

Check authenticated scope, mode, actor/campaign/attack, customer/case,
source-license terms, classification, TLP, PAP, purpose, permitted processing,
validity and current permissions before read, model context, write, cache,
peer transfer, promotion, export, UI publication or tool invocation.

Derivatives inherit the intersection of actual contributing restrictions,
not simply the highest color. Equal colors can have incompatible audiences.
Retain transitive lineage and granular restrictions; if a consumer cannot
enforce them, use a justified restrictive envelope or block the transfer.
No paraphrase, embedding, patch, generated script or synthetic label declassifies
customer information.

Unknown/conflicting restrictions block dependent use. An independently approved
restricted intake may preserve material externally while resolving markings;
ordinary agents and Git do not become that intake by storing a label. Treat
unknown customer-origin material as confidential, not public.

Only the verified source/use authority can relax its restriction, with
additional customer release approval where required. Corrections add immutable
revisions and invalidation events. Recheck downstream caches and pending
promotions; earlier commits do not preserve withdrawn access.

## Git audience and retention

All Git history, branch names, aliases, commit messages, hashes and review
metadata are potentially visible to every clone holder. A private worker branch,
protected branch or sparse checkout is not a security boundary.

Use a private approved hosting/storage boundary. All Git recipients must be
authorized for the entire retained Git dataset, including all workers' drafts.
Otherwise split repositories by disclosure/retention cohort or keep payloads
in independently protected services. Do not mount a multi-scope clone directly
into an agent that is only authorized for one subset.

Record retention, hold, replica/backup and deletion requirements before capture.
Git history and distributed clones are unsuitable when those requirements
cannot be met. Branch deletion is not data erasure; Git LFS is neither
confidentiality enforcement nor assured deletion. No automatic pruning of
workers or temporary history is permitted.

## Original evidence

Preserve original bytes, encoding, names, timestamps and collection provenance.
No reformatting, line-ending conversion, redaction, tagging, enrichment,
unpacking or recompression may replace an original. Preserve sensitive original
names/locations only in authorized metadata, not filenames or public messages.

A manifest records an evidence UUID, source/custodian references, exact SHA-256,
byte length, media type, original-format description, raw source time and its
known uncertainty, storage reference and custody receipt. Check bytes at
collection and again at transfer/retrieval; a Git object ID is not the evidence
SHA-256. A hash proves byte correspondence, not factual truth.

Real originals belong in approved encrypted evidence storage, outside Git and
the source checkout. Authorized manifests use opaque references, not credentials
or private URLs. Public/synthetic originals may be committed unchanged on data
branches only after explicit source/recipient review. Git attributes disable
payload transformations and automatic merges; higher-priority local attributes,
filters and transport/LFS settings must also be checked.

Extraction, OCR, normalization, redaction or analysis produces a separate
processed artifact with its own hash, transformation/tool provenance, original
evidence reference and inherited restrictions. The unchanged original remains
the evidence source.

## Authority, secrets and visible activity

Store only opaque secret-broker references. No plaintext credentials, private
keys, live tokens, Ansible Vault credential files or passwords belong in Git,
including personal branches, commits and encrypted archives.

Confirmation receipts, human decisions, execution receipts and audit records
are produced by their actual trusted owners. Agents may retain permitted
references/copies, not forge them or replace a protected authority with YAML.
An approval's current validity is checked in its protected service.

Record contributor identity, role, instance, source/target commits, concise
decision rationale and observable outputs. Do not capture hidden model
reasoning, unrestricted conversations, credentials or denied source material.
Dashboards must use authorized projections and data-bound TLP/PAP filters;
filters themselves are not access enforcement.
