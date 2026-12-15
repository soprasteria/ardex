# Collaboration contracts

**Contract revision: 0.14, mostly proposed design.** These language-neutral
contracts are not enforced permissions. The [offline core](../../docs/offline-core.md)
validates only a narrow synthetic `evidence-manifest`/`finding` profile; the
complete schemas, authenticated bindings and migrations remain unimplemented.

- [Envelope](envelope.md): shared identity, scope, provenance, versioning, and
  handling rules for every record.
- [Time](time.md): original source values, normalized instants, campaign-reference
  representations, conversion provenance, and unresolved-time handling.
- [Knowledge](knowledge.md): context, intelligence, telemetry interpretation,
  vulnerability/exposure, and evidence-backed findings.
- [Operations](operations.md): tasks, risk, proposals, coordination, evaluation,
  decisions, execution, and validation.

## Ownership and authority

| Record type | Primary author | Important consumers |
| --- | --- | --- |
| `evidence-manifest` | Trusted collection/evidence service | Only authorized specialists |
| `subject-context` | Victim profiler | All roles as permitted by task |
| `adversary-profile` | Threat intelligence | Detection, investigation, vulnerability management, response, risk |
| `attack-path-dna` | Investigation, using its evidence, detection feedback and threat-intelligence variants | Detection, threat intelligence, vulnerability management, response, coordinator |
| `exposure-assessment` | Vulnerability management | Detection, investigation, response, risk, coordinator |
| `sighting` | Detection | Investigation, threat intelligence, response, coordinator |
| `hunt` | Detection | Investigation, threat intelligence, coordinator |
| `finding` | Investigation | All roles as permitted by task |
| `mission-task` | Authorized case lead or coordinator assigns; assignee reports through task events | Assigned roles, case lead, and coordinator |
| `action-proposal` | Response | Risk, victim profiler, coordinator, policy and human approver |
| `kill-chain-antigen` | Response, using DNA, D3FEND and business context | Vulnerability management, detection, investigation, risk, victim profiler, coordinator |
| `security-kit`, `posture-item` | Response, using antigens, applicability evidence and victim profile | Detection, investigation, vulnerability management, risk, victim profiler, coordinator |
| `antigen-confidence` | Risk evaluation, using independent validation and current target evidence | Response, coordinator, validators, policy and human approver |
| `risk-assessment` | Risk evaluation | Response, coordinator, human approver |
| `decision-packet` | Command and control | Independent policy and human approver |
| `situation-report` | Command and control | Authorized specialists and human incident commander |
| `agent-assessment` | Command and control | Assessed role and independent human/security reviewer |
| `deception-plan` | Deception | Response, risk, victim profiler, detection, coordinator |
| `deception-assessment` | Deception | Investigation, detection, threat intelligence, risk, coordinator |
| `validation-result` | Assigned detection, investigation, or vulnerability specialist | Response, risk, coordinator |
| `decision-record` | Authenticated human approval service | Policy, executor, response, coordinator |
| `execution-result` | Separate constrained executor | Validation roles, response, investigation, coordinator |

Consumer names describe intended use, **not blanket read permission**. A service
must enforce campaign/mode/customer/case, source license, classification, task purpose,
capability, and retention restrictions for each read and write. A primary author
cannot edit another role's record; it can publish linked evidence or a challenge.
Decision and execution records cannot be authored or impersonated by an agent.

The coordinator does not own the underlying evidence, risk opinion, or approval.
The human incident commander remains accountable for accepted operational risk.

[Decision 0015](../../docs/decisions/0015-continuous-stix-graph-and-role-data-products.md)
proposes, on top of revision 0.14 and without changing the envelope, that
investigation owns `attack-path-dna` and that `defensive-antigen` is split into
`kill-chain-antigen`, `security-kit` and `posture-item`. Role data storage
follows the [mission data model](../../specs/ardex-data/definitions/mission-data.md).

[Decision 0016](../../docs/decisions/0016-mdr-aligned-agent-objectives-and-exchange.md)
adds, without changing the envelope, storage records for requests, responses,
feedback and read cursors between roles, and a catalog of role objectives,
standing tasks and exchanges
([agent exchange](../../specs/ardex-data/definitions/agent-exchange.md)). A request
asks; it does not assign work or replace the coordinator's `mission-task`.
An accepted `handover` response records the new lead's acceptance; ownership
transfer still needs the authenticated acceptance of the protocol.

Revision 0.14 adds [standalone/collaborative bindings](../../docs/collaboration-modes.md):
`producer_instance_id` and `coordination_context_ref`, instance-bound task
ownership and fencing references, durable local continuity and synchronization/
conflict reporting. Coordination may change mid-campaign without changing
mission mode, origin or authority. Preserve immutable records and authenticate
current access before replication; earlier records require reviewed origin
bindings, never fabricated instance identities or revived approvals.
It retains revision 0.13's [TLP/PAP handling bindings](../../docs/tlp-pap.md):
`handling_policy_ref`, structured `handling.tlp` and `handling.pap` descriptors,
source/effective restrictions and explicit unknown/conflicting states. Carry
these through derived records, action decisions and exports; disclosure and use
checks remain separate from classification, mode, L1-L5 and human approval.
Earlier records require reviewed handling bindings, not invented default labels.
It retains revision 0.12's [defensive factory bindings](../../docs/defensive-factory.md)
within existing missions, proposals, antigen artifacts and situation reports:
justified capacity, exact creation scope, resource/spend limits, reservations,
immutable build/check lineage, separate target releases and safe retirement.
It adds no factory agent, blanket approval or implemented provisioning service.
It retains revision 0.11's [continuous taxonomy mapping sections](../taxonomy-mapping.md)
in applicable existing payloads and situation projections: independent ATT&CK/
CAPEC activity and D3FEND defensive-action annotations, pinned source provenance,
explicit unknowns, evidence/rationale, bounded freshness and immutable history.
No taxonomy label supplies evidence of effect, attribution or action authority.
It retains revision 0.10's shared `interaction_policy_ref` and
[five interaction ceilings](../../docs/interaction-levels.md), with target/action
classification bindings, level-change invalidation and separate recovery authority.
It retains revision 0.9's [continuous privilege comparisons](../privilege-assessment.md)
within existing situation reports, with scoped privilege evidence, source trust,
freshness, capability gaps and separate technical/authorization bindings in
context, findings, readiness and action/decision records.
It retains revision 0.8's evidence-linked local impact assessment fields in
`risk-assessment`, impact/live-view reporting requirements to `situation-report`,
and a separate [STIX output profile](../../docs/stix-interoperability.md).
No new specialist record type or authority is introduced.
It retains revision 0.7's independent `antigen-confidence` records and continuous
reporting/freshness requirements, revision 0.6's antigen bindings,
0.5's DNA/mapping references, 0.4's campaign/lossless time contracts, and
0.3's immutable mode separation.
No full-catalog runtime schemas or operational stored-data migrations are implemented.
