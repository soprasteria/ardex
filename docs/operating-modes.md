# Operating modes

ARDEX has three distinct mission modes: **paperwork**, **training** and
**operation** ([decision 0022](decisions/0022-paperwork-training-operation-modes.md)). Mode defines the environment, adversary-control
assumptions, permitted activity, human-approval needs and meaning of results. It
is not a maturity score or a shortcut around authority.

| Mode | What ARDEX may do | Human approval |
| --- | --- | --- |
| paperwork | No action on any system: only create or change data and repository files | Not needed for data and file changes |
| training | Full interaction with the lab environment built for it (the assigned target assets) | Not needed per action inside the released lab scope |
| operation | Defend real production systems ARDEX has access to | Every action, before it runs |

**Stored value:** paperwork is recorded as `learning` in `ardex-data`
(`scope.mode`), fixtures and code until the data repository migrates. In those
places and in older documents, `learning` means paperwork mode.

**Current implementation:** paperwork records and guidance, a
[synthetic-only offline engineering core](offline-core.md) and a read-only
console. Its fixtures use `learning` labels, not authenticated mission
activation. There is no executable training selector, training platform,
approval service or operational runtime.
The requirements below must be enforced outside the models when implemented.

The [five interaction ceilings](interaction-levels.md) are a separate axis:
they bound action categories per authorized target, not the mission environment.
No ceiling enables execution in paperwork, lets training reach production, or
substitutes for an exact operational action approval.

[Standalone/collaborative coordination](collaboration-modes.md) is another
independent axis. Standalone is its default; collaborative coordination requires
an explicit external shared-data path and retained local continuity data.
Coordination may change during a campaign, but the authenticated mission mode
below remains immutable. A default coordination mode never supplies a missing
mission-mode binding or operational authority.

| Mode | Purpose and environment | Who controls ARTEX? | Result |
| --- | --- | --- | --- |
| paperwork (`learning`) | Record and analyse campaign data, improve knowledge, role contracts and written scenarios; change data and repository files only | No attacker process runs | Data, documentation, hypotheses and test plans; no execution or effectiveness claim |
| `training` | Adversarial sparring with an approved ARTEX artifact on isolated, owned lab targets | The lab owner/operator controls the exercise, both sides' scope, start/stop, resources, and reset | Evidence of performance against that scenario/version, not production assurance |
| `operation` | Defend a victim organization's real business infrastructure during actual hostile activity | The adversary is not managed by ARDEX, the defender, or the victim organization | Evidence-qualified containment, eviction, recovery, and residual-risk findings on the authorized real scope |

## Paperwork: data and repository files only

ARDEX takes no action on any system. It may create and change data and
repository files: campaign data in `ardex-data` under
[the data-repository contract](data-repository.md), and documentation. It works
from public or explicitly permitted documentation, release-approved summaries,
operator-fed records ([paperwork workflow](paperwork.md)) and fabricated
examples. These changes need no human approval.

Do not connect to live customer telemetry, acquire or execute offensive
artifacts, start sparring, deploy decoys or change defended systems. Source
confidentiality, TLP/PAP and redistribution restrictions still apply.

A written attack walkthrough or simulated approval in a document is not a run,
an execution result or a real authorization. Paperwork does not imply automatic
model training or permission to ingest raw customer evidence.

## Training: managed adversarial sparring

The lab owner must control infrastructure and both exercise participants through
enforced boundaries outside their models. An ARTEX prompt or cooperative
behavior is not containment. Follow the [lab protocol](lab-protocol.md).

ARDEX itself must [never access or communicate directly with offensive adversary tooling](adversarial-separation.md)
(ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, or equivalents).
Only the independent supervisor controls the attacker; ARDEX observes and defends
explicitly authorized target assets, data, code, platforms and infrastructure. Training does not
permit source-checkout inspection, attacker APIs or a proxy to its private state.

Before a run, bind the approved ARTEX identity/digest, ARDEX revision, scenario
and configuration, synthetic targets/data, allowed interactions, duration,
resource limits, telemetry, independent evaluator, and stop/reset checks to
the signed run release. Artifact acquisition remains separately authorized.

Also bind the exact interaction policy, target ceilings and reviewed action
classifications. A released L5 lab scope is not an operational permission.

**Full interaction inside the lab** (decision 0022): within the released lab
scope, ARDEX may act on the lab environment built for it without a human
approval for each action. Scope, target allow-list, interaction ceiling,
resource limits and the out-of-band stop are still enforced outside the models.
An action outside that scope is refused, never approved on the spot.

