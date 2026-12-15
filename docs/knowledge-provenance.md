# Local defensive knowledge provenance

ARDEX contains an original operational synthesis, not a copy or distribution of
its reviewed sources. Its required guidance is local:
[defense method](../agents/DEFENSE_METHOD.md), [role contracts](../agents/README.md),
and [collaboration](../collaboration/README.md).

## Training-reference review boundary

Source: the user-designated `mdr-trainings` working tree, clean at revision
`45db0b630f86664c6afa2c7dfffa14ef7f55ec13`; reviewed December 4, 2026.
Only the following selected text ranges were used. File identifiers are audit
metadata, not checkout paths to resolve or required external links.

| Source identifier and lines reviewed | Retained method |
| --- | --- |
| `framework/03_cyber_mission_definition.md`, 1-180 | Threat, business consequence, and actual capability define the defensive target |
| `framework/14_product_leadership_model.md`, 1-200; `framework/11_case_lifecycle.md`, 1-165 | Shared case, subject-based lead, explicit handover, separate authority |
| `framework/20_incident_impact_evaluation.md`, 1-180 | Evidence-qualified A/C/I/T questions; missing data is not a negative finding |
| `framework/16_effectiveness_measurement_method.md`, 1-150; `framework/15_key_value_indicators.md`, 492-590 | Intended versus observed effects, independent proof, efficiency kept separate |
| `products/detection/12_run_target_operating_model.md`, 1-390 | Urgent signals plus retained hunting observations; context-driven reanalysis |
| `products/threat-intelligence/02_threat_landscape_production.md`, 1-160 | Consumer-led intelligence questions, relevance, actionable feedback |
| `products/vulnerability-management/04_ai_driven_vulnerability_management.md`, 1-315 | Applicability before enrichment, deterministic checks, path reduction and functional retesting |
| `products/investigation/README.md`, 1-140 | Decision narrative, attack chain, and reproducible artifacts |
| `products/response/03_response_postures.md`, 1-175; `products/response/04_operational_framework.md`, 1-180 | Time-bounded posture, orchestration/action/verification, consequence-aware response |
| `framework/11_case_lifecycle.md`, 239-280 | Contribution and outcome record; feedback loops between roles; named trigger and provisional lead for multi-role needs ([0016](decisions/0016-mdr-aligned-agent-objectives-and-exchange.md)) |
| `framework/08_threat_intelligence_process.md`, 19-37, 98-186, 237-255 | Requirement-first questions with decision consumer and unwatched scope; hunt request and return contract; no-hit with visibility limits; absent feedback is an integration gap |
| `framework/10_investigation_process.md`, 54-113, 164-238 | Competing hypotheses, decision-ready synthesis, stop when sufficient; investigation feedback to detection, intelligence, vulnerability management and response |
| `products/detection/README.md`, 9-54; `products/detection/02_use_case_authoring.md`, 9-36; `products/detection/05_testing_and_quality.md`, 10-27, 128-155 | Use case as rule, workflow, response link and test plan; target, implemented and demonstrated coverage; collaboration without ownership transfer; installation is not effect |
| `products/response/04_operational_framework.md`, 181-297 | Standardise, industrialise, then validate technical, functional and defensive effect; escalation paths |
| `products/threat-intelligence/04_ioc_management.md`, 164-206 | Handling travels with data; false-positive indicator return path with retained history |
| `products/command-and-control/01_role_overview.md`, 11-33, 69-93 | Coordinator measures and arbitrates; not the universal owner |
| `framework/16_effectiveness_measurement_method.md`, 322-349; `framework/15_key_value_indicators.md`, 430-440, 486-530; `framework/18_mdr_effectiveness_kvi_catalogue.md`, 267-280, 756-762, 913-925, 1276-1286, 1641-1647 | Measures read in pairs; indicator names only (actionability, missed detection, hunting effect yield, root-cause evidence, verified response effect), no formulas or targets |

The source README, knowledge index, and contribution guidance were inspected for
navigation and handling restrictions. Linked original corpora, recordings,
slides, source code, external services, and remaining text were not audited.

## Cleared design discussion

Three user-supplied WebVTT files were compared byte-for-byte and contain the
same discussion. They are one source, not independent corroboration. The user
cleared the discussion for this AI session and non-identifying specification
requirements; no transcript, participant identity, source path, or incident
detail is retained here.

The retained design refinements are:

- [DNA analysis](../collaboration/attack-path-dna.md): distinguish phase sequence,
  target fan-out, recurrence, observed outcomes, and hypotheses about decisions.
- [Situation views](live-situation-tracking.md): synchronize analysis levels and
  separate occurrence counts, impact, confidence, and unknown outcomes.
- [Training evaluation](lab-protocol.md): separate environment construction,
  participants, and independent evaluation; compare bounded, versioned scenarios
  with explicit platform/variant limits and measurable deception outcomes.

Discussion claims about framework internals, resource exhaustion, autonomy,
attribution, or effectiveness are not adopted as verified threat intelligence.
The discussion grants no acquisition, execution, deployment, or publication
authority beyond the cleared non-identifying requirements. Applying the local
guidance does not require access to the recording or its copies.

## Deliberate limits

- No training narrative, customer example, contact directory, PDF, identity
  mapping, commercial material, or raw restricted evidence is copied here.
- Historical practices, demonstrations, numerical performance claims, source
  scoring tables, and proposed integrations are not production guarantees.
- No external standard schema, maturity programme, vendor, scoring formula, or
  source-specific tool becomes an ARDEX requirement through this adaptation.
- Strong/weak-signal routing remains locally reviewed; it cannot suppress urgent
  detections or existing customer handling obligations.
- The source's delegated-action examples do not change ARDEX's current
  per-action human approval boundary.
- Deception and human/agentic profiling combine these general defensive methods
  with ARDEX's existing contracts; the training does not establish ARTEX-specific
  success, actor attribution, or a proven deception technique.

The original source restrictions remain applicable. No redistribution license
or release approval is inferred from repository access, aliases, or this
synthesis. No source repository, symlink, submodule, network fetch, or installed
package is required to read and apply ARDEX's local guidance.
