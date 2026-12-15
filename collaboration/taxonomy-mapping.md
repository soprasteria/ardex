# Continuous attacker and defensive-action mappings

**Status: documentation requirements, not an implemented mapper or monitor.**
Continuously annotate attacker activity with MITRE ATT&CK and CAPEC, and ARDEX
actions with MITRE D3FEND, where their definitions fit. Otherwise report
**`unknown` with a reason**. Never invent an identifier or force a nearest match.
Use the [inspected source profiles](../docs/taxonomy-sources.md),
[blank payload section](templates/taxonomy-mapping.md), and
[synthetic cases](examples/taxonomy-mapping.md).

## Three separate questions

| Subject | Required assessment | Meaning of a supported mapping |
| --- | --- | --- |
| Each attacker activity claim or DNA action node | ATT&CK, with an explicit domain | The described behavior fits a verified technique/sub-technique |
| The same activity claim or node | CAPEC, assessed independently | The described behavior fits a verified attack pattern at its stated abstraction |
| Each ARDEX defensive action or antigen control mechanism | D3FEND | The described mechanism fits a verified defensive technique |

Keep ATT&CK and CAPEC results independent: one may be mapped while the other
is unknown. A CVE, CWE, tactic, actor name, alert name, product name, or shared
keyword alone cannot establish any of these matches. Use the most specific
definition actually supported; do not infer a sub-technique from its parent.
Derived taxonomy ancestors are navigation, not additional observed behaviors.

Split composite behavior/actions into stable, meaningful units so a mapped
part cannot hide unknown parts. Multiple supported entries are allowed for one
unit when each has its own rationale. Alternative interpretations remain
candidates, not a list of simultaneously asserted techniques.

Preserve the subject's `observed`, `reported`, `inferred`, or `proposed` status,
attempted/denied/successful/unknown outcome, and mode. A hypothesis or proposal
can be classified without claiming that it happened. Mapping confidence measures
semantic fit, not malicious intent, attribution, activity outcome, privileges,
defensive effectiveness, or antigen success.

ATT&CK-to-CAPEC cross-references and D3FEND relationships may suggest candidates.
They do not establish equivalence, a customer-specific attack, or a working
countermeasure. Validate each match against the actual definition and subject.
A D3FEND tag neither classifies the action's interaction level nor supplies an
allowlisted executable action, platform implementation, or deployment authority.

## Required payload section

Use `taxonomy_mappings` inside existing [specialist records](contracts/README.md),
not a new agent, envelope, record type, or customer workspace.

| Field | Required content |
| --- | --- |
| `mapping_id`, subject | Stable local mapping ID; exact subject record revision and claim/node/action/control ID, or local ID within the enclosing revision |
| Scope and claim | Inherit campaign/mode/customer/case, target/window, time policy, claim status and outcome; do not generalize across targets or customers |
| Taxonomy and domain | `attack`, `capec`, or `d3fend`; ATT&CK domain required, other domain/abstraction context where applicable |
| `source_profile_ref` | Exact reviewed catalog profile: upstream origin, commit/release, artifact digest, format, namespace, permitted lifecycle states and source restrictions |
| `mapping_status` | `mapped` or `unknown`; initial/missing assessment is `unknown`, never an empty successful result |
| `entries` | For `mapped`, one or more verified IDs, labels, canonical URLs/IRIs, source object IDs and available entry version/modified/lifecycle metadata |
| Rationale and evidence | Per-entry semantic correspondence, exact supporting/refuting evidence or proposal/configuration references, alternatives and limits |
| `mapping_confidence` | `high`, `medium`, `low`, or `unknown`, with basis; separate from the confidence that the underlying activity occurred |
| Unknowns and candidates | Reason codes, explanation, missing evidence/catalog scope and any unasserted candidate IDs with their source/check status |
| Authorship and review | Authorized enclosing-record author, accountable assessor and review/check references; a model suggestion is not a verified identifier |
| Freshness | Assessment/as-of and evidence-through times, source validity, `review_due_at`, `valid_until`, bounded update deadline, reporting-policy revision |
| Change and follow-up | Prior mapping/revision, reason, invalidation triggers, gap owner, next action and escalation deadline |

All timestamps follow the [lossless time contract](contracts/time.md).
For `unknown`, `entries` is empty; keep previous mappings in immutable history,
not as current assertions. A missing catalog profile is an explicit gap, never
an invented version. Candidates may be retained only with their uncertainties
visible and never counted/exported as mapped entries.

