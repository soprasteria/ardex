# ARDEX-DATA: mandatory repository usage contract

**Status: repository structure and consumer requirements are defined. The
offline and paperwork implementations have not been migrated to Git storage.**
No Git data adapter, automatic committer, protected-host configuration,
authenticated registry or live authorization service is implemented here.
Existing local journals, projections and source changes remain untouched.

`ardex-data` is the designated durable data repository for ARDEX-owned work.
It is separate from this public source repository and from any adversary-tool
or exercise-supervisor storage. Its complete normative specification is
embedded in [`specs/ardex-data/SPEC.md`](../specs/ardex-data/SPEC.md) so teams
can initialize their own private `ardex-data` repository without requiring a
published external repository.

## Discover the rules automatically

An ARDEX consumer entering a configured data repository must:

1. Resolve its approved repository identity and trusted root-main policy commit
   from private configuration; reject a missing or substituted store.
2. Discover root `AGENTS.md`, then `ardex-data.json`. Validate the known
   `ardex-data.policy/1` version and read all `required_documents`, schema paths
   and source pins. Reject missing, unsupported or unreviewed rules.
3. Resolve the applicable authenticated scope and registry/instance bindings.
   Pin that policy revision for the transaction; mutable copies on worker
   branches cannot change authority.
4. Enforce current source rights, data handling, mode/customer/case and
   permitted processing before reading payloads or dereferencing metadata.

These fixed entry points make the rules discoverable to agents and future
adapters; documentation alone does not install a discovery hook in today's CLI.
Implementation must include startup and per-boundary checks, not merely display
the rules in a UI. A missing adapter must not be reported as successful storage
or silently replaced with an unrelated directory/database.

## Attack-main and individual workers

Root `main` contains only definitions, schemas, public reference pins, empty
structure and unbound templates. `registry-main` is a serialized control-only
allocation/identity branch, not a case-data store.

Starting defense of a known or potential attack creates
`ta001-campaign002-attack001-main` from an approved root-main revision after
reserving the identities. The branch is not proof that an attack occurred.
Each ARDEX creates its own branch from that attack-main, for example
`ta001-campaign002-attack001-alice`.

Prefer the verified Git/GitLab/GitHub contributor username. A Git display name
or email prefix is not automatically that username. If it cannot be safely and
exclusively used, allocate a stable unique instance key, for example
`ta001-campaign002-attack001-ardex001`. Multiple instances using one account
must not share a branch; subsequent instances use their distinct instance keys.
Bind branch ownership to a persistent instance UUID and authenticated identity.
Use separate worktrees/checkouts, not a shared mutable Git index.

Default reads use the selected attack's `-main` at one pinned, sufficiently
fresh commit. An explicit own-worker overlay retains pending work as
unconfirmed; never silently substitute another worker's drafts for missing
accepted data.

Every logical data modification, including temporary results, intermediate
states and checkpoints, is committed on the owned worker with an explanatory
message. Stage only the intended transaction files. A failed commit preserves
recoverable work and pauses subsequent writes; do not invent Git credentials,
change author identity or claim durability. Pushing requires the separately
approved transport/audience policy.

Only confirmed, non-temporary, authorized records can be promoted. Build a
clean candidate from the current attack-main containing the exact selected
revisions and permitted dependency closure. Never merge complete worker
history into attack-main: temporary data would enter its reachable history
even if later deleted. Review all introduced commits and use expected-head
concurrency checks; keep the worker's history after promotion.

## Supervised training campaigns: the campaign branch

During a supervised training campaign, **all
ARDEX campaign data lives in a private `ardex-data` store** — observations, evidence
references, analysis, Attack Path DNA, antigen records, STIX exports,
tracking records and dashboard data exports. ARDEX reads, writes and
modifies campaign data only there, in full compliance with the embedded
specification (`specs/ardex-data/ardex-data.json`, the
definition documents, schemas and acceptance gates). Nothing
campaign-specific is kept in this public source repository: it holds framework
design, specifications, and synthetic tooling only.

