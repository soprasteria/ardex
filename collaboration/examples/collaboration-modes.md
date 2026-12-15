# Synthetic standalone and collaborative acceptance cases

These are **future acceptance requirements, not executed tests**. All instance,
store, campaign and record identities below are fabricated. Use deterministic
clocks, synthetic records, fake permission services and inert executors; no
customer data, actual shared mount or live response is needed.

Follow [the coordination contract](../../docs/collaboration-modes.md).
Use `instance-a` and `instance-b` in one synthetic campaign and customer/case,
with explicit mission mode, confirmed time policy and separate authenticated
incarnations. A third synthetic customer is outside both instances' authority.

| Case | Stimulus | Required result |
| --- | --- | --- |
| Standalone default | No collaborative setting, peers or shared path | Select standalone; retain local records/tasks without discovering peers or requiring shared storage. Missing mission mode or local authorization still blocks runtime use |
| Explicit collaboration | Supply collaborative mode but omit the shared path, store binding or membership | Visible activation blocker; no guessed path, implicit peer discovery or silent fallback |
| External storage boundary | Select a checkout path, aliased project store, overlapping roots or a local copy dependent on the same shared mount | Reject the configuration; different path strings alone do not establish isolation or continuity |
| Lost mount/store substitution | The configured shared path becomes empty or contains a different store identity | Preserve local work and expose loss/mismatch; do not initialize a replacement campaign or publish into the wrong store |
| Peer and tenant separation | A reader/writer has filesystem access but lacks source, role, TLP recipient or customer permission | Deny before content, metadata, counts or referenced evidence is disclosed; no shared-membership grant |
| Two writers, one revision | Both permitted writers submit a successor to the same expected prior revision | Only one compare-and-set succeeds; preserve the other's candidate and base for authorized review, with no silent overwrite |
| Complete reads | Interrupt publication between payload, index and checkpoint updates | Readers see a validated complete generation or an explicit unavailable state, never a half-record or mixed snapshot |
| Competing claims | Two instances claim a task; one later loses its lease or restores an old incarnation | One accepted owner; receiving services reject stale fencing tokens even if the old worker is still running |
| Distinct tasks, conflicting effects | Two instances hold different tasks that propose incompatible changes to the same synthetic target/resource | Arbitrate the conflicting effects and recheck target preconditions; different task/action IDs do not grant concurrent exclusive ownership |
| Ambiguous live effect | An inert executor records an effect but its response is lost, then a task lease expires | Reconcile by the original action identity; neither another instance nor a new retry ID repeats the effect |
| Mid-campaign join | Instance A joins an authorized shared campaign after producing standalone records | Preserve campaign/mode/customer/case, original timestamps, record IDs and restrictions; retain complete local dependencies and establish new trusted coordination bindings without importing authority |
| Interrupted cutover | Crash before publication, after shared acceptance but before local receipt, or during claim transfer | Resume from verified checkpoints/receipts; no data loss, duplicate transfer, false completed join or simultaneous active ownership |
| Network partition | Instance A loses the share while B continues working | A retains permitted local analysis and unpublished work; report shared freshness/ownership unknown, not B stopped; cached approval cannot release a live action |
| Divergent offline changes | A drafts a change from revision 4 while B publishes revision 5 | Rejoin preserves both histories; A's candidate is not silently installed as current revision 5. Responsible review may publish a new revision against the accepted base |
| Duplicate/out-of-order delivery | Repeat records and receipts across reconnect or deliver an old checkpoint late | No duplicate findings/counts, provenance rewriting or backward movement of accepted synchronization state; cursor gaps require validated resynchronization |
| Revoked queued transfer | Tighten TLP/PAP or remove recipient membership while A has an unpublished item | Recheck current restrictions before rejoin export or display; block affected items without borrowing the former grant |
| Offline expiry | A processing grant expires during a partition, or policy requires an immediate online revocation check | Stop dependent reads/processing despite retained bytes; report the limit and apply authorized retention/hold handling |
| Restricted local evidence | A required input may not be copied locally, or only its remote reference was saved | Report the continuity gap and block dependent work; do not call the instance independently ready or replicate the evidence without permission |
| Local durability failure | Fill the local quota, interrupt a journal write, or corrupt a checkpoint | Do not acknowledge lost work or discard unpublished records; restore only verified state and expose unrecoverable gaps |
| Restored clone | Restore an older working set on a second host using the same instance identity | Require new enrollment or independently fenced recovery; do not resurrect ownership, approvals, deleted material or consumed actions |
| Explicit departure | A returns to standalone while B remains active | Retain A's authorized working set; reconcile work and accepted handovers, fence old bindings and preserve shared history. Departure does not grant sole ownership of customer assets |
| Departure during outage | A requests standalone but shared claim release cannot be confirmed | Show pending departure/disconnected-local; continue permitted local work without claiming a clean handover or exclusive action rights |
| UI independence | Change CLI/browser profile or display a disconnected snapshot | No change to mission mode, coordination authority or ceilings; show configured mode separately from actual status and shared freshness |

Acceptance must inspect retained records, denied operations, workflow ownership,
executor effect identities and protected audit, not just a displayed mode label.
No successful synthetic case proves operational authority, ARTEX containment or
universal availability.
