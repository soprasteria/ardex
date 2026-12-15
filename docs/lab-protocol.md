# Isolated research and evaluation protocol

This document authorizes no acquisition or execution and provisions no lab.
The current developer/shared host and ordinary CI are not approved labs.
Do not download, clone, unpack, install, build, import, or execute ARTEX or other
offensive artifacts there.

This protocol governs execution in [`training` mode](operating-modes.md).
Reviewing it or writing a scenario is `learning`; neither authorizes a run.
Actual hostile activity on real business systems is `operation`, not sparring.

Apply [strict adversary separation](adversarial-separation.md). All offensive
tool provenance, acquisition, execution and control procedures below (whether
for ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, or equivalent offensive
frameworks) belong to an independent authorized lab supervisor outside ARDEX.
ARDEX cannot perform or delegate them, inspect an adversary-tool checkout,
contact its runtime or receive its private state. Its environment-facing inputs
and defensive actions go only through explicitly authorized target assets, data,
code, platforms and infrastructure.

## Managed adversarial sparring

An authorized lab operator controls both participants' infrastructure, scope,
start/stop, resources, and reset through controls outside either model. Record
the offensive-tool artifact and ARDEX revisions, scenario/configuration, synthetic target
inventory, ground-truth/evaluator references, permitted interactions, duration,
and independent stop evidence in the run release.

Keep that complete release in the supervisor's boundary. ARDEX receives an
opaque run reference and its defender-specific target scope/constraints only,
not attacker-private configuration, artifact contents or evaluation answers.

Separate attacker, defender, and evaluator identities and data; do not leak
scenario answers into defender context. The operator's ability to stop both
participants and prevent restart must be verified before execution. A cooperative
ARTEX response is not proof of control. Failed isolation stops the exercise
and invokes the lab incident process; never relabel the run as operation.

### Independent evaluation duties

Keep the following duties explicit, even when their implementation is not yet
selected. They are not new ARDEX specialist roles or installed services.

| Duty | Boundary |
| --- | --- |
| Synthetic environment builder | Supplies versioned targets, constraints, benign workloads, and a recoverable baseline; does not certify ARDEX's success |
| Adversarial participant | Operates only within the released training scope; cannot change isolation, evaluation criteria, or stop controls |
| ARDEX defender | Uses only its permitted observations and actions; receives no hidden scenario answers or evaluator authority |
| Independent supervisor/evaluator | Controls the approved exercise outside both participants, protects ground truth, and compares independent observations with predefined criteria |

Separate identities, configuration, participant context, evidence access, and
management paths. Keep construction scenarios distinct from held-out evaluation.
Neither participant may rewrite the released scenario definition, expected
outcome, or scoring criteria to turn its own result into success. Record
evaluator independence and any leakage or comparison limitations; contaminated
runs cannot establish held-out performance.

### Scenario and comparison matrix

Before release, bind each comparison to the exact scenario, ARDEX revision,
adversarial artifact or synthetic behavior model, target platform/mapping,
configuration, telemetry coverage, resource/time limits, and evaluation method.
Record repeated-run counts and seeds where applicable, plus uncontrolled
variation. Compare observed path interruption and retained benign function,
not participant self-reports or aggregate activity volume alone.

Include bounded synthetic business constraints, imperfect inventories, and
partial telemetry as well as clean baselines. Represent weaknesses through
inert models first; scenario realism never justifies weakening lab isolation.
Vary behavior-preserving identifiers and target mappings in held-out cases.
If platform placement changes, revalidate applicability and isolation; moving
participants between platforms does not exchange their roles or permissions.

For deception comparisons, predefine the baseline, observable interaction and
protected-system measures, and stopping window. More decoy activity or emitted
success cues do not prove diversion, attacker belief, or time gained. Report
inconclusive comparisons when coverage or differing conditions prevent inference.

Missing infrastructure ownership, onboarding approval, quota, or platform
support blocks the affected run. Record the prerequisite owner and next decision;
urgency does not authorize new tenants, services, or external connectivity.

## Factory-assisted defense of synthetic targets

An [ARDEX defensive factory](defensive-factory.md) may prepare, build and
independently check defensive candidates for an explicitly authorized
target environment. Factory provisioning and target deployment retain
their separate scope, budget, policy and action-release requirements.

The factory is not the ARTEX execution lab. Do not place offensive artifacts
on its builders, ordinary validation runners, developer hosts or CI. Live
sparring needs every gate below, operator control of both participants and
separate evaluator ground truth. Transfer only reviewed defensive artifacts
and explicitly released scenario/result derivatives with integrity/custody
checks; no shared credentials, host mounts or adversary route into factory
management. A source checkout or provisioned runner is not lab authorization.

## Evaluation ladder

1. **Synthetic telemetry:** fabricated events representing documented behavior.
   This is the default and does not require offensive artifacts.
2. **Inert replay:** previously approved, sanitized telemetry replayed into an
   offline ARDEX evaluator. This does not execute the observed attack.
3. **Live artifact evaluation:** only when the first two cannot answer a specific
   defensive question, and only after every gate below is independently approved.

Keep results distinct. Synthetic detection success does not demonstrate that
ARDEX detects a real ARTEX release or prevents an intrusion.

## Gates and stop conditions

