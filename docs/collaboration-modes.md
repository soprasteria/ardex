# Standalone and collaborative coordination

**Standalone is the default and the current documentation baseline.** ARDEX must
also support collaborative work with other ARDEX instances through explicitly
approved shared storage outside this repository. An instance keeps its own
durable, authorized working set so loss of peers or shared storage does not
erase its ability to continue locally.

**Status: private coordination requirements only.** The
[offline core](offline-core.md) has synthetic local SQLite persistence, not private
mission storage, replication, an instance registry or a mode-switch command. Review
[decision 0010](decisions/0010-standalone-and-collaborative-coordination.md)
before choosing or implementing those components.

## Separate coordination from mission authority

| Coordination mode | Required behavior |
| --- | --- |
| `standalone` | One ARDEX instance works from its private local store without requiring peers or a shared campaign store |
| `collaborative` | Multiple independently authenticated ARDEX instances can read and publish permitted campaign records concurrently; each retains its local working set |

This axis is independent of [mission mode](operating-modes.md)
(`learning`, `training`, `operation`), [L1-L5 ceilings](interaction-levels.md)
and the [three UI profiles](user-interfaces.md). All nine specialist roles may
collaborate inside one standalone instance. No peer, mandatory central server
or automatic peer discovery is required for standalone work.

Switching coordination mid-campaign preserves campaign ID, confirmed timezone,
mission mode, customer/case and source provenance. It cannot promote learning
to operation, combine customer scopes, change an interaction ceiling or transfer
an approval. Standalone does not mean ungoverned: independent policy, human
approval, execution and audit boundaries still apply.

## Explicit configuration and trusted identity

The [infrastructure template](../config/infrastructure.example.yml) adds:

| Setting under `ardex_configuration.collaboration` | Requirement |
| --- | --- |
| `mode` | Defaults to `standalone`; `collaborative` is an explicit opt-in, not inferred from a directory or peer announcement |
| `instance_id` | Stable opaque instance identity, bound by trusted enrollment; a filename, hostname or model claim cannot authenticate it |
| `local_data_root` | Approved persistent instance-local data path outside the checkout, required in both modes |
| `shared_data_root` | Explicit approved external path required for collaborative mode; unused in standalone |
| `shared_store_id` | Independently verified shared-store identity required for collaborative mode; the path alone is insufficient |

These are non-operational template fields, not credentials or authorization.
The mission's `context.mode` remains mandatory with **no default**. Unknown
coordination values and incomplete collaborative configuration fail visibly,
never silently become a different mode or create a replacement shared store.

Apply the [configuration boundaries](secrets-and-configuration.md). Validate
canonical paths, ownership, file identity and access throughout use; reject
checkout paths, aliases/escapes, another project's stores and overlapping local/
shared roots. Distinct path strings are not proof of independence: the local
working set must remain available without the shared mount or peer machine.
Never interpret a missing mount as a new empty campaign on the underlying disk.
Different OS/mount paths may refer to the same authenticated shared-store ID.

Trusted coordination state binds an exact revision to the instance, active
process incarnation, campaign/mode/customer/case, configured coordination mode,
store identities, membership/role permissions, validity and transition history.
Records reference it as `coordination_context_ref`; they also carry
`producer_instance_id` for the actual ARDEX or trusted-service producer.
An enrolled instance may not impersonate another instance or an approval service.
Restoring a copy on another machine requires fresh enrollment or independently
fenced recovery; duplicate active incarnations cannot share ownership rights.

Peer membership and health are scoped metadata with their own access checks.
Presence, a heartbeat, a common campaign or access to a shared path grants no
additional record, tool, customer or action permission.

## Local working set and continuity limits

Use the [campaign-first layout](../collaboration/storage.md) in approved local
storage in both modes. Retain the minimum complete inputs required for this
instance's assigned work, not just pointers into the shared mount:

- Campaign/time/context bindings and permitted source/handling metadata, with
  explicit validity and the limitations of any offline processing grant.
- Authorized input and output record contents, exact revisions, provenance and
  dependency manifests needed for local analysis, planning and reporting.
- Local task progress, pending drafts, accepted handover references, unresolved
  conflicts and a durable journal/outbox of unpublished work.
