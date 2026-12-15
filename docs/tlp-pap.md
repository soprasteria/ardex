# TLP and PAP: sharing and permitted use

ARDEX must manage data and actions using **Traffic Light Protocol (TLP)** and
**Permissible Actions Protocol (PAP)** as separate, independently enforced
restrictions. TLP limits disclosure; PAP limits actions using the information.
Neither replaces classification, customer isolation, source rights, operating
mode, L1-L5 ceilings, technical privileges or exact human approval.

## Training mode: everything is TLP:GREEN

**Policy: supervised training contains no confidential data.**

- Training-mode data has the effective label `TLP:GREEN`, whatever label a
  producer or an earlier campaign handling policy recorded.
- Unmarked training data is `TLP:GREEN` by policy, not an unknown marking.
- Training data with no PAP value is `PAP:CLEAR`. Explicit PAP values are
  never changed.
- GREEN is not public release. Credentials, secrets and original-evidence rules
  are unchanged.
- Learning and operation modes keep every rule below. In particular, unknown
  markings still block dependent use and customer-origin data stays
  confidential by default.

The campaign console applies this rule when it projects records whose own scope
is `mode: training`. It also applies it to unmarked records on a branch whose
recorded modes are all `training`. The recorded label stays visible as
`recorded_handling`, with the marking basis `training-mode-policy`. Mark
training paperwork `TLP:GREEN`.

