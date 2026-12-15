# Defensive factory planning section

**Blank documentation template. NOT APPROVED OR PROVISIONED.**
Use the [factory design](../defensive-factory.md) within existing
[`mission-task` and action-proposal records](../../collaboration/contracts/operations.md).
This is not a new record type, infrastructure configuration, batch approval or
replacement for each action's decision packet. Actual plans/state remain private.

| Field | Required content |
| --- | --- |
| Exact mission-task/plan revision and accountable owner | Unassigned |
| Campaign/mode/customer/case, time policy and authoritative scope | Unassigned; no implicit training or target permission |
| Defense objective, consumer, deadline and DNA/antigen references | Unassigned; identify intended effect, not only throughput |
| Current capacity, queues, bottleneck and evidence freshness | Unknown |
| Reuse/reprioritization alternatives and reason to create/scale | Unassessed |
| Selected components and explicit stack/recipe review | Unassigned; no provider/runtime/tool default |
| Factory resource creation scope and separate defended targets | Unassigned; include parent account/site, networks, regions and exclusions |
| Exact resources/count delta, artifact/image/recipe/dependency digests | Unassigned |
| Current ceilings, catalog classification, principal and policy per action | Unassigned; factory permission does not authorize target deployment |
| Capacity/concurrency/CPU/memory/storage limits | Unassigned; no unlimited defaults |
| Budget owner, finite spend ceiling, units/window and cost assumptions | Unassigned |
| Job/resource lifetime, scaling rate/retry limits and review deadlines | Unassigned lossless times/durations |
| Reservation, idempotency, inventory and uncertain-allocation reconciliation | Unassigned |
| ARDEX-only configuration/vault references and role-separated identities | Opaque references only; no secret values or external/adversary reuse |
| Isolation, egress, source classification and permitted transfer evidence | Unverified; live ARTEX work requires a separate approved lab/run |
| Reviewed source/build inputs, immutable artifacts and independent checks | Unassigned; candidate is not release authority |
| Separate infrastructure, job and target-deployment approval references | Not approved |
| Readiness, path-interruption, legitimate-function and confidence owners | Unassigned |
| Observation/audit/accounting health and bounded updates | Unknown |
| Drain/stop, cleanup, preservation/hold and recovery plan | Unassigned; factory expiry does not remove target defenses |
| Gap owners, next action, escalation and completion criteria | Unassigned |

Split provisioning, resizing, build/evaluation jobs, target deployment and
retirement into bounded tasks/actions with their own applicable gates. Preserve
partial/unknown results and live dependencies rather than using a completed
factory task to imply a successful defense.
