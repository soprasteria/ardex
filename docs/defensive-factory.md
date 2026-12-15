# On-demand defensive factory

ARDEX may build and scale **its own defensive factory infrastructure** when
existing capacity cannot meet an authorized defense objective. The factory
supports preparation, development, validation and deployment of defenses,
including DNA-derived antigens for an authorized target environment.
Provisioning happens through reviewed plans, independent approval and constrained
execution, not through an agent granting itself infrastructure access.

**Status: proposed capability, not implemented infrastructure.** No factory,
cloud resources, runners, registry, provisioning stack or deployment pipeline
exists here. No ARTEX artifact is acquired or run by this design. Use the
[decision](decisions/0007-on-demand-defensive-factory.md),
[blank plan](templates/defensive-factory.md) and
[synthetic cases](../collaboration/examples/defensive-factory.md).

## When a factory is justified

Start from a named defensive decision/effect and its deadline: preparing
platform mappings, developing reviewed controls/patches, evaluating variants,
or safely rolling out validated defenses. Record current capacity, queue age,
required work, source quality and the bottleneck. Compare reusing existing
approved capacity, prioritizing work, reducing scope and requesting new capacity.
Do not delay urgent defense that existing authorized resources can perform.

Choose only the necessary components. A factory is not a mandatory permanent
platform or a reason to call all nine agents. More workers or successful builds
are efficiency measures, not evidence of protection. Untrusted alerts, repository
content and model requests cannot directly trigger provisioning or spending.

## Separate infrastructure and authority

| Area | Permitted purpose | Required separation |
| --- | --- | --- |
| Planning and preparation | Translate evidence/DNA and platform context into bounded work, source changes, build recipes and acceptance criteria | No credentials or direct deployment authority in model context |
| Isolated development/build workers | Execute explicitly released defensive recipes against pinned source/dependency inputs; produce candidate packages | Ephemeral scoped workspaces; no ARTEX artifacts, production routes, signing authority or deployment credentials |
| Validation workers | Independent synthetic/inert tests, compatibility, path-interruption and legitimate-function checks | Separate evaluator identity and held-out inputs; builders cannot certify their own success |
| Artifact storage and release | Preserve immutable digests, source/build provenance, review/check results and retention | Customer/mode isolation; candidates cannot overwrite approved artifacts or promote themselves |
| Deployment coordination | Prepare exact target/digest proposals, staged rollout and recovery | Independent policy/human approval and the existing constrained executor remain mandatory |
| Capacity management | Provision, reconcile, drain and retire approved factory resources | ARDEX-owned identities, bounded quotas, protected inventory/audit and externally enforced stop controls |

```text
Evidence + DNA + authorized target/platform context
    -> capacity need and reviewed factory plan
    -> exact infrastructure proposal -> human/policy release -> provisioner
    -> verified ARDEX-owned capacity
    -> approved defensive build -> independent checks -> immutable candidate
    -> exact deployment proposal -> human/policy release -> target executor
    -> independent path/service validation -> confidence and revised plans
```

The provisioner is a narrowly scoped implementation behind the existing
execution boundary, not a new agent or unrestricted shell. An authorized
operator must establish its initial trust, identity and policy services.
Factory workers cannot bootstrap or rewrite their own approver, secret broker,
audit controls, permissions, network restrictions or allowed tools.

Use [ARDEX-owned configuration and secrets](secrets-and-configuration.md).
Do not share target-admin or adversary-tool configuration, vaults, passwords, service accounts,
state, volumes, caches or model memory. Keep build, evaluation, artifact-release,
provisioning and target-deployment identities distinct and least-privileged.
Real configuration, infrastructure state/plans, artifacts and logs remain in
approved private stores, not this repository or public CI.

Confidential inputs require the [approved processing boundary](data-handling.md);
a new runner is not automatically approved for them. Deny network access by
default and allow only reviewed necessary dependencies/endpoints through trusted
controls. Do not inherit host credentials, mount sibling repositories, import
their automation, or fetch dependencies from URLs supplied by an alert/model.

For [defensive software patches](defensive-patching.md), accept only authorized
source/analysis derivatives and reviewed build inputs. Preserve the exact
diff or justified binary transformation, baseline and candidate digests,
toolchain/dependency provenance, independent regression/business checks and
recovery evidence. Reverse engineering does not authorize code execution or
bring offensive artifacts into builders. Factory output becomes a production
fix only through a separate exact target release and independent effect checks.

## Target environments, adversary tooling and the three modes

| Mode | Factory boundary |
| --- | --- |
| `learning` | Written designs, templates and scenarios only; no infrastructure provisioning or live deployment |
| `training` | Separately authorized ARDEX factory and synthetic target infrastructure; any live sparring (against ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, or equivalents) remains in its dedicated approved range |
| `operation` | Separately authorized private capacity for a real customer's defense; the adversary is unmanaged and training results are not operational proof |

The target environment provides the simulated or authorized organization/asset
context, not ARDEX's credentials, permissions or deployment authority. Verify
that the actual target inventory and data are authorized and synthetic before a
training run. Under [strict separation](adversarial-separation.md), no ARDEX
component may inspect an offensive-tool checkout or communicate with an
adversary runtime, directly or through a helper. Defense inputs and actions go
through explicitly authorized target assets, data, code, platforms and
infrastructure only.

