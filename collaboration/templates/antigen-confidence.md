# Antigen confidence template

**Blank design template. No assessment, probability, or live report exists.**

Use the [shared envelope](record.md), [operational contract](../contracts/operations.md),
and [continuous reporting rules](../antigen-confidence.md). Fill actual records
only in the approved private system.

| Field | Required value |
| --- | --- |
| Type and authenticated author | `antigen-confidence`; risk evaluation identity unassigned |
| Campaign/mode/customer/case and time policy | Unassigned |
| DNA/antigen/control/mapping/configuration revisions | Unassigned |
| Targets, required paths/functions, and exclusions | Unspecified |
| Success claim, assumptions, phase, and forecast horizon | Unspecified; predeployment is not verified protection |
| Success confidence and assessment-method revision | `unknown`; method unassigned; no invented percentage |
| Path interruption, legitimate function, applicability/enforcement | Each unassessed; give level, evidence, limitations |
| Observed validation outcome and deployment state | Unassessed; do not infer from confidence |
| Coverage, denominators, unknowns, failures, and contradictions | Unassessed |
| Exact supporting/refuting evidence and validation revisions | Unassigned |
| Assessment time, evidence-through time, review deadline, expiry | Unassigned lossless time values |
| Reporting-policy reference, update latency, and refresh interval | Unassigned; no default or indefinite validity |
| Freshness and last-known assessment | Unavailable; no current rating |
| Reviewer, gap owners, next action, and escalation deadline | Unassigned |
| Previous assessment, changed level/basis, and reason | Unassigned |
| Authorized recipients and notification policy | Unassigned; delivery/audit events separately reference this assessment |

The trusted presentation layer must mark stale/invalidated assessments as
current `unknown`, retaining the last assessed level as historical and keeping
known failures visible. Do not rewrite the immutable assessment or treat an
exported snapshot as a live report. Ratings never authorize an action.
