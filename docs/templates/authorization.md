# Authorization record template

**Template only. Status: NOT APPROVED.**

Complete and retain real records in the organization's approved private system.
Do not commit customer names, targets, internal locations, credentials, approver
identities, signatures, or sensitive details here. A checked box, model output,
or filled template is not authenticated approval.

Under [strict adversary separation](../adversarial-separation.md), any offensive-tool
acquisition/control authorization below belongs solely to an independent
supervisor outside ARDEX. No authorization record grants ARDEX direct attacker
access. Its defender-specific release contains only approved target scope,
constraints and an opaque run reference, not attacker-private state or ground truth.

## Request and scope

| Field | Required value |
| --- | --- |
| Private authorization record ID | Unassigned |
| Campaign ID, customer/case, and confirmed time-policy reference | Unassigned |
| Immutable framework mode | Unassigned; `learning`, `training`, or `operation`; no default |
| Interaction-policy revision and target ceilings, for platform interactions | Unassigned; bind applicable L1-L5 scope independently of mode |
| Activity | Specify: acquisition, live lab run, confidential processing, or customer response |
| Purpose and necessity | Unspecified |
| Customer or lab boundary | Unassigned; no default customer |
| Incident/research reference | Unassigned |
| Requesting operator and role | Unassigned |
| Authorized asset owner | Unassigned |
| Exact target asset allowlist | Unspecified |
| Explicit exclusions | Unspecified |
| Start and expiry | Unspecified; preserve original and campaign-reference values plus resolved UTC instants |
| Permitted tools/actions and exact parameters | Unspecified |
| Data classification and permitted processing | Unspecified |
| Handling-policy reference, original/effective TLP/PAP and source permission revisions | Unassigned; resolve both protocols independently of classification and L1-L5 |
| TLP recipients/disclosure and PAP action-use assessment | Unassessed; no authorization to relax source restrictions by approving this request |
| Approved private storage and retention/hold | Unspecified |
| Expected impact and success criteria | Unspecified |
| Stop conditions and supervising operator | Unspecified |
| Rollback/recovery plan | Unspecified |

Use the [lossless time contract](../../collaboration/contracts/time.md) for all
timestamps, including approval and closure. Bind the campaign and time policy
into the integrity-protected request. Expiry requires an unambiguous instant;
neither missing source timezone nor a display-zone change extends authority.

## Activity-specific prerequisites

Learning permits documentation only; this template cannot authorize execution
in learning. Offensive-artifact acquisition for lab evaluation and controlled
sparring require a training scope; real incident collection/response requires
an operation scope. Bind the same mode into the scope, target identities,
proposal/packet, and signed decision. An authorization from one mode is invalid
in another.

For acquisition, record the independently verified source, immutable release or
commit, legal/license review, approved acquisition station, permitted source
access, quarantine destination, and custody process. A local artifact digest
may be pending before acquisition, but must be recorded afterward.

For a live lab run, additionally record the exact artifact and dependency
digests, configuration digest, lab inventory, isolation/stop/restore check
evidence, approved local model or emulators, synthetic targets, maximum duration,
telemetry, and cleanup plan. Acquisition approval alone does not permit execution.

For training sparring, identify the accountable ARTEX operator, ARDEX operator,
independent evaluator, scenario/ground-truth references, and evidence that
out-of-band controls can stop both participants. Real adversary activity in
operation is not assumed to be controllable through these mechanisms.

For confidential processing, record the data owner's permission, minimum
necessary data, exact processing boundary, permitted recipients/tools/model
deployment, no-egress and retention controls, and release restrictions.

For customer response, record the exact proposal digest, customer and incident
binding, allowlisted action/parameters, target preconditions, evidence references,
idempotency key, expiry, expected business impact, and recovery verification.
Bind the [decision packet](../../collaboration/templates/decision-packet.md)
digest, including exact risk-assessment and business-context revisions, to the
same authorization. Changing an approved proposal field or a material dependency
invalidates approval and requires reassessment.

For victim/lab platform interaction, apply [the interaction ceilings](../interaction-levels.md).
Bind exact policy/catalog revisions, actual-effect classification, minimum
required action level and resolved per-target ceilings/exclusions. L2 needs
bounded list/reversal evidence; L3 adds documented urgency and verified
containment recovery; L4 needs reviewed exact artifacts; L5 requires destructive/
redesign scope, exceptional authority where applicable, preservation/hold checks,
accepted consequences and recovery/replacement evidence.
Approving a ceiling is a separate [policy decision](interaction-policy.md),
not approval of this action or an entire engagement plan.

For every affected disclosure or action, apply [TLP/PAP gates](../tlp-pap.md).
Pin the handling policy and all contributing source restrictions to this
request. Source-authorized wider sharing/use needs its own verified permission;
this action approval cannot replace it. Recheck at delivery/dispatch and
invalidate affected release bindings when markings or permissions change.

## Independent decision

| Field | Required value |
| --- | --- |
| Decision | NOT APPROVED |
| Independent approver and verified authority | Unassigned |
| Data-owner decision where applicable | Pending |
| Security-review reference where applicable | Pending |
| Integrity-protected scope/proposal reference | Unassigned |
| Customer-response decision-packet digest, if applicable | Unassigned |
| Approval timestamp and expiry | Unspecified |
| Additional restrictions | Unspecified |
| Revocation/stop mechanism | Unspecified |
| Authoritative signed approval reference | Unassigned |

Missing required fields, unverifiable authority, unresolved prerequisites,
expired approval, or scope changes block the activity. The requester or model
cannot approve its own execution. Verify authority again immediately before use.

## Closure

Record actual start/end, operator, action/run identifiers, outcome including any
uncertainty, deviations, stop events, evidence references, recovery verification,
retention/deletion actions, and final owner review. Preserve the record privately.
