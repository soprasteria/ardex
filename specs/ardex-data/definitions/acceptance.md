# Required acceptance gates

These are implementation/hosting requirements, not a claim that a runtime or
Git-server policy engine has been installed. Passing JSON Schema validates
structure only, not identity, authority, truth or native-format semantics.

## Scaffold and discovery

- `AGENTS.md` and `ardex-data.json` exist at an approved root-main revision.
  All listed paths resolve locally; unsupported versions and unreviewed changes
  stop use. No automatic network schema resolution or payload execution.
- Root main's complete reachable history contains no mission/registry data.
  Outside declared control/template paths, only empty `.gitkeep` placeholders
  are allowed. A data-branch merge followed by deletion must be rejected.
- Templates retain `null`/empty required bindings and fail bound-record
  validation until populated. Example branch names do not allocate actual IDs.
- Git hosting controls, disclosure cohort, retention, independent services and
  trusted consumer configuration are verified before real use. A scaffold flag
  cannot be changed to claim readiness without implementing these controls.

## Allocation, branches and concurrency

- Concurrent requests cannot allocate the same actor/campaign/attack/instance
  key. Allocation receipts bind namespace and expected registry revision.
- New attack-main branches start at the approved root main, including for
  potential attacks. Workers start at their registered attack-main revision.
- A usable verified username is preferred; absent, unsafe/reserved or
  already-owned usernames fall back to distinct allocated instance keys.
  Two processes with the same Git account must not share a worker branch.
- Resume uses the durable registered instance, not a new identity from a
  display name. Reassignment fences the old owner.
- Standalone and collaborative workers follow the same branch/commit rules.
  Stale/offline registry state cannot allocate shared IDs or acquire ownership.

## Reads, writes and recovery

- Default reads use one pinned attack-main snapshot. Own-worker overlays are
  explicit/unconfirmed; sibling workers are not silently consulted.
- Every coherent data modification, including temporary work, creates an
  explanatory worker commit. Test a coupled multi-file write as one transaction.
- No broad staging, unintended author identity, secret capture or shared index.
  A failed commit must pause subsequent mutations and preserve recovery state.
- Interrupted writes, changed branch ownership, stale expected heads, rejected
  pushes and disconnected stores have explicit recoverable blockers.
- Current mode/customer/case, source rights, TLP/PAP and processing restrictions
  are checked before retrieval, including metadata and cached dependencies.

## Promotion

- Select only exact confirmed, non-temporary authorized revisions. Verify
  confirmation authority externally; self-declared fields are insufficient.
- Validate the full permitted dependency closure and native payloads, including
  original bytes, STIX versions/markings and CACAO workflow semantics.
- Construct a fresh candidate from the current target. Reject any temporary
  path, mixed worker commit or worker-only ancestry in newly reachable history.
- Preserve the qualified meaning of observations, hypotheses, proposals,
  approvals and outcomes; confirmation never changes their type into fact.
- Use expected-target-head concurrency checks and record-owner review.
  A changed head, policy or dependency requires renewed validation.
- Preserve worker history and the exact promotion/merge receipt. Never merge
  accepted data into root main or treat merge as deployment.

## Semantic checks beyond JSON Schema

The consumer must additionally check global/case-insensitive uniqueness,
canonical numeric padding, parent/child key consistency, single-actor binding,
branch suffix/owner correspondence, `git check-ref-format`, Git ancestry,
native STIX/CACAO identities and references, artifact hashes/sizes, timestamps,
confirmation authority, per-claim evidence, taxonomy entry validity, source
licenses, retention and present permissions.

Reject path traversal, absolute/credential-bearing locations, symlinks,
submodules, executable Git modes, undeclared pipelines/hooks and changes to
trusted control files from worker data. Resolve permitted paths inside the
selected repository/commit, not an arbitrary workstation directory.

For the [agent exchange](agent-exchange.md) catalog, check that:

- every exchange referenced by a task exists;
- each exchange produced by a role has a producing task in that role;
- each consumer role, including `every-role` through the common tasks, has a
  task that consumes the exchange;
- task identifiers are unique.

For exchange records, check that:

- a response's `request_id` resolves to a request addressed to the
  responder;
- a feedback `product_ref` resolves to a record of `product_role`;
- `needed_by` is after `created_at`;
- an expired or repeatedly blocked request has an escalation.

Unknown TLP/PAP, stale source permissions, inaccessible dependencies, mismatched
hashes and incomplete validation cannot be replaced with successful defaults.
Test that tightening/revoking access invalidates later reads/promotions while
retaining authorized history and explicitly acknowledging Git-copy limitations.
