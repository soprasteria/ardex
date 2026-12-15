# 0007: On-demand defensive factory infrastructure

**Status:** proposed capability requested by the user; maintainer/security review
and an explicit implementation/provisioning-stack decision remain required.
No infrastructure, factory runtime or ARTEX evaluation is implemented.

## Problem

ARDEX may need additional capacity to prepare, develop, validate and deploy
defenses quickly enough for an authorized mission, including protection of a
synthetic target environment during controlled sparring against AI-driven
offensive tooling (ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, or
equivalents). Factory creation
must not become autonomous spending, privilege growth, shared secrets or a
route from offensive artifacts into developer/CI infrastructure.

## Options

| Option | Assessment |
| --- | --- |
| Always build a full factory | Rejected as the default: creates unnecessary cost and infrastructure without a proven bottleneck |
| Let agents provision freely whenever queues grow | Rejected: attacker-controlled demand could expand cost, scope and authority |
| Share defended-target or adversary-tool control planes, credentials or workers | Rejected: violates independence and exposes trusted release infrastructure |
| On-demand ARDEX capacity through existing approval/execution gates | Proposed: justified, bounded infrastructure and separately released defensive artifacts |

## Proposed decision and data flow

Apply the [factory design](../defensive-factory.md). Reuse existing record
ownership and the constrained execution boundary; add no specialist or generic
shell. The authorized operator establishes the initial provisioner trust.
Factory workers cannot alter policy, approve themselves or borrow target accounts.

```text
Scoped bottleneck + defense objective -> mission and reviewed capacity plan
    -> exact infrastructure proposal + independent risk + human/policy decision
    -> constrained provisioning + observed inventory/readiness
    -> isolated defensive build + independent validation + immutable artifact
    -> exact target deployment decision + execution + path/service verification
```

Separate factory management, build, evaluation, artifact release and deployment
identities. Use ARDEX-only configuration/vaults and private scoped state.
No ARTEX artifact enters factory workers or ordinary CI; separately authorized
live evaluation follows the lab protocol through controlled transfers.

Apply finite quotas, reservations, cost accounting, durations and stop conditions
outside model authority. Unknown allocations remain reserved until reconciled;
an approval or quota for one scope cannot serve another. Classification uses
actual effects: neither provisioning nor a source-platform change is L1.

## Consequences and limits

Capacity can increase only where a reviewed need and independently released
action justify it. Factory completion does not approve defense deployment or
prove that the target environment is protected. Target rollout and independent outcomes retain
their normal gates, and factory retirement does not uninstall deployed controls.

Ansible Vault remains the selected credential-storage mechanism only.
This decision does not choose Terraform, Ansible provisioning, Kubernetes, a
cloud provider, hosted model, registry implementation or network access.
Operational factory integrations do not broaden the initial reversible-action
pilot; implement them later through the same reviewed L4/L5 boundaries.

## Acceptance

Use the [synthetic factory cases](../../collaboration/examples/defensive-factory.md)
for justified reuse/scale-up, bounded competing requests, timeout reconciliation,
separate target ceilings, artifact digest/validation gates, independent secrets,
mode separation and safe drain/retirement. Cover missing budgets or authority,
compromised workers, ground-truth leakage, unchanged target protection after
factory shutdown and no acquisition from a repository reference.
These are required future checks, not test results or lab authorization.