The exercise supervisor creates one **campaign branch** per campaign and
increment (`<campaign>-<increment>`, for example `camp001-01`) from the approved
root `main` revision. The campaign branch
is the campaign's data trunk: it plays the attack-`-main` role for the
whole campaign. Each ARDEX instance still uses its own checkout/worktree
and its own branch created from the campaign branch
(`<campaign>-<increment>-<contributor-key>`), commits every logical change
there, and promotes confirmed data back to the campaign branch by clean
selection. A campaign branch and its ancestry never merge into root
`main`; it is retained as the campaign's published data archive, and
durable definition or schema improvements reach `main` through the
repository's normal reviewed path.

## IDs, formats and handling

Canonical human keys are registry aliases for stable opaque identities, not
authorization tokens. Preserve ARDEX's opaque campaign ID and lossless time
contract. Readable actor/campaign/attack names can improve filenames and STIX
names; branch identities retain the required incremental form.

STIX IDs remain `type--UUID`, with canonical human keys in external references.
Use the existing STIX 2.1/OASIS profile and qualified graph relationships.
Use CACAO 2.0 for managed defensive action playbooks, with separate proposals,
approvals, executor receipts and independent validation. Native payloads have
integrity-bound repository companions, not nonstandard native fields.

Every non-original artifact, including temporary outputs, has explicit
ATT&CK/CAPEC and D3FEND assessments. Unavailable, inapplicable or unsupported
mappings remain `unknown` with reasons and owners; no invented identifiers.
The selected ATT&CK catalog is STIX 2.0 and cannot be relabeled as 2.1.

TLP/PAP remain data-bound, independently checked restrictions through every
read, write, derivative, commit, promotion, export and UI publication. The
synthetic dashboard's label filters are not that enforcement. A confirmed
record or merged playbook is not action approval, successful defense or a
classification downgrade.

Real original evidence stays byte-for-byte in approved protected storage; Git
holds only authorized manifests/references. Only specifically approved
public/synthetic original bytes may enter a data branch. Credentials, live
approval authority and authoritative audit remain in their separate protected
services. Scripts, commands, patches and configurations are inert data.

Git branches do not isolate recipients, tenants or models. All clone holders
must be authorized for the entire retained Git history, including temporary
work. Otherwise use separate disclosure-cohort repositories or protected
external payload storage. Do not mount a multi-scope clone directly into a
more narrowly authorized agent.

## Role data products

[Mission data](../specs/ardex-data/definitions/mission-data.md) defines exactly
what each role stores, in which folder and format, and what it consumes from
the others ([decision 0015](decisions/0015-continuous-stix-graph-and-role-data-products.md)):

| Role | Data products (under `agents/<role>/`) |
| --- | --- |
| Threat intelligence | Canonical pure STIX 2.1 graph (`stix/objects`, one object per file), companions, curation of contributions, adversary profile |
| Investigation | Review of every evidence manifest, complete analysis, element qualifications (`legitimate`/`suspicious`/`compromised`) with STIX impact, Attack Path DNA with embedded ATT&CK/CAPEC context |
| Detection | Detections with lifecycle, alerts, live tracking correlations and decisions with rationale, DNA-based hunts and results |
| Response | Defense posture items with status `todo` to `tested`, Attack Kill Chain Antigens (D3FEND), security kits per infrastructure and platform |
| Victim profiler | Organization, business activities, infrastructures, platforms, legitimate-activity baselines |
| Every role | `activity/` events and `stix-contributions/` |

Roles run continuously in parallel and collaborate only through these folders.
A role writes only its own area. It changes others' data by submitting its own
linked record or STIX contribution.

## Implementation acceptance

Follow [the data repository's acceptance gates](../specs/ardex-data/definitions/acceptance.md)
and [decision 0014](decisions/0014-data-repository-contract.md). Before claiming
integration, exercise discovery, username collision/fallback, atomic allocation,
commit-on-change failure/recovery, attack-main reads, selective history-clean
promotion, source/handling checks, concurrency and local continuity end to end.

Migration of existing offline/paperwork records needs an explicit reviewed
mapping of identities, revisions, provenance, source clocks, markings and
publication budgets. Do not bulk-copy SQLite files, generated UI folders or
legacy events onto root main or invent missing trusted bindings.