- Consistent replication checkpoints, received/published IDs and receipts,
  revocation/retraction dispositions, and permitted decision/execution/audit
  references needed to avoid losing history or repeating an uncertain action.
- Required evidence working copies only when separately permitted, held in the
  protected evidence boundary. Shared membership never authorizes bulk evidence
  replication; unavailable mandatory evidence is an explicit work blocker.

Keep configuration, vaults and passwords in their separate approved boundaries;
do not replicate credentials or approval capabilities as campaign data. A local
copy of a decision preserves history, not continuing execution authority.
Rebuildable views, chat history and embeddings alone are not a continuity copy.

Acknowledge local work only after durable local recording. Retain incoming
dependencies locally before reporting the dependent work as continuity-ready.
Maintain a verified checkpoint plus replayable journal; update incrementally,
with bounded replication lag, storage quotas, integrity checks and synthetic
restore drills. Do not evict required unpublished work to make room or report
durability after a failed write. Disk loss, corruption, missing decryption
material or prohibited local retention remain explicit recovery blockers.

Apply classification, [TLP/PAP](tlp-pap.md), permitted processing, encryption,
retention and legal holds to local replicas, outboxes, snapshots and backups.
Only retain data in approved environments for approved recipients. If essential
inputs cannot legally or reliably be retained, declare the continuity gap and
block the dependent work; do not promise independence that cannot be delivered.

## Concurrent readers and writers

Shared storage must implement the existing [record](../collaboration/contracts/envelope.md)
and [workflow](../collaboration/protocol.md) semantics outside the models:

- Publish complete immutable records with globally unique IDs, authenticated
  origin and integrity checks. Readers use a validated committed snapshot/
  watermark and exact references, never half-written files or mixed generations.
- Update an existing logical object by compare-and-set against its expected
  prior revision. Reject conflicts; no timestamp-based last-writer-wins,
  overwriting another specialist's record or reusing an existing revision ID.
- Serialize accepted ownership/handover transitions. Bind task claims to an
  instance/incarnation, bounded lease and monotonic fencing token. The receiving
  workflow service and executor reject stale owners; a lock file or timeout
  alone cannot establish that a partitioned worker stopped.
- Arbitrate conflicting target/resource effects across distinct tasks and
  instances, not only duplicate claims on one task. Different task/action IDs
  cannot bypass current target preconditions and exclusive ownership where needed.
- Deduplicate delivery by stable event/record IDs, independently of stable
  per-action executor idempotency and outcome reconciliation. Neither lease
  expiry nor a retry with a new ID can safely repeat an uncertain live effect.
- Authenticate and authorize every read, write and dereferenced dependency
  before disclosure. Protect membership, policy, approvals and audit separately
  from specialist-writable data. A shared folder is not an authority service.

The stack decision must establish these properties on each supported filesystem/
storage backend, including crash and network-partition behavior. Do not assume
portable locking, atomic rename or durable writes on every network share or
consumer file-sync folder. An unsuitable shared path blocks collaborative
activation; it does not justify a weaker concurrency protocol.

## Joining during an existing campaign

An authorized operator may switch a running standalone instance to collaboration
without recreating its campaign:

1. Verify the configured destination, store identity, processing approval,
   membership and per-record sharing/use permissions. Match the immutable
   campaign/mode/customer/case and time policy, not just the readable name.
   Initializing a new shared campaign registry requires explicit authority;
   never merge an unrelated existing campaign because names match.
2. Persist a consistent local checkpoint and transition record with exact source/
   destination contexts. Bound or pause affected assignments; reconcile in-flight
   and unknown effects before transferring their ownership. Preserve new local
   work in the journal while preparing the transition.
3. Import only permitted shared dependencies and publish only approved local
   records, preserving IDs, origins, timestamps, restrictions and source history.
   Use idempotent transfer IDs, explicit receipts and revision checks. Importing
   historical records does not import their old task claims or approvals.
4. Activate the new coordination-context revision only after validated membership,
   durable local continuity state and acknowledged shared publication/checkpoints.
   Fence superseded ownership/release bindings and re-evaluate affected pending
   actions through the independent control plane. Do not alter immutable history.
