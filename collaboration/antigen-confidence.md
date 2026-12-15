# Continuous antigen success confidence

ARDEX must continuously report its confidence that each antigen will prevent
the specified attack paths **and preserve the required legitimate functions**.
The report is available from proposal through evaluation, deployment, monitoring,
and retirement, not only after a successful test or on operator request.

This is a reporting requirement, not an implemented monitor or measured success
probability. Unknown confidence must be visible; ARDEX must not invent certainty
to keep the display populated.

## State the exact success claim

Bind every assessment to exact DNA, antigen, control/mapping, and configuration
revisions; campaign/mode/customer/case; target scope; required paths/functions;
assumptions; and a bounded forecast horizon. Distinguish `predeployment` prediction
from `deployed` protection assessment. A retired target keeps a labeled historical
report, not an active protection claim.
Predeployment components assess the planned control under stated assumptions;
they must not imply that enforcement is already installed or functioning.

Risk evaluation publishes the independent `antigen-confidence` record using
specialist evidence. Response owns the antigen, not its confidence rating.
Command and control presents the current assessment and gaps without raising
its level or suppressing dissent. Trusted services determine freshness and
deliver updates; a model cannot approve itself or manufacture missing evidence.

Assess path interruption, preservation of legitimate functions, and control
applicability/enforcement separately, with evidence and rationale for each.
Keep the level, observed validation outcome, deployment state, coverage, and
freshness as distinct fields. High confidence in evidence of a failure is
**not high confidence of success**.

Use relevant [privilege comparisons](privilege-assessment.md) when assessing
applicability/enforcement: can ARDEX maintain/verify the intended control, and
can the evidenced adversary modify it or its sensors? Pin the underlying
permission/trust evidence, not just a relative label. Material changes invalidate
dependent claims; higher privilege alone never proves prevention, and loss of
deployment permission alone does not prove an installed control stopped enforcing.

## Levels, not invented percentages

Use the envelope's ordinal labels for **success confidence**:

| Level | Required interpretation |
| --- | --- |
| `high` | Fresh independent evidence supports interruption and legitimate function for the exact deployed scope, with verified applicability/enforcement and no unresolved critical contradiction |
| `medium` | Relevant evidence supports the expected effect, but bounded validation/generalization limitations remain explicit; the rating alone is not proof of verified protection |
| `low` | Available evidence weakly supports or materially contradicts success; report demonstrated failures and their effect on the claim |
| `unknown` | There is not enough usable, applicable, current evidence to assess success responsibly |

These are minimum interpretation rules, not automatic ratings. Pin a reviewed
assessment-method revision and explain the level. Predeployment predictions
cannot exceed `medium` under this baseline. Training confidence applies only
to its scenario; an operational assessment needs destination-specific evidence.

Never map these labels to arbitrary percentages, use model self-confidence,
or treat scenario pass rates as probabilities of future operational success.
A future numeric estimate requires a separately reviewed calibrated method,
relevant held-out data, sample/denominator, uncertainty interval, forecast
horizon, calibration evidence, and applicability limits. No such method exists
in this repository.

## Never hide weak or missing scope

Publish per-target/path assessments. For a combined success claim, include all
required constituents: any unknown required component makes the combined
confidence `unknown`; otherwise use no higher than the weakest required level.
Show the distribution, coverage denominator, exclusions, and known failures
alongside it. Do not average away a failed target, or improve a score by silently
dropping an unsupported platform or required legitimate function.

A known failure or unresolved bypass remains prominently visible and prevents
reporting overall success even if another constituent becomes unknown/stale.
`unknown` is neither zero confidence nor evidence that protection failed.
Changing the assessed scope requires an explicit new assessment, not relabeling
the original promise as met.

## Continuous updates and freshness

Create an initial assessment or show `unknown / assessment pending` when an
antigen/target is registered. Pin a human-approved reporting policy with maximum
update latency, periodic reassessment interval, source freshness limits,
escalation owner, and delivery destination. No silent or infinite refresh default.
This design does not choose a runtime cadence on the user's behalf.

Reassess on DNA/package/target changes, new validation or execution results,
rollout transitions, recurrence/bypass, business-function failure, drift,
contradictory/retracted evidence, and required telemetry loss/recovery. Also
reassess at the configured interval even when no alerts arrive. Silence alone
cannot increase confidence.

Renewing a timestamp or receiving a heartbeat is not renewed effect evidence.
Recovery requires reassessment of affected dependencies; replayed or out-of-order
updates cannot restore a superseded favorable rating or clear an unresolved failure.

Trusted event/time checks immediately invalidate affected current assessments;
the approved update-latency bound controls replacement/report delivery, not a
grace period for displaying an obsolete `high`. While reassessment is pending,
show current confidence as `unknown`, the invalidation reason, the last assessed
level/time labeled historical, and any unresolved failures.

Expire current use at the earliest applicable source deadline, review deadline,
forecast horizon, or envelope `valid_until`. Missing/unresolvable deadlines,
missed refresh, or inability to verify reporting/source health makes the report
unavailable or stale, never silently current. Freshness must be checked by the
reader/service as well as by a scheduled publisher so publisher failure cannot
freeze a reassuring status indefinitely.

Every private dashboard/API view, situation report, decision packet, and handoff
that reports an antigen's readiness/effect includes confidence, claim scope,
phase, as-of/expiry, freshness, basis, limitations, and next review. Static
exports are time-bounded snapshots, not live status. Keep downgrade, failure,
stale, and recovery notifications in approved channels with delivery/audit state;
delivery failure creates an escalation, not an assumed acknowledgement.

## History and authority

Append immutable assessment revisions with exact evidence/dependency references,
change reasons, accountable reviewer, and gap owners. Store them in the private
case's `assessments/`; current reports are permission-filtered derived views.
Missing/expired status can be produced by trusted service checks without
impersonating a new risk-authored opinion. Historical data retains the
[time contract](contracts/time.md), source controls, and retention/hold limits:
continuous reporting does not mean indefinite confidential-data retention.

Decision packets pin an exact assessment; policy rechecks freshness, target
bindings, and material changes before dispatch. Missing/stale mandatory
confidence assessment blocks dependent antigen release. A current low/unknown
rating exposes a decision gap, never waives unmet prerequisites or grants
authority. No rating automatically approves, deploys, rolls back, or removes a
control; existing response and human approval gates remain in force.

Use the [blank assessment template](templates/antigen-confidence.md) and
[synthetic reporting cases](examples/defensive-antigen.md).
