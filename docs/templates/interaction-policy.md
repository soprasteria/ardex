# Interaction-policy request template

**Blank documentation template. NOT APPROVED; not an agent-issued grant.**
Use the [five interaction ceilings](../interaction-levels.md). Real policies,
decisions and identities belong in the approved private authorization system.
Only the independent human/policy-administration process can establish authority.

| Policy binding | Required value |
| --- | --- |
| Policy ID/revision, prior revision and change reason | Unassigned |
| Campaign/mode/customer/case | Unassigned; no default |
| Exact target assets/control planes and exclusions | Unassigned |
| Permitted read access routes and exact infrastructure/data locations | Unassigned; direct infrastructure, data-location-only, or both must be explicitly scoped |
| Connector principal and approved broker/vault credential reference | Unassigned opaque references only; no secret/token values or implicit credential reuse |
| Requested ceiling per target scope | Unassigned; L1-L5 stable ID required |
| Current approved ceiling and authoritative reference | Unassigned; request is not activation |
| Overlapping limits and most-restrictive resolution | Unassessed |
| Permitted action/catalog revisions and parameter constraints | Unassigned |
| Explicit forbidden actions/effects and blast-radius limits | Unassigned |
| Business context, independent risk opinion and source revisions | Unassigned |
| Start, expiry and review time with original/reference values | Unassigned |
| Required owner/approver identities and verified authority | Unassigned |
| Authenticated decision, integrity-protected digest and effective revision | NOT APPROVED |
| Revocation/stop mechanism and supervising owner | Unassigned |
| Pending-action invalidation and in-flight reconciliation plan | Unassigned |
| Recovery authorization/path after downgrade or expiry | Unassigned; old level cannot be reused implicitly |
| Policy event, audit and authorized reporting destinations | Unassigned |

## Action-specific prerequisites

- L1: permitted sources/routes and typed read operations, scoped identity,
  credential/session validity, query/authentication budgets and revocation checks;
  no source mutation or expansion from a data location to its originating systems.
- L2: exact existing list, entry semantics, before-state, bounds and reversal.
- L3: documented urgency, temporary suspension/isolation rather than deletion,
  state/function recovery evidence, duration/review and independent recovery access.
- L4: exact reviewed code/configuration/policy artifacts, staged change and
  validation/recovery.
- L5: exact destructive/architecture/topology scope, exceptional authority,
  dependencies, preservation/holds, accepted irreversible losses, recovery or
  replacement evidence and business acceptance.

This policy defines a ceiling, not a batch execution release. Each state-changing
action still needs the [authorization record](authorization.md), exact proposal/
packet and independent policy checks. Higher ceilings inherit lower categories,
not permission to omit their safeguards.
