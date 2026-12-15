# Attack Kill Chain Antigens and security kits

ARDEX's main objective is to turn **Attack Path DNA into Attack Kill Chain
Antigens** and then into **security kits** that inoculate authorized
infrastructure, so that the modeled attack cannot reach its objectives:

- An **Attack Kill Chain Antigen** (`kill-chain-antigen`) is platform-independent.
  For one exact DNA revision, it states which kill-chain links to break, the
  required defensive effect, and the verified [MITRE D3FEND](taxonomy-mapping.md)
  techniques that achieve it.
- A **security kit** (`security-kit`) is the versioned, platform-specific package
  for one infrastructure and platform (`<infra-key>`/`<platform-key>` from the
  victim profile). It assembles **defense posture items** (`posture-item`:
  plans, scripts, playbooks, configurations, patches, hardening) that implement
  one or more antigens.

Posture items, antigens and kits follow one lifecycle: `todo`, `designed`,
`developed`, `deployed`, `tested`. Their storage is defined by the
[mission data model](../specs/ardex-data/definitions/mission-data.md)
([decision 0015](../docs/decisions/0015-continuous-stix-graph-and-role-data-products.md)).
Hunting and investigation supply the evidence; verified prevention and retained
business function are the intended result.

"Antigen" and "inoculation" are engineering metaphors. An antigen is a defensive
control specification, not an offensive payload, self-spreading agent, or
universal immunity. This repository currently documents the lifecycle only;
no package builder, deployment service, or protection is implemented.

## From behavior to a control

For an exact [DNA revision](attack-path-dna.md), identify the prerequisites,
transitions, and outcomes that a defender can constrain. Map each proposed
control to graph node/edge IDs and explain **why it prevents progression**.
Removing an observable or stopping an alert is not the same as breaking a path.
An optional step or a mere temporal relationship is not a proven choke point.

Consider all known branches within the claimed scope. Mark unsupported paths,
pre-existing access, inferred dependencies, and bypass possibilities explicitly.
If necessary dependencies are unproven, the claimed interruption remains a
hypothesis until evaluated. Do not delay urgent authorized containment while
waiting for a complete DNA or antigen.

An antigen may combine supported patches, least-privilege restrictions,
authorization policies, service/configuration hardening, or segmentation,
together with health and recurrence monitoring. Detection-only rules are
supporting visibility, not preventive protection. Deception remains a separate
approval-gated control; apparent success does not establish denied real access.

Where a corrective code change is necessary, use the
[defensive patching workflow](../docs/defensive-patching.md): authorized source
review or reverse engineering, a reviewable patch, isolated build, independent
checks and separately approved production rollout. Bind the exact correction
and running artifact to the modeled path and applicable platform; a patch is
not an antigen with verified preventive effect merely because it compiled or
installed. Existing supported fixes remain preferable when adequate.

| Layer | Requirement | Record |
| --- | --- | --- |
| Portable intent | DNA path/dependency to interrupt, required defensive effect and D3FEND techniques, independent of fixed IOCs | `kill-chain-antigen` |
| Platform mapping | Verified capabilities, versions, configuration, dependencies, supported controls, and known limitations | `security-kit` per infrastructure/platform |
| Bound package | Exact defensive configuration/content revisions and digests, targets, preconditions, ordered changes, and recovery plan | `security-kit` assembling `posture-item` records |
| Effect evidence | Independent path-interruption and legitimate-service checks for that package, target, and observation window | Test records referencing `validation-result` |

The same intent can yield different packages for a host, cloud service, or
business application. An unsupported control is a blocker, not permission to
invent a connector or silently deploy a weaker substitute. IOC enrichment may
complement the package; changing an IP/hash alone must not defeat the stated
behavior-based protection.

## Build, evaluate, approve, apply, verify

1. **Derive:** investigation supplies and qualifies the DNA, with its
   embedded ATT&CK/CAPEC context. Vulnerability management identifies applicable interruption points
   and controls; victim profiler confirms platform and business dependencies.
2. **Specify:** response owns the `kill-chain-antigen`, `security-kit` and
   `posture-item` records, with exact inputs,
   effect hypothesis, platform mappings, change dependencies, business limits,
   rollback/recovery, stop conditions, and independent acceptance criteria.
3. **Evaluate:** use synthetic/inert scenarios first, with baseline and
   changed-state observations, held-out behavior-preserving variants, alternate
   paths, and legitimate workflows. Lab activity requires separate authorization;
   training evidence never proves an operational deployment's effect.
   Any live evaluation change uses the same proposal/approval/executor gates;
   the evaluation plan itself grants no authority.
