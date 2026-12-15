# Defensive antigen template

**Blank documentation template. NOT APPROVED, DEPLOYED, OR VERIFIED.**

Use the [shared envelope](record.md), [operational payload](../contracts/operations.md),
and [antigen lifecycle](../defensive-antigens.md). Actual records and
configurations belong in the approved private system, never this template.

| Field | Required content |
| --- | --- |
| Type and author | `kill-chain-antigen` (with its `security-kit`/`posture-item` records); authenticated response identity unassigned |
| Campaign/mode/customer/case and time policy | Unassigned |
| Record/object revision, supersedes, and rationale | Unassigned |
| Exact DNA revision and node/edge/path references | Unassigned |
| Intended interruption and supporting evidence | Unproven; explain causal dependency, not just temporal order |
| Claimed scope, known branches, and excluded/unknown paths | Unassessed |
| Platform mappings and exact context/exposure revisions | Unassigned; compatibility and supported procedures unverified |
| Control entries | Local IDs, preventive/supporting purpose, exact configuration/content revisions and digests |
| [Taxonomy assessments](taxonomy-mapping.md) | D3FEND per control mechanism or explicit unknown; link DNA node ATT&CK/CAPEC assessments without inferring prevention |
| Targets, preconditions, privileges, and conflicts | Unspecified; no authorization |
| Interaction-policy reference and required level/catalog mapping per control action | Unassigned; a package cannot raise any target ceiling |
| Change ordering, dependencies, rollout limits | Unspecified; release each atomic action separately |
| Legitimate functions and disruption limits | Unconfirmed by owner |
| Independent acceptance plan | Exact rule revision and windows, planned variants and independent path effects, actual producer outcome counts and rule overlap, evidence for the discriminating field, residual access. Missing producer evidence or a proxy-only check holds block promotion. |
| Stop and rollback/recovery plan | Unassigned; include restored exposure and alternate protection |
| Monitoring, review/expiry, drift and revocation handling | Unassigned |
| Confidence assessment owner and reporting-policy reference | Unassigned; require bounded refresh/update limits and visible initial `unknown` |
| Classification, retention, source and release restrictions | Unassigned |

Keep evaluations, risk opinions, action proposals, approvals, execution, and
validation in separate records referencing this exact revision. Future results
must not be written back into the immutable definition. A new revision requires
reassessment; it is not an automatic update to already applied controls.

Maintain separate [confidence assessments](antigen-confidence.md) and display
the current level, scope, basis, as-of/expiry, freshness, gaps, and next review.
Never carry a stale favorable level forward or infer confidence from installation.

Every effect claim must state what was prevented, where, for which paths,
under which conditions, and with what preserved legitimate functionality.
No installation count, quiet dashboard, or synthetic result proves universal
immunity or operational eviction.
