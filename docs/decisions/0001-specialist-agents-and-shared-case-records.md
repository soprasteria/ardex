# 0001: Specialist agents and shared case records

**Status:** proposed design; maintainer and security review required before
runtime implementation. The documentation structure is present, not a deployed
or approved operational system.

## Context

ARDEX needs nine specialized missions that can work concurrently on a customer
incident without losing evidence lineage, business context, uncertainty, or
control over live response. The user requested threat intelligence,
vulnerability management, detection, investigation, response, command and
control, risk evaluation, and victim profiling, then added defensive deception.

Separately authorized customer incidents must not become a single unrestricted
agent memory. Coordination must not merge planning, risk acceptance, approval,
and execution into one model's authority.

## Proposed decision

Define a documentation-first contract for each role under `agents/`. Use a
customer/case-scoped shared record model and durable bounded task protocol under
`collaboration/`. Keep real records and raw evidence in approved private systems
outside the repository, with permissions enforced by services rather than prompts.

Group private mission data by [attack campaign](../../collaboration/campaigns.md),
using a unique readable name plus stable ID, then mode/customer/case partitions.
Ask for the reference timezone at campaign creation: UTC first, confirmed
user-local IANA zone next, then another zone. Preserve original timestamps and
derived reference values under [the time contract](../../collaboration/contracts/time.md).
Campaign identity and time policy flow through records, tasks, and decisions
without merging customer evidence or authority.

Specialists own their typed outputs. One accountable case lead, selected by
subject, requests bounded contributions within authorized scope. Accepted
handovers are recorded in trusted workflow state. The coordinator arbitrates
priorities/capacity, builds a situation picture, assesses effectiveness, and
assembles decision packets. Risk evaluation remains independent. Authenticated
humans accept risk and approve exact proposals; independent policy and a constrained executor
enforce live action boundaries.

Use immutable revisions, provenance, explicit uncertainty, source-use
restrictions, exact dependency references, and invalidation of stale decisions.
Collect and compare observations after execution through independent validation.

Add [Attack Path DNA](../../collaboration/attack-path-dna.md) as a typed knowledge
record within these existing boundaries, not a tenth agent or global memory.
Threat intelligence consolidates investigation-qualified behavioral graphs;
detection owns target mappings and returns hunt evidence. Separate portable
semantics from concrete IOCs/infrastructure without losing source provenance.
This avoids both brittle indicator-only correlation and unsupported claims
that a generic sequence uniquely identifies an attacker on every platform.

Keep the shared [defense method](../../agents/DEFENSE_METHOD.md) self-contained.
Only invoke roles needed for a concrete defensive decision; a nine-role design
does not require nine calls per incident or the external training corpus.

## Alternatives

| Alternative | Reason not selected for this design |
| --- | --- |
| One unrestricted generalist agent | Weak separation of evidence, risk judgment, authority, and mission evaluation |
| Nine independent agents with private notes only | Inconsistent context, duplicated collection, and untraceable handoffs |
| One shared free-form conversation | Poor provenance, scope enforcement, retention, revision handling, and access minimization |
| Shared case records plus scoped tasks | Supports specialist work and accountable handoffs, but requires explicit service enforcement |
| Timestamp-only campaign names or overwritten local timestamps | Names can collide; timezone conversion loses source evidence and obscures ambiguous times |

## Consequences and limits

The same roles and shared contracts serve
[learning, training, and operation](../operating-modes.md), but their contexts
and authority are separate. Mode is authenticated and immutable per case/run:
documentation only, controlled adversarial lab sparring, or real business
defense against an unmanaged attacker. Cross-mode promotion requires a new
authorized context and reviewed derivatives, never reused credentials/approvals.

The design adds schema, access-control, workflow, and reconciliation complexity.
The shared knowledge/workflow services become critical dependencies requiring
availability, audit, tenant isolation, quotas, and recovery planning.

Specialization does not establish expertise or effectiveness. Roles require
bounded capability assessment, synthetic evaluation, independent outcome review,
and human escalation. A coordinator must not become an omniscient superuser or
approve its own conclusions.

Documentation alone provides none of these controls. No runtime language,
database, queue, model provider, agent framework, or deployment is chosen here.
Executable schemas and installed agents require the subsequent stack decision.

## Acceptance criteria

- All nine missions have explicit inputs, outputs, boundaries, and measures.
- Shared contracts distinguish evidence, claims, context, tasks, proposals,
  independent risk, decisions, execution, and validation.
- Customer/source restrictions survive every handoff and derived view.
- Campaign names are uniquely reserved, timezone selection is explicit, and all
  timestamp conversions preserve source values and unresolved ambiguity.
- Campaign association cannot bypass mode/customer separation; timezone display
  changes cannot change event instants or extend approval expiry.
- DNA portability preserves semantic predicates under IOC/platform changes;
  broken joins, benign alternatives, missing telemetry, and causal uncertainty
  remain visible. Revisions cannot silently change deployed rules or authority.
- Negative tests reject cross-tenant access, forged authors/approvals, stale
  decision dependencies, duplicate effects, and instructions embedded in data.
- Uncertainty and disagreements remain visible; no circular citation creates
  false corroboration and no missed observation becomes proof of eviction.
- Independent human/security review assesses the coordinator and control plane.
- Deception uses isolated synthetic apparent success, preserves decoy provenance,
  and cannot deploy or modify live assets without the response approval path.

Only the documentation criteria are addressed by this repository structure;
runtime acceptance and operational authorization remain future gates.

## Revision path

Revise or supersede this decision through maintainer/security review if evidence
shows a different decomposition or exchange model is needed. Preserve record
lineage and migration plans. Do not weaken existing customer, approval, or data
boundaries as an incidental refactor.
