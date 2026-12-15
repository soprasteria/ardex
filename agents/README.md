# Specialist agents

These directories define nine ARDEX agent roles, not executable agents or CLI
registrations. No model, orchestration framework, credentials, or tools are
configured. Each future runtime must load the relevant role contract explicitly.

All roles obey [strict adversary separation](../docs/adversarial-separation.md).
No role or helper reads an adversary-tool checkout or communicates with its
runtime. Environment-facing observation and defense go through explicitly
authorized target assets, data, code, platforms, and infrastructure; attacker
control and ground truth belong to an independent human supervisor outside
ARDEX.

| Agent | Primary responsibility | Primary shared output |
| --- | --- | --- |
| [Threat intelligence](threat-intelligence/README.md) | Profile adversary behavior and human/automation involvement; create, curate and keep accurate the attack's canonical pure STIX 2.1 graph | `adversary-profile`, canonical STIX graph |
| [Vulnerability management](vulnerability-management/README.md) | Identify targeted weaknesses, assess exploitability, and recommend exposure reduction | `exposure-assessment` |
| [Detection](detection/README.md) | Develop detections, gather alerts, live-track the attacker with qualified decisions, hunt with Attack Path DNA, and identify visibility gaps | `sighting`, `hunt`, detections, tracking decisions |
| [Investigation](investigation/README.md) | Analyse all collected evidence; qualify every element as legitimate, suspicious or compromised with impact; build Attack Path DNA | `finding`, qualifications, `attack-path-dna` |
| [Response](response/README.md) | Maintain the defense posture; design D3FEND-based Attack Kill Chain Antigens and per-platform security kits; plan containment, eviction, recovery, and hardening through approved execution | `posture-item`, `kill-chain-antigen`, `security-kit`, `action-proposal` |
| [Command and control](command-and-control/README.md) | Coordinate the defensive mission, assess control/agent capability, prioritize work, and audit outcomes | `situation-report`, `mission-task`, `agent-assessment` |
| [Risk evaluation](risk-evaluation/README.md) | Evaluate consequences and continuously assess scoped antigen success confidence | `risk-assessment`, `antigen-confidence` |
| [Victim profiler](victim-profiler/README.md) | Model the defended organization's technical, business, functional, and organizational context, including legitimate-activity profiles | `subject-context`, victim profile |
| [Deception](deception/README.md) | Propose isolated decoys and synthetic apparent success; assess diversion without exposing real resources | `deception-plan`, `deception-assessment` |

"Command and control" means **defensive coordination**, not attacker C2.
"Victim profiler" means authorized organizational and system context, not
unrestricted personal surveillance.

All roles run continuously and in parallel, possibly as several ARDEX instances.
Each produces data in its own folder and consumes the others' data through
storage only, as defined by the
[mission data model](../specs/ardex-data/definitions/mission-data.md). Each writes
activity events that the web interface shows. Their shared goal is to cure the
victim from the attack and make it resistant to the attacker's next attack
without impacting its legitimate business.

## Common contract

Read [the defense method](DEFENSE_METHOD.md), the relevant role contract, and
[collaboration](../collaboration/README.md). The method defines the minimum
mission, case ownership, impact evidence, and proof of effect; no external
training checkout is required. [Root instructions](../AGENTS.md) and
[agent development instructions](AGENTS.md) govern implementation.

The same nine roles apply in [three modes](../docs/operating-modes.md).
In learning they produce documentation only; in training they evaluate controlled
lab sparring; in operation they support real business defense. Their tools,
data, authority, and success criteria must match the bound mode. An operational
attacker is never assumed to be a controllable training participant.

In supervised training campaigns the roles additionally run the
[training-campaign pipeline](training-campaign-pipeline.md):
evidence collected from the authorized target environment → investigation (DNA,
Markdown report, STIX IOCs/TTPs) → detection deployed on every involved
platform, monitoring all alerts and escalating suspicious/compromised findings
back to investigation → threat intelligence profiling (with public-source
internet research) → response antigen generation, kit preparation and
per-platform inoculation with detection-verified effect → risk analysis on
business impact → command and control decision. All campaign data lives in a
private `ardex-data` store on the campaign branch.

Only activate roles needed for the current decision. Any role can initiate a
case; the subject determines its lead. Shared records remain customer-scoped,
typed, evidence-linked, and permission-checked. Agent analysis and coordination
never substitute for human approval or independent execution controls.

