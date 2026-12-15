# 0014 - Dedicated ARDEX data repository and per-attack Git workflow

Status: repository contract recorded; runtime integration and independently
enforced controls remain unimplemented and require implementation review.

## Problem

ARDEX needs a discoverable, data-only repository for one tracked threat actor,
multiple campaigns/attacks and concurrent human/ARDEX contributors. Root
`main` must remain an empty scaffold. Each contributor must retain intermediate
work without treating it as accepted shared knowledge.

## Decision

Use the configured `ardex-data` repository and its root `AGENTS.md` plus
`ardex-data.json` as mandatory entry points, pinned to an approved root-main
revision. Keep application code and execution controls outside the data store.

Create `<attack-key>-main` from root main for known or potential attacks.
Workers branch from that attack-main using a verified Git username, or a
permanently reserved unique `ardexNNN` key when unavailable or non-exclusive.
Persist instance identity and exclusive branch ownership; use separate worktrees.
Serialize namespace/identity allocations on a control-only `registry-main`.

Prefer attack-main for reads. Commit every logical worker data change, including
temporary/intermediate states, with a meaningful message. Preserve recovery on
failure; never silently omit state or expand staging scope.

Promote only confirmed, non-temporary, authorized revisions by selecting a
snapshot onto a fresh attack-main-based promotion branch. Verify the full
dependency closure and new ancestry before merge. Preserve all permitted
worker history; root main never receives data ancestry.

Store native STIX 2.1/CACAO payloads with integrity-bound companions, stable
opaque identities plus readable canonical keys/aliases, explicit taxonomy
assessments and per-record TLP/PAP. Retain existing ARDEX envelopes, source
clocks, qualified claims and independently owned decisions.

## Alternatives rejected

- All campaign data on root main: violates the scaffold-only requirement.
- One shared worker branch or a branch per Git account without instance binding:
  conflates concurrent instances and creates index/ownership races.
- Ordinary merging of complete worker history: imports temporary/unconfirmed
  data even when absent from the resulting tip.
- Human text instead of STIX UUIDs: breaks native object identity rules.
- Git branches or encryption of committed evidence/secrets as access controls:
  cannot establish required recipient, recall, deletion or authority boundaries.

## Consequences and boundaries

Repository schemas validate structure only. A trusted adapter must authenticate
scope, identity, current permissions and confirmation; verify native semantics,
checksums, taxonomy pins and Git ancestry; and implement atomic concurrency and
error recovery. Actual Git-host protections and independent services need
deployment outside this repository.

Real originals, credentials, live approval and authoritative audit remain in
separate protected services. Git carries only eligible data and references.
No adversary-tool or supervisor-state access is introduced. Learning/training/operation provenance,
L1-L5 and independent release/validation gates remain unchanged.

Existing offline journals and paperwork publication paths are not migrated.
This increment changes governance and scaffolding, not runtime persistence or
action capabilities. A future adapter/migration must pass
[the repository acceptance gates](../../specs/ardex-data/definitions/acceptance.md)
before claiming automatic discovery, commit-on-change or collaborative operation.
