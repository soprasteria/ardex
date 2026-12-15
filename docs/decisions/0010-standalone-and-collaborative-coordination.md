# 0010: Standalone default and collaborative campaign coordination

**Status:** proposed design; maintainer/security review and an explicit runtime
stack decision remain required. No shared store or replication runtime is added.

## Problem and options

ARDEX must work alone by default, join other concurrently active instances during
a campaign, and retain enough authorized local data to continue without peers or
shared storage. Neither a shared directory nor a local copy provides authority,
concurrency control, confidentiality or guaranteed recovery by itself.

| Option | Assessment |
| --- | --- |
| Mandatory shared service for every instance | Rejected: prevents independent standalone work and makes shared availability a universal dependency |
| Shared folder only, with no retained local state | Rejected: loss of the share removes necessary inputs and unfinished work |
| Blind file synchronization or last-writer-wins | Rejected: can overwrite evidence, duplicate work, resurrect revoked rights and lose decisions |
| Standalone default, explicit shared coordination, durable scoped local working sets | Proposed: supports concurrent work and bounded local continuity while retaining independent authority gates |

## Proposed decision and data flow

Adopt [the coordination contract](../collaboration-modes.md). Keep this axis
separate from mission mode, L1-L5 and UI selection. A collaborative instance must
bind an approved external shared-data path and authenticated store/instance
identities; both modes retain independently available private local storage.

```text
Scoped instance A local working set + journal/outbox
    <-> authenticated, permission-filtered synchronization
    <-> shared immutable records + revision/ownership coordination
    <-> authenticated, permission-filtered synchronization
    <-> scoped instance B local working set + journal/outbox

Proposals -> independent current policy + human approval + fenced ownership
          -> constrained executor + outcome reconciliation + protected audit
```

Contract revision 0.14 adds producer-instance and coordination-context references,
with explicit task ownership, synchronization and continuity reporting in existing
records. It does not add a specialist or a model-controlled authority service.
Older records need reviewed provenance bindings for current use; migration cannot
invent an authenticated instance or convert historical approval into authority.

Require complete consistent reads, immutable writes, compare-and-set revisions,
fenced claims and separate execution idempotency. Preserve original record/time/
source identities through join, disconnection, replay and reviewed reconciliation.
Mid-campaign transitions are checkpointed and resumable; no cross-store atomicity
or exactly-once network delivery is assumed.

## Authorization and consequences

Membership never expands campaign/mode/customer/case or TLP/PAP access. Local
continuity adds copies that require approved processing, encryption, retention,
backup/recovery and an explicit bounded offline validity/revocation policy.
Credentials and independently protected policy/approval/audit authority are not
shared campaign data. Live effects still require current independently checked
ownership and every existing release gate, including during a partition.

Keep standalone free of peer/shared-store requirements without removing logical
service privilege boundaries. Collaborative backends must demonstrate their
concurrency and durability guarantees on supported deployments. The implementation
decision must select the storage/transport, supported filesystems, authentication,
recovery and finite synchronization/storage limits; this document selects none.
No host paths, stores, listeners, accounts or customer data are initialized here.

## Acceptance criteria

Use the [synthetic cases](../../collaboration/examples/collaboration-modes.md).
Demonstrate standalone without shared dependencies, concurrent accepted/conflicting
writes, safe mid-campaign joining/leaving, durable local continuation, no split
ownership or duplicate live effects, current restrictions before rejoin publication,
preserved lineage and recovery without resurrected permissions. Include
unsupported shared backends and local disk/restore failures as visible blockers.
Documentation defines the requirement; implementation and operational authorization
remain separate gates.
