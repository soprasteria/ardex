# Attack Path DNA

ARDEX consolidates **Attack Path DNA** during a campaign: a versioned,
evidence-backed model of how suspected adversary activity progresses, branches,
repeats, and adapts. Its purpose is to support hunting when indicators of
compromise (IOCs), tools, hosting, and the defended technology change, and to
derive [Attack Kill Chain Antigens](defensive-antigens.md) that prevent those
paths. Investigation owns it; its revisions are stored as defined by the
[mission data model](../specs/ardex-data/definitions/mission-data.md).
The main framework objective is verified prevention, not a behavioral report alone.

This is a design for the existing agents, not a new agent, implemented matcher,
or established unique attacker fingerprint. A behavioral match is a lead:
it does not prove malicious intent, a common actor, ARTEX use, or autonomy.

## Separate behavior from its implementations

| Layer | Content | Owner/location |
| --- | --- | --- |
| Behavioral core | Objectives, semantic actions, entity roles, prerequisites, state changes, outcomes, and qualified relationships, common across all platforms and infrastructures | Investigation's `attack-path-dna` record |
| Embedded context | Exact pinned ATT&CK and CAPEC objects for each mapped node, with mitigations, detections, prerequisites, weaknesses and an explanation | `context/` folder of the same DNA revision, with a context lock |
| Observed instances | Actual events, identities/resources, IOCs, infrastructure, source times, evidence, and competing explanations | Existing `finding`, `sighting`, and evidence records |
| Hunt mapping | Translation of core predicates into a particular system's telemetry, fields, entity joins, queries, and coverage limits | Detection's versioned `hunt` record |
| Preventive mapping | Kill-chain links to break with D3FEND techniques, then platform controls and effect checks | Response's `kill-chain-antigen` and `security-kit` records, using specialist contributions |

The core must not require a particular IP, domain, hash, hostname, account name,
vendor, operating system, or hosting model. Preserve those observations in
source records instead of discarding them; optional IOC enrichment must not
become a hidden condition of the behavioral match.

Infrastructure independence means semantic portability, not ignoring real
prerequisites. Model capabilities such as identity delegation, authorization
changes, or protected-resource access, then establish whether each target has
them. A technique label or unordered list of tactics is not an attack flow.

Annotate each action node with independent [ATT&CK and CAPEC assessments](taxonomy-mapping.md),
including explicit unknowns and pinned definitions. These are versioned
annotations, not the behavioral identity, graph structure or target hunt mapping.
Unknown taxonomy does not remove a supported node; a catalog update cannot
silently rewrite its behavior. Link D3FEND annotations on proposed controls
without treating taxonomy relationships as proven interruption edges.

## Model an evidence-qualified graph

Use the [knowledge payload contract](contracts/knowledge.md) to describe:

- Actions and state transitions with abstract actor/resource roles, required
  capabilities, and distinct attempted, denied, successful, or unknown outcomes.
- Typed relationships: temporal precedence, enabling conditions, alternatives,
  and repetition. Mark required versus optional steps and explicit unknown gaps.
- Entity continuity and delegation constraints. Similar names or a shared IP
  cannot join unrelated sessions into one attacker path.
- Branch conditions, observed retries, and changes following defensive action.
  Keep observed adaptation separate from inferred strategy or decision authority.
- Supporting and contradicting evidence, benign explanations, confidence,
  recurrence scope, and the observations that would refute each claim.

Chronological proximity does not establish causation. An inferred enabling edge
remains inferred until evidence supports it. Preserve partial order and unknowns
rather than forcing parallel or incomplete events into one linear story.
One observed instance can seed a provisional model; it cannot establish a
universal invariant. Common procedures may be shared by many actors and admins.

All instance times follow the [time contract](contracts/time.md), preserving
original and campaign-reference values. Relative windows retain units and
uncertainty; matching cannot manufacture order from unresolved source times.

### Sequence, fan-out, and recurrence

State the analysis level: individual action instances, semantic behaviors, or
hypothesized phases. A sequence of phases can contain overlapping attempts of
one behavior across many targets. Preserve that fan-out, per-target outcomes,
retries, and overlapping windows rather than forcing either a fully sequential
or fully parallel interpretation. Taxonomy grouping is not evidence of phase
order, and simultaneous execution does not establish parallel reasoning.

