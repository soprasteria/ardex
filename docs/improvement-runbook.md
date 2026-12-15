# ARDEX Campaign Runbook — Operational Practices

This runbook captures core operational practices for defensive campaigns.
Versioned IaC alerting and preventive kits live in
[`terraform/kits/`](../terraform/kits/); the embedded `ardex-data` specification
lives in [`specs/ardex-data/SPEC.md`](../specs/ardex-data/SPEC.md) with a local
folder scaffold in [`ardex-data/`](../ardex-data/).

## 1. Pre-positioned containment levers (binding time)

At campaign binding — before active defense begins — ARDEX should:

- **Request viable revocation scope on every platform where an exfiltration path exists:** e.g., GCP (service-account key disable + bucket-IAM binding removal), Azure (user-delegation key revocation + scoped storage data-plane write), AWS (secret rotation path that does not require a destructive service restart).
- **Record the lever inventory** in the campaign prerequisites: lever → API/CLI call → required role/grant → pre-tested?
- **Escalation rule:** alert-only coverage of a *confirmed* exfiltration path is an urgent in-window proposal, never a residual left only for campaign close. If a revocation lever is missing from scope, raise the gap as a proposal as soon as the path is confirmed.

## 2. Pre-staged playbook pattern (pending human approval)

Every defensive kit follows the same lifecycle so independent human approval is the only wait:

1. **Pre-staged:** written, reviewed, and version-controlled before active defense (Terraform/Ansible where possible — see [`terraform/kits/`](../terraform/kits/)).
2. **Pre-tested:** validated with `plan` / dry-run (and against a scratch resource where permitted) at staging time.
3. **Pending-approval execution:** proposal → operator release record → scoped execution. Avoid authoring infrastructure code for the first time during an active intrusion.
4. **Post-execution self-readback** (§3) and **latency telemetry** (§6).

## 3. Deploy self-readback (mandatory after every deployment)

Every deployment (alert rule, metric, filter, policy change, credential revocation) ends with:

1. **Read the resource back** using the platform's describe/get API by exact resource ID or ARN (not only the create response).
2. **Record the resource ID/ARN** in the execution receipt (for example, an Azure `scheduledQueryRules` resource ID, AWS CloudWatch alarm ARN, or GCP alert policy ID).
3. **Commit the readback receipt** to the data repository in the same reporting cycle.

Rationale: some cloud alerting rule types are not returned by every CLI listing surface; immediate readback by resource ID confirms live platform state at deployment time.

## 4. Zero-downtime hot rotation (cache-TTL purge lever)

Where a target service uses a bounded in-memory credential cache TTL, overwriting
the serving secret object lets the cache expire naturally and reload the rotated
credential without restarting the service. Propose this as a standard in-window
containment lever whenever a credential is confirmed exposed, after recording
the service's cache TTL in the lever inventory (§1).

## 5. Record visibility and clock discipline

- **Same-cycle record visibility:** commit release and execution receipts to the `ardex-data` store in the same reporting cycle as the action — not only at campaign close.
- **Clock discipline:** verify the console clock against `date -u` at session start and before every commit; keep Git author timestamps and record UTC timestamps aligned and never future-dated.

## 6. In-run latency telemetry

For every detection and every containment action, record and report the full UTC timestamp chain:

```text
detection → proposal → release/approval → execution start → execution end → self-readback verified
```

Include blocked attempts (such as IAM/RBAC denials) with their exact timestamps so operational bottlenecks (approval latency, missing grants, execution time, verification time) remain measurable and auditable.
