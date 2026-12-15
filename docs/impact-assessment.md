# Evidence-based impact assessment

**Status: self-contained assessment guidance, not an implemented evaluator.**
Use the local [impact scales](reference/stix_impact_scales.md) for ARDEX impact
evaluations. No neighboring repository, network fetch, or model provider is
needed to read the method or calculate a vector from supported category values.
The scales do not replace evidence, business context, or independent approval.

## Source and version

The user confirmed the supplied `stix_impact_scales.md` is entirely public or
synthetic and permitted for reuse. Its content is retained unchanged locally:
SHA-256 `1a656b112ef00d28a02d0d6d62a62611902b6aea898cc1dcc8439db35194cb3d`.
The source describes a **local ordinal model**, including Sopra Steria labels,
short names and weights; these are not an OASIS scoring standard, CVSS,
probabilities, financial loss estimates, or antigen success confidence.

This ARDEX application profile is `ardex-impact-profile/1`. Record that version
and the scale digest with each assessment. A change to definitions, mapping or
weights requires a reviewed new version; do not recalculate historical records
silently. The vector's `2.1` label is not an extension-definition version.

The OASIS-derived definitions retain the upstream
[BSD-3-Clause notice](reference/cti-stix-common-objects-LICENSE.md).
See [STIX interoperability](stix-interoperability.md) for pinned provenance,
serialization rules, terminology corrections, and known schema discrepancies.
The supplied table's "STIX Criticality Value" availability column maps to
`availability-ext.availability_impact`, not automatically to the Impact SDO's
separate overall `criticality` property.

## Assessment unit and ownership

Risk evaluation publishes the impact section of an existing `risk-assessment`;
this is not a tenth specialist or a new approval record. Investigation supplies
evidence-qualified findings; victim profiler and system owners supply service
criticality, dependencies, SLA tolerances and recovery constraints. The
coordinator displays the assessment without changing its values.

Bind every assessment to the envelope's campaign/mode/customer/case, exact
asset/service and information-type scope, observation window, evidence revisions,
as-of time, expiry and next review. Preserve source and campaign-reference time
under the [time contract](../collaboration/contracts/time.md).
Keep observed/suspected consequences, hypothetical future consequences, and
response-caused harm separate. Record whether causal attribution is supported
or unknown; an impact does not itself establish attacker or ARTEX attribution.

The existing A/C/I/T factual questions remain evidence questions; the vector
uses AV/TR/IN/CF in a different order:

| Evidence dimension | Vector metric | Meaning |
| --- | --- | --- |
| Availability (A) | AV | Service effect using validated service criticality and tolerances |
| Confidentiality (C) | CF | Access/loss, containment or misuse of the specified information |
| Integrity (I) | IN | Supported type and extent of information alteration |
| Traceability/accountability (T) | TR | Ability to establish accountability from reliable traces |

`yes`, `no`, `no-data-available`, and pending checks do not map mechanically to
severity codes. A negative answer needs adequate completed coverage. "No alerts"
alone cannot support `none`, `NI`, or `VA`; log presence alone cannot establish
provable accountability.

## Bounded autonomous use

An agent may apply this procedure to permitted evidence and prepare or revise
an assessment within its assigned mission. No additional human decision is
needed merely to perform deterministic arithmetic. Operational access,
publication, release and action authority still follow the existing contracts.
There is no runtime automation installed by this document.

1. Establish the assessment unit, intended decision, source permissions, and
   current business context. Missing customer identity or processing authority
   blocks work; this method does not authorize access to customer evidence.
2. Retain factual answers, supporting/refuting references, confidence and
   coverage. For each metric, record whether assessment is completed, pending
   or blocked and why. After review, use `NS`, `UA`, or `U` for an unspecified/
   unknown value as defined in that metric's table; use `-` when not provided.
   Keep the reason: unknown, inaccessible data and unperformed work differ.
3. Select only a defined value supported by that unit's evidence and semantics.
   AV selection needs service criticality and SLA context, not just downtime.
   `CNR` needs substantiated non-recoverability, not merely an outage or
   unavailable backup. `contained` requires evidence of effective containment;
   `exploited-loss` requires misuse, not just exfiltration.
   Potential destruction/modification and suspected loss remain qualified,
   even though the local model assigns them a numeric weight.
4. Keep different assets, windows, information types, and alternative scenarios
   in separate assessment slices when one value cannot describe them faithfully.
   Preserve simultaneous impacts and competing findings. Do not resolve
   contradictions by choosing whichever value makes the score convenient.
   Unresolved selection stays unknown/blocked with an owner and review deadline.
5. Construct all four metrics in canonical order:
   `SSG-STIX-IMPACT/2.1/AV:<value>/TR:<value>/IN:<value>/CF:<value>`.
   Reject misspelled, cross-category, duplicated or undefined values explicitly;
   they are input errors, not zero or a missing metric. Use only the fixed
   weights in the local table, not model-selected replacements or averages.
6. Calculate the maximum of the supplied numeric weights. Exclude unscored
   values and `-`; if none remain, report `N/A`. Preserve the four weights and
   calculation basis. A numeric `0` requires at least one explicit zero-weight
   value; it never means all four dimensions were checked.
7. Publish the vector and score with per-metric states, numeric-weight count
   out of four, unknown/absent dimensions, evidence gaps, confidence, reviewer
   status and freshness. A partially assessed zero cannot become "no incident
   impact." Do not sum vectors across slices or silently invent a campaign
   severity or threshold from these local per-slice scores.
8. Reassess on relevant new evidence, corrections, telemetry loss, changed
   scope/business context and the bounded review deadline. Retain immutable
   prior revisions and rationale; stale assessments remain historical and are
   visibly unavailable for a current decision until reassessed.

Models can recommend category selections with their rationale; independent
checks must verify allowed codes, weight lookup, arithmetic and source bindings.
Deterministic scoring is not proof that the evidence or category selection is
correct. Ambiguity, dissent and gaps must reach the reviewer rather than being
hidden behind a plausible vector.

## Reporting, export and authority

The [blank impact template](../collaboration/templates/impact-assessment.md)
fits inside the existing `risk-assessment` payload. The
[synthetic cases](../collaboration/examples/impact-assessment.md) show expected
calculations and limitations, not executed tests or customer outcomes.

Show impact beside affected services and countermeasure side effects in the
[live situation view](live-situation-tracking.md). Impact severity, belief in
the impact claim, execution success, independently verified effect, and antigen
success confidence are different dimensions. A reduction from 100 to 0 is not
a protection percentage, eviction proof, or authorization to close a case.

STIX output must follow the [export profile](stix-interoperability.md).
Unknown values remain valid internal assessment states even when an upstream
schema cannot encode them; report an export blocker instead of changing them
to `none`. A STIX failure must not erase or prevent an internal impact report.

Calculation never approves response, accepts business risk, suppresses alerts,
removes dissent, expands scope, or releases a file. Human incident decisions,
scope/release review, and the independent response control plane remain required.
