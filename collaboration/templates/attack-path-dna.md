# Attack Path DNA template

**Blank documentation template. No observed attack, verified fingerprint,
working detector, or authorization is established by filling it in.**

Use the [record envelope](record.md), [knowledge contract](../contracts/knowledge.md),
and [DNA method](../attack-path-dna.md). Real records stay in the private
campaign/mode/customer/case knowledge store.

| Field | Required content |
| --- | --- |
| Campaign/mode/customer/case and time-policy bindings | Unassigned |
| Record type and authenticated author | `attack-path-dna`; investigation identity unassigned |
| Object/revision, supersedes, and change rationale | Unassigned |
| Name, defensive question, and consumer | Unspecified |
| Objective hypothesis and capability prerequisites | Unknown |
| Graph nodes | Semantic action, actor/resource roles, pre/postconditions, outcome, required/optional status |
| Graph edges | Endpoints, relationship type, conditions, entity joins, order/window constraints, evidence status |
| Claims per node/edge | Observed/reported/inferred/proposed; supporting/refuting evidence, confidence, alternatives |
| [Taxonomy assessments](taxonomy-mapping.md) per action node | Separate ATT&CK/domain and CAPEC mappings or explicit unknowns; pinned definitions, rationale, freshness and owned gaps |
| Observed-instance references | Unassigned; preserve concrete context and original/reference timestamps separately |
| Match requirements | Required predicates, variants, disqualifying evidence, partial-match and missing-data treatment |
| Benign explanations and discriminating observations | Unassessed |
| Human/automation and ARTEX attribution | Unknown unless separately evidenced |
| Hunt/mapping and evaluation references | Unassigned; no coverage or portability claim |
| Feedback, contradictions, and revision triggers | Unassigned |
| Review/expiry and release restrictions | Unassigned; retain source controls |

Do not place fixed IOCs, product-specific event IDs, or executable queries in the
behavioral core. Detection records those translations in scoped `hunt` records,
pinning the exact DNA and mapping revisions.

A DNA-based sighting must explain which nodes, edges, joins, and outcomes were
observed versus missing or contradicted. Its evidence remains distinct from
the model that suggested the hunt. Similarity alone is neither attribution
nor authority to respond.
