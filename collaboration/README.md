# Shared collaboration design

This directory defines **how the nine agents collaborate on data**, not a
location for operational data. It contains contracts, blank templates, and
synthetic examples only. The [offline core](../docs/offline-core.md) exercises a
limited synthetic record profile and local persistence; private collaboration,
brokers and access-control services remain unimplemented.

| Area | Purpose |
| --- | --- |
| [Contracts](contracts/README.md) | Shared envelope, record types, authorship, and evidence requirements |
| [Protocol](protocol.md) | Mission assignment, handoffs, disputes, approvals, and feedback |
| [Coordination modes](../docs/collaboration-modes.md) | Standalone default, explicit shared storage, concurrent instances and retained local continuity |
| [Campaigns](campaigns.md) | Unique readable names, stable identity, and required timezone selection |
| [Attack Path DNA](attack-path-dna.md) | Evidence-backed behavioral graphs and portable hunting independent of fixed IOCs |
| [Taxonomy mappings](taxonomy-mapping.md) | Continuous independent ATT&CK/CAPEC activity and D3FEND action annotations, with explicit unknowns |
| [Defensive antigens](defensive-antigens.md) | Main objective: DNA-derived preventive controls, approved inoculation, and verified effects |
| [Defensive factory](../docs/defensive-factory.md) | On-demand ARDEX capacity for preparation, development, independent validation and gated defense deployment |
| [Factory planning section](../docs/templates/defensive-factory.md) | Blank capacity, scope, budget, artifact-lineage and retirement checklist within existing records |
| [Antigen confidence](antigen-confidence.md) | Continuous scoped success reporting, evidence levels, freshness, and downgrade handling |
| [Privilege assessment](privilege-assessment.md) | Continuous adversary-versus-ARDEX native privileges, scoped capabilities, authority and gaps |
| [Interaction levels](../docs/interaction-levels.md) | Five cumulative target-scoped action ceilings, separate from privilege and mode |
| [TLP/PAP controls](../docs/tlp-pap.md) | Source-bound disclosure and permitted-use restrictions across records, actions and exports |
| [Interaction-policy template](../docs/templates/interaction-policy.md) | Blank request for independent authorization, restrictions and level-change handling |
| [Live situation screens](../docs/live-situation-tracking.md) | Read-only projections of activity, profiles, DNA, countermeasures, inoculation and confidence |
| [Impact assessment](../docs/impact-assessment.md) | Evidence-linked AV/TR/IN/CF scales, deterministic local scoring and unknowns |
| [STIX output profile](../docs/stix-interoperability.md) | STIX 2.1/common-object mappings, pinned definitions and release validation |
| [Storage](storage.md) | Campaign-first storage with separate mode/customer/case partitions |
| [Time contract](contracts/time.md) | Original source timestamps and campaign-reference values without silent guessing |
| [Campaign template](templates/campaign.md) | Blank campaign registration and reference-time confirmation |
| [DNA template](templates/attack-path-dna.md) | Blank behavioral model, evidence, matching requirements, and revision feedback |
| [Taxonomy template](templates/taxonomy-mapping.md) | Blank mapping section with pinned source, rationale, confidence, unknown reasons and deadlines |
| [Antigen template](templates/defensive-antigen.md) | Blank control package, platform mappings, rollout limits, and effect criteria |
| [Confidence template](templates/antigen-confidence.md) | Blank independent success assessment and bounded reporting policy |
| [Impact template](templates/impact-assessment.md) | Blank impact section within a risk assessment, with scope, evidence and scoring provenance |
| [Privilege template](templates/privilege-assessment.md) | Blank situation-report section comparing privileges and authorized defensive capability |
| [Record template](templates/record.md) | Blank envelope and specialist-payload checklist |
| [Mission template](templates/mission-task.md) | Bounded agent task and completion criteria |
| [Decision packet](templates/decision-packet.md) | Linked proposal, risk, business context, approval, and verification |
| [Deception plan](templates/deception-plan.md) | Isolated apparent-success design, containment gates, and assessment |
| [Synthetic incident](examples/synthetic-incident.md) | End-to-end collaboration without real data or execution |
| [Timezone examples](examples/campaign-time.md) | Multi-zone correlation, daylight-saving ambiguity, and policy revisions |
| [DNA example](examples/attack-path-dna.md) | One behavioral flow mapped to different systems, with gaps and benign alternatives |
| [Taxonomy examples](examples/taxonomy-mapping.md) | Independent mappings, ambiguous behavior, source versions, stale states and non-authority |
| [Antigen example](examples/defensive-antigen.md) | DNA-to-control mapping and future prevention/service-preservation checks |
| [Factory example](examples/defensive-factory.md) | Synthetic target defense capacity, bounded reservations, unknown creation and separate target release |
| [Live situation example](examples/live-situation.md) | Synthetic screen states, independent outcomes, feed gaps and freshness |
| [Impact example](examples/impact-assessment.md) | Synthetic calculations and STIX mapping/blocker expectations |
| [Privilege example](examples/privilege-assessment.md) | Scoped privilege comparisons, independent response planes, revocation and stale evidence |
| [Interaction example](examples/interaction-levels.md) | Cumulative level gates, per-target limits, reversible actions and constrained full engagement |
| [TLP/PAP examples](examples/tlp-pap.md) | Independent sharing/use gates, contextual audiences, inheritance, unknowns and STIX restrictions |
| [Coordination examples](examples/collaboration-modes.md) | Concurrent writes, mid-campaign switches, partitions, rejoin and bounded local recovery |

