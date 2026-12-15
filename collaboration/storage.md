# Private workspace and storage boundaries

This is a logical layout for **approved storage outside the ARDEX source repository**. It
does not prescribe a database or create directories, encryption, or permissions.
Do not instantiate this tree inside the source checkout.

The designated data workspace is governed by the
[ARDEX-DATA contract](../docs/data-repository.md). Its data-only Git branches
hold eligible records and protected-service references; root `main` holds only
the scaffold. For repository-backed work, accepted records are read through the
trusted adapter from the attack's `-main`, while each instance commits its full
permitted intermediate work on an exclusive worker branch. This is a required
integration design, not an installed adapter or a migration of existing journals.
The logical services below retain independent privilege and authority boundaries;
real evidence, secrets, live approvals and authoritative audit do not move into
Git because a dedicated data repository exists.

Apply [standalone/collaborative coordination](../docs/collaboration-modes.md):
standalone is the default and uses an approved private local root. Collaborative
mode requires an explicitly configured external shared root and verified store
identity, while retaining an independently available instance-local working set.
The layout below applies to both; sharing a root does not share every record
or make policy, approvals and audit specialist-writable.

```text
approved-private-platform/
  registry/                    access-filtered campaign IDs, names, time policies
  campaigns/<unique-campaign-name>/
    modes/<learning|training|operation>/
      customers/<opaque-customer-id>/
        cases/<opaque-case-id>/
          scope/               authenticated authorizations and mission boundaries
          evidence/            originals, manifests, custody, restricted copies
          knowledge/           versioned specialist records and relationships
          work/                case ownership, tasks, handovers, leases, queues
          decisions/           proposals, risk opinions, packets, human decisions
          executions/          executor results and independent validation
          assessments/         control and agent capability/effectiveness
          deception/           restricted plan/content versions and engagement links
          views/               rebuildable timelines, situation reports, indexes
          audit/               separately protected access/decision/action trail
```

Follow [campaign setup and naming](campaigns.md): reserve a unique readable name
and stable opaque ID, then ask the user for the reference timezone (UTC first,
confirmed user-local zone second, another IANA zone third). The registry maps
the name/path to the ID; no consumer derives authority from a directory name.
Registry and campaign enumeration are permission-checked, including membership
metadata. Campaign association grants no cross-customer or cross-mode access.

Preserve every original timestamp alongside its
[reference-zone representation](contracts/time.md), UTC instant where resolved,
and exact time-policy revision. Case views are rebuildable; neither timezone
changes nor timeline generation rewrite original evidence.

Store [Attack Path DNA](attack-path-dna.md) as typed revisions in each authorized
case's `knowledge/`, alongside referenced findings and hunts. Mapping/query
revisions belong to scoped hunt records; source evidence remains separate.
Campaign DNA summaries in `views/` are permission-filtered projections, never
an unrestricted all-customer model. Abstraction does not declassify evidence.

The tree is a superset, not permission for every mode to populate every area.
Learning has documentation/drafts, not live execution or approval records.
Isolate mode identities, credentials, queues, retrieval, memory, and metrics;
a path prefix alone does not enforce this. Cross-mode imports require a reviewed
derivative and preserved provenance, never borrowed credentials or authority.

These logical areas need not share a physical store. In particular, evidence,
approval, execution, and audit services require separate privilege boundaries.
Secrets belong in a separate credential vault/broker, never in knowledge records
or model-readable case folders.

Use the [ARDEX-only storage mechanism](../docs/secrets-and-configuration.md):
separate private YAML configuration, Ansible Vault-encrypted credential files
and external password delivery. Preserve campaign/mode/customer/case partitions
under independently protected roots; do not place them inside the knowledge
tree, import external project files, reuse target keys, or treat a renamed directory as isolation.

The logical deception area stores plans, synthetic-content manifests, and
references, not a live decoy host. Decoy execution infrastructure is a separate
approved boundary with no production trust or shared credentials. Keep
defender-authored content and collected interaction evidence distinguishable;
actual raw captures retain the evidence service's protections.

