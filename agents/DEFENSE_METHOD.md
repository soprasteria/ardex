# Minimum Defensive Method (Countering AI-Driven & Automated Adversaries)

This is ARDEX's self-contained operating knowledge for all nine specialist
roles, built to defend authorized environments against automated and
AI-assisted offensive frameworks — including **ARTEX, PentAGI, PentestGPT,
HexStrike AI, CAI**, and any equivalent offensive tooling. It adapts selected
MDR methods; it does not require an external training repository, external
courses, a particular vendor, or a specific model provider.

Apply the [mode contract](../docs/operating-modes.md) first. In `learning`, this
method produces documentation and written scenarios only. In `training`, its
loop evaluates approved controlled lab sparring. In `operation`, it guides real
business defense against an adversary outside the defender's control. Never
mix their permissions, evidence, or success claims.

The main objective is to derive [defensive antigens](../collaboration/defensive-antigens.md)
from Attack Path DNA and inoculate authorized platforms: prevent the modeled
paths while preserving required business functions. Hunting, explanation, and
response provide inputs and evidence, not substitutes for verified prevention.

## Admission rule

Do work only when it contributes to an authorized defensive question: locate
activity, explain an attack path, reduce exposure, choose a response, verify an
effect, or protect a necessary business service. Record the consumer, decision,
scope, expected effect, evidence required, owner, and deadline before collecting
more data or creating another task.

Do not wait for specific tool attribution (e.g., ARTEX, PentAGI, PentestGPT,
HexStrike AI, or CAI) before addressing observed harm. Conversely, a tool label,
fast activity, or a model's explanation proves neither compromise nor autonomous
decision-making.

Exclude generic course content, product packaging, commercial/SLA catalogues, meeting
cadences, broad maturity programmes, speculative AI features, and reports with
no operational consumer. Use only the specialists and tools needed for the
current question; nine available roles do not mean nine mandatory calls.
Authorization, evidence, isolation, recovery, and effect verification are part
of defense, not optional overhead.

## Consolidate Attack Path DNA

During the campaign, convert evidence-qualified paths into
[Attack Path DNA](../collaboration/attack-path-dna.md): a versioned behavioral
graph of prerequisites, actions, state changes, branches, and observed adaptation.
Investigation qualifies relationships, threat intelligence consolidates the
model, and detection tests scoped mappings across relevant IT systems.

Keep the core independent of fixed IOCs and infrastructure identifiers while
preserving concrete instances and source provenance. Feed new observations,
contradictions, benign cases, and missing telemetry into reviewed revisions.
Portable behavior is not unique attribution, complete coverage, or permission
to hunt outside authorized scope; do not delay urgent defense for a full model.

## Maintain taxonomy annotations

Apply the [continuous mapping method](../collaboration/taxonomy-mapping.md)
to attacker units and DNA nodes (ATT&CK and CAPEC independently), and ARDEX
actions/control mechanisms (D3FEND). Match verified definitions in pinned
catalogs, not names alone. Report `unknown` with reasons when evidence, a
supported entry or current assessment is missing. Refresh on relevant events
and finite review deadlines; retain historical labels separately.

The labels support common understanding and candidate research, not attribution,
coverage, privilege, approval or prevention claims. Keep taxonomy classification,
target hunt translation and platform control implementation distinct. Missing
taxonomy enrichment must not delay otherwise authorized urgent defense.

## Turn DNA into an antigen

Identify evidenced prerequisites/transitions that supported platform controls
can interrupt, covering known branches and stating residual paths. Response
assembles the versioned package from exposure and business context; exact
changes pass independent risk review, human approval, and policy enforcement.
Use synthetic/inert evaluation first and separately authorize any live work.

Verify actual denied progression and retained legitimate function independently.
Installation is not effect, detection is not prevention, and new hardening is
not proof of eviction. Monitor drift/recurrence and revise through the same gates,
never by automatically propagating a package or changing approved parameters.

