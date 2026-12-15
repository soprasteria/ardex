# 0002: DNA-derived defensive antigens

**Status:** proposed design; maintainer and security review required before
runtime implementation. No approval, package builder, or deployment is implied.
**Amended by [0015](0015-continuous-stix-graph-and-role-data-products.md):**
investigation owns Attack Path DNA. The antigen is now the platform-independent,
D3FEND-based **Attack Kill Chain Antigen** (`kill-chain-antigen`). Response
packages it into per-infrastructure/platform **security kits**
(`security-kit`) assembled from defense posture items (`posture-item`).

## Problem and objective

ARDEX's primary objective is not only to describe or hunt an attack. It is to
derive protection from Attack Path DNA and apply it to authorized platforms so
the modeled adversary paths cannot complete, while required business functions
remain available. A portable behavioral model is not itself a preventive control.

## Options

| Option | Assessment |
| --- | --- |
| IOC blocklists alone | Useful enrichment but brittle under indicator changes and insufficient for DNA-derived prevention |
| Hunting/reporting only | Supports decisions but does not establish a preventive effect |
| One universal automatically deployed "vaccine" | Unsupported compatibility/efficacy assumptions and unacceptable authority/blast-radius risks |
| Versioned DNA-derived control packages through existing response gates | Selected design: explicit platform mappings, causal claims, bounded changes, and independent effect evidence |
| One confidence score reported only after testing | Rejected: can hide stale inputs, failed targets, forecast limits, and loss of reporting health |

## Proposed decision and data flow

Add `defensive-antigen` as a response-authored operational record, not a tenth
agent, executable payload format, or separate privileged deployment path.
Follow [the antigen lifecycle](../../collaboration/defensive-antigens.md).

```text
Evidence -> Attack Path DNA -> interruption hypothesis + platform applicability
         -> defensive-antigen specification -> independent evaluation
         -> exact action proposal + risk/business review + human/policy approval
         -> constrained execution -> independent effect/service validation
         -> monitoring and reviewed DNA/antigen revisions
```

Keep graph claims, concrete configuration, human authority, actual execution,
and effect evidence distinct. Reuse existing campaign/mode/customer/case,
time, immutable revision, retention, and release contracts. Target configuration
and package details remain confidential when derived from customer context.

Add independent risk-authored `antigen-confidence` revisions under
[continuous reporting rules](../../collaboration/antigen-confidence.md).
Validators provide evidence; risk assesses success for a specified scope/horizon;
trusted workflow/reporting services track dependencies, deadlines, and delivery;
the coordinator presents current status without rewriting the rating.
Keep confidence visible from proposal onward, including unknown and stale states.

## Authorization and consequences

Only supported, typed defensive controls may be enacted through the existing
executor. Bind exact antigen/content digests, platform state, atomic action,
targets, dependencies, and expiry into proposal/approval checks. A package
cannot approve itself, expand scope, propagate, run arbitrary model-generated
code, or use lab authority in operation. Rollback is also approval-gated.

This introduces platform-mapping maintenance, compatibility checks, staged
rollout, drift monitoring, and protection against stale effect claims. It does
not choose a runtime, provider, connector, or dependency ecosystem. Independent
review and the stack decision remain prerequisites to implementation.

Reporting requires approved refresh/latency limits and health checks independent
of model output. Missing/stale mandatory assessments block dependent release,
but even a high rating cannot grant authority or prove universal success.
Ordinal levels are not percentages; forecasts and observed outcomes stay separate.

## Acceptance criteria

- Each preventive control traces to an evidenced DNA dependency/path and a
  supported platform mapping; optional steps or alerts alone do not prove a cut.
- Held-out synthetic variants preserve protection under changed IOCs; alternate
  paths, unknown dependencies, and unsupported platforms remain explicit.
- Installation and effect have separate results. Independent checks establish
  denied progression and retained legitimate function within a stated scope.
- Digest/configuration changes, expired approvals, wrong targets/modes/customers,
  partial execution, or missing mandatory evidence block dependent dispatch.
- Rollback exposure, business disruption, existing compromise, and residual
  paths are assessed; no universal immunity or automatic eviction claim.
- Revisions trigger reassessment, never automatic deployment. Learning remains
  documentation, training stays isolated, and operational effect needs evidence
  from the actual authorized environment.
- Initial, changing, and retired antigen reports show scoped confidence,
  rationale, phase, source/assessment freshness, expiry, and next review.
- Fake-clock expiry, telemetry/publisher loss, late updates, and mixed target
  outcomes cannot preserve stale high confidence, hide failures, or mint approval.

These are future acceptance gates, not implemented or passed tests.