Qualify recurrence by observation window, entity scope, source coverage, and
counting unit. Distinguish unique events, repeated attempts, distinct targets,
and complete path occurrences. Duplicate delivery of an event is not another
attempt; a genuine retry is not merely duplicate delivery. Missing telemetry
limits the count and cannot establish that a phase ended or never occurred.

Keep the defender's knowledge separate from an adversary's apparent outcome:
unknown to ARDEX is not failed for the adversary. A reported or decoy-generated
success is not an independently observed state change. Repetition after an
apparent success can support an adaptation hypothesis, but not prove attacker
belief, internal prompts, resource exhaustion, or human decision authority.
Record alternatives and the observations needed to distinguish them.

Compare cross-environment paths through their semantic predicates and approved
instance references, retaining platform differences and unknowns. Pin any known
framework/variant identity separately; similarity does not establish a shared
actor or version. A changed branch is a new observation to assess, not proof
that a framework learned or that a human intervened.

## Consolidation during the fight

1. Detection contributes scoped sightings; investigation reconstructs supported
   relationships and challenges causal or actor assumptions against evidence.
2. Investigation publishes an initial DNA revision, separating observations
   from hypotheses. Do not wait for a complete flow to start a bounded hunt.
3. Detection maps that exact revision to authorized target telemetry, using
   victim-profiler context and relevant exposure evidence where needed.
4. Hunts return matched predicates and relationships, missing observations,
   contradictions, benign cases, and coverage limits, not just a similarity score.
5. Investigation consolidates the feedback, and threat intelligence's
   intelligence on variants, into a new immutable revision. Retain earlier
   versions, evidence lineage, dissent, and reasons for changes. Investigation
   reassesses changed conclusions, detection reviews affected hunts, and
   threat intelligence updates the STIX graph.

Trigger reassessment on new findings, observed variations after response,
refuting evidence, or changed telemetry. Revalidate mappings when predicates or
dependencies change; do not silently rewrite deployed rules. Their deployment
still follows response/policy/approval gates. No automatic retraining or
attacker-controlled content can redefine the model's authority.

The coordinator tracks DNA revision, supported paths, per-system hunting
readiness, and unresolved gaps. It does not certify actor identity or grant
broader collection merely because a pattern appears portable.

Response uses supported prerequisites and transitions to design kill-chain
antigens and the security kits that implement them,
with vulnerability management checking applicability and independent validators
testing path interruption. An optional behavior, inferred edge, or lost
observable cannot silently become a proven preventive choke point. Deployment
results and observed adaptations feed back into reviewed DNA revisions.

## Hunt on a different IT system

For each authorized target, detection records the semantic mapping, required
sources, entity-resolution evidence, outcome semantics, time bounds, retention,
cost limits, query/mapping revision, and independently reviewed benign cases.
Use existing readiness states: `not-applicable`, `uncovered`, `untested`,
`verified-within-scope`, or `unknown`, with reasons and evidence.

Evaluate behavior-preserving changes to IOCs, names, tools, and infrastructure
against the same core. Also evaluate superficially similar benign or unrelated
flows that should not become malicious findings. A missing required source or
unproven entity join is a gap, not an absent attacker or a successful match.
Use held-out observations/scenarios for independent evaluation; replaying the
events that built the model does not establish generalization.

"Any IT system" is a portability goal. Systems without the necessary capability
or observable evidence must be marked explicitly; universal coverage cannot be
promised. Matching does not authorize containment, active probing, or access
outside the customer's existing scope.

## Campaign scope and safe reuse

Store DNA in the existing campaign/mode/customer/case knowledge area, with the
shared envelope and source controls. A campaign can have several provisional
flows; do not merge unrelated actors or divergent paths to create one neat DNA.
Its campaign view is a permission-filtered projection, not a new evidence source.

An abstract pattern can still disclose confidential behavior or business context.
Reuse across customers or modes requires an approved derivative, destination
binding, and retained provenance/limitations. Reuse across cases/campaigns also
requires explicit access and provenance-preserving import. No unrestricted
global DNA memory or shared raw evidence is introduced.

Learning produces written models only. Training evaluates bounded scenarios;
operation consolidates real authorized evidence against an unmanaged adversary.
Training results and defender-authored deception content cannot establish
operational attacker behavior. Genuine decoy interactions keep their provenance.

Use the [blank template](templates/attack-path-dna.md) and
[synthetic portability example](examples/attack-path-dna.md).
