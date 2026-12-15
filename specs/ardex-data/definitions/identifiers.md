# Identifiers and readable names

## Canonical keys

| Entity | Human key | Parent | Stable underlying identity |
| --- | --- | --- | --- |
| Threat actor | `ta001` | Repository namespace | Opaque object UUID; STIX `threat-actor--UUID` where represented |
| Campaign | `ta001-campaign002` | `ta001` | Opaque campaign UUID; STIX `campaign--UUID` |
| Attack or potential attack | `ta001-campaign002-attack004` | `ta001-campaign002` | Opaque attack UUID; STIX `grouping--UUID` for the occurrence |
| ARDEX instance | `ardex001` | Repository namespace | Persistent instance UUID, independent of usernames/process restarts |
| Artifact/revision/promotion | Type/readable scope plus UUID | Exact attack/context | Unique immutable UUID |

The values above are format examples, not allocated identities. Sequences start
at 1, use a minimum of three decimal digits (`001` through `999`, then `1000`),
never wrap and never reuse retired or cancelled numbers. Canonical serialization
is the number padded to **at least** three digits, not arbitrary extra zeros.
Campaign numbers are actor-scoped; attack numbers are campaign-scoped; instance
numbers are repository-scoped.

A bare `ta001` is not globally unique. Its immutable repository namespace UUID
is part of its full identity. Cross-repository exchange must retain namespace
and opaque object IDs, not join records merely because their short keys match.
An organization requiring globally sequential actor numbers must use its
approved shared allocator rather than restarting numbering in each repository.

One repository is bound to one actor key. Additional actor hypotheses are
qualified intelligence, not permission to allocate another primary actor here.
Unidentified adversaries and potential attacks receive tracking identities
without a claim of attribution or confirmed occurrence.

## Allocation and concurrency

An authenticated registry steward serializes allocations on `registry-main`
using expected-prior-commit compare-and-set and a protected merge queue or
equivalent atomic service. Standalone uses the same single-writer rule locally.
An agent cannot safely choose `max + 1` from its clone.

Submit an allocation request with a unique UUID, parent key, requesting
instance and authenticated scope. The steward verifies uniqueness, allocates
the number, records the opaque identity and an immutable receipt, then advances
the registry atomically. Return the identity only after successful acceptance.
On a stale registry head, reload and retry the allocation; never force-push.

Reserve before creating an attack or worker branch. Creation of the remote ref
must also be an exclusive create, not replacement of an existing ref. A
collision requires checking the registered identity/owner, not assuming that
similar activity is the same attack. Offline work may use previously reserved
IDs; without a valid reservation, new shared identity allocation is blocked.

## Human names and aliases

Maintain canonical key -> current name/slug -> historical aliases -> opaque IDs
in one identity record per entity (`templates/identity.yaml`). Normalize slugs
to lowercase ASCII words separated by hyphens. Keep the complete original
display name separately; transliteration or shortening is an explicit alias
decision, not a change to evidence.

For example, the hypothetical composite alias
`silver-finch_invoice-fraud_records-disruption` can resolve to
`ta001-campaign002-attack004`. The registry, never filename parsing, supplies
that relationship. Aliases are unique case-insensitively in their namespace,
including retired aliases; add a canonical-key suffix if needed.

When a better supported name becomes available, update the preferred name in a
new registry revision and retain the old alias. Never reassign an old alias to
another identity. Filenames, indexes and STIX `name` values may use the readable
name; rename only under an owned, reviewed change with reference updates.
Never rename raw evidence to destroy original-name provenance.

**Attack and worker branch names remain incremental.** The later, explicit
branch rule takes precedence over using textual aliases as branch identities.
Do not rename active branches when an actor/campaign/attack's display name
changes.

## STIX identity is not a human key

STIX object IDs must retain the standard `type--UUID` syntax and the
object-specific generation/versioning rules. Never create
`attack--ta001-campaign002-attack004` or replace a UUID with an alias.

Use `name` and an `external_references` entry whose `source_name` identifies
the ARDEX repository namespace and whose `external_id` is the canonical human
key. Native STIX mappings are stored in the identity registry.

An attack occurrence is represented by a `grouping` with explicit object
references; an `attack-pattern` represents a reusable behavior, not an
individual occurrence. An incident or Attack Flow extension requires its own
approved profile and evidence; do not infer either from a branch's existence.
Preserve upstream common-object IDs and versions instead of minting duplicates.

## Contributor names and durable instance IDs

Resolve the account actually used for Git contributions from an authenticated
GitLab/GitHub identity or an explicitly approved local Git identity mapping.
`git config user.name` is a display name; an email local part, environment
variable or arbitrary payload is not authenticated proof of a platform handle.
Keep the provider/account identity and actual commit author/committer distinct
from the ARDEX producer instance.

Use the provider handle in lowercase when it fits the branch policy without
lossy substitutions; record its original spelling. Validate it with
`git check-ref-format --branch` and the storage platform's path limits.
Do not silently truncate a username or replace characters and risk collisions.
`main`, `registry-main`, and the `ardexNNN` namespace are reserved.

Every instance has a permanently allocated `ardexNNN` key even if its branch
uses a username. Use that key when a username is missing, unverified, unsafe,
reserved or already bound to a different instance for this attack. For example,
the first instance using `alice` may own `...-alice`; another instance using
the same account owns `...-ardex002`, with `alice` still recorded as its owner.

A branch claim binds exact branch name, attack key, instance UUID/key, Git
principal, base attack-main commit and current ownership revision. Only that
instance writes it. Reopening a branch requires a matching durable registration;
a new process is not automatically a new instance, and a replacement machine
is not automatically the old one. Approved transfers retire/fence the previous
owner and preserve history. Never recycle an instance key or impersonate a
human in Git author fields.