## Shared knowledge, not a shared unrestricted prompt

The design supports specialist collaboration within a standalone ARDEX instance;
it does not require multiple running ARDEX instances. Collaborative coordination
adds explicit shared storage and authenticated peers while retaining each
instance's authorized local working set. Neither topology changes mission scope.

Every case/run and shared record is bound to
[`learning`, `training`, or `operation`](../docs/operating-modes.md).
Mode limits authority and evidence interpretation: documents are not executions,
controlled sparring is not real conflict, and a managed exercise participant
must not be confused with the unmanaged operational adversary.

Agents publish evidence-backed records into a campaign/mode/customer/case store.
They read only the records and source material permitted for their mission.
They exchange tasks and references through a separate durable workflow channel.
Chat is not the source of truth, an approval mechanism, or an evidence store.

The shared situation picture links:

- Defended assets, services, business dependencies, owners, and existing controls.
- Observed events, sightings, timelines, affected entities, and attack paths.
- Adversary hypotheses, human/automation assessments, and targeted weaknesses.
- Attack Path DNA revisions, observed instances, scoped hunt mappings, and
  evidence-qualified matches/contradictions without fixed-IOC dependency.
- Separate ATT&CK/CAPEC annotations for attacker units and D3FEND annotations
  for defensive actions, with pinned definitions, rationale, unknowns and history.
- DNA-derived antigens, platform applicability, exact deployment proposals,
  observed path interruption, retained legitimate functions, and residual exposure.
- Coverage gaps, mission readiness, tasks, and agent/control effectiveness.
- Adversary and ARDEX privilege evidence, scoped relative access, separate
  execution authority, source trust, freshness and owned defensive-capability gaps.
- Deception plans, decoy provenance, genuine interaction evidence, and bounded
  diversion assessments, distinct from fabricated success cues.
- Response options, independent risk advice, human decisions, actual effects,
  validation, and residual risk.

Keep original evidence, derived claims, proposed actions, and authoritative
decisions distinct. Every material claim points to provenance; every action
points to an exact approved proposal; every reported success points to observed
results and independent validation.

## Two different locations

**In Git:** role contracts, design documentation, blank templates, synthetic
fixtures, and explicitly release-approved sanitized findings.

**Outside Git:** all actual customer context, source intelligence with sharing
restrictions, incident records, task payloads, retrieval indexes, approvals,
credentials, evidence, and execution/audit data in approved private systems.

Do not create a customer workspace beneath this directory or commit a filled
template from an actual incident. Ignoring a folder does not make it an approved
private store. The [data-handling rules](../docs/data-handling.md) apply to derived
records, metadata, queues, and model context as well as raw evidence.
