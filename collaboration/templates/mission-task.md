# Mission task template

**Unassigned, unauthorized design template.**

Use the [record envelope](record.md) and `mission-task` payload contract.
Keep real tasks and progress events in the approved private workflow system.

| Field | Required value |
| --- | --- |
| Objective and specific question | Unspecified |
| Decision consumer and intended defensive effect | Unassigned |
| Campaign ID and confirmed time-policy reference | Unassigned |
| Customer/case and scope reference | Not bound or authorized |
| Immutable mode and matching environment/identity | Unassigned; no default or cross-mode access |
| Exact interaction-policy revision and applicable target ceilings | Unassigned; task assignment cannot raise a ceiling or approve an action |
| Authoritative case-context revision and accountable lead | Unassigned |
| Assigning authorized case lead or coordinator | Unassigned |
| Assignee role and authenticated identity | Unassigned |
| Assignee instance/incarnation and exact coordination-context reference | Unassigned; coordination is separate from mission mode |
| Expected task-state revision and trusted claim/lease/fencing references | Unassigned; a local task copy or expired lease grants no ownership |
| Input record revisions | Unassigned |
| Permitted sources, assets, processing, tools | Unspecified; no implicit access |
| Required dependencies and owners | Unassigned |
| Priority and incident/business rationale | Unspecified |
| Deadline, time/query/resource budgets | Unspecified |
| Expected record types, acceptance criteria, and effect evidence | Unspecified |
| Reviewer | Unassigned |
| Stop and escalation conditions | Unspecified |

Deadlines and progress timestamps use [lossless time values](../contracts/time.md),
including source and campaign-reference values. Preserve duration units for
budgets; unresolved deadlines block time-dependent dispatch.

## Assignee readiness

State `ready`, `degraded`, `blocked`, or `unknown`, with evidence of permitted
inputs/tools, fresh telemetry, relevant capability, and realistic budget.
Identify missing access/context and the owner who can resolve it. The task must
not issue credentials or grant permissions through free text.

Identify the required local continuity inputs, durable checkpoint, current
coordination status and shared-state freshness. List unpublished/conflicting
work and unavailable dependencies; a disconnected instance must not report
cached ownership or approval as current.

## Progress and completion

Publish authenticated task events with prior/new state, timestamp, reason,
output references, remaining limitations, and consumed budget. Declare a blocker
and escalation time when dependencies fail.

Request review against the original acceptance criteria. The designated
reviewer accepts completion or requests follow-up. A completed analysis task
does not mean an attack is contained or a response is approved.
Record an accepted ownership handover when the case subject changes; task
assignment alone does not transfer case accountability or business authority.
