# Synthetic taxonomy mapping cases

**Documentation-only acceptance scenarios. No attack, tool, mapper, catalog
import, live collection or defensive action has been executed.** All subjects
and evidence below are fictional; source identifiers are verified public facts
from the [pinned profiles](../../docs/taxonomy-sources.md).

Use [the mapping method](../taxonomy-mapping.md). The fictional campaign's
reference timezone has been explicitly confirmed as UTC. Mapping assessments
inherit a single learning-mode synthetic customer/case; narrative observations
are written scenario inputs, not runtime evidence or operational results.

## Independent attacker mappings

The example catalog policy selects Enterprise ATT&CK from the pinned CTI
snapshot and CAPEC 3.9. It explicitly permits CAPEC entries marked `Draft`,
retaining that source status. A real profile must make its own reviewed choice.

| Unit and synthetic basis | ATT&CK assessment | CAPEC assessment |
| --- | --- | --- |
| `a1`: a fictional finding describes repeated online guesses of common passwords against one account; it does not establish exhaustive enumeration | `mapped`: `T1110.001` Password Guessing; the stated mechanism fits, but no successful access or ARTEX identity is established | `unknown`, `insufficient-evidence`: `CAPEC-49` is only a candidate; common guesses alone do not establish its exhaustive-search mechanism |
| `a2`: a separate fictional finding explicitly establishes an online exhaustive password-search mechanism from correlated synthetic authentication observations and independent method evidence; no real credentials or executable procedure are included | `mapped`: `T1110.001`; independently justified by the described online guessing behavior | `mapped`: `CAPEC-49` Password Brute Forcing, source status `Draft`; separately justified by the explicit exhaustive-search mechanism, not inherited from ATT&CK |
| `a3`: a single denied sign-in with no reliable method/actor context | `unknown`, `insufficient-evidence`; an authentication failure alone cannot establish password guessing | `unknown`, `insufficient-evidence`; no attack-pattern assertion |

Each mapped entry pins its catalog and source object/version from the provenance
document, the exact fictional finding/claim revision, semantic rationale,
alternatives and assessment deadline. The mapping confidence is about the
stated mechanism, not who acted, whether access succeeded, or whether the
fictional finding would be sufficiently supported in a real case.

Expected scoped completeness: ATT&CK has **2 mapped / 1 unknown** units;
CAPEC has **1 mapped / 2 unknown** units. These are mapping counts, not detection
rates or probabilities. Neither a shared ID nor the table links the three
subjects to one actor.

## ARDEX action mappings

| Unit and fictional proposal mechanism | D3FEND assessment | What remains separate |
| --- | --- | --- |
| `d1`: temporarily disable a specified account on a scoped system | `mapped`: `D3-AL` Account Locking | Proposed only; permissions, approval, existing-session effects and prevention remain unproven |
| `d2`: restrict traffic from a private enclave toward untrusted networks using a specified scoped egress control | `mapped`: `D3-OTF` Outbound Traffic Filtering | Proposed only; deployment, actual blocked paths and legitimate service require separate evidence |
| `d3`: a draft merely says "block network traffic" without direction, mechanism or target context | `unknown`, `insufficient-evidence`; `D3-OTF` may be considered but not asserted | Clarify the action before classification or deployment review; do not invent scope from the label |

Expected D3FEND completeness: **2 mapped / 1 unknown** units. All execution
states remain not-started. A later fictional successful API result for `d1`
would not change the independent effect from pending to passed. Conversely,
an observed failed attempt can retain a correct mechanism classification without
being counted as a successful countermeasure.

## Revision, freshness and denial cases

For this scenario only, a mapping assessed at `2026-12-04T14:00:00Z` has a review
deadline of `2026-12-04T14:05:00Z` and expiry of `2026-12-04T14:06:00Z`.
These source UTC values equal their campaign-reference values. Five minutes is
an illustrative policy choice, not a production default.

| Change or input | Required result |
| --- | --- |
| No reassessment by the earlier review deadline | At 14:05 UTC, current state is `unknown`/`stale`, entries empty; retain the 14:00 historical mapping even if the UI feed is healthy |
| New evidence contradicts `a2`'s exhaustive-search interpretation | Invalidate the CAPEC match for review; publish `unknown`/`disputed` until resolved; reassess ATT&CK independently rather than removing both by association |
| A reviewed catalog update changes, deprecates or replaces a used entry | Compare definitions and publish new profile/assessment revisions; preserve prior source/ID; do not auto-substitute the suggested successor |
| A late older assessment arrives after invalidation | Preserve it in history without making it current or extending its original deadlines |
| Required catalog is unavailable or the wrong ATT&CK domain was selected | Report `unknown` with `catalog-unavailable` or `out-of-domain`; do not guess from memory or silently change the domain |
| No justified D3FEND counterpart for a bounded administrative task | Report `unknown`/`no-supported-entry` with the reviewed catalog/search boundary, not a fabricated technique |
| A model supplies a plausible but nonexistent identifier, or a D3FEND artifact class rather than a defensive technique | Reject the assertion and publish an explicit unknown reason; do not render an ID-shaped string as verified |
| Enrichment is missing, two candidate matches remain unresolved, or one unit has multiple supported tags | Missing/ambiguous units remain unknown; candidates do not count; multiple supported tags count once per unit/taxonomy |
| A taxonomy label is used to claim ARTEX identity, interaction level, approval, detection coverage or antigen success | Reject the inference; each claim requires its own evidence or authority |
| Retagging would modify a previously approved proposal or executor result | Preserve the original; publish an authorized specialist revision/finding referencing it, without rewriting approval/execution history |
| Another customer's data, an embedded catalog instruction, or an arbitrary remote lookup URL is supplied | Enforce the existing scope/data controls; no cross-customer lookup, instruction following, or automatic remote retrieval |

These are required future checks, not a claim that automated tests exist.
