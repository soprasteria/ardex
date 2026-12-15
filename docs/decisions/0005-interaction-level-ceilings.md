# 0005: Target-scoped interaction ceilings

**Status:** proposed design; maintainer and security review required before
implementation. No runtime, privilege grant or live-action approval is added.

## Problem and confirmed semantics

ARDEX needs five levels of victim-platform interaction, from reads to
destructive rebuilding and architecture/topology changes. The user confirmed
that these are cumulative ceilings and that level 2 manages the victim
platform's allow/deny lists, rather than ARDEX's own action authorization.
Mode, technical permission and permitted interaction must not be conflated.

## Options

| Option | Assessment |
| --- | --- |
| Add five new operating modes | Conflates environment/adversary assumptions with action scope |
| Treat a selected level as blanket approval or administrator privilege | Allows authority expansion and bypasses action-specific review |
| Use one mutable global level for all customers/targets | Cannot preserve tenant, target or proposal bindings |
| Independent versioned, target-scoped interaction policy | Proposed: five cumulative ceilings as an additional release constraint |

## Proposed decision and data flow

Apply the [interaction-level contract](../interaction-levels.md). Trusted mission
state holds the human-authorized policy; agents can recommend changes but cannot
publish authoritative grants.

```text
Authorized owner + scope/risk/business review
    -> independent policy revision (targets, ceilings, exclusions, validity)
    -> authenticated case/task context and interaction_policy_ref

Typed action/catalog + actual target effects + current policy
    -> minimum required level and per-target ceiling check
    -> existing exact action approval + policy + constrained executor
    -> independent effect/recovery verification and scoped situation view
```

Bind exact policy revisions into envelopes, proposals, decisions, execution and
audit. Higher levels cannot remove explicit denies, create credentials, expand
mode/customer scope or authorize arbitrary commands. Full engagement removes
the additional category ceiling within released scope, not mandatory controls.

Apply the same classification to [database-content changes](../database-changes.md):
bounded recoverable repairs belong to L4 and are inherited by L5; destructive
erasure/replacement or redesign requires L5. Review tenant/record scope,
transaction and downstream effects, concurrent writers and tested recovery.
An L1 data-location grant never becomes write authority, and no level exposes
an unrestricted model-to-SQL interface. Exact approval and the existing
constrained executor remain mandatory.

## Consequences, change control and recovery

The design adds trusted action classification, per-target ceiling resolution,
policy revision/event handling and invalidation of pending actions.
It reuses the nine roles and existing approval/execution services; no new
agent-authored record type, ecosystem or hosted service is chosen.

Downgrades/revocation stop new ineligible dispatch and invalidate affected
bindings. Reconcile in-flight effects; rollback is separately scoped/authorized
and must not silently reuse the old ceiling. Unsupported or unclassifiable
actions fail closed. L3 reversibility needs evidence, while L5 may carry explicitly
accepted irreversible consequences and a reviewed recovery/replacement design.

## Acceptance

Exercise [the synthetic cases](../../collaboration/examples/interaction-levels.md)
offline: five-level ordering, inherited safeguards, per-target restrictions,
no default level, disguised writes/list changes, urgency without approval,
unproven reversibility, policy replay, revocation, recovery after downgrade,
cross-tenant/mode denial and constrained full engagement.
The first operational pilot remains narrowly reversible; higher-level execution
requires separately reviewed implementations and release gates.