5. Report `collaborative` readiness and the exact known synchronization boundary.
   If interrupted, expose `joining`/blocked state and resume or reconcile from
   durable receipts. Do not discard the local working set or pretend partially
   published data and effects never existed.

There is no single atomic transaction assumed across local and shared stores.
Crash recovery must resolve each transfer by identity and receipts, not repeat
it under new IDs or silently declare a completed cutover.

## Shared-store loss and local continuation

Distinguish configured mode from actual coordination status: for example,
`joining`, `shared`, `disconnected-local`, `reconciling`, `leaving` or `blocked`.
An outage need not wait for an operator to preserve local work and expose
`disconnected-local`; it does not silently rewrite configuration or claim that
other instances stopped.

Continue already authorized local analysis, documentation, planning and scoped
reporting from the retained working set. Mark shared freshness, peer progress
and disputed ownership as stale/unknown, with last-known checkpoints and gaps.
For edits to existing shared objects, retain candidates based on exact prior
revisions; assign canonical successor revisions only after successful shared
compare-and-set. New local objects use unique IDs and remain visibly unpublished.

Offline processing requires an independently approved bounded validity/revocation
policy. Immediate revocation cannot be guaranteed to a disconnected replica.
If policy requires an online check, or its validity expires, block the affected
read/processing operation even when bytes remain locally. Apply known revocations
immediately; preserve restricted evidence only under the retention/hold rules.

Loss of coordination grants no live-action fallback. Continued live work requires
independently verified current, non-conflicting ownership, scope, handling,
approval, target preconditions and mandatory audit. Cached grants, heartbeat
timeouts and old leases cannot satisfy these checks. Where they are unavailable,
retain proposals and reconcile in-flight outcomes; do not auto-dispatch a queue
of commands when connectivity returns.

Thus "continue alone" means durable permitted work and explicit safe degradation,
not guaranteed availability of failed hardware, lost evidence, external services
or revoked authority. Stopping ARDEX does not stop an operational adversary.

## Rejoining or returning to standalone

On reconnect, authenticate the store and memberships again; verify continuity
and cursor gaps and apply current permission, revocation, retraction and retention
state **before** exposing or exporting retained content. Revalidate each outbox
item under current TLP/PAP and scope before publishing; an old queued item is
not exempt. Gap recovery uses an authorized complete snapshot, not guessed
intermediate events or an unfiltered download.

Deduplicate identical records without rewriting origin. Preserve divergent
candidates and their common base; the responsible author/owner reviews conflicts
and publishes a new accepted revision through normal checks. Reconcile task
ownership and actual execution outcomes separately. Do not merge approvals,
risk acceptance or customer partitions, and never replay pending live actions
as ordinary synchronization. Current projections follow authoritative resolved
state; rejected drafts remain subject to their retention policy.

An explicit return to standalone checkpoints the retained working set, reconciles
published/unpublished work and records accepted release/handover of shared claims.
Update the trusted coordination context and fence the old writer incarnation
before claiming a clean departure. If that cannot be confirmed, show the pending
departure and continue only the permitted disconnected-local work. Preserve shared
history; leaving is not permission to delete other instances' data.

Departure does not establish that this is the campaign's only active defender.
Any further potentially conflicting live work needs fresh independent ownership
and action gates. No switch changes the mission mode or renews an approval.

## Reporting and acceptance

All UI profiles and situation reports distinguish configured coordination mode,
actual status, instance/context identity, local continuity readiness, shared
snapshot age/checkpoint, unpublished work, unresolved conflicts and owned blockers.
Show peer health only within permitted scope; unknown/offline is not stopped.
Count an originating record once, not once per replicated copy or peer.
For standalone work that has never joined a shared store, peer/shared-checkpoint
fields are explicitly not applicable, not missing dependencies blocking readiness.

The [synthetic acceptance cases](../collaboration/examples/collaboration-modes.md)
cover defaults, path/identity checks, simultaneous writes, cutover/crash recovery,
partitions, reconciliation, revocation and local recovery. These are future
requirements under the [roadmap](roadmap.md), not executed runtime tests.