**Status: policy enforcement remains a design, not an installed control.**
The synthetic prototypes validate known label values, preserve them on records
and expose [read-only data filters](dashboard.md#data-bound-tlppap-filters).
This is metadata handling, not trusted marking resolution, recipient checks,
restriction inheritance, source-release verification or action enforcement.
The [proposed decision](decisions/0009-tlp-pap-controls.md) still requires review
before those controls are implemented; a label or UI filter grants nothing.

## Selected reference profiles

- TLP uses [FIRST TLP version 2.0](https://www.first.org/tlp/).
- PAP uses the [MISP PAP taxonomy, version 3](https://github.com/MISP/misp-taxonomies/blob/6980dc6a84d217b885e2ed16f1196793eb41cf6d/PAP/machinetag.json),
  pinned to repository commit `6980dc6a84d217b885e2ed16f1196793eb41cf6d`.
  This is the selected interpretation profile, not a claim that PAP is a FIRST
  standard or that taxonomy version 3 is a universal PAP protocol version.
- STIX uses the [pinned OASIS TLP 2.0 representation](stix-interoperability.md).
  No source definitions or runtime libraries are vendored by this document.

### TLP disclosure boundaries

These summaries follow FIRST; retain the exact label and any source additions.
TLP is not a confidentiality-classification or encryption scheme.

| Label | Disclosure boundary |
| --- | --- |
| `TLP:RED` | Only the individual recipients designated by the source; not their whole organization |
| `TLP:AMBER+STRICT` | Need-to-know sharing within the recipient organization only |
| `TLP:AMBER` | Need-to-know sharing within the recipient organization and its clients for their protection |
| `TLP:GREEN` | Sharing within the relevant community, not public channels or outsiders |
| `TLP:CLEAR` | No additional TLP disclosure limit; copyright and every other applicable restriction remain |

Bind the actual individual, organization, client and community boundaries.
FIRST's unspecified-community default is the cybersecurity/defense community,
not the public internet; ARDEX must still establish recipient eligibility.
An AMBER client allowance does not waive this repository's cross-customer
release rules. A shared campaign or role name is never a recipient grant.
An agent, model or service is not automatically an authorized RED recipient or
processing destination just because its operator received the information.

Use uppercase labels without spaces. TLP 2.0 uses `CLEAR`, not `WHITE`.
Retain a legacy source's original label/version; convert legacy markings only
through an explicit reviewed mapping, never by guessing from a color.

### PAP action boundaries

| Label in the selected profile | Permitted-use boundary, still subject to ARDEX authorization |
| --- | --- |
| `PAP:RED` | Non-detectable passive analysis of already-held logs; no use of the information on a network |
| `PAP:AMBER` | Passive cross-checking, including reviewed online reference lookups; the source profile also describes passive monitoring honeypots |
| `PAP:GREEN` | Active defensive use, including target contact, traffic blocking or deliberately interactive decoys where otherwise authorized |
| `PAP:CLEAR` | No additional PAP use restriction; all ARDEX scope and action gates remain |
| `PAP:WHITE` | Same use restriction as CLEAR in this pinned taxonomy; preserve the received spelling and profile |

For newly assigned local markings prefer `PAP:CLEAR`; recognize `PAP:WHITE`
only under a verified profile that defines it. Do not invent `PAP:AMBER+STRICT`
or assume TLP and PAP colors have interchangeable meanings.

PAP examples are not tool permissions. An online lookup may disclose information
to its provider, logs or an adversary-controlled endpoint, so it must also pass
TLP and data-handling checks. A DNS/URL query is not automatically passive.
A passive decoy example does not release decoy construction, deployment or
interactive traffic. The separate deception and execution gates still apply.
PAP:RED is not blanket permission for every L1 read; PAP:CLEAR is not L5 authority.

## Record binding and inheritance

The [record envelope](../collaboration/contracts/envelope.md) carries
`handling_policy_ref` and structured `handling.tlp` / `handling.pap` descriptors.
For each protocol retain:

- Resolution status: `known`, `unknown` or `conflicting`, distinct from a label.
- Original source markings and versions, their exact source references,
  assigning authority and provenance; explicit absence if originally unmarked.
- Selected interpretation/profile revision, effective label where representable,
  and references to the full effective restrictions, not just a display color.
- Bound recipients/organization/client/community as applicable, permitted
  processing environment, source-specific exceptions/additions and verified
  permission references, including scope and validity.

`handling_policy_ref` identifies immutable trusted policy state binding those
interpretations and restrictions to campaign/mode/customer/case. It is not a new
agent-authored approval record. A marking found inside untrusted content is a
declaration to verify, not a command to relabel an existing object or grant use.

Derivatives inherit the intersection of all applicable disclosure and action
restrictions, with original source lineage retained. Apply this to summaries,
DNA, antigens, patches, database-repair plans, embeddings, tasks, parameters,
results, telemetry and exports. Two identical colors can have incompatible
recipient sets; taking the numerically "highest" color alone is insufficient.
Preserve field/object-level restrictions where they can be enforced; otherwise
apply the restrictive effective envelope or block the affected view/transfer.
Incompatible audiences must not be merged into a broadly readable summary.

Missing labels, unknown profiles, ambiguous boundaries or unresolved conflicts
block dependent disclosure/use/action. Show the reason and owner; do not silently
default to CLEAR, fabricate RED, or convert unknown into permission. An approved
restricted intake may retain material to resolve its handling, without ordinary
agent use or onward sharing. An explicit approved intake policy may assign local
markings to permitted unmarked material, recording their local origin and the
absence of a source label; it cannot override unresolved source restrictions.

Only a verified authority for the restriction can relax it. Wider TLP sharing
needs explicit source permission; PAP changes need the corresponding source/use
authority. Customer release approval is additionally required and cannot erase
another source's restrictions. Redaction, paraphrasing, aggregation, code
generation or a human approving an action does not by itself downgrade markings.

## Independent enforcement across the lifecycle

```text
Source + provenance + original markings
    -> trusted handling-policy binding and restricted/authorized ingestion
    -> scope-filtered retrieval, processing and derived records
    -> TLP disclosure check AND PAP use/action check
    -> mode/scope + L1-L5 + privileges + applicable approval + audit gates
    -> permitted tool/executor/export -> separately marked result and validation
```

Check restrictions before material reaches a model, another role, a queue,
cache, search provider, browser, local display folder, export or external tool.
References, hashes, metadata and tool parameters can disclose protected facts.
Permitted processing needs its own approved environment; TLP:CLEAR does not
declassify confidential data or authorize an external LLM.

The trusted action catalog must classify actual disclosure, network contact,
observability, active effects and downstream consequences for each typed action.
Pin that assessment, all contributing source restrictions and the exact handling
policy in proposals, decision packets and execution releases. PAP eligibility
and TLP disclosure checks are necessary even for a nominally read-only tool.
Unknown semantics or a failed restriction check blocks the action; no model may
choose a more permissive label, hide an input's lineage or use another identity.

These checks do not add per-read human approval where a current source/processing
grant already covers bounded reads. Every live state-changing action still
requires its exact independent human approval; TLP/PAP remains an additional gate.

Patches, database writes, deployment, factory work, active hunts and validation
must satisfy the PAP of the information they use plus their existing gates.
Record distinct disclosure-denied, use-denied, unresolved-marking and ordinary
authorization blockers through protected audit, without leaking the denied data.
Safe analysis already permitted by all restrictions may continue independently.

On a marking, audience, source-permission or policy change, invalidate affected
pending transfers, cache access and release bindings. Reassess and renew exact
approvals before dispatch. Preserve immutable history; tightening a PAP label
does not undo completed effects or authorize automatic rollback. Source review/
permission expiry must not silently become a looser marking. Offline projections
retain their [bounded validity and revocation limitations](user-interfaces.md).

## Presentation, exchange and acceptance

All three UI profiles show TLP and PAP separately, their resolution/profile,
additional restrictions and any denied-use explanation. Do not rely on color
alone. Mixed views retain per-record markings and their restrictive summary.
Messages put applicable TLP and additions before the covered content; paginated
documents repeat them in each page header/footer, following FIRST's usage rules.
PAP labels and applicable use restrictions accompany the corresponding content.

Use the [STIX output profile](stix-interoperability.md) for canonical TLP 2.0
objects and explicit PAP representation. Never put PAP into TLP fields, silently
drop AMBER+STRICT, or accept a recipient that cannot honor required restrictions.
Export/import and UI rendering cannot grant action authority.

Implement and verify the [synthetic cases](../collaboration/examples/tlp-pap.md)
under the [roadmap](roadmap.md). These are required future controls, not a claim
of implemented enforcement or completed interoperability tests.