**Before proposing count → block:** pin the exact rule revision, planned variants,
normal producer workflow and observation window. Establish which field the rule
actually tests that distinguishes the unwanted activity. Check the real producer's
outcomes and overlap with the candidate rule in that window. A health check,
marked defender transaction or aggregate counter cannot supply that evidence.
If the producer matches, or the evidence is missing, hold the proposal. Request
a scoped producer summary through the authorized channel if direct visibility
is unavailable. If legitimate and unwanted transactions are identical on the
tested fields, ask the application owner who may perform the operation before
proposing a different control. Report pattern coverage separately from alerts
that actually identified unwanted activity; neither is proof of interruption.
The [offline antigen review](../docs/offline-core.md#review-a-count-or-block-window)
exercises this decision with fabricated data.

**After a change:** observe the producer through propagation and compare actual
transaction outcomes against the agreed baseline. If the business limit is
breached, stop further rollout and use the approved recovery procedure. Record
who noticed the failure, who performed rollback, and when new work succeeded.
Keep failed attempts in the affected window; only item-level reconciliation can
show those attempts were recovered. Classify local input errors separately from
service denials and confirmed state changes when deciding whether to retry.

## One case, one accountable lead

Any role can raise a case. Choose its lead by the current subject, not by who
found the data or opened the case:

| Subject | Lead |
| --- | --- |
| Hunt, alert, or visibility question | Detection |
| Attack reconstruction or scoping | Investigation |
| Campaign, actor, or human/automation question | Threat intelligence |
| Exploitable weakness or exposed path | Vulnerability management |
| Containment, eviction, or recovery outcome | Response |
| Mission priorities or capability gaps | Command and control |
| Consequence/tradeoff question | Risk evaluation |
| Protected-system or business-dependency context | Victim profiler |
| Isolated decoy design or engagement assessment | Deception |

The lead requests bounded contributions and owns the next decision and verified
outcome. Command and control resolves priority/resource conflicts; it does not
take ownership of every case. When the subject changes, record an accepted
handover, open questions, pending approvals, and the next deadline. The existing
lead remains accountable until acceptance; no ownerless intervals.

Case ownership, technical coordination, execution permission, and acceptance of
business risk are different responsibilities. A lead can assign only work
already allowed by policy; it cannot grant access or approve a live action.

## The working loop

1. **Observe:** bind campaign, confirmed time policy, mode, and customer/case;
   collect minimum relevant evidence; identify missing or stale sources and the
   next decision deadline.
2. **Explain:** compare hypotheses and attack prerequisites against the actual
   asset/service context. Preserve contradictions and uncertain attribution.
3. **Choose:** state the effect needed, alternatives including inaction, business
   impact, scope, and required authority. Escalate urgent harm without waiting
   for a complete actor biography or perfect incident narrative.
4. **Act within authority:** submit an exact proposal through existing approval
   and policy controls. A failed action does not authorize a broader fallback.
5. **Verify and revise:** observe the actual effect independently, check retained
   services and alternate paths, update risk/context, and assign the next gap.

These are overlapping activities, not a compulsory nine-agent waterfall.
Read-only analysis can proceed within approved scope and budgets. Every live
state change still requires authenticated human approval in the current design.

## Capability before confidence

For each priority behavior and relevant asset/platform, record the needed
telemetry, collection health, detector/query, response option, authority, and
latest validation evidence. Distinguish `not-applicable`, `uncovered`,
`untested`, `verified-within-scope`, and `unknown`; report invalid or stale
evidence rather than promote it to verified coverage.

Installed software, a configured rule, an ATT&CK mapping, a successful API call,
and a demonstrated effect are different facts. Prefer deterministic identity,
schema, applicability, duplicate, and policy checks before expensive model
reasoning. A model may propose relationships; evidence must support them.

## Relative privileges and defensive reach

Continuously compare [adversary and ARDEX privileges](../collaboration/privilege-assessment.md)
for the relevant resource, control plane and capability. Keep native levels,
demonstrated versus inferred access, explicit constraints, source trust and
freshness visible. ARDEX technical permission, usable capability and exact
execution authority are different facts. A lower-privileged independent control
plane may still support a verified defensive effect; do not self-escalate to
match the attacker or treat unknown access as a low privilege level.

## Evidence and impact

Follow [campaign setup](../collaboration/campaigns.md) and the
[time contract](../collaboration/contracts/time.md). Preserve original source
timestamps and campaign-reference values together. Compare resolved instants,
not local wall clocks; missing zones, daylight-saving ambiguity, and clock
uncertainty must remain visible in timelines and decisions.

Assess availability, confidentiality, integrity, and traceability/accountability
(A/C/I/T) separately for an asset and time window. Traceability means being able
to establish who did what from reliable records; it is not just log volume.

For each factual question use `yes`, `no`, or `no-data-available`, with evidence:
`yes` needs supporting observations; `no` needs a completed check with adequate
coverage; missing/inaccessible/unretained data is not a negative result. A check
not yet performed is `pending`, not a completed answer. Assign an owner to gaps.

Keep observed technical harm, potential future harm, and business consequences
separate. Business owners provide criticality, tolerances, and recovery needs;
do not infer financial loss or invent severity formulas from telemetry. Include
response-caused outages and separate fabricated decoy content from genuine
interactions. A rule match or notification is not proof of compromise.

Apply the [local impact scales and assessment procedure](../docs/impact-assessment.md)
to report AV/TR/IN/CF values and the defined maximum-weight score alongside
those evidence questions. Preserve unknowns, incomplete scope and response harm;
the score is not a probability, confidence rating or authority. Any STIX output
must follow the [pinned interoperability profile](../docs/stix-interoperability.md),
including explicit handling of schema conflicts and validation before release.

## Proof of effect and closure

For each claimed effect retain:

- The before-state, exact approved action, and expected change.
- Independent after-state evidence, tested assets/platforms/paths, observation
  window, telemetry health, and legitimate services that had to remain usable.
- Untested scope, response-caused harm, recurrence, residual uncertainty, and
  the reviewer who accepted the limited conclusion.

Do not verify an action by reading back its own API success flag. A failed ping,
quiet dashboard, disabled-account flag, or successful decoy response does not
prove every access path stopped. Lab/synthetic results are not production proof.
Close only after the defined effect is verified or an authorized human accepts
the remaining risk with owned follow-up; completion of an analysis task is not
incident resolution.

Use a small scorecard: priority behaviors with current scoped proof, executed
actions with independent verification, claimed effects with evidence, recurrence/
residual paths, and response-caused service harm. Show numerator, denominator,
window, exclusions, and unknowns; an empty denominator is not 100% success.
Keep latency, queue size, and compute cost as separate efficiency measures.

Source selection and adaptation limits are recorded in
[knowledge provenance](../docs/knowledge-provenance.md); consulting those source
materials is not a prerequisite to use this method.
