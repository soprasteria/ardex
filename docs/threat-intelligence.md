# Threat intelligence and provenance

## Reviewed source

| Field | Value |
| --- | --- |
| Publisher | US Cybersecurity and Infrastructure Security Agency (CISA) |
| Title | Defending Against Malicious Use of Agentic Offensive Frameworks |
| Published | November 30, 2026 |
| Accessed for this baseline | December 4, 2026 |
| Source | https://www.cisa.gov/news-events/alerts/2026/11/30/defending-against-malicious-use-agentic-offensive-frameworks |
| Verification boundary | Advisory page retrieved and read; underlying incidents and linked reports not independently verified |

The advisory describes malicious use of LLM-driven offensive frameworks,
including ARTEX. It emphasizes that automation increases intrusion speed and
scale rather than replacing familiar techniques or vulnerabilities.

The user's report of simultaneous customer incidents is an operational input,
not independently verified incident attribution. This repository contains no
customer evidence and makes no claim about the origin of those incidents.

## Defensive priorities derived from the advisory

| Advisory recommendation | ARDEX research or design priority |
| --- | --- |
| Reduce internet exposure and prioritize patching | Correlate authorized asset context with exposure and remediation evidence |
| Phishing-resistant MFA and least privilege | Investigate identity anomalies and overprivileged service identities |
| Segment networks | Assess containment boundaries and lateral activity from approved telemetry |
| Centralize and protect logs | Preserve provenance and maintain separately protected audit/evidence systems |
| Detect bursts, disabled security tools, and abnormal egress | Evaluate time-correlated synthetic detections with benign automation controls |
| Rehearse incident response and identify owners | Use scoped approvals, tested playbooks, and named customer incident commanders |
| Practice forensic collection | Define customer-authorized, minimum-necessary preservation procedures |

Burst activity, unusual egress, or disabled tooling is not unique to ARTEX.
Document alternative explanations such as approved scanning, deployment
automation, and administrative maintenance. Do not equate a behavioral match
with tool attribution.

## Open intelligence questions

- Which primary source establishes ARTEX's canonical publisher and artifact
  distribution? No canonical repository or package has been established here.
- Which versions and immutable digests are relevant to the authorized incidents?
- What license, access restrictions, dependencies, and external model services
  apply to each artifact?
- Which incident observables are directly evidenced, inferred, or merely
  reported, and with what confidence?
- Can synthetic telemetry answer the defensive question without acquiring an
  offensive artifact?

The advisory links other reports. Their contents, download sources, indicators,
and release claims have not been validated as part of this preparation.
Do not turn those links into automated acquisition jobs.

## Research records

Direct offensive-tool source/runtime research (for ARTEX, PentAGI, PentestGPT,
HexStrike AI, CAI, or equivalents) is not an ARDEX activity. Under
[strict separation](adversarial-separation.md), unresolved artifact/version
questions belong to an independent supervisor outside ARDEX. ARDEX uses permitted
target observations; it cannot inspect an adversary-tool checkout or receive attacker-
private state to resolve attribution or improve a training result.

Use [the research record template](templates/research-record.md) for every
evaluated version or sample. Separate public-source claims, direct observations,
analyst hypotheses, and unresolved questions. Record confidence and contradictory
evidence, not just confirming observations.

Keep the authoritative registry in the approved private system if it includes
customer association, artifact custody, or operational details. A public summary
requires data-owner release review. Use opaque references instead of private URLs
or customer identifiers in sanitized repository discussions.

Public references can change. For work requiring evidentiary reproducibility,
preserve a dated source record and digest in the approved evidence system,
subject to applicable rights. No source snapshot has been committed here.