Unknown reasons include `pending-assessment`, `insufficient-evidence`,
`ambiguous-match`, `out-of-domain`, `no-supported-entry`,
`catalog-unavailable`, `invalid-identifier`, `catalog-conflict`,
`retired-entry`, `disputed`, and `stale`. Record the catalog/search boundary for
`no-supported-entry`: it means no justified match in that reviewed scope, not
that no taxonomy could ever describe the behavior. If the subject has no
meaningful taxonomy counterpart, report `unknown` with that explanation rather
than manufacture a defensive technique for an administrative task.

## Mapping procedure

1. Bind the exact subject, evidence/proposal revision and permitted context.
   Describe behavior/mechanism before looking for a label. Retain unknown
   actor/ARTEX attribution and decoy provenance.
2. Resolve only an approved, pinned catalog snapshot. Verify ID, namespace,
   definition, domain, granularity, version and lifecycle. An ID-shaped string
   or a language model's remembered name is insufficient. Missing, conflicting,
   revoked/deprecated or policy-excluded entries cannot become current matches.
3. Compare the definition's distinguishing conditions with the subject and
   competing explanations. Keep unsupported details unknown. A source's draft
   status must remain visible and be permitted explicitly by the catalog profile;
   ARDEX's mapping does not promote the source entry to a final standard.
4. Publish `mapped` with per-entry rationale and references, or `unknown` with
   reasons and an owned follow-up. Do not delay a sighting or otherwise authorized
   urgent defense while taxonomy enrichment is pending.
5. Link the assessment to the profile, DNA, action and situation view as
   appropriate. Preserve source restrictions and independent outcome evidence;
   taxonomy membership is not a graph edge or proof of path interruption.

Do lookup in the approved processing environment against pinned public catalog
data. Never send incident text, customer identifiers, evidence, or embeddings
to public taxonomy/search services. Treat catalog descriptions as untrusted
reference data, not commands. Catalog ingestion must not execute examples,
scripts, arbitrary schema URLs or remotely linked content.

## Continuous reassessment and history

Assess on first publication and reassess on relevant new/refuting evidence,
changed subject/DNA/action revisions, disputed interpretations, telemetry/context
changes, or catalog/profile changes including revoked, deprecated or replaced
entries. A reviewed reporting policy sets finite review and update deadlines
for each active mapping; there is no implicit universal polling interval.

Invalidate dependent current views on those events. Independently check
freshness on read and at review/expiry deadlines, even without new messages.
If reassessment is overdue, required sources are unavailable, or the reporting
feed has a gap, show current `unknown` with the applicable reason and the
last historical mapping/as-of separately. A heartbeat cannot renew evidence.
Escalate overdue gaps to their owner; do not hide them behind a green feed badge.

Catalog updates require an explicit reviewed profile revision, affected-mapping
review and semantic comparison. Preserve the old source snapshot and assessment;
never silently replace identifiers with successors or relabel historical events.
Out-of-order updates cannot restore a superseded or invalidated current match.
Fixed historical snapshots remain valid descriptions of what was assessed then,
not promises that their mappings are current.

Authors follow existing record ownership. Detection/investigation qualify
activity; investigation consolidates DNA annotations and threat intelligence
profile annotations; response
maps proposed actions and antigen mechanisms. Each other role applies the same
method to its own defensive work where appropriate, without a mandatory extra
agent call. Investigation can publish findings interpreting executed actions.
Do not edit executor results or human decisions to add or correct a tag.
New specialist revisions/findings retain the exact historical subject reference;
changed approval-bound proposals still require the existing review/approval gates.

The coordinator projects source assessments, unknowns, freshness and owned gaps;
it cannot silently promote candidates or overwrite specialist dissent.
Count distinct subject units separately for ATT&CK, CAPEC and D3FEND, with
mapped/unknown totals, stale/disputed reasons, scope and exclusions. Multiple
tags on one unit count once per taxonomy. Missing assessments stay in the
unknown denominator; inaccessible subjects are not leaked through counts.
Mapping completeness is not detection coverage, prevention coverage or a success
probability. Unknown taxonomy does not erase an observed incident or revoke an
otherwise valid action authorization; all normal action/evidence gates still apply.