## Access by purpose, not just membership

Authenticate campaign/mode/customer/case context at ingress and enforce it at
storage, queues, retrieval, caches, tools, exports, and every dereferenced record.
Apply per-record classification, source license, purpose, retention, and
permitted processing.

Enforce [TLP/PAP handling](../docs/tlp-pap.md) before retrieval, model context,
cache reuse, event delivery and export, including local display folders. Preserve
source/effective markings and exact handling-policy references with derivatives.
Audience membership and permitted use require current checks; a readable file
or cached record does not retain revoked rights.

Each role gets the minimum data and write types for its current mission.
Retrieval must filter by authorization **before** content reaches model context,
including embeddings and cached results. Do not retrieve all customers then ask
the model to ignore unrelated material.

Publishing a finding into the shared case knowledge store does not release its
sources to every role. Provide only an authorized, appropriately classified
summary where raw evidence access is unnecessary. Denied references are visible
as access blockers, not silently replaced with fabricated or cross-tenant data.

No unrestricted global case memory or shared agent conversation. Cross-customer
coordination requires a separate release-reviewed de-identified summary store
with explicit recipients and no navigable links into another customer's case.

## Source of truth and projections

- Campaign identity/name reservation and confirmed time-policy revisions:
  authenticated campaign registry.
- Original evidence and custody: evidence service.
- Immutable specialist records and typed relationships: knowledge service.
- Versioned case ownership, accepted handovers, task state and delivery:
  workflow service, not chat history.
- Live action authority: independent policy and authenticated approval services.
- Actual attempted effects: executor records, followed by independent validation.
- Security/accountability history: separately protected audit service.
- Dashboards, summaries, embeddings, and search: disposable projections of
  permitted source records, never an independent source of facts or authority.

These are logical service responsibilities, not a requirement for remote peers
or a mandatory shared server in standalone mode. Preserve their privilege
boundaries in either deployment. Shared coordination state remains authoritative
for shared ownership; an offline local snapshot cannot override it.

An instance's continuity copy is **not a disposable projection**. Retain the
authorized record contents/dependencies needed for its work, local outputs and
pending drafts, consistent checkpoints, journal/outbox and transfer receipts.
Protect original evidence and audit separately; missing required content is a
continuity gap, not an excuse to clone the entire shared store. Apply the
[concurrency, transition and recovery rules](../docs/collaboration-modes.md)
before publishing, importing, taking ownership or reporting readiness.

The [folder-polling UI](../docs/user-interfaces.md) uses a dedicated approved
export of the permitted `views/` projection, not browser access to the whole
case tree. Partition by mode/customer/case and audience; carry classification,
provenance, authorization validity and freshness with each complete snapshot.
Keep UI assets and secrets outside that writable display folder. Local copies
require approved encryption, permissions, retention and revocation limits;
a disconnected browser cannot discover immediate revocation or erase delivered
copies. If those limits conflict with policy, do not use that delivery profile.

Revision and invalidation events update downstream views and assessments.
Consumers recheck source status and permissions when acting; a stale cache or
message must not resurrect revoked access, retracted evidence, or expired
approval.

## Lifecycle and capacity

Record customer-specific retention/hold rules before collection. Apply them to
derived records, task payloads, model caches, indexes, snapshots, backups, and
exports, including local continuity replicas and synchronization queues. Keep
originals immutable during required retention without turning
immutability into indefinite retention.

Use tenant-scoped encryption and service identities, protected audit, tested
backup/restore, bounded queues, quotas, and fair scheduling. Unknown customer
identity, unavailable authorization, or inaccessible mandatory evidence blocks
the affected workflow. Do not fall back to another tenant or public service.

The repository's ignored `data/`, `evidence/`, and `private/` paths are accidental
add safeguards only. They are not approved equivalents of this private platform.
