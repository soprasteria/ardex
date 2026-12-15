# Data contract

## Repository boundary

This is a data-only system-of-record contract, not a runtime. One logical
repository has one registered threat-actor key and one compatible Git disclosure
and retention cohort. It may contain many campaigns and attacks. A tracked
actor can initially be unidentified; the tracking key is not attribution.

`main` contains only the scaffold. `registry-main` holds the authoritative
identity/alias/instance allocations after initialization. Each
`<attack-key>-main` holds accepted data for that attack; each instance's worker
branch holds its complete permitted work, including temporary states.

Bind each attack branch to exactly one immutable campaign ID, attack object ID
and authenticated mission mode/customer/case context. An attack spanning
separately authorized contexts needs distinct scoped records and reviewed
coordination, never an unrestricted mixed-context branch. A new context cannot
be installed by renaming a branch or editing an existing binding.

The compact branch-root layout avoids repeating long campaign/attack identifiers
at every directory level. Every artifact still carries the complete scope in
its metadata; a path or branch name is not an authorization key.

## Storage classes

| Area | Contents and source of truth |
| --- | --- |
| `registry/` | One file per reserved identity, alias revision, instance or branch claim; steward-owned on `registry-main`. Attack branches retain only their integrity-bound relevant registry snapshot. |
| `context/` | Attack binding, confirmed time-policy reference, scope and source-policy references; no credentials or agent-authored grants. |
| `evidence/raw/` | Only separately approved public/synthetic original bytes. Real originals are external; this folder does not waive that rule. |
| `evidence/manifests/`, `evidence/custody/` | Byte hashes, original-format descriptions, collection provenance, protected storage references, custody/verification receipts. |
| `processed/records/` | Immutable ARDEX specialist record revisions whose type has no role folder in [mission data](mission-data.md) (for example situation reports). |
| `processed/assessments/` | Impact, exposure, privilege, confidence and coverage assessments. |
| `knowledge/` | Reusable patches, deception designs and lessons. DNA, antigens, hunts, detections and defensive artifacts live in their role folders. |
| `actions/` | Native CACAO playbooks submitted for release, proposals, exact release references, executor receipts and independent validation; these are distinct artifacts. |
| `agents/threat-intelligence/stix/` | The canonical, continuously maintained pure STIX 2.1 graph of the attack (one object per file), its companions and curation decisions. |
| `agents/<role>/` | Role-owned data products defined in [mission data](mission-data.md): investigation analysis, qualifications and Attack Path DNA; detection detections, alerts, live tracking and hunts; response defense posture, kill-chain antigens and security kits; victim profile; plus every role's `activity/` events, `stix-contributions/` and `exchange/` records ([agent exchange](agent-exchange.md)). Link canonical records rather than maintaining competing authoritative copies. |
| `work/` | Tasks, intermediate results, durable checkpoints, concise decisions and accepted handoffs. Temporary is a lifecycle property, not an ignore rule. |
| `indexes/` | Rebuildable, scoped JSON/CSV/Markdown discovery views. A single publisher regenerates them; contributors do not concurrently append one shared CSV. |
| `promotions/` | Selection manifests, source/target commits, confirmation, dependency checks and merge receipts. |
| `audit/` | Permitted references or signed receipts from an independently protected audit service; not an editable substitute for that service. |

The [artifact catalog](artifact-types.csv) covers all nine ARDEX roles and
trusted services. Future record types require an explicit contract/schema
revision, owner, handling rules and migration plan; arbitrary JSON is not a new
approved record type.

## Native payload plus bound companion

Keep native STIX/CACAO JSON, original evidence, configuration files, patches and
scripts in their own formats. Do not wrap a STIX object in a nonstandard envelope
and call the result STIX. For every payload, create an artifact manifest using
`schemas/artifact.schema.json`:

- Stable artifact UUID and immutable revision number.
- Native format/media type, exact byte length and SHA-256 of stored bytes.
- A repository-relative path or an opaque protected-service reference, never
  credentials, an absolute workstation path or an arbitrary fetch URL.
- Required metadata: namespace, human keys, authenticated context and producer
  references, source lineage, TLP/PAP, lifecycle and taxonomy assessment.
- Exact validation/profile references. Missing native validation remains a
  visible blocker, not a successful export.

The companion's `metadata.record_ref` points to the exact authoritative ARDEX
record when applicable. That record follows collaboration contract 0.14,
including immutable revisions, original/reference time, scope, instance,
handling and interaction-policy bindings. Repository schemas check repository
structure only; they do not replace the full ARDEX envelope or payload contract.

Registry, ownership and promotion records embed the same metadata rather than
claiming to be specialist records. A `null` campaign/attack/context binding is
allowed only for the corresponding higher-level control record. Mission
artifacts require the full attack and authenticated context binding.

Every record, including a draft, has provenance and marking metadata. Each
non-evidence payload must have ATT&CK, CAPEC and D3FEND assessment sections in its
companion; inapplicable or unresolved mappings are explicit `unknown` assessments
with reasons. Assess relevant individual claims/actions too, not just a file's
title. Raw originals are exempt from in-band enrichment, **not from sidecar
handling or provenance**.

## Revisions and references

Use one immutable record/artifact revision per file. A suitable filename is
`<readable-key>--<artifact-kind>--<revision-uuid>.<extension>`, shortened to a
stable UUID stem where filesystem limits require it. Store human display names
and aliases in the registry and generated indexes; preserve complete names even
when a filename must be short.

**Exception: current-state documents.** The canonical STIX object files and
the role documents listed as current-state in [mission data](mission-data.md)
(such as `analysis.md`, `track.md`, `item.yaml`, `kit.yaml`) keep a stable path
and are edited in place by their owning role only. Each edit increments their
revision, records the previous digest, and every status or verdict change also
writes an immutable transition or decision record. All other files follow the
rule below.

Accepted contents are never overwritten in place. Corrections add a revision
and `supersedes` reference; retractions add an explicit disposition. Draft edits
are permitted on the owning worker, but every logical edit is committed and its
history retained. Capture tools' intermediate outputs as separate checkpoints
when necessary; do not keep only a final summary.

Resolve references to exact revisions/digests. Validate closure without exposing
denied dependencies. A dependency can be an approved same-scope record on the
attack-main or an authorized protected-service object. It cannot be a silent
link to another worker's temporary state, another customer's case or an attacker
repository. Never fill a missing dependency from unrelated data.

Prefer JSON for structured exchange, YAML for human-authored metadata, CSV for
derived tables, Markdown for explanatory knowledge, and native formats for
technical artifacts. UTF-8 and LF are preferred for newly generated text.
Git attributes preserve payload bytes; hash again after checkout/transfer.
No merge driver may combine evidence, knowledge or record contents automatically.

## No executable repository

There are no runtime packages, application source modules, CI/CD executors,
automatic Git hooks or self-installing validators here. Scripts, commands,
configuration, playbooks and code patches under `knowledge/`, `actions/` and
the role folders (for example `agents/response/posture/*/artifacts/`) are versioned inert artifacts
with provenance, licensing, applicability and validation metadata.

Only a separate approved execution system may use a specifically released
artifact. It must recheck exact bytes, target scope, PAP, interaction ceiling,
technical authority, independent approval, rollback and validation. A Git
commit, confirmed record or merged CACAO playbook cannot dispatch an action.

Secrets, live authorization, evidence protection and audit authority remain in
independent protected services. The repository records authorized references;
"store all ARDEX data" does not mean putting credentials, confidential originals
or self-issued approvals into Git.
