# Git collaboration and persistence

## Protected branch classes

| Branch | Created from | Contents | Authorized writer |
| --- | --- | --- | --- |
| `main` | Repository initialization | Rules, schemas, source pins, empty trees and unbound templates only | Scaffold maintainers through review |
| `registry-main` | Approved `main` | Namespace/actor binding, ID and alias allocations, instance enrollment and branch claims | Serialized trusted registry steward |
| `<attack-key>-main` | Approved root `main` | Accepted binding and confirmed, non-temporary, authorized attack data | Reviewed promotion/merge service |
| `<attack-key>-<username-or-ardexNNN>` | That attack's `-main` | One instance's complete permitted work and intermediate history | Registered instance only |
| `promote/<attack-key>/<promotion-uuid>` | Current attack `-main` | Exact approved selection, with no worker ancestry | Authorized promoter |

These are required controls, not Git-server settings installed by this
repository. Configure protections, ownership checks, review and retention in
the approved hosting environment before mission use. Disable Auto DevOps and
untrusted pipelines/hooks for this data repository. Configure equivalent Git
hosting review templates and branch protections in your private Git server.

## Starting a known or potential attack

1. Discover/pin root policy; authenticate scope, storage and permitted processing.
   Reserve the actor/campaign/attack identities and stable instance identity.
   Do not merge unrelated attacks or assume an attacker name from similarity.
2. Exclusively create `<attack-key>-main` at the approved root `main` commit.
   Record that baseline in the registry. Its initial tree is the empty scaffold.
   A potential attack stays explicitly potential; this creates a workspace,
   not evidence of a compromise.
3. Reserve an exclusive worker name and create that branch from this attack
   main. Use a dedicated clone/worktree per instance; never share one checkout,
   Git index or mutable working directory between concurrent ARDEXs.
4. Commit the owned branch claim and scoped initialization proposal on the
   worker. Publish only independently verified binding/allocation facts through
   the promotion gate. Potential/unconfirmed occurrence status remains visible.
   If initialization is not accepted, the attack-main remains empty and the
   worker reports the blocker rather than treating drafts as accepted data.

New attacks start from root `main`, not another attack's main. Reuse of knowledge
requires explicit, scoped, provenance-preserving import, even for the same
actor/campaign. There is no implicit merge of all campaigns into a shared
`data/` branch and no data merge into root `main`.

## Reads

Resolve the selected attack-main and pin one commit per coherent read/snapshot.
Read accepted data there first. Record the source commit, authorization validity
and freshness. Do not combine files fetched from different moving tips.

An explicitly selected own-worker overlay may expose local pending revisions,
drafts, failed experiments and unsent checkpoints. Mark them unconfirmed and
keep them separate from accepted conclusions. Missing data on attack-main is
a gap, not permission to substitute another worker's temporary output.

Registry reads are limited control-plane lookups, not a fallback source of
attack observations. A separately permitted source or protected evidence
reference still needs authorization at dereference time. Do not fetch arbitrary
URLs or follow cross-customer links found in a file.

Offline workers can retain permitted snapshots and commit local work. Label the
last known attack-main revision and freshness gaps. Offline copies cannot renew
approval, grant shared ownership or bypass current access restrictions.

## Commit every logical worker change

For each coherent modification:

1. Verify the active worktree, worker ref, registered instance and current
   expected head. Reject writes on root main, another worker or attack-main.
2. Write the intended data, its bound metadata and required checkpoint/index
   updates as one transaction. Preserve raw bytes and all policy restrictions.
   Temporary results are data and must not be omitted or globally ignored.
3. Stage an explicit allowlist of this transaction's files. Never use blanket
   staging to sweep in credentials, other worktrees, unrelated artifacts or
   partially written files.
4. Commit immediately after the logical change is complete, before a next step
   relies on it. Use the real configured author/committer; never fabricate an
   identity to make Git succeed.
5. Record the resulting commit in the next checkpoint/receipt without trying
   to embed a commit's own hash in its contents. Push only when the configured
   transport, audience and synchronization policy permit it.

