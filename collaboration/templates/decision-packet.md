# Decision packet template

**Unapproved design template. Not an approval or execution request.**

Use the [record envelope](record.md) and `decision-packet` payload contract.
The coordinator assembles references; an authenticated human decides through
the independent approval service. Keep all actual values in the private system.

| Required reference or explanation | Value |
| --- | --- |
| Exact action-proposal revision/digest | Unassigned |
| Exact independent risk-assessment revision | Unassigned |
| Impact scope/window, local vector/score, unknowns and freshness | Unassigned; bind the risk assessment's method and evidence, not just its score |
| Exact subject-context and findings | Unassigned |
| Required capability, actual ARDEX principal/control plane, current privilege evidence and relevant comparison | Unassigned; technical access is not release authority |
| Exact interaction-policy/catalog revisions, action minimum level and resolved per-target ceilings/exclusions | Unassigned; level eligibility is not action approval |
| Exact handling-policy and source TLP/PAP/permission revisions | Unassigned; retain transitive input restrictions |
| Disclosure recipients/processing, action effects and independent TLP/PAP eligibility | Unassessed; unknown/conflicting handling blocks affected use; action approval cannot relax source restrictions |
| L2/L3 reversal evidence; L3 urgency; L4 reviewed artifacts; L5 exceptional authority and recovery/replacement, as applicable | Unassessed |
| Permission, reachability, source-trust and approval gaps/rechecks | Unassessed; no automatic escalation or wider fallback |
| Exact deception-plan revision and isolation evidence, if applicable | Unassigned |
| Exact antigen/control/platform mapping, configuration digests, and evaluation references, if applicable | Unassigned; evaluation is not approval |
| Exact antigen-confidence assessment, level/basis, scope/phase, as-of/expiry, and reporting policy, if applicable | Unassigned; missing/stale assessment blocks dependent antigen release |
| Campaign ID and confirmed time-policy reference | Unassigned |
| Customer/case, authorized targets and scope | Not bound or authorized |
| Authenticated mode bound into proposal/packet/approval | Unassigned; learning drafts cannot authorize execution |
| Originating proposal/task-owner coordination context and current ownership-release references | Unassigned; independent instance/incarnation and fencing checks required, not cached peer claims |
| Current incident state and decision deadline | Unspecified |
| Expected defensive benefit and supporting evidence | Unspecified |
| Business/service disruption, blast radius, dependencies | Unspecified |
| Alternatives, delay, and inaction | Unspecified |
| Uncertainty, dissent, and residual risk | Unspecified |
| Preconditions and freshness checks | Unspecified |
| Confidence limitations, contradictions, gap owner, and next review for antigen changes | Unassessed; high confidence is not approval |
| Rollback/recovery and stop conditions | Unspecified |
| Antigen rollout dependencies, legitimate-service acceptance, and rollback exposure, if applicable | Unassessed |
| Independent validation owner, method, scope, window | Unassigned |
| Required human authority | Unassigned |
| Packet expiry and integrity-protected digest | Unassigned |

Use [lossless time values](../contracts/time.md) for every window, deadline, and
expiry: retain the original and campaign-reference versions. Approval validity
uses a resolved UTC instant; changing display timezone cannot extend it.

## Decision and follow-through

The human approval service creates a separate `decision-record` referencing the
exact proposal and packet digests. Follow the
[authorization template](../../docs/templates/authorization.md); agent output or
a manually filled field does not establish authority.

Policy must still allow the action. A separate executor produces an
`execution-result`, and authorized independent specialists produce
`validation-result` records. Link outcomes, unexpected effects, residual risk,
and required follow-up without rewriting the approved packet.

Any material change to scope, targets, proposal, risk, context, or preconditions
requires reassessment and renewed approval. Unknown execution outcomes require
reconciliation, not reuse of this packet to retry.
