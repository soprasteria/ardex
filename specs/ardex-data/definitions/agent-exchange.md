# Agent objectives, tasks and data exchange

This contract defines what every ARDEX role tries to achieve and which standing
tasks it runs. It also defines how roles ask, answer, hand over and return
feedback through storage. The machine-readable catalog is
[agent-exchange.yaml](agent-exchange.yaml), and it is authoritative for role
objectives, task identifiers and exchange identifiers. Records follow the
`exchange-*` schemas in [`schemas/`](../schemas/README.md).

The practices are distilled from managed detection and response operations and
were rewritten for autonomous roles that share only storage. No training
material is required to read or apply this contract. Provenance is recorded by
ARDEX in `docs/knowledge-provenance.md`.

## 1. Principles

1. **Consumer-led questions.** Every production starts from a question that a
   named consumer needs answered for a decision. A request states the question,
   who decides with the answer, the scope, the evidence window and the expected
   product. Each producer also states what remains unwatched.
2. **One lead per subject.** The lead role follows the nature of the subject
   (see the ARDEX defense method). Ownership changes only through a recorded
   handover that the new lead accepts. Until then, the previous lead stays
   accountable. After the handover, it remains a contributor. A subject never
   has two leads or none.
3. **Contribute, never overwrite.** A role writes only in its own folder. To
   change another role's data, it files a request, a challenge, a STIX
   contribution or feedback. The owner integrates it or answers why not.
4. **Decision-ready outputs.** Every analytical output separates facts,
   corroborated reconstruction, hypotheses, missing data, recommended actions
   with an owner role, and the next question. A role stops when its output is
   sufficient for the authorized decision, not when everything is known.
5. **Every request gets a return.** A return is an acceptance, a refusal with a
   reason, an answer, or a block with its reason. A hunt or check that finds
   nothing returns `no-hit` with its visibility limits, rejected hypotheses and
   missing telemetry. A missing return is an integration gap, not a negative.
6. **Published is not used.** A consumer records feedback on each product it
   used for a decision, detection, hunt or countermeasure. Feedback states
   whether the product was actionable and what effect it enabled.
7. **Keep evidence, hypothesis, decision and effect distinct.** Effect requires
   evidence that the expected attacker behaviour is countered. Deployment,
   installation and publication are not effect. A technical result is not a
   business impact.
8. **Missing data is not a negative.** Absent telemetry, an expired retention
   window or an uncovered platform is recorded as a limit.
9. **Urgent and routine paths are separate.** `urgent` requests and escalations
   are reserved for active compromise, imminent impact on the victim, or loss of
   containment. Routine work never blocks the urgent path.
10. **Handling travels with the data.** A record carries the markings of its
    most restrictive input. References point to original sources, not to
    restatements, so that circular confirmation is avoided.
11. **Loops are bounded.** Every request has a review deadline (`needed_by`).
    Repeated `blocked`, an expired request or an unresolved challenge escalates
    to command and control, then to human authority.
12. **Outcomes before activity.** Each role is judged on outcome measures, each
    read with a counter-measure. Efficiency measures (counts, delays) never
    replace them and never become targets on their own.

## 2. Storage layout

Every role has the same exchange area:

```text
agents/<role>/exchange/
  requests/<YYYYMMDDTHHMMSSfffZ>--<request-uuid>.yaml
  responses/<request-uuid>/<revision>--<response-uuid>.yaml
  feedback/<YYYYMMDDTHHMMSSfffZ>--<feedback-uuid>.yaml
  cursors/<instance-key>.yaml
```

| Record | Writer | Schema | Lifecycle |
| --- | --- | --- | --- |
| request | requesting role | `exchange-request` | Immutable. To change a request, write a new one with `supersedes`. |
| response | addressed role | `exchange-response` | One file per revision. The highest revision is the current state. |
| feedback | consuming role | `exchange-feedback` | Immutable. A new revision supersedes an earlier one. |
| cursor | each instance | `exchange-cursor` | Rewritten by its own instance only. It records what was read. |

Requests are written in the requester's folder and responses in the
responder's folder, so concurrent instances never edit the same file. Each
write also emits an activity event:

- a request or handover: `requested` or `handed-off`;
- a response: `produced`, `blocked` or `completed`;
- reading another role's product: `consumed`, with `input_refs`.

