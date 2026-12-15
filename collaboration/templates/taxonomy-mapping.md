# Taxonomy mapping payload template

**Blank documentation section; no incident, verified mapping or authority.**
Use within the [record template](record.md), following the
[mapping method](../taxonomy-mapping.md). Complete real records only in the
approved private system. Create separate ATT&CK and CAPEC assessments for each
attacker unit, and a D3FEND assessment for each defensive-action unit.

| Field | Value |
| --- | --- |
| `mapping_id` and exact subject revision/local claim, DNA node, action or control ID | Unassigned |
| Campaign/mode/customer/case, target/window and time policy | Inherit and verify enclosing record; unassigned |
| Subject claim status and outcome | Unknown; distinguish proposed from observed |
| Taxonomy/domain/abstraction | Unassigned; ATT&CK domain must be explicit |
| `source_profile_ref` and source availability | Unassigned; catalog not verified |
| `mapping_status` | `unknown` |
| `entries` | Empty; do not invent an unknown taxonomy ID |
| Per-entry canonical ID/label/URL or IRI, object ID, version/modified/lifecycle | Unassigned until verified against the pinned source |
| Per-entry rationale, supporting/refuting references and alternatives | Unassessed |
| `mapping_confidence` and basis | `unknown`; not activity, attribution or success confidence |
| Unknown reasons | `pending-assessment`; add specific gaps as assessed |
| Unasserted candidates and source/check status | None assessed; not mapped entries |
| Authorized author, assessor and review/check references | Unassigned |
| As-of, evidence-through, source validity, `review_due_at`, `valid_until` | Unassigned lossless time values; not a current assessment |
| Reporting-policy revision and bounded update deadline | Unassigned |
| Prior assessment, change reason and invalidation triggers | Unassigned |
| Gap owner, next action and escalation deadline | Unassigned |

Historical mappings stay linked and dated, not carried into current `entries`
after invalidation. A source draft, candidate or unknown cannot be disguised by
displaying only its technique label. Taxonomy enrichment never mutates an
approved action, trusted execution result or independent effect assessment.
