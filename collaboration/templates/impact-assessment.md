# Impact assessment section template

**Blank design template; not evidence, a STIX file, approval or runtime record.**
Use this inside an existing `risk-assessment` with the [shared envelope](record.md).
Keep filled customer records in approved private systems only.

Follow the [assessment procedure](../../docs/impact-assessment.md) and
[local scales](../../docs/reference/stix_impact_scales.md), not guessed weights.

| Assessment binding | Value |
| --- | --- |
| Exact risk-assessment revision and prior revision/change reason | Unassigned |
| Campaign/mode/customer/case and authorized evidence scope | Unassigned; no default authority |
| Asset/service and information-type scope | Unassigned |
| Observation window, source/reference times, as-of/expiry and next review | Unassigned |
| Observed/suspected consequences versus hypothetical scenario | Unassigned |
| Adversary-caused, response-caused or unknown causation and supporting findings | Unassigned |
| Owner-confirmed criticality, SLA, dependencies and recovery context | Unassigned |
| Method/version and scale digest | `ardex-impact-profile/1`; pin the digest from the procedure |
| Evidence/finding/context revisions, coverage and refuting evidence | Unassigned |

Keep existing A/C/I/T factual questions and their evidence-qualified answers
alongside this table. `-` below means not provided, not no impact.

| Metric | Assessment state/reason | Full value and short code | Weight | Evidence/coverage, contradictions, confidence | Gap owner |
| --- | --- | --- | --- | --- | --- |
| AV | Pending | `-` | Unscored | Unassigned | Unassigned |
| TR | Pending | `-` | Unscored | Unassigned | Unassigned |
| IN | Pending | `-` | Unscored | Unassigned | Unassigned |
| CF | Pending | `-` | Unscored | Unassigned | Unassigned |

| Derived output and review | Value |
| --- | --- |
| Canonical vector | Unassigned; all four metrics in AV/TR/IN/CF order |
| Local maximum numeric weight or `N/A` | Unassigned; never infer zero from missing data |
| Numeric-weight count out of four, unknown and absent dimensions | Unassigned |
| Selection rationale, alternatives and unresolved disputes | Unassigned |
| Assessment owner, reviewer/review status and decision limitations | Unassigned |
| Revision/reassessment triggers and deadline | Unassigned |
| Export profile, scope/release, validation and omission/blocker details if requested | Not requested; this section does not authorize an export |

Split incompatible scopes, windows or scenarios rather than inventing a single
value. Score, assessment confidence, antigen confidence and action approval
remain distinct.