## 3. Request kinds

| Kind | Typical requester → addressee | Purpose |
| --- | --- | --- |
| `information-need` | any → threat-intelligence | Register or refine an intelligence requirement. |
| `context` | any → victim-profiler | Ownership, criticality, business process, legitimate behaviour. |
| `qualification` | detection, threat-intelligence → investigation | Qualify an element or reconstruct a sequence. |
| `hunt` | investigation, threat-intelligence, vulnerability-management → detection | Hunt a behaviour, scope and window with falsifiable expected signal. |
| `detection` | investigation, response, deception → detection | Build or tune a detection, or close a telemetry gap. |
| `exposure` | investigation, response → vulnerability-management | Assess a weakness, or check exploitation of a pre-fix window. |
| `risk` | response, command-and-control → risk-evaluation | Consequence of the attack or of a countermeasure. |
| `countermeasure` | any → response | Counter an attacker element, contain or evict. |
| `validation` | response → detection, investigation | Test that a deployed defense counters the expected behaviour. |
| `deception` | detection, response → deception | Isolated decoy to expose or characterise the attacker. |
| `prioritization` | any → command-and-control | Arbitrate conflicting priorities or route an unowned subject. |
| `challenge` | any → owner of the challenged record | Contest a verdict, object or decision with evidence. |
| `handover` | current lead → proposed lead | Transfer leadership of a subject. An accepted response completes it. |

A `hunt` request needs the behaviour to look for, the scope and evidence
window, the telemetry prerequisites, and the expected signal that would confirm
or refute it. A `challenge` request needs the challenged references and the
contradicting evidence. A `handover` request needs the current state, the open
items and the subject references.

## 4. Responses and returns

The `state` of a response is `accepted`, `declined`, `in-progress`, `answered`,
`blocked` or `expired`. `declined`, `blocked` and `expired` require a reason.
An `answered` response has one of these outcomes:

- `finding`: a result that answers the question, with its output references;
- `no-hit`: nothing found, with at least one visibility limit;
- `partial`: part of the question answered, with the unknowns that remain;
- `not-applicable`: the question does not apply, with the reason;
- `refuted`: evidence contradicts the hypothesis.

Every answered response lists unknowns, the next question and any follow-up
requests it filed. For a `handover` request, an `accepted` response transfers
the lead. The responder also records `handed-off` in its activity.

## 5. Feedback

Feedback references the consumed product and states how useful it was:
`actionable`, `partially-actionable`, `not-actionable` or `incorrect`. It also
lists issues (`stale`, `incomplete`, `wrong`, `unclear`, `unusable`,
`false-positive`, `handling`), the effect it enabled with evidence references,
and the change requested. The producer answers incorrect or false-positive
feedback by correcting or expiring the product. It keeps the history and
records its decision. Example: an indicator detection reports a false positive
to threat intelligence, which corrects or expires the indicator, and consumers
confirm.

## 6. Reading inputs

Roles do not poll each other. Each instance:

1. pins the attack-main commit it reads;
2. lists the new records of the exchanges its tasks consume, using `indexes/`
   and the producers' `activity/`;
3. updates `exchange/cursors/<instance-key>.yaml` after processing;
4. writes a `consumed` event when a product contributes to its own output.

The cursor makes restart and parallel instances safe, because work resumes
from the last processed record. It is not proof of use; feedback is.

## 7. Objectives, tasks and exchange matrix

[agent-exchange.yaml](agent-exchange.yaml) defines, for each of the nine roles:

- the objective;
- the outcome measures, each paired with a counter-measure;
- the efficiency measures;
- the standing tasks, each with a trigger, the exchanges it consumes and
  produces, and its done condition;
- the escalation triggers.

It also defines the common tasks that every role runs, and the exchanges
`X-nn`: the producer, the product, its path and each consumer's use.

Summary of role objectives:

