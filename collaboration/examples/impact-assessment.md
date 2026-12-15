# Synthetic impact assessment and export cases

**Learning documentation only.** These are fabricated expectations, not
customer findings, actual approvals, executed tests or validated STIX bundles.
Use the [assessment method](../../docs/impact-assessment.md) and
[STIX profile](../../docs/stix-interoperability.md).

## Evidence to assessment

Suppose a fictional service has owner-confirmed non-critical status and an SLA,
and investigation supplies the following independent, synthetic findings for
one asset/information scope and resolved observation window:

| Metric | Assumed finding | Selected full value / code | Weight |
| --- | --- | --- | --- |
| AV | Recorded service denial exceeded the agreed SLA | Long Denial of Non-Critical Services / `LDNC` | 65 |
| TR | Traces remain but cannot establish complete accountability | `partial-accountability` / `PA` | 50 |
| IN | Some synthetic records were modified; remaining integrity permits continued operation | `partial-modification` / `PMS` | 50 |
| CF | Supported suspicion of access, without confirmation of loss | `suspected-loss` / `SL` | 25 |

With exact supporting revisions and scope attached, the expected vector is
`SSG-STIX-IMPACT/2.1/AV:LDNC/TR:PA/IN:PMS/CF:SL`; maximum weight is **65**, with
four numeric-weight dimensions out of four. This does not make confidentiality
loss confirmed, quantify probability, or establish ARTEX attribution.

Expected category export mappings are four distinct Impact objects:

| Category | Extension | Expected property/value |
| --- | --- | --- |
| `availability` | `availability-ext` | `availability_impact: 65` |
| `traceability` | `traceability-ext` | `traceability_impact: "partial-accountability"` |
| `integrity` | `integrity-ext` | `alteration: "partial-modification"`, plus supported `information_type` |
| `confidentiality` | `confidentiality-ext` | `loss_type: "suspected-loss"`, plus supported `information_type` |

These are field expectations, not standalone STIX objects. Full objects also
need common required properties, the Impact `new-sdo` marker, resolvable
references and complete release validation. The local maximum does not populate
`criticality` or `confidence` automatically.

## Deterministic calculation cases

Each suffix below follows `SSG-STIX-IMPACT/2.1/`.

| Vector suffix | Expected score | Required qualification |
| --- | --- | --- |
| `AV:LDNC/TR:PA/IN:PMS/CF:SL` | 65 | Four numeric weights; suspicion remains suspicion |
| `AV:NS/TR:UA/IN:U/CF:U` | `N/A` | All four unscored; not no impact |
| `AV:-/TR:-/IN:-/CF:-` | `N/A` | All four absent; assessment not supplied |
| `AV:NI/TR:UA/IN:U/CF:U` | 0 | One numeric-weight dimension; three unknown; no whole-scope no-impact claim |
| `AV:NI/TR:VA/IN:N/CF:N` | 0 | Four explicit zero-weight values, each requiring adequate evidence |
| `AV:CNR/TR:AL/IN:FDS/CF:EL` | 100 | Local maximum, not sum 400, not a probability |
| `AV:-/TR:-/IN:PMD/CF:-` | 25 | Potential modification, not proven alteration |
| `AV:EL/TR:VA/IN:N/CF:N` | Reject | `EL` belongs to CF, not AV; do not coerce to unknown |

## Export and reporting acceptance

| Condition | Required result |
| --- | --- |
| `TR:UA` or `IN:U` requested in category export | Internal report retains unknown; affected export blocked by documented pinned schema conflict |
| CF `unknown` with known permitted information type | Keep `loss_type: "unknown"`; never substitute `none` |
| CF non-`none` without information type | Block mapping; do not invent context |
| AV `NS` or absent | No zero or empty availability extension; disclose missing assessment |
| Imported AV 100 | Do not infer local `CNR` or permanent non-recoverability from that number alone |
| Attempt to use local score as STIX confidence or antigen confidence | Reject mapping; preserve independent meanings |
| Proposed reduced export excludes unknown categories | Require explicit scope revision and permitted recipient-visible completeness report |
| Unresolved source time | Preserve original internally; no guessed STIX event instant |
| Missing schema dependency, dangling reference or changed common definition | Block release; do not fetch an untrusted URL or ignore the error |
| Cross-tenant reference or unauthorized recipient | Deny export independently of schema validity |
| Replayed assessment with expired business/evidence context | Historical only; current view shows reassessment needed |
| API reports countermeasure success but service disruption persists | Preserve response-caused impact and independent effect failure |

Future implementation must exercise these cases offline with synthetic inputs,
including valid full STIX bundles and negative schema/semantic checks. This
document itself supplies no validator or assurance that an exporter exists.