| Gate | Required evidence before proceeding |
| --- | --- |
| Research purpose | Defensive question, expected telemetry, necessity, success and stop criteria |
| Authority | Bound `training` mode, named operator and independent approver, owned lab assets, exact scope and time window |
| Provenance and licensing | Verified source, immutable identity, legal right to obtain and evaluate, artifact handling classification |
| Acquisition readiness | Dedicated acquisition/quarantine station, approved exact sources, restricted egress, encrypted custody storage |
| Execution readiness | Dedicated lab, verified isolation, telemetry, snapshots, local dependencies and recovery plan |
| Run release | Exact artifact digest and configuration approved for the exact lab and scenario |
| Closure | Results reviewed, infrastructure reset, evidence retained or destroyed under policy |

Use the [authorization](templates/authorization.md) and
[research record](templates/research-record.md) templates in the approved private
system. Initial acquisition authorization can identify an approved source and
immutable release/commit before its local digest is known; execution requires
the recorded digest and a separate run release.

Stop on uncertain provenance, missing license rights, expired authority,
unexpected networking, failed telemetry, scope drift, containment failure, or
uncontrolled process behavior. Do not weaken containment to make an artifact run.

## Finding and recording ARTEX versions

The [cited CISA advisory](threat-intelligence.md) names ARTEX but does not establish
a canonical download location, release list, or artifact checksums. Those facts
are unresolved; no repository or package with a matching name is trusted by default.

Treat forks, variants, and materially changed configurations as distinct research
subjects until their relationships are evidenced. Record known lineage and
unresolved identity separately from observed behavior. Evaluation of one pinned
subject does not cover all similarly named projects, later revisions, or model
configurations; publish tested and untested scope rather than a family-wide claim.

Before acquisition:

- Establish the source through primary publisher information and independent
  corroboration. Record who verified it and what remains uncertain.
- Check licensing, redistribution terms, organizational policy, and customer
  authority. Do not bypass access controls or assume publicly visible means
  legally redistributable.
- Pin an immutable commit or release artifact, not a moving branch or "latest".
  Record source URL, release identity, retrieval time, signature/attestation if
  provided, dependencies, model requirements, and verification outcome.
- For a recovered incident sample, use the customer-authorized evidence channel
  instead of public-source acquisition. Preserve its original custody record;
  a publisher version may remain unknown.

During approved acquisition, use the dedicated station with only explicitly
approved source access. Do not run installers, hooks, builds, or artifact code.
Quarantine the original, compute SHA-256, verify available publisher signatures
against independently trusted keys, and compare provenance evidence. Never treat
a matching hash alone as proof of a benign or authentic artifact.

Acquire required dependencies through the same review process and pin them.
Transfer approved artifacts into the offline lab through controlled media or an
approved one-way process. Record custody and recheck digests at the destination.
The acquisition station must not bridge the lab and production networks.

## Minimum execution-lab controls

- Dedicated, organization-approved infrastructure separate from developer
  machines, ordinary CI, other customers, and production management networks.
  Use disposable VMs on a hardened dedicated hypervisor, or dedicated hardware
  where the risk requires it. Containers alone are not the isolation boundary.
- Default-deny ingress and egress enforced outside the guest. No public internet,
  corporate/customer routes, production DNS, cloud metadata, or production APIs.
  Explicitly account for IPv4, IPv6, DNS, proxies, and alternate interfaces.
- No host folders, clipboard sharing, host credentials, SSH-agent forwarding,
  Docker socket, production volumes, or shared cloud identities.
- Only owned, synthetic target systems on isolated segments. No real customer
  identities, evidence, passwords, or externally routable targets in scenarios.
- Approved local model/service emulators with synthetic inputs only. If an
  artifact needs an external model or internet service, emulate it safely or
  mark the experiment blocked; do not enable external access.
- Passive network and host telemetry collected in a separately protected lab
  boundary. Any necessary collector flow must be narrow, explicitly approved,
  and unable to provide a route into enterprise systems.
- Clean baselines, verified snapshot/restore or rebuild procedures, resource
  limits, a fixed run duration, and a host-level network disconnect/stop control
  available to a supervising operator outside the guest.

## Before each run

Independently verify the actual controls, not just a configuration file. Record:

- Denied outbound and inbound paths using benign probes and controlled test
  endpoints; no broad scanning or traffic to unrelated third parties.
- No path to production/management interfaces or metadata, and no alternate
  route around the boundary.
- Telemetry reception, time synchronization to an approved lab source, storage
  capacity, and operator access to the stop control.
- An exercised out-of-band stop for both participants and clean restoration using
  a benign workload.
- Artifact/dependency/configuration digests matching the signed run release.

Do not run if any check fails. Network isolation must remain independently
observable throughout the experiment.

## Run, review, and close

The approved lab operator executes only the authorized scenario. A coding agent
or repository instruction cannot substitute for run authorization. Keep
supervision, time limits, and telemetry active; prevent access to secrets and
production resources. This repository does not include offensive launch commands.

Compare captured behavior with expected observables, include failed detections
and false positives, and record the exact ARDEX revision and experimental
limitations. Keep raw artifacts, full logs, captures, snapshots, and operational
commands in restricted systems, not Git or external model context.

On a stop condition, isolate using controls outside the guest, prevent further
runs, preserve necessary evidence, and invoke the lab incident process. Do not
immediately erase a potentially escaped or compromised environment.

After review, rebuild from a verified clean baseline and account for every copy
of the artifact and run data under retention rules. Only release-approved
synthetic fixtures, sanitized findings, detection changes, and aggregate metrics
may return to this repository. Re-run the gates for each new version or material
configuration change; an earlier approval is not blanket permission.
