# Attack campaigns and reference time

An attack campaign is the top-level grouping for ARDEX's private mission data.
It links related work without assuming that every event has the same actor or
that ARTEX attribution is proven. Cases remain separate units of work within
the campaign, with their own mode, customer scope, lead, and authority.

This is a design/procedure, not an implemented registry or a created campaign.
Shared reference documentation and blank templates are not campaign evidence.

## Identity and unique readable name

Each campaign has an immutable opaque `campaign_id` and a mandatory, unique,
human-readable `campaign_name`. Use the ID for authenticated references; use the
name for the private directory and operator navigation.

Recommended canonical name:

```text
<registration-date-UTC>t<registration-time-UTC>z-<short-description>-<random-suffix>
2026-12-04t15-24-14z-edge-access-7k3m9p2q
```

The example is fabricated. The date/time is **campaign registration**, not a
claim about the first malicious event. It is always UTC and explicitly marked
`z`, even when the campaign's analysis timezone is different. This keeps the
name stable through timezone changes and daylight-saving transitions.

The registry must atomically reserve the full name, unique across that ARDEX
deployment including closed campaigns. A timestamp or slug alone is not unique.
Use a service-generated random suffix and retry collisions; do not rely on an
LLM to assert uniqueness. Imported campaigns also require a local reservation.

Use a short approved description, lowercase ASCII letters/digits and hyphens.
Reject path separators, traversal, control characters, secrets, customer names,
and unsupported attribution claims. Do not silently truncate a name into a
collision. Keep the canonical name stable; descriptions can be revised without
renaming directories, references, or evidence.

## Required timezone question

At campaign creation, **ask the user**:

> Which timezone should ARDEX use as the reference for this campaign's timelines,
> reports, and decisions?

Present choices in this order:

| Order | Choice | Behavior |
| --- | --- | --- |
| 1 | **UTC (recommended, preselected default)** | Use `UTC` after user confirmation |
| 2 | **Your local timezone** | Show and confirm the user's IANA zone if reliably available; otherwise ask for it |
| 3 | **Another timezone** | Ask for and validate an IANA identifier, such as `Asia/Kolkata` or `America/New_York` |

Do not equate a remote host's timezone with the user's. A displayed `+01:00`,
language, location guess, or abbreviation such as `CST` is not enough to identify
the user's timezone or its daylight-saving rules.

Persist the selected `reference_timezone`, confirmer, confirmation time, timezone
database version, and initial `time_policy_ref`. UTC is the proposed default,
not an unannounced fallback. Without confirmation, keep setup pending and do not
publish a supposedly normalized campaign timeline. Already authorized evidence
intake may preserve originals in its private intake area; do not lose evidence
while awaiting the decision.

The reference zone is a presentation/correlation convention, **not the timezone
of every source**. Ask separately when a source's timezone or timestamp meaning
cannot be established.

## Campaign creation procedure

1. Confirm the purpose, owner, mode, authorized customer scope, and whether an
   existing campaign is the correct association. Grouping requires evidence and
   permission, not just matching tool names or indicators.
2. Ask and record the reference-timezone choice above.
3. Reserve the immutable ID and readable name; record registration time using
   the [time contract](contracts/time.md).
4. Create the private campaign workspace and authorized mode/customer/case
   partitions from [the storage model](storage.md).
5. Bind `campaign_id` and `time_policy_ref` into case/workflow state and every
   record. Check these bindings before ingestion, retrieval, handoff, or action.

Use the [blank campaign template](templates/campaign.md) in the approved private
system. Creating a directory or choosing a name grants no access or authority.

## Multiple customers and modes

A common campaign does not merge customer evidence, identities, approvals, or
agent memory. Shared association itself can be confidential. Registry listings,
campaign metadata, membership, and directory enumeration must be access-filtered;
one customer cannot discover another merely through a common campaign name.

Create a shared campaign association only when authorized. Otherwise retain
separate campaigns and use only an explicitly approved de-identified linkage.
No raw evidence or all-customer timeline belongs at the shared campaign root.
Mode separation remains mandatory even within the same campaign.

## Changing the reference timezone

Ask the same ordered question and have an authorized campaign owner confirm a
new time-policy revision. Timezone-rules updates also require a recorded revision.
Keep the campaign ID/name, source values, normalized instants, and previous
reference representations unchanged. Rebuild current views from preserved
sources/instants, labeling the new timezone and policy revision.

A display-only timezone change must not move an approval's absolute expiry or
an event's instant. If the **source interpretation** changes, append a corrected
record with provenance, reassess affected timelines/decisions, and invalidate
affected live authority rather than silently shifting time. No silent merges,
campaign reassignment, or source-time rewriting are permitted.
