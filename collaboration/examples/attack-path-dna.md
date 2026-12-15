# Synthetic Attack Path DNA portability

**Learning narrative only.** No attack, hunt, mapping, or test was executed.
Labels below are not valid runtime records. A real record needs the shared
envelope, campaign/time policy, authorization, and original evidence.

## Behavioral core

Hypothesis: an authorization change follows denied access, and a principal then
accesses the protected resource using the newly available right.
This is a candidate investigative path, not a unique ARTEX signature.

| Node | Required semantic observation |
| --- | --- |
| A | Principal P attempts to read protected resource R; authorization denies it |
| B | An authorization change granting P a relevant right over R is actually applied |
| C | P, or an evidence-linked delegated session, successfully reads R |

`A precedes B` and `B precedes C` are temporal requirements. The proposed
`B enables C` edge additionally needs before/after authorization evidence;
chronology alone leaves that causal claim inferred. The actor changing the
binding in B is a separate role until evidence establishes its relation to P.

Entity joins must establish the same P and R or a justified policy relationship.
The correlation window is selected and justified in each scoped hunt, not
presented as a known attacker cadence. Uncertain clocks cannot establish order.

## Separate target mappings

| Semantic observation | Host/file-service estate | Hosted business application |
| --- | --- | --- |
| A: denied read | Verified file-access denial tied to a principal/session and object | Verified application authorization denial tied to principal/session and resource |
| B: applied authorization change | Audited file authorization or group-membership change with effective-rights evidence | Audited resource-share or role-grant change with effective-rights evidence |
| C: successful read | Resource-access evidence showing the read, not merely authentication | Data-access evidence showing the read, not merely an HTTP success code |

These are proposed mappings, not claims that either environment emits the
necessary logs. Each needs versioned field/query translations, source health,
retention, entity joins, benign controls, and scoped evaluation.

No fixed IP, domain, file hash, account name, provider, operating system, or event
ID defines A/B/C. Changing such values while preserving the semantic facts
should not change the behavioral candidate. Platform-specific interpretation
still belongs in the mapping; removing it would not create a universal detector.

## Findings that must remain distinct

| Evidence | Required interpretation |
| --- | --- |
| A/B/C, valid joins, causal support, and evidence that the change was unauthorized | Supported suspicious flow; investigation still assesses actor and ARTEX attribution separately |
| A/B/C during independently verified authorized access provisioning | Same behavioral sequence, but a benign explanation is supported; not proof of an attacker |
| A and C, but authorization-change telemetry is absent | Partial observation with a coverage gap; B is unknown, not invented |
| A/B/C from unrelated principals/resources | No complete joined flow; proximity or shared IP does not repair the missing relationships |
| B was attempted but denied | Do not match the applied-change predicate or claim privilege expansion |
| Application returns a fabricated success in a decoy | Preserve deception provenance; not evidence of a real protected-resource read |

A hypothesis-driven hunt supplies evidence through its original observations,
not because it repeats the DNA's wording. Reusing the events that built the DNA
is not independent validation. Review false positives, contradictions, and
coverage before consolidating the next revision.

## Acceptance cases for future implementation

- Rotate IOCs, entity names, and concrete platform identifiers while preserving
  semantic facts: the same core remains usable through reviewed mappings.
- Break entity joins, required outcomes, or supported order: do not report a
  complete flow. Missing sources produce an explicit gap, not an eviction claim.
- Include legitimate provisioning and unrelated interleaved events; behavioral
  similarity alone must not become malicious attribution or automatic response.
- A new DNA revision does not rewrite historical hunts or silently deploy rules.
- Pattern abstraction does not bypass campaign/customer/mode or release controls.

These are future acceptance cases, not passed runtime tests.
