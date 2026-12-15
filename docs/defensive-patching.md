# Code analysis, reverse engineering and production patching

When required for an authorized **L5 full-engagement** defense, ARDEX must support
the complete path from reading or reverse engineering the defended software,
through producing a corrective patch, to deploying it in production and
independently verifying its effect. It must not stop at recommending a fix when
the required implementation, authority and validation are available.

**Status: documentation-only capability.** No code-analysis tooling, patch
builder or production deployer is implemented. This workflow refines the existing
[interaction ceilings](interaction-levels.md), [antigen lifecycle](../collaboration/defensive-antigens.md)
and [factory design](defensive-factory.md); it creates no new agent, generic
shell, approval authority or permission to access customer code.

## Scope and level boundaries

L5 includes reviewed code modification/deployment already permitted as a category
at L4. An ordinary application patch does not become L5 merely because its author
used reverse engineering. Classify each actual effect: source retrieval may be
an authorized L1 read; deploying a reviewed code change is normally L4;
destructive replacement or architecture/topology redesign requires L5.
An end-to-end L5 plan never releases all of its steps automatically.

Production deployment is `operation`, with exact customer/asset authorization.
Learning produces designs only; training uses isolated synthetic targets.
Training results, a high confidence rating, source access or a successful build
cannot supply production authority. Live customer response is never performed
from this repository's coding-agent session.

Before analysis, establish the software owner, permitted source/artifact locations,
exact component/version and deployed identity, defensive purpose, processing
boundary and applicable rights to inspect, reverse engineer, modify and deploy.
Record license, redistribution, support and maintenance restrictions. Missing or
uncertain rights, provenance or customer scope block the affected work; owning a
host does not automatically confer rights over every installed component.

[Strict adversary separation](adversarial-separation.md) remains absolute:
the defended target code/assets may be in scope, never direct access to an
offensive tool's checkout, runtime or private state. Reverse engineering and L5 do not waive this
boundary or permit a helper to fetch adversary internals.
Customer source, binaries, decompiled output, diffs, build logs and packages are
private derivatives under [data handling](data-handling.md), not material for
this repository, public CI, external models or this conversation. Use approved
private tools and storage. This specification contains requirements and synthetic
examples; the offline engineering core does not process customer code or evidence.

## Choose the smallest effective treatment

Compare a trusted vendor fix, configuration/compensating control, a source patch,
and an authorized binary-level correction against the evidenced weakness,
urgency, compatibility, business impact and long-term maintenance cost. Prefer
an adequate supported fix; do not delay already authorized containment while
developing a custom patch. A temporary mitigation is not a repaired code defect.

When source is available, review the pinned source and its relationship to the
deployed artifact. Otherwise, authorized static reverse engineering may establish
interfaces, control/data flow and the violated security invariant. Keep recovered
structure, observed behavior and hypotheses distinct: decompilation is not proof
of the original source or complete understanding. Unresolved behavior that
prevents a defensible patch or validation plan remains a blocker.

Treat inspected code, build instructions and dependencies as untrusted inputs.
Use approved isolated analysis/build environments with no production route or
credentials. Static inspection does not authorize executing the inspected code;
dynamic analysis needs separately reviewed isolation, inputs and run limits.
Do not attach debuggers, inject instrumentation or reproduce exploit behavior on
production under a "read-only analysis" label. Offensive artifacts, including
ARTEX, stay outside developer hosts, ordinary CI and factory workers and remain
subject to the separate [lab protocol](lab-protocol.md).

## End-to-end release workflow

```text
Authorized component + evidence -> source review / authorized reverse engineering
    -> root-cause finding and smallest corrective patch
    -> reviewed diff/transformation + isolated build + immutable candidate
    -> independent security, compatibility and business-function checks
    -> exact production proposal + risk review + human/policy release
    -> constrained staged deployment -> independent running-state/effect checks
    -> monitored maintenance, upstream replacement or authorized recovery
```

1. **Establish the baseline.** Pin source revision, original artifact digests,
   dependencies, build recipe/toolchain, configuration, platform/ABI and affected
   deployments. Compare with trusted provenance; a copy from a compromised host
   is evidence, not automatically a trusted build input. Preserve originals,
   custody and relevant legal holds before any replacement.