4. **Approve:** response proposes bounded atomic changes referencing the exact
   antigen. Risk evaluates disruption and residual exposure; the coordinator
   assembles the decision packet. Independent policy and authenticated human
   approval bind exact targets, parameters, digests, dependencies, and expiry.
5. **Apply:** only the separate constrained executor may enact approved changes.
   Preflight rechecks actual target state, compatibility, integrity, and authority.
   Use bounded rollout stages; each action needs its own valid release under
   the existing response gates. Never extend to unapproved targets.
6. **Verify and maintain:** independent validators compare effects and retained
   business function, monitor recurrence/drift, and feed new observations back
   into DNA and antigen revisions. Keep results separate from the package.

Partial or unknown execution blocks dependent rollout until reconciled. Audit
or required telemetry loss stops further deployment and invalidates any current
claim that depends on missing evidence; it does not imply that protection has
disappeared or authorize automatic removal of existing controls.

Rollback is a scoped, approved change, not an unconditional safety switch:
it may restore an attack path. Record an owner-approved recovery procedure and
alternative protection, and recheck policy before applying it. Stop means stop
new dispatch and reconcile effects, not silently undo completed changes.

## Scale preparation and development only when needed

Use an [on-demand defensive factory](../docs/defensive-factory.md) when a
documented bottleneck justifies additional preparation, build or validation
capacity. Pin source/recipe/dependency revisions, immutable output digests,
scoped worker identities and independent checks to the resulting package.
Factory creation/resizing and target deployment are separate approved actions.

An available runner or a successful build does not change this lifecycle's
release, business-function, confidence or mode gates. Keep ARTEX evaluation in
the separately approved lab, not factory builders. Retiring the factory must
preserve deployed defenses and their required artifact/telemetry dependencies.

## What "ARTEX inoperative" must mean

Report **the specified attack paths prevented within the verified scope**,
not that ARTEX or every future adversary action is globally impossible.
Each effect claim identifies the DNA and antigen revisions, actual control
state, platform/targets, tested paths and variants, verification method,
observation window, legitimate-service results, and residual/unexamined paths.

Reuse the existing `validation-result` outcomes: `passed-within-scope`, `failed`,
`inconclusive`, or `blocked`. Installation, a success response, a blocked single
probe, or silence in telemetry cannot alone justify a prevention claim. An
antigen deployed after compromise does not prove eviction, revoke all surviving
sessions, or remove unknown persistence; those require separately verified work.

Measure path interruption and recurrence with explicit tested/applicable
denominators, false blocking, service disruption, and evidence freshness.
Count unavailable, untested, and failed mappings separately; do not turn package
counts or an empty denominator into immunity.

Changes to DNA, platform state, controls, or business dependencies trigger
reassessment. Material changes invalidate affected pending approvals and current
effect claims; a new revision never updates deployed controls automatically.
Retain historical results and give residual exposure an owner and deadline.

## Always report success confidence

Follow [continuous confidence reporting](antigen-confidence.md) from the first
proposal throughout evaluation, rollout, and monitoring. Risk evaluation authors
independent `antigen-confidence` revisions; the coordinator keeps their level,
scope, basis, freshness, limitations, and next review visible to authorized users.
Report `high`, `medium`, `low`, or `unknown`, not invented success percentages.

An initial missing assessment and a stale/invalidated one must visibly show
current `unknown`; preserve last-known ratings as historical and keep failures
explicit. Refresh on evidence/state changes and a bounded approved cadence.
Prediction, execution outcome, verified effect, and confidence are distinct;
no rating automatically authorizes deployment or guarantees future protection.

## Boundaries and records

Use the [operational contract](contracts/operations.md) and shared envelope.
Keep definitions in the private case's `decisions/`, executor records in
`executions/`, and evidence in its protected store under the
[existing layout](storage.md). Current deployment/effect summaries are derived
views, not authority. Required supporting artifacts use approved private stores
and integrity checks, never arbitrary scripts generated or run by a model.

Learning produces designs only; training uses isolated authorized targets;
operation uses real customer scope and the independently enforced control plane.
Reuse across customers/modes requires reviewed derivatives and new destination
bindings, platform evaluation, and approval. Shared DNA is not shared authority.

Use the [blank template](templates/defensive-antigen.md) and
[synthetic example](examples/defensive-antigen.md). The
[proposed decision](../docs/decisions/0002-dna-derived-defensive-antigens.md)
requires maintainer/security review before runtime implementation.
