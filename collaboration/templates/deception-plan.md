# Deception plan template

**Blank design template. NOT APPROVED for deployment or engagement.**

Use the [record envelope](record.md) and `deception-plan` contract. Complete
actual plans in the approved private system, not Git. Synthetic bait can still
reveal confidential customer context or deployment details.

| Required field | Value |
| --- | --- |
| Defensive objective and why deception is necessary | Unspecified |
| Behavior hypothesis and attribution uncertainty | Unspecified |
| Campaign ID, customer/case, and confirmed time-policy reference | Unassigned |
| Owned decoy assets and exact authorization | Not bound or authorized |
| Mode and adversary-control assumption | Unassigned; managed in training, unmanaged in operation, no engagement in learning |
| Synthetic content inventory/configuration digests | Unassigned |
| Apparent-success cues and what remains impossible | Unspecified |
| Bounded interaction path and expiry | Unspecified |
| No real data, credentials, privileges, or production trust | Not verified |
| Denied onward paths and default-deny egress evidence | Not verified |
| Business dependencies and legitimate-user exposure | Unknown |
| Telemetry, provenance labels, and evidence destination | Unassigned |
| Resource limits, stop conditions, supervising operator | Unassigned |
| Independent isolation/telemetry checks | Not performed |
| Alternatives, disruption, and residual risk | Not assessed |
| Response proposal and independent risk references | Unassigned |
| Human decision and policy approval references | Not approved |
| Recovery, cleanup, retention, and owner review | Unspecified |

## Assessment plan

Distinguish synthetic success cues emitted, actual observed interaction, inferred
attacker belief, production activity, and independent containment verification.
Record the observation window, baselines/denominators, false engagement,
telemetry gaps, and adaptation.

Retain original timestamps and campaign-reference values under
[the time contract](../contracts/time.md), including expiry and interaction times.

Require separate `deception-assessment` and independent `validation-result`
records. No engagement is inconclusive, not a successful trap. Any changed
configuration, wider scope, or extended window must satisfy the normal approval
requirements; this template is not a reusable permission to act.