Keep ARTEX execution outside factory build/validation workers and ordinary CI.
The [lab protocol](lab-protocol.md) separately gates provenance, acquisition,
dedicated isolation, exact run release, independent telemetry and operator
control of both participants. Synthetic/inert evaluation remains the default.
Those ARTEX duties belong solely to an independent supervisor outside ARDEX;
factory workers cannot request adversary control or consume attacker-private state.
Only reviewed defensive artifacts and explicitly released scenario/telemetry
derivatives cross the lab transfer boundary, with digests and custody. No route
from an adversary-controlled target to factory management, secrets or release
services is permitted; narrow training deployment/collection paths need
independent isolation checks. Keep evaluator ground truth out of defender inputs.

Moving a candidate from training to operation requires a reviewed derivative
with new destination scope, compatibility/effect evaluation and approvals.
Do not reuse a training deployment credential, authorization or success claim.

## Provisioning and bounded scale-up

Use the [five interaction ceilings](interaction-levels.md) for every actual
infrastructure effect as well as target deployment. Factory provisioning is not
an L1 read. Configuration changes and topology creation/redesign must receive
their reviewed L4/L5 classifications as applicable; "internal factory work"
does not bypass the catalog or approval. Factory and defended targets have separate
policy bindings; a higher ceiling on one does not raise the other.

Each provision/resize proposal pins the existing mission-task/plan revision,
provider or on-premises boundary, approved parent scope, regions/networks,
exact resource specification/count delta, image/source/recipe/dependency
digests, required identity and policy, risk opinion, start/expiry, idempotency
key, readiness checks and recovery/cleanup plan. Proposed new resources must be
within an authorized creation scope; reconcile actual provider identities into
protected inventory before admitting them as usable capacity. Names/tags alone
do not establish ownership.

Require explicit finite limits for resource counts, concurrency, CPU/memory/
storage, job/run duration, scaling rate, retries, artifact retention and spend.
Name units, accounting window, budget owner and cost assumptions, including
persistent storage/egress costs. Reserve capacity/budget before dispatch;
count pending and uncertain allocations against the limit until reconciled.
Serialize or atomically account competing requests so duplicate events and
concurrent proposals cannot multiply allocations. A timeout is not permission
to retry creation blindly or release its reservation.

Reusing already approved capacity within its job/scope/resource limits can be
scheduled; creating or resizing capacity still needs an exact released action.
Quota headroom, urgency, factory health and antigen confidence are not approval.
If limits, ownership, accounting or authorization are missing/stale, block new
provisioning and report the gap. New scope, parameters, digests or topology need
new review; no automatic fallback to another region, account, customer or tool.

## Release, outcomes and factory retirement

Trace each output from exact source/recipe/dependency revisions and scoped
worker identity to immutable artifact digest, independent checks, antigen/control
revision, proposal/decision, execution, target validation and confidence.
Preserve failed and inconclusive checks. Model-generated changes remain
untrusted proposals until reviewed; a build must not execute arbitrary model
commands. Pin reviewed tools and defensive recipes; integrity/attestation
checks do not by themselves prove an artifact is safe or effective.

A successful factory build does not approve a rollout. Bind each deployment
to the exact checked digest, target state and staged blast-radius limits.
Unknown/partial effects stop dependent rollout until reconciled. Independently
verify both path interruption and retained business functions; risk owns the
continuous [antigen-confidence assessment](../collaboration/antigen-confidence.md).
Map defensive work to D3FEND where justified, otherwise explicitly unknown;
taxonomy labels and artifact counts cannot stand in for effect.

Budget, lease or authority expiry stops new ineligible work and triggers the
approved drain/stop process, not blind deletion. Preserve evidence/legal holds,
reconcile running jobs and uncertain allocations, and escalate to the owner.
Deprovisioning requires its own exact authorization and inventory checks;
do not delete resources merely because a label resembles a factory resource.
Retiring factory capacity must not remove already deployed protection from a target
or customer. Removal/rollback of target controls is a separate risk-reviewed
action that may restore exposure.
Before retirement, check live dependencies on artifact retrieval, signing/trust,
telemetry and update services. Preserve them or separately approve a migration
with independent continuity checks; an apparently disposable registry or worker
may support an active defense. Include retained-service costs in the plan.

## Existing roles and reporting

Command and control owns the capacity question, priorities, budget/readiness
picture and bounded missions. Response authors factory infrastructure and
deployment proposals plus defensive-antigen definitions. Victim profiler
qualifies resource/target dependencies; risk evaluates cost, disruption and
consequences. Detection, investigation and vulnerability management provide
independent checks within their scopes. Activate other roles only when needed.
Trusted services/operators retain approval, provisioning, credential release,
artifact receipts and execution authority. No tenth specialist is introduced.

Use existing `mission-task`, `action-proposal`, `kill-chain-antigen`, `security-kit`,
`execution-result`, `validation-result`, `agent-assessment` and
`situation-report` records. Show requested/approved/observed capacity, pending/
unknown allocations, queues, budgets, deadlines, isolation health, artifact
lineage, decisions and owned blockers. Keep build status, deployment status,
verified defense and confidence separate. A stopped factory is not a stopped
attacker or a statement that existing protection has disappeared.
