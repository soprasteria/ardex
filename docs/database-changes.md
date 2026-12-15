# Defensive database-content changes

ARDEX must be capable of modifying authorized database content when necessary
for defense, integrity repair or recovery, including production. This may include
bounded inserts, updates, quarantines/soft deletions, approved deletions and
restoration of affected records. A correction must preserve business meaning,
data integrity and evidence, not merely suppress an alert.

**Status: documentation-only requirements.** No database connector, SQL runner,
repair engine or migration runtime is implemented. Use the existing
[response control plane](architecture.md), not direct database access from an
agent, browser prompt or this repository's coding session.

## Authority, scope and interaction level

Ordinary bounded, recoverable content repairs are L4 deep interactions and are
inherited by L5 full engagement. Destructive erasure, database-wide replacement
or architecture/topology changes require L5 and its exceptional safeguards.
Classify the actual effects, including cascades and downstream changes, under
the [interaction policy](interaction-levels.md); a single statement is not
necessarily a small or reversible action.

L1 data access never permits mutations. Urgency does not make a generic data
repair an L3 suspension. An existing-list operation may retain L2 only under
its reviewed list-management semantics; a database-backed list does not grant
general database write access. Unknown effects or missing action-catalog support
block dispatch.

Bind `operation` mode for real customer data; training uses isolated synthetic
targets and learning remains documentation only. Require the database/application
owner's confirmed semantics, independent risk review, exact human approval and
current policy release. An administrator credential, database access, a code
patch approval or an L5 ceiling is not permission to repair arbitrary records.

Never rewrite original evidence, protected audit, approval history or ARDEX
authorization state to conceal activity or manufacture success. Preserve
originals and legal holds separately before changing affected business records.
Use the owner's supported correction/reversal procedure for immutable ledgers
or regulated records rather than silently rewriting their history.

## Prepare a minimal, reviewable change

Prefer a supported application repair API or owner-maintained procedure over
direct storage edits when it preserves required business invariants. Direct
database repair is possible only through a reviewed typed adapter with known
semantics and bounded effects, not a generic model-to-SQL capability.

The existing action proposal and its private supporting artifacts must specify:

- **Need and correct state:** evidence of the defect or adversary change, why
  data repair is necessary, authoritative sources for the intended values, and
  the smallest effective correction. Unknown values remain unresolved; never
  invent business data or substitute convenient defaults.
- **Exact target:** authenticated customer/case, cluster/database and writer
  identity, schema/version, tables/collections, tenant/partition keys, stable
  record IDs and expected record versions/values. Protect scope in every lookup,
  join and mutation; do not derive tenancy from a prompt or record contents.
- **Change definition:** versioned procedure/query-template or migration digest,
  reviewed parameters/value references, exact selected records and expected
  effects, maximum affected records/bytes and permitted columns/fields.
  Changing the selection, values or procedure requires renewed review.
- **Dependencies and side effects:** foreign keys, uniqueness and business
  constraints, triggers, cascades, stored procedures, computed values, caches,
  search indexes, replication/CDC, downstream services and external events.
  Include indirect changes and effects outside the database in the approved
  scope and limits; unknown material behavior blocks the proposal.
- **Availability and concurrency:** isolation/consistency requirements, active
  writers, expected query/lock cost, batch boundaries, statement/lock/transaction
  timeouts, replication-lag limits, approved window and stop thresholds.
- **Recovery and verification:** protected before-state, consistent backup or
  appropriate point-in-time recovery coverage, restore evidence, named recovery
  owner, accepted recovery-time and data-loss limits, recovery access,
  independent checks and observation window.

Use synthetic fixtures first to rehearse the change, constraints, competing
writes, failures and recovery. Any customer-derived rehearsal or restored copy
requires its own approved private processing boundary. A production write
followed by rollback is not a harmless preview: triggers, sequences, messaging
and other effects may survive transaction abort.

## Execution best practices

1. **Use constrained identities and commands.** Release short-lived,
   least-privilege credentials only to the approved executor through the broker.
   Use parameterized values and allowlisted identifiers/procedures; never
   interpolate prompts or retrieved content into executable queries. No blanket
   owner/superuser access, arbitrary query endpoint, or disabling constraints,
   row-level security, auditing or integrity checks to force a change through.