| Role | Objective |
| --- | --- |
| victim-profiler | Know the victim's structure, business and legitimate activity well enough that every verdict and defense is judged against business need. |
| investigation | Reconstruct and qualify everything with evidence and STIX impact, and distil the cross-platform Attack Path DNA. |
| detection | Expose the attacker live and in history, through detections, live tracking and DNA hunts, and return every outcome with its limits. |
| threat-intelligence | Keep one accurate, curated, pure STIX 2.1 graph and an adversary profile that answers consumers' requirements. |
| vulnerability-management | Identify the weaknesses used or usable by the attacker and have them closed and checked. |
| response | Cure the victim and make it resistant through antigens, kits and posture items tested against the expected attacker behaviour. |
| risk-evaluation | Give independent consequence advice on the attack and on every countermeasure. |
| deception | Expose and characterise the attacker with isolated, marked and approved decoys. |
| command-and-control | Coordinate without owning: priorities, routing, handovers, integration gaps and outcome measures. |

The [acceptance gates](acceptance.md) check that the catalog is consistent.
Every exchange that a task references exists. Each role-produced exchange has a
producing task in its producer role. Each listed consumer role has a task that
consumes the exchange.

## 8. Escalation

Escalation is a `prioritization` request to command and control, written with
priority `urgent` when the urgent criteria in principle 9 apply. Command and
control routes the subject to a lead, provisionally if needed, and records the
routing. It escalates to human authority when a decision exceeds role
authority, when risk advice is above tolerance, or when a challenge stays
unresolved after its review deadline. Escalation never grants approval or
execution authority.

## 9. Supervised training-campaign pipeline

During a supervised training campaign — with all campaign data on the campaign
branch `<campaign>-<increment>` — the roles run this concrete pipeline. It maps
onto the standing exchanges above; it changes no ownership, handling rule or
acceptance gate, and it grants no execution authority beyond the bound
interaction level and the constrained executor. In `operation` mode, **every
action on any platform must be explicitly validated by an authorized human
before execution**; this training-mode pipeline never waives per-action human
validation on operational platforms.

1. **Evidence** is raw data collected from the authorized target environment
   that shows adversary activity (e.g., ARTEX, PentAGI, PentestGPT, HexStrike
   AI, CAI, or equivalent offensive tooling). It lands in `evidence/raw/` with
   manifests and custody (X-01) and is the input of every later stage.
2. **Investigation** works from the raw evidence and produces, in its own
   folder: **Attack Path DNA** in the expected format (`dna/`), the
   **investigation report in Markdown** (`analysis/`), and a **STIX file
   with all IOCs and TTPs** — every STIX 2.1 object fulfillable from the
   information gathered by ARDEX — submitted as a STIX contribution to
   threat intelligence, which alone writes the canonical graph.
3. **Detection** develops detection capabilities and **pushes them on the
   platforms** — Azure, AWS, GCP and every other platform involved in the
   campaign — then **monitors and analyzes the alerts raised by all
   detection means** on all platforms. When alerts identify something
   suspicious or compromised, detection provides that data to
   investigation (exchange request), which investigates further —
   gathering more evidence and analysis to understand the attack — and
   **updates the investigation report and data**.
4. **All data received, observed or analyzed by ARDEX is provided to
   threat intelligence** (universal consumer). Threat intelligence gathers
   everything related to the **profile of the attacker** from the
   evidence and analyzed data, plus **research on the internet** — public
   sources only; campaign evidence and confidential material never enter
   public queries.
5. **Response** takes the data and analysis of detection, investigation
   and threat intelligence plus the victim profiles, and **generates the
   antigen** — mostly based on the Attack Path DNA, picking up other
   information when required. It prepares the **antigen kit**: the
   antigen Markdown documentation and the **STIX antigen kill chain**
   (full detailed design and content), policy modifications,
   configurations, creation of special security components (native from
   the platforms or custom-made), patches to apply on operating systems,
   and custom patches for vulnerable code found. When the kit is ready it
   **inoculates the antigen kit adapted to each platform** through the
   constrained executor, then **monitors the result with detection**
   (installation is not effect).
6. **Risk evaluation** performs a **risk analysis** whenever a response
   proposal could impact legitimate business activity on the defended
   platforms.
7. **Command and control** takes the decision regarding the response
   proposal and the risk impact. **In training mode, risks are explicitly
   accepted by command and control within the authorized exercise scope, and
   the decision follows the response proposition** — recorded per proposal.
   This standing training-mode policy does not remove human supervisor
   containment rules or platform safety gates, which sit outside ARDEX.

The pipeline loops: detection keeps monitoring after inoculation, new
alerts re-enter stage 3, investigation keeps updating, threat intelligence
keeps profiling, response keeps refining antigens.