An explanatory message states the type/scope, change and reason, for example:
`data(<attack-key>): retain draft timeline and unresolved clock gap`.
The body can identify safe artifact IDs, lifecycle changes and the rationale.
`WIP`, `update`, or `fix` alone is insufficient. No sensitive payloads, private
paths, credentials or hidden reasoning belong in commit messages.

A logical change may update several coupled files in one atomic commit; it
does not mean committing every byte written by an editor. Tool/editor locks are
not investigative artifacts. Persist observable intermediate results and
decision summaries, not private model chain-of-thought.

If a write/commit fails, keep the recoverable work in approved storage, report
the error and pause further mutations. Do not discard the change, continue
accumulating uncommitted state, silently change Git identity or claim durability.
An interrupted transaction must be reconciled before more work begins.

## Confirmed-data promotion without temporary history

`confirmed` means an authorized record owner/reviewer has confirmed the exact
record **as its stated type**, with its evidence limits intact. A confirmed
proposal is still a proposal, not execution permission; a confirmed observation
does not make an inferred actor identity true. Unsupported assertions remain
drafts or explicit unknowns, never silently upgraded claims.

To promote:

1. Pin the worker source commit and current target attack-main commit. Select
   exact non-temporary artifact revisions with verified confirmation receipts,
   checksums, native-format checks, scope and TLP/PAP eligibility.
2. Compute the permitted dependency closure. Dependencies must already exist
   as accepted target records, be included and independently eligible, or refer
   to an authorized protected service. Do not auto-promote temporary sources,
   secret values, denied references or unconfirmed records to satisfy closure.
3. Create a **fresh promotion branch from that target commit**. Materialize
   only the selected, validated snapshot and promotion manifest. Worker-only
   metadata/history and unselected paths must not appear.
4. Commit only approved changes on that clean history. Do not `merge` the
   worker branch, rebase its commits onto the target, or cherry-pick mixed
   commits containing temporary material. A whole-branch squash is not a
   selection mechanism: its resulting tree may still contain drafts.
5. Open review targeting the attack's `-main`, never root `main`. Check every
   newly reachable commit and its tree, not only the final diff; no temporary
   data or worker-only ancestry may be introduced. Confirm the promotion's
   source revision, selection, dependencies and record-owner review.
6. Merge the clean candidate using a serialized, expected-head checked update.
   If target data or policy changed, rebuild/revalidate the candidate and renew
   affected confirmation/review bindings. Never resolve semantic conflicts by
   silently choosing one worker's version.
7. Keep a merge receipt binding selection, source commit and resulting target
   commit. Preserve the worker history. The worker may then merge accepted
   attack-main changes **into its own branch**; the reverse is forbidden.

Confirmed input hashes and references may themselves disclose protected facts.
Promotion records and receipts need their own handling metadata. A review or
merge never authorizes live response, changes source rights or proves success.

## Concurrent edits and conflict resolution

Prefer new files with unique revision IDs over shared append files or giant
bundles. Assign one writer to each canonical record; peers submit linked
observations/challenges instead of editing the owner's record. Generate
aggregate STIX bundles and CSV indexes from accepted records at one pinned tip.

On divergent revisions, retain both candidates on their workers. The owner
reviews semantic differences and creates a new reconciled revision with lineage.
Do not concatenate JSON, auto-merge custody logs, rewrite evidence, regenerate
shared IDs or discard a losing author's observations. Native STIX versions with
the same ID/modified time and different bytes are a conflict, not duplicates.

Use signed/verified contributions where required by the approved host policy.
Agent-authored `confirmed: true`, a lease file or a commit signature alone is
not an independent confirmation, distributed lock or action approval.

## Scaffold updates, history and lifecycle

Review scaffold changes on root-main-based topic branches. Propagate selected,
reviewed policy/template changes **from root main to data branches**, never the
reverse; explicitly approve a new baseline and revalidate affected data.
Importing a data branch and later deleting its files does not clean its ancestry.

Do not force-push, rebase accepted history, delete workers after promotion, or
expire temporary artifacts automatically. Apply approved retention/hold rules
to remote objects, clones, forks, worktrees, reviews, backups and external stores.
Git cannot guarantee recall/deletion of distributed history. If a datum's
requirements cannot be met by Git, store it externally and commit only an
authorized reference; even encrypted secrets/originals are not exceptions.