2. **Verify recovery before mutation.** Confirm the required backup/recovery
   point is complete, consistent, protected, accessible and demonstrably
   restorable within the accepted limits. Distinguish an evidentiary copy of
   corrupted data from a trusted recovery source. Backup creation, test restores
   and their load/storage effects need their own permitted scope. A backup job
   reporting success is not restoration proof.
3. **Recheck the exact change at execution.** Verify current authority, database
   identity, schema, protected audit and the approved target set. A read-only
   preview is planning evidence, not a concurrency guarantee. Enforce expected
   versions/values and tenant predicates in the atomic mutation boundary using
   engine-appropriate locks, conditional writes or isolation; stale preconditions
   must not overwrite legitimate intervening changes.
4. **Bound and validate before commit.** Where supported, use explicit
   transactions with reviewed isolation and durability, finite timeouts and
   bounded locks. Check selected/affected records, constraints and postconditions
   within the transaction before committing. Unexpected matches, missing records
   or exceeded limits abort the unit; never broaden predicates or ignore a
   conflict to make it succeed. Count limits include known cascades, not just the
   driver's top-level affected-row count.
5. **Respect engine and external-effect limits.** Never assume DDL,
   nontransactional storage, multiple shards/services or external trigger effects
   roll back atomically. Use separately approved atomic units, staged limits,
   durable checkpoints and a verified compensation/recovery design. Partial
   progress is explicit, not hidden behind one success result. If the required
   invariants or bounds cannot be enforced, block the execution path.
6. **Reconcile uncertain outcomes.** Use durable execution/idempotency references
   and authoritative commit evidence. A timeout, lost acknowledgment or failover
   does not prove rollback. Stop dependent work and resolve committed, aborted,
   partial or unknown state before retrying; even a confirmed abort does not
   justify an unbounded retry or reuse of expired approval. Keep protected audit
   available; on loss, stop new work and reconcile in-flight effects.
7. **Validate independently.** Establish committed state through an authoritative
   consistency point, not a potentially lagging replica alone. Verify intended
   values, tenant boundaries, data/business invariants, downstream propagation,
   service health and legitimate workflows. Report remaining exposure and
   partial/unknown results. A successful commit or changed row count does not
   prove defense, recovery or attacker eviction.

Coordinate repairs with separately authorized containment and root-cause fixes:
an adversary with surviving write access may corrupt the data again. Monitor
recurrence and downstream drift without treating a one-time cleanup as immunity.

## Recovery, confidentiality and records

Stop new work on conflicts, breached limits, lost required visibility or revoked
authority. Roll back an uncommitted unit where the engine guarantees that effect;
reconcile external and already committed effects separately. A post-commit undo,
compensating change or restore is a new controlled action under current policy,
not permission retained from the original repair.

Do not overwrite legitimate writes made after the repair. Compare current
versions and business state before any compensation. A database-wide restore
can erase unrelated changes or affect other tenants; it is not the default undo
for a small repair. Prefer a protected isolated restore and a reviewed scoped
correction when appropriate. Full replacement needs its own L5 scope, recovery/
hold review and exact approval. Recovery must also account for code/schema
compatibility and the possibility of restoring attacker-controlled content.

Queries, selectors, before/after values, backups and repair artifacts may contain
confidential data. Apply [data handling](data-handling.md) to them, including
encryption, access, retention and deletion/hold rules. Keep raw data and secrets
out of this repository, ordinary logs, external models and public CI; protected
audit records use opaque private references, digests, counts and outcomes.

Response owns the repair proposal, with victim profiler and the authorized
database/application owner supplying semantics and dependencies. Investigation
preserves evidence; risk evaluates consequences; independent validators check
integrity and effect. Reuse `action-proposal`, `decision-record`,
`execution-result` and `validation-result` with existing scoped private artifacts.
No new specialist, shared data store or approval role is introduced.

See the [synthetic database-change cases](../collaboration/examples/interaction-levels.md)
and later [roadmap gates](roadmap.md). Database/driver choice, transaction
semantics and adapters require explicit implementation review. These requirements
are not executed tests, authorization or a working database-change capability.