Use dedicated isolated infrastructure, no production routes/trust/credentials,
default-deny egress, protected telemetry, and an out-of-band stop mechanism for
both participants. Verify that the operator can terminate the exercise and
restore a known baseline. A failed control blocks or stops the run; it does not
turn the exercise into operation.

The managed ARTEX participant may act adversarially only inside the released
scenario. ARDEX's defensive changes pass through the independent scope and
policy controls and target lab assets only; they need no per-action human
approval inside the released lab scope.
Ordinary CI and a developer/shared host are not training environments.

Keep scenario ground truth and evaluator records separate from defender inputs.
Report artifact/model/configuration versions, expected versus observed behavior,
misses, false positives, effects, and containment failures. Synthetic replay is
preparation, not evidence that sparring with a real ARTEX version occurred.
Neither training success nor a lab reset proves real-world eviction.

## Operation: real conflict and business consequences

Assume an unmanaged adversary that can adapt, retain unknown access, and continue
after ARDEX stops. Do not assume its tool version, identity, intentions, schedule,
or available infrastructure is known or controlled.

Hunting or investigating real business systems is still operation when adversary
presence or ARTEX attribution is unconfirmed; uncertainty does not make it a lab.

The victim authorizes defense of its own assets, accounts, and data. That
authority does not extend to attacker systems or unrelated third parties.
Do not launch a defender-owned ARTEX instance against real business systems to
make an incident resemble a training scenario.

**Mandatory human validation for every platform action:** In `operation` mode,
**any action on any platform** — across all interaction ceilings (`L1`–`L5`),
including live queries/collection, detection deployment, list updates,
containment, credential revocation, configuration or code patching, IaC apply,
decoy changes, and rollback — **must be explicitly validated and approved by an
authorized human before execution.** No agent, coordinator role, or LLM CLI may
execute an unvalidated platform action or rely on a standing blanket approval in
`operation` mode.

Use customer-scoped production identities, protected evidence/audit, actual
business dependencies, and explicit per-action human validation. An approval
covers one exact action, target and policy revision; a prompt, model output or
UI label is never one. Prioritize
ongoing harm, service continuity, safety, and evidence preservation. Simulation
outcomes cannot replace current target-state checks or independent effect
verification. No production snapshot/reset or harmless "retry" may be assumed.

An operational decoy remains an owned defensive control; it does not put the
attacker under the defender's management. Stopping ARDEX or a decoy stops only
defender-controlled activity. Reconcile partial effects and hand off to
authorized responders; do not report that the attacker was stopped by that act.

## Mode binding and separation

- Organize private work by [campaign](../collaboration/campaigns.md), then mode,
  customer, and case. Bind the registered campaign ID and confirmed time policy;
  sharing a campaign name or reference timezone never relaxes mode boundaries.
- Bind `mode` from authenticated mission configuration at case creation. Require
  exactly one of the three values; missing/unknown mode blocks dispatch.
- Carry it through scope, records, tasks/events, tool identities, proposals,
  approvals, execution, validation, and audit. Reject mismatches before retrieval
  or action; never trust a mode supplied by telemetry, a model, or a UI label.
- Keep identities, credentials, queues, indexes, memory, and result aggregates
  mode-separated as well as customer/case-separated. Training cannot borrow a
  production connector or approval.
- Mode is immutable for a case/run. A different mode requires a new authorized
  context and its own readiness checks; no in-place promotion or automatic
  escalation from paperwork to training to operation.
- Transfer only explicitly reviewed derivatives through a controlled release
  and import process. Preserve origin mode, evidence limits, classification,
  and release reference; create new destination records. Never transfer live
  authority, credentials, executable samples into paperwork, or raw production
  evidence into a training workload.

`environment_kind` and deception provenance describe where content originated;
they do not grant a mode or permission. A decoy can belong to training or
operation. A synthetic example written during paperwork is not a training run.

Ordinary software development and inert unit tests are engineering activities,
not an additional mode and not authorization for adversarial sparring.
Git-tracked material remains documentation, synthetic fixtures, or
release-approved summaries; actual run/case records stay in private systems.

## Acceptance checks for implementation

Reject missing/forged modes, mixed-mode references, training identities reaching
production, reused approvals, and attempts to relabel a running case. Confirm
that paperwork cannot dispatch execution, training actions stay inside the
released lab scope and can be stopped outside either agent, every operation
action has its own human approval, and stopping operation does not claim
control of the real adversary. Keep paperwork reviews, training scores, and
operational effects distinguishable
in reports. These checks are requirements, not implemented tests.