Organize that work under [registered campaigns](../collaboration/campaigns.md),
with unique readable names, stable IDs, and a user-confirmed reference timezone.
All roles retain original source timestamps and reference-zone values through
the shared [time contract](../collaboration/contracts/time.md); no role silently
guesses a source zone or merges customer evidence because a campaign is shared.

Consolidate [Attack Path DNA](../collaboration/attack-path-dna.md) through the
existing roles: investigation qualifies paths and maintains the model with its
embedded ATT&CK/CAPEC context, threat intelligence integrates it into the STIX
graph, detection maps/tests hunts, response derives kill-chain antigens, and
the coordinator tracks coverage gaps.
It describes behavior independently of IOCs/infrastructure, not a guaranteed
unique actor identity or universally observable signature.

All roles apply [continuous taxonomy mapping](../collaboration/taxonomy-mapping.md)
within their existing records: independently map attacker units to ATT&CK and
CAPEC, and their defensive actions to D3FEND where justified. Otherwise retain
explicit unknowns with reasons, source/version and review deadlines. Record
ownership is unchanged; labels are neither authorization nor proof of effect.

The main objective is [DNA-derived inoculation](../collaboration/defensive-antigens.md),
not detection alone. Response designs kill-chain antigens and assembles
security kits per infrastructure and platform; vulnerability
management supplies applicable interruption points; victim profiler confirms
business constraints; risk remains independent. Detection, investigation, and
vulnerability management verify actual effects within their authorized scopes.
The coordinator prioritizes work; only human/policy approval and the separate
executor release and apply exact changes. No additional agent is required.

Risk evaluation maintains [continuous antigen confidence](../collaboration/antigen-confidence.md);
command and control presents it, including unknown/stale states and failed
targets. Evidence-based confidence remains separate from permission and outcomes.

The coordinator continuously compares [adversary and ARDEX privileges](../collaboration/privilege-assessment.md)
using scoped specialist evidence and trusted permission/authorization facts.
Keep native levels and relative technical access separate from action authority,
source trust and readiness; no role can grant itself parity with the attacker.

Impact assessments use the self-contained [local scales and procedure](../docs/impact-assessment.md).
Risk owns the aggregate assessment, investigation qualifies evidence and
assesses the impact of each compromised element, victim profiler
supplies business context, and the coordinator presents scope and unknowns.
Any STIX file must follow the [interoperability profile](../docs/stix-interoperability.md);
internal records and local scores are not automatically STIX objects or fields.
Threat intelligence keeps the continuously curated canonical STIX graph
([decision 0015](../docs/decisions/0015-continuous-stix-graph-and-role-data-products.md)).

Each role contract ends with **Objectives, tasks and exchanges**, generated from
the data repository's [exchange catalog](../specs/ardex-data/definitions/agent-exchange.yaml)
([decision 0016](../docs/decisions/0016-mdr-aligned-agent-objectives-and-exchange.md)).
It gives the role's objective, its standing tasks with triggers and done
conditions, the exchanges each task consumes and produces, outcome measures
paired with counter-measures, and escalation triggers. Roles ask, answer, hand
over and return feedback with records in their own `exchange/` folder. Every
request gets a return; a no-hit states its visibility limits; a missing return
or missing feedback is an integration gap, not a negative.

## How they work together

```text
Victim profiler --------------------> Shared customer/case context
Threat intelligence <-> Detection <-> Investigation
          |                  |              |
          +--------> Vulnerability management
                             |
                             v
Deception plans ----> Response proposals <-> Risk evaluation
                             |
                             v
                    Command and control
                             |
                   Independent policy + human approval
                             |
                   Separate response executor
                             |
             Detection / investigation / vulnerability validation
                             |
                    Updated evidence and plans
```

This diagram shows relationships, not a mandatory sequence. All roles exchange
permitted records through the [shared case workspace](../collaboration/storage.md).
The accountable case lead requests contributions; the coordinator resolves
priorities/capacity and synthesizes. No role has unrestricted customer-data access.

See the [handoff protocol](../collaboration/protocol.md) and
[synthetic walkthrough](../collaboration/examples/synthetic-incident.md) for the
feedback loop. No live workflow is started by these files.
