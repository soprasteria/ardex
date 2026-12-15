# STIX 2.1 Incident Impact Scales

Availability impact is recorded as a criticality value from 0 to 100. The following mapping retains the US-CERT and Sopra Steria labels from the original document.

The weights and short names below define a proposed local ordinal scoring model; they are not defined by STIX or CVSS, and are not probabilities.

## AV — Availability Impact Mapping

| STIX Criticality Value | Sopra Steria Definition | US-CERT | US-CERT Range of Values | Short Name | Weight |
| --- | --- | --- | --- | --- | --- |
| Not Specified | Not Specified | Not Specified | N/A | `NS` | — |
| 0 | No Impact | No Impact | 0 | `NI` | 0 |
| 5 | No Impact to Services | No Impact to Services | 1-9 | `NIS` | 5 |
| 15 | Failsafe delivery of Non-Critical Services | Minimal Impact to Non-Critical Services | 10-19 | `FNC` | 15 |
| 30 | Failsafe delivery of Critical Services | Minimal Impact to Critical Services | 20-39 | `FC` | 30 |
| 50 | Short Denial to Non-Critical Services (SLA has been respected) | Significant Impact to Non-Critical Services | 40-59 | `SDNC` | 50 |
| 65 | Long Denial of Non-Critical Services (SLA has not been respected) | Denial of Non-Critical Services | 60-69 | `LDNC` | 65 |
| 75 | Short Denial of Critical Services (SLA has been respected) | Significant Impact to Critical Services | 70-79 | `SDC` | 75 |
| 90 | Long Denial of Critical Services (SLA has not been respected) | Denial of Critical Services / Loss of Control | 80-100 | `LDC` | 90 |
| 100 | Critical Services will never be restored | Non renseigné | Non renseigné | `CNR` | 100 |

The range mapping follows Appendix A of the Incident Core Extension. The `100` row is a local Sopra Steria definition, not part of that mapping; its value overlaps the extension's `80-100` range.

## TR — Traceability Impact Enumeration

Describes the impact on the ability to perform audits or provide non-repudiation.

| Value | Definition | Short Name | Weight |
| --- | --- | --- | --- |
| `accountability-lost` | Traces used to retrieve accountability are lost or do not exist. | `AL` | 100 |
| `partial-accountability` | Traces are present, but insufficient to have provable accountability. | `PA` | 50 |
| `provable-accountability` | Accountability can be ensured from the traces that are present. | `VA` | 0 |
| `unknown-accountability` | Accountability is unknown. | `UA` | — |

## IN — Integrity Alteration Enumeration

Describes the type or extent of alteration affecting information integrity.

| Value | Definition | Short Name | Weight |
| --- | --- | --- | --- |
| `potential-destruction` | Information may have been destroyed within the system. | `PDR` | 25 |
| `potential-modification` | Information may have been modified within the system. | `PMD` | 25 |
| `partial-destruction` | Some data of this type has been destroyed, but sufficient data remains to allow partial functionality. | `PDS` | 50 |
| `partial-modification` | Some data in the system has been modified, but the remaining data is of an acceptable level of integrity for operations to continue. | `PMS` | 50 |
| `full-destruction` | Sufficient data of this type was destroyed to render the system inoperable until recovery can be completed. | `FDS` | 100 |
| `full-modification` | Sufficient data of this type was modified to render the system inoperable until recovery can be completed. | `FMS` | 100 |
| `none` | There is no evidence of destruction or modification of this data type in the system. | `N` | 0 |
| `unknown` | It is unknown if destruction or modification of this data type in the system has occurred. | `U` | — |

## CF — Incident Confidentiality Loss Enumeration

Describes the type of loss that occurred with respect to the relevant information.

| Value | Definition | Short Name | Weight |
| --- | --- | --- | --- |
| `confirmed-loss` | Information has been exfiltrated and is now available to the attacker, but it is unknown if it has been misused. | `CL` | 75 |
| `contained` | Information's confidentiality was compromised, but the spill was within an environment that allowed it to be effectively contained. For example, a sensitive data spill occurred within a controlled network allowing it to be resolved before information exited the organization. | `CT` | 50 |
| `exploited-loss` | Information has been exfiltrated and has been actively misused by the attacker. | `EL` | 100 |
| `none` | This information type was not compromised based on the investigation that was performed. This option should be used to affirmatively supply this information when necessary. | `N` | 0 |
| `suspected-loss` | It is suspected but not confirmed that the attacker may have gained access to this information. | `SL` | 25 |
| `unknown` | It is unknown if the attacker may have gained access to this information. | `U` | — |

## Impact Vector and Score

The vector uses the category short names `AV` (availability), `TR` (traceability), `IN` (integrity), and `CF` (confidentiality), followed by each category's value short name. Include all four metrics in this order; use `-` for a metric that was not provided.

For `AV`, use the Sopra Steria-based short name in the availability table; its weight is the value in that row. Use `NS` when availability criticality is not specified.

```text
SSG-STIX-IMPACT/2.1/AV:<value>/TR:<value>/IN:<value>/CF:<value>
```

The overall impact score is the highest numeric weight among the provided metrics. Unscored values (weight `—`) are excluded, not treated as zero. If all metrics are absent or unscored, the overall score is `N/A`; a score of `0` means at least one metric was assessed as no impact. This maximum-score method avoids adding the same incident impact across multiple categories.

Example:

```text
SSG-STIX-IMPACT/2.1/AV:LDNC/TR:PA/IN:PMS/CF:SL
```

Weights are `65`, `50`, `50`, and `25`, respectively, so the overall impact score is `65`.

*Source:* OASIS CTI Common Objects, *Incident Core Extension Version 2.1 for STIX Version 2.1*, draft dated 7 March 2025, enumerations 5.2, 5.4, and 5.9 and Appendix A.