2. **Produce the patch.** Link the change to an evidenced weakness and, where
   applicable, the exact DNA path/antigen revision. Deliver a minimal reviewable
   source diff and rebuild instructions, or a justified reproducible binary
   transformation with exact before/after digests and compatibility limits.
   Specify the security invariant restored, intended behavior, tests and residual
   paths. Do not silently weaken authentication, authorization, audit or other
   controls to make the symptom disappear.
3. **Build and independently validate.** Use pinned reviewed recipes and
   dependencies in approved isolated capacity; an [on-demand factory](defensive-factory.md)
   is optional when existing capacity is insufficient. Produce immutable artifacts
   with source/build provenance. Independent reviewers/validators, not the patch
   author or builder alone, check the change and its outputs. Use safe synthetic
   regression cases that distinguish the defective baseline from the correction,
   plus legitimate workflows, compatibility, performance and recovery checks.
   Unknown or failed mandatory checks block release. No weaponized proof of
   concept or production exploitation is required or authorized.
4. **Prepare the production release.** Bind exact candidate digest, checked
   diff/transformation, recipe, validation results, current target state,
   dependencies, deployment stages, observation windows and abort thresholds.
   Assess restart/session effects, data/schema migration, service availability
   and accepted outage/data-loss limits. Verify recovery access and a tested
   rollback or forward-recovery/replacement plan; a backup's existence is not
   restoration proof. Destructive or irreversible effects retain L5 exceptional
   review. Obtain independent risk advice, exact authenticated human approval
   and current policy release through the existing control plane.
5. **Deploy through the constrained executor.** Recheck authority, artifact
   integrity, target compatibility/state, audit and required telemetry immediately
   before each released stage. Use the approved release/signing and deployment
   mechanisms; never bypass signature enforcement or update controls to force a
   custom binary to install. Builders hold no production deployment/signing
   authority. No direct model-to-shell deployment or mutable "latest" artifact.
   Changed code, digest, target or material deployment conditions require renewed
   review/approval. Partial or unknown outcomes stop dependent rollout pending
   reconciliation, not blind retries.
6. **Verify and maintain.** Independently establish which artifact/version is
   actually running on each target, not merely copied to disk. Check intended
   path interruption and retained business function using authorized safe
   methods, including missed instances or surviving old processes. Record
   observation windows, coverage, health regressions and residual exposure.
   Installation success does not prove prevention or eviction. Assign a patch
   owner, monitoring/review deadline and a supported upstream replacement or
   maintenance plan; later vendor updates must not silently remove the fix.

Stop new rollout on failed checks, drift, expired/revoked authority, lost audit
or mandatory telemetry, or breached business limits. Preserve executed/unknown
results and use the authenticated stop/reconciliation path. Rollback is a
separately authorized change under current scope and policy; it may restore the
vulnerability or be incompatible with migrated data. Review alternative
protection and recovery consequences before release, never blindly revert or
delete evidence because a health check failed.

If a patch also requires content repair or data/schema migration, apply the
[database-change safeguards](database-changes.md). Bind the exact data effects
and code/schema compatibility to their reviewed actions; code-patch approval
does not implicitly release arbitrary data changes. Verify transactions,
concurrent-write handling, downstream effects and recovery that will not erase
legitimate intervening data or restore the original vulnerability.

## Roles, records and acceptance

Vulnerability management owns weakness applicability, bounded code-analysis
findings and proposed correction/retest criteria; investigation qualifies the
evidence. Response owns the patch/control specification and exact deployment
proposal. Victim profiler supplies dependencies and business requirements; risk
provides independent advice; the coordinator prioritizes work. Independent
validators must remain separate from the patch's author/build duties even when
the same specialist role contributed to analysis. Existing trusted services
retain human approval, signing/release, credentials and execution.

Use existing `exposure-assessment`, `finding`, `mission-task`,
`security-kit` and `posture-item` where applicable, `action-proposal`, `decision-record`,
`execution-result` and `validation-result` records and private artifact
references. No new record type or cross-customer code store is introduced.
Report analysis, patch readiness, build, approval, deployment, verified effect
and current confidence separately, including blocked and partially patched
targets. Artifact availability or a rating cannot mint release authority.

The [synthetic patching cases](../collaboration/examples/interaction-levels.md)
are future acceptance requirements, not tests performed. Implement only after
an explicit tooling/stack decision and the later L4/L5 gates in the
[roadmap](roadmap.md); this does not expand the initial reversible-action pilot.
