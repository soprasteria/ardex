# 0016 - MDR-aligned agent objectives and data exchange

Status: data contract specified in the data repository
(`definitions/agent-exchange.md`, `definitions/agent-exchange.yaml` and the
`exchange-*` schemas). Runtime producers and consumers, cursor handling and
integration-gap reports remain unimplemented and require implementation review.

## Problem

[Decision 0015](0015-continuous-stix-graph-and-role-data-products.md) defines
which data each role produces. It does not define:

- what each role is trying to achieve, or how its success is judged;
- which standing tasks each role runs, and on what trigger;
- how one role asks another for something;
- how a role proves that it answered, or that it consumed and used a product;
- how leadership moves between roles, and when stalled work escalates.

Roles run in parallel and collaborate only through storage, so these rules
must be records, not conversations. Without them, a product can be published
and never used, a hunt can return nothing without saying what it could not
see, and a request can be silently ignored.

## Decision

Adopt the [agent exchange contract](../../specs/ardex-data/definitions/agent-exchange.md)
of the data repository. It distils managed detection and response operating
practice into local rules for autonomous roles:

1. **Objectives and paired measures.** Each of the nine roles has one
   objective that contributes to curing the victim and making it resistant.
   Its outcome measures are each read with a counter-measure, for example
   hunting effect yield with no-hit results that lack visibility limits.
   Efficiency measures stay separate and are never targets on their own.
2. **Standing tasks.** Each role has identified tasks (`VP-T1`, `INV-T4`,
   `DET-T4`, ...). Each task has a trigger (continuous, on-event, scheduled or
   urgent), the exchanges it consumes and produces, and a verifiable done
   condition. Every role also runs common tasks `COM-T1` to `COM-T5`.
3. **Exchange matrix.** Exchanges `X-01` to `X-25` name each producer,
   product, storage path and every consumer's use. The acceptance gates check
   referential integrity between tasks and exchanges.
4. **Request, return and feedback records.** These live under
   `agents/<role>/exchange/`, in the writer's own folder:
   - requests and challenges are immutable and consumer-led, with the
     question, the decision consumer, the scope, what remains unwatched, a
     priority with rationale, a review deadline and acceptance criteria;
   - responses are revisioned, and every request gets one; `no-hit` requires
     visibility limits, and a refusal or block requires a reason;
   - feedback records whether a consumed product was actionable and what
     effect it enabled;
   - per-instance cursors make restart and parallel reading safe.
5. **Handover.** A `handover` request, accepted by the proposed lead,
   transfers leadership of a subject. The previous lead stays accountable
   until acceptance, then remains a contributor.
6. **Escalation.** Every role lists its escalation triggers. Urgent requests
   are reserved for active compromise, imminent victim impact or loss of
   containment. Expired, repeatedly blocked or contested items go to command
   and control, then to human authority.

Each role contract has an "Objectives, tasks and exchanges" section generated
from the catalog. The catalog is authoritative for identifiers.

## Alternatives rejected

- **Direct calls between agents.** They hide collaboration from storage,
  audit and the web view, and break when instances restart.
- **Shared mutable task boards.** Concurrent instances would conflict, and
  roles would edit each other's records.
- **Service-level and meeting cadences.** These do not apply to autonomous
  roles. Triggers and review deadlines replace them.
- **Activity counts as success.** Volume rewards work over effect. Measures
  are outcome-first and paired.

## Consequences and boundaries

- Command and control coordinates but does not own other roles' work, and it
  is not a mandatory relay.
- A request, response or escalation grants no approval or execution
  authority. Response still proposes; independent policy, human approval and
  the separate executor still decide and act.
- Deception remains isolated, marked and approval-gated.
- Schemas check structure and preconditions only. They cannot prove that an
  answer is true or that feedback is honest.
- Provenance of the distilled practices is recorded in
  [knowledge provenance](../knowledge-provenance.md). No training material is
  required to apply the contract.
