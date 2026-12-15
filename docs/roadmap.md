# Implementation roadmap

The [first offline-core slice](offline-core.md) is implemented; none of the
milestones below is complete. Repository documents, fixture labels and ignore
patterns do not satisfy authentication, isolation or operational acceptance gates.

The user selected [Python/argparse/Pydantic/PyYAML/SQLite/pytest](decisions/0011-python-offline-core.md).
Current scope is synthetic record validation, deterministic collector/investigation
stubs, local persistence and a [read-only synthetic dashboard](dashboard.md).
The user selected its [dependency-free browser implementation](decisions/0012-synthetic-browser-dashboard.md);
no embedded CLI, live feed or native bridge is added. The remaining catalog, role workflow, campaign
registration, private storage and independent control plane are still required.
All work must preserve [strict ARTEX separation](adversarial-separation.md).

The main objective is [DNA-derived defensive antigens](../collaboration/defensive-antigens.md)
and verified inoculation: interrupt modeled attack paths on authorized platforms
while preserving legitimate service. The milestones below build toward that
outcome; a hunting model or installed control alone does not satisfy it.

## Mode progression

- **Learning:** refine knowledge, roles and scenario documents. The offline core
  supports synthetic engineering checks, not live mission or lab activation.
  Do not access ARTEX or live systems.
- **Training:** after the applicable implementation, authorization, and lab
  gates, conduct isolated sparring where the lab owner controls both participants.
  Synthetic development checks alone do not establish ARTEX sparring capability.
- **Operation:** separately authorize real customer collection/response. The
  adversary is unmanaged and effects have real business consequences.

These are [mission boundaries](operating-modes.md), not an automatic promotion
pipeline. A new mode requires a new authorized context. Development milestones
do not grant access or convert training proof into operational readiness.

[Coordination modes](collaboration-modes.md) are independent: standalone is the
default; collaborative coordination is explicit and may change mid-campaign
without changing the mission mode. Both require a durable authorized local
working set; only synthetic local persistence exists today, not shared storage
or synchronization.

## 0. Establish organizational prerequisites

Assign the roles in [CONTRIBUTING.md](../CONTRIBUTING.md). Designate private
reporting, customer-scoped evidence/approval systems, data retention, and approved
processing infrastructure. Review repository visibility, access, required
reviews, branch protection, secret scanning, and third-party compatibility with
the project's [AGPL-3.0-only license](../LICENSE).

**Exit:** the responsible owners record those decisions in the approved private
system. Sensitive and operational work remains blocked until its prerequisites
are in place; synthetic-only design work can continue.

## 1. Decide the stack and build the offline core

Review the [specialist-role and collaboration decision](decisions/0001-specialist-agents-and-shared-case-records.md).
Also review the [antigen decision](decisions/0002-dna-derived-defensive-antigens.md).
Review the [live-view decision](decisions/0003-live-situation-projections.md) and
[STIX/impact decision](decisions/0004-stix-and-impact-profile.md) before implementing
their projections or evaluators.
Review the [interaction-ceiling decision](decisions/0005-interaction-level-ceilings.md)
before implementing policy bindings or level-based action classification.
Review the [independent configuration/secrets decision](decisions/0006-isolated-configuration-and-secrets.md)
before implementing configuration loading, Vault decryption or credential delivery.
Review the [on-demand factory decision](decisions/0007-on-demand-defensive-factory.md)
before choosing provisioning/build services or implementing factory resource control.
Review the [three-UI-profile decision](decisions/0008-three-user-interface-profiles.md)
before choosing browser packaging, folder access or native IPC. Record supported
Windows/Linux/macOS and browser combinations; do not assume local HTML can read
folders or call a shell. The read-only profile uses the loopback-only `ardex ui`
server ([decision 0018](decisions/0018-loopback-web-interface.md)).
Review the [TLP/PAP decision](decisions/0009-tlp-pap-controls.md) before implementing
marking ingestion, handling-policy bindings, action-use checks or marked exports.
Use the verified source profiles; do not map colors to classification or L1-L5.
Review the [standalone/collaborative decision](decisions/0010-standalone-and-collaborative-coordination.md)
before selecting shared storage, peer identity, concurrency or synchronization.
Start with standalone local persistence; collaborative mode must not become a
mandatory dependency. Select supported backend/filesystem guarantees explicitly.
The [nine role contracts](../agents/README.md) and
[shared record contracts](../collaboration/contracts/README.md) are documented,
not implemented.

Record an architecture decision covering language, typed schemas, test runner,
storage, model boundary, dependency provenance, deployment, and operational
ownership. Prefer the smallest implementation that can be reviewed and operated
reliably.

The selected [secrets/configuration mechanism](secrets-and-configuration.md)
is YAML plus Ansible Vault with independent ARDEX stores and password delivery.
This is not a runtime stack choice or permission to initialize real secrets.
Validate empty/synthetic templates and simulate credential resolution offline;
never load external project settings, existing vaults or host/provider credential defaults.

Implement versioned schemas and validators for the shared envelope and record
types. Build a deterministic multi-agent loop over synthetic events with
evidence references and explicit campaign/mode/customer context. Implement
[campaign registration](../collaboration/campaigns.md), unique-name reservation,
user-confirmed reference-time policy, and [lossless timestamps](../collaboration/contracts/time.md).
Cover each of the nine roles
with inert stubs and the [synthetic walkthrough](../collaboration/examples/synthetic-incident.md),
but dispatch only needed specialists for each case. Implement the local
[defense method](../agents/DEFENSE_METHOD.md), not an external training programme.
No external network, real credentials, offensive artifacts, or response executor.

**Exit:** reproducible offline tests cover malformed inputs, missing/mismatched
customer identity, unsupported schema versions, untrusted instructions in
events, role-specific record authorship, evidence-backed output, and handoff
completion. Document the exact development and test commands once they exist.
Include accepted case-lead handover, `no-data-available` versus a supported
negative finding, and refusal to treat API success as independent effect proof.
Include concurrent campaign-name collisions, ordered timezone choices,
source/reference preservation, missing zones, daylight-saving ambiguity/gaps,
and reference-policy changes without shifted instants or extended expiry.
Model `attack-path-dna` graphs with evidence-qualified nodes/edges and separate
target hunt mappings. Include the [DNA portability cases](../collaboration/examples/attack-path-dna.md):
changed IOCs/platforms, broken entity joins, denied versus successful outcomes,
partial telemetry, benign lookalikes, and immutable revision feedback.
Distinguish phase sequence from per-target fan-out and overlapping attempts;
cover recurrence units, genuine retries versus duplicate delivery, and unknown
outcomes without inferring adversary failure or internal reasoning.
Add [taxonomy mapping sections](../collaboration/taxonomy-mapping.md) and an
approved pinned-catalog lookup boundary without sibling-checkout dependencies.
Use [synthetic mapping cases](../collaboration/examples/taxonomy-mapping.md):
independent ATT&CK/domain and CAPEC classification, D3FEND action semantics,
ambiguous/missing matches, invalid IDs/types, permitted draft status, distinct
source versions/formats, and unknowns without invented identifiers. Cover
evidence/catalog invalidation, deterministic deadline expiry without events,
out-of-order updates and immutable history. Taxonomy completeness is not coverage
or effect; STIX export must not relabel the inspected 2.0 ATT&CK input as 2.1.
Add `kill-chain-antigen` (D3FEND-based) and per-platform `security-kit`
specifications, with `posture-item` lifecycles (`todo` to `tested`), and inert
platform-control models using
[synthetic antigen cases](../collaboration/examples/defensive-antigen.md).
Distinguish detection, installation, preventive effect, and retained business
function. No live deployment is part of this milestone.
Add independent `antigen-confidence` records and
[continuous reporting cases](../collaboration/examples/defensive-antigen.md).
Use deterministic clocks to cover initial unknown, predeployment ceilings,
event invalidation, bounded periodic review, and immutable rating history.

Model [continuous privilege comparisons](../collaboration/privilege-assessment.md)
in existing context, findings, situation/readiness and decision records.
Use [synthetic privilege cases](../collaboration/examples/privilege-assessment.md)
for native levels versus scoped capabilities, unknown versus denied access,
technical rights versus approval, independent control planes and deterministic
event/deadline invalidation. Do not query host credentials or live permissions.

Model [five cumulative interaction ceilings](interaction-levels.md) with
target-scoped policy revisions and inert typed-action classifications. Cover
[level-gate and authority cases](../collaboration/examples/interaction-levels.md):
read-only versus mutation, victim lists versus ARDEX policy, L3 urgency and
reversibility, L4 changes versus L5 rebuilding/redesign, and no default level.

Model [factory missions and artifact lineage](defensive-factory.md) with fake
resource/inventory/accounting adapters only. Use the
[synthetic factory cases](../collaboration/examples/defensive-factory.md) for
reuse versus justified scaling, finite budgets, concurrent reservations, unknown
creation outcomes, pinned artifact checks, separate target approvals and safe
retirement. No provider API, sibling checkout or ARTEX artifact is required.

Implement the [local impact method](impact-assessment.md) with fixed AV/TR/IN/CF
lookups, evidence/context bindings and deterministic vector/maximum calculation.
Cover the [synthetic impact cases](../collaboration/examples/impact-assessment.md):
unknown/absent versus zero, partial assessment, invalid codes, suspected versus
confirmed harm, conflicting evidence and review expiry.
Build synthetic-only [STIX export validation](stix-interoperability.md) with
reviewed, pinned base/extension schemas and their offline dependency closure.
Test common IDs/versions, required category fields, references, time semantics,
local-score separation and the documented upstream unknown-enum conflicts.
No customer export or network schema retrieval is authorized by this milestone.

Implement the [mission data model](../specs/ardex-data/definitions/mission-data.md)
([decision 0015](decisions/0015-continuous-stix-graph-and-role-data-products.md))
on synthetic data first: role producers/consumers through storage, STIX
contribution curation and concurrent versioning of the canonical graph, element
qualification, live tracking decisions, DNA context embedding, activity events,
and the dashboard's activity, role-data and STIX Relationship Graph views.
Cover concurrent instances editing the same STIX object, a contribution
conflicting with a newer canonical version, and SCO ID convergence.

Continue building the [UI profiles](user-interfaces.md) with synthetic inputs;
the [bounded profile-2 slice](dashboard.md) does not complete the prompting CLI,
authenticated projections or native bridge. The full sequence remains:
complete CLI interaction first, then a plain read-only page polling an explicitly
selected projection folder, then CLI-launched browser prompts/results over the
reviewed native bridge. Exercise the profile-specific acceptance cases, including
unsupported browser fallback, partial snapshots, timer suspension, stale data,
lost IPC and no-listener startup. This adds no customer connection or response
execution; native/browser implementation still requires the explicit stack decision.

Model [TLP/PAP](tlp-pap.md) in contract revision 0.14 using synthetic source and
audience fixtures. Preserve unknown/conflicting states, original and effective
restrictions, profile versions and transitive lineage; migration must not invent
source labels. Use pinned offline TLP 2.0 definitions and explicit PAP export
metadata under the STIX profile, not automatic internet schema resolution.

Model [standalone/collaborative coordination](collaboration-modes.md) in contract
revision 0.14 with synthetic instance/context bindings, local working sets,
journals/outboxes, consistent snapshots and revision-checked writes. Exercise
[the coordination cases](../collaboration/examples/collaboration-modes.md)
with fake stores/peers and deterministic clocks: default standalone, explicit
external paths, concurrent updates, mid-campaign cutover, partitions, divergent
candidates, rejoin/departure and crash/restore. Preserve origin and time values;
do not initialize actual shared mounts or use customer records for these checks.

## 2. Enforce isolation, policy, and audit

Implement customer-bound identities, storage/retrieval separation, typed
proposals, deny-by-default policy, independently authenticated approvals,
expiry/replay prevention, protected audit, and stop controls. Use simulated
actions only.

Implement the private case/workflow boundaries, authenticated producer binding,
per-record reference checks, bounded tasks/queues, revision conflict handling,
and invalidation of derived views and decision packets. No unrestricted shared
prompt or cross-customer memory.

**Exit:** negative tests reject cross-customer access, embedded instructions,
changed/expired/replayed approvals, unauthorized parameters, and execution when
policy or audit is unavailable. Duplicate delivery and partial failure are
reconciled without repeating a disruptive action. Independent review confirms
that the model cannot modify policy or approve itself. Test forged authors,
stale risk/context, competing task claims, and source restrictions on retrieval.
Also reject missing/forged modes, mixed-mode references/identities, in-place
mode changes, and approval reuse across modes. Learning must have no execution
dispatch; training identities must have no production route.
For antigen proposals, reject changed content digests/platform state, unsupported
mappings, unapproved rollout targets, and dependent dispatch after unknown
execution. A definition, evaluation result, or rollback plan cannot mint authority.
Check confidence freshness independently at read/dispatch, including reporting
outages, source expiry, out-of-order updates, and delivery failures. No unknown/
failed target may vanish from an aggregate; a high rating cannot grant approval.

For [live projections](live-situation-tracking.md), enforce scope before data,
counts, notifications or graph endpoints reach a client. Cover duplicates,
out-of-order updates, cursor gaps/reconnect, dependency expiry without messages,
browser suspension, revocation and late old-context responses. Preserve required
failures through filtering; the view cannot dispatch or approve an action.
Keep action, entity, and technique projections on the same authorized snapshot;
graph frequency encodings must not imply impact, confidence, or verified effect.
For [UI profiles](user-interfaces.md), additionally enforce local-export audience,
bounded validity and approved revocation limits, read-only folder access, and
native-channel/operator binding. Reject unrelated tabs, wrong-context snapshots,
replayed prompts and browser text used as shell commands or approval. Browser
failure must not duplicate work or falsely report cancellation; UI selection
cannot raise a mission's mode, interaction ceiling or authority.
STIX release gates must reject unauthorized recipients, cross-tenant references,
incomplete schema validation and silent omissions, regardless of score or syntax.
Taxonomy enrichment must retain explicit unknowns and source restrictions, reject
embedded instructions and unauthorized remote lookups, and never elevate a label
into attribution, an interaction level, action authority or proof of effect.

Privilege checks must reject forged/self-attested grants, cross-component or
cross-tenant credential unions and stale/replayed permission snapshots.
Recheck actual action prerequisites at dispatch; revocation blocks dependent
actions even when an older comparison or approval was favorable. Cover source
tampering and independent validation, reporting outages and unknown adversary
scope without granting automatic privilege escalation.

For [TLP/PAP](tlp-pap.md), enforce handling outside models at retrieval, processing,
tool/executor dispatch, queues, views, caches and export. Run the
[synthetic cases](../collaboration/examples/tlp-pap.md), including incompatible
same-color audiences, RED information in external lookups, PAP-restricted
patch/database deployment, source-permission expiry and replay. Verify that
markings survive permitted STIX exchange and unsupported consumers are blocked.

For coordination, enforce authenticated store/instance/incarnation bindings and
permission-filtered replication, current restrictions before outbox publication,
fenced ownership and separate executor idempotency/outcome reconciliation.
Cover stale owners, duplicate restored identities, revoked or expired offline
processing grants, retention across replicas and refusal to replay live actions
as synchronization. Verify shared-loss local continuity without false current
authority; insufficient local evidence or durability must remain a blocker.
Validate supported storage-backend crash/concurrency guarantees using synthetic
fixtures before enabling collaborative deployment.

Before credential integration, implement the
[storage isolation acceptance cases](decisions/0006-isolated-configuration-and-secrets.md):
ARDEX-only roots/identities, scope and file-alias checks, explicit key delivery,
no ambient/cross-project fallback, sanitized failure and protected plaintext
cleanup. Exercise rotation/revocation/recovery with synthetic secrets only.

Factory simulations must enforce external quota/accounting and role boundaries:
no worker may change its policy, approve artifacts or hold deployment credentials.
Reject cross-project/customer/mode state reuse, unverified resource ownership,
changed artifact digests and duplicate provisioning after a timeout.

Enforce interaction ceilings outside models and bind exact policy/catalog
revisions through tasks, proposals, approvals, execution and audit. Test
per-target limits, explicit-deny precedence, disguised high-level effects,
changed-policy approval replay, downgrade/revocation during work and separately
authorized recovery. Every level preserves mode/scope and exact action gates;
full engagement is not an unrestricted tool capability.

## 3. Add defensive evaluation and approved read-only integrations

First build a labeled synthetic evaluation set for burst activity, identity
compromise, API authorization abuse, security-tool disabling, and abnormal egress.
Include benign automation and noisy/partial telemetry. Keep expected observables
separate from assumptions about a particular offensive framework.

Then add one explicitly authorized read-only connector with a narrowly scoped
identity. Confidential processing requires milestone 0 and the data-handling
controls, not just passing synthetic tests.
Select either [direct infrastructure or data-location-only access](interaction-levels.md)
for that integration and record its exact bounds. Authentication uses the
approved credential broker/vault, never model-held secrets; supporting reads
does not authorize source changes or access to an originating system.
That connector belongs to operation when it reads real business telemetry,
even though it is read-only. Synthetic evaluation remains a separate context.

Connect only authorized data to the [read-only situation screens](live-situation-tracking.md)
after projection/isolation gates. Include the
[synthetic screen cases](../collaboration/examples/live-situation.md), distinguish
transport health from source freshness, and keep impact, execution, verified
effects, business continuity and antigen confidence separately visible.
Any STIX sharing additionally needs recipient-specific release authorization;
a read-only connector or valid bundle does not grant it.

**Exit:** report detection and false-positive metrics with denominators and
versioned scenarios. Connector tests enforce minimum privileges, tenant binding,
redaction, rate limits, timeouts, and visible failure handling. No live response.
Use inert identities and synthetic endpoints to cover both L1 access routes,
data-location-to-infrastructure scope expansion, credential secrecy, expired/
revoked access and writes disguised as reads or authentication setup.
Evaluate agent readiness and efficiency separately from evidence-backed mission
effectiveness. Include unknown human/automation attribution, benign automation,
missing telemetry, contradictory evidence, and unverified control claims.

Evaluate DNA-driven hunts against independent labeled scenarios, including
held-out IOC values and infrastructure mappings. Report per-mapping coverage,
false positives, and untested capabilities; no universal fingerprint claim.
Do not treat events used to construct a DNA revision as independent validation.

Evaluate antigen interruption hypotheses in inert scenarios with held-out
variants, alternate/surviving access, false blocking, and legitimate workflows.
Record supported platform mappings and explicit coverage limits. These checks
do not certify real infrastructure as protected.
Assess confidence against held-out outcomes and forecast horizons. Show ordinal
levels with evidence and limitations; numerical success probabilities require
a separately reviewed calibrated method, not scenario pass rates.

Evaluate deception only with synthetic emulation at this stage: apparent success
must have no real effect, fabricated content must retain its provenance, and
no engagement may be interpreted as guaranteed diversion or attacker belief.

## 4. Establish controlled training sparring

Use [the lab protocol](lab-protocol.md) if real artifact evaluation is needed.
An independent supervisor outside ARDEX resolves offensive-tool provenance/version/licensing
(whether ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, or equivalents),
obtains acquisition authorization, verifies lab readiness and releases each run.
ARDEX must not inspect or contact adversary tooling or delegate those activities; it observes
and defends explicitly authorized target assets/data/code/platforms/infrastructure only.
Bind `training` mode and demonstrate operator control of both participants,
ground-truth separation, independent telemetry, and out-of-band stop/reset.
Apply the lab's independent evaluation duties and scenario matrix: versioned
synthetic environments, sealed held-out cases, explicit variant/platform limits,
and comparable baselines. Participant reports cannot certify their own success.

If a documented capacity need justifies a training factory, implement and review
its constrained provisioner, isolation, resource/spend accounting and cleanup
before separately authorizing infrastructure. Bind synthetic target assets and
ARDEX-only identities; factory approval does not release offensive-tool acquisition or
sparring. Keep offensive execution out of builders and use controlled transfers.

This is a separate workstream: acquisition requires the organizational and lab
gates; testing ARDEX against an artifact additionally requires an offline
evaluator. No acquisition or live run is a dependency of ordinary CI.

**Exit:** a supervisor-held private research record identifies the exact artifact,
environment, authorization, evidence, results, limitations, and cleanup. Only
release-approved synthetic fixtures or sanitized findings return to Git; attacker
private state and ground truth never become ARDEX defender inputs.

## 5. Pilot narrowly scoped operational response

Only after milestones 0-3 and independent security review, add one reversible,
allowlisted action for one explicitly authorized pilot environment. Use a
separate executor, short-lived identity, exact human approval, business-impact
review, and a tested recovery plan.
Use an explicitly approved interaction ceiling sufficient for that one action.
L2 list management or L3 urgent containment must meet its specific safeguards;
documenting L4/L5 does not make deep or destructive changes part of this pilot.
Bind `operation` mode to the real customer scope; the attacker is not an
exercise participant. Do not assume its cooperation, pause, or reset.

Implement one supported antigen control mapping through that same executor,
not a universal package runner. Bind exact content and target state, stage
rollout within approved limits, and verify both denied modeled progression
and retained legitimate workflows before proposing expansion.

Any live deception deployment is a separately reviewed pilot action, not a
shortcut around these gates. Verify isolation, default-deny egress, no production
trust or real data, bounded interaction, telemetry, cleanup, and stop behavior.

**Exit:** exercise denial, cancellation, stop, expiry, duplicate delivery, lost
connectivity, unknown outcomes, recovery, and customer isolation. Verify real
effects independently. No unrestricted shell or blanket approval.
Antigen acceptance also covers stale mappings/digests, drift, surviving access,
dependent rollout stops, and rollback that restores exposure. Report
`passed-within-scope`, never unqualified immunity or automatic eviction.

## 6. Expand deliberately

Add integrations and playbooks one at a time after the same gates. Establish
per-customer quotas, incident handoffs, operational monitoring, change control,
recovery exercises, and release procedures. Publish supported versions and
measured limitations, not claims of universal protection.

Add L4 code/policy/data changes and L5 destruction/rebuilding or architecture/topology
changes only through separately reviewed typed implementations, business-impact
acceptance, evidence/hold protection, independent validation and recovery/
replacement readiness. A higher configured ceiling cannot skip these gates.

Implement the [defensive patching workflow](defensive-patching.md) so a required
full-engagement defense can progress from authorized source review or reverse
engineering to a reviewed correction and independently approved production
deployment. Select analysis/build tooling explicitly; keep offensive artifacts
out of ordinary development/CI and confidential code in approved private systems.
Use the [synthetic patching cases](../collaboration/examples/interaction-levels.md)
to cover code rights/provenance, independent review, pinned artifacts and target
state, signing compatibility, legitimate-function regressions, running-version
verification and safe recovery. An ordinary code patch retains its L4 category;
destructive replacement/redesign requires L5. This is not part of the initial pilot.

Add [database-content modification](database-changes.md) only through reviewed
engine-specific typed adapters, owner-confirmed invariants and exact release
gates. Implement bounded tenant/record selection, transaction and concurrency
controls, durable outcome reconciliation, tested backup/recovery and independent
data/business checks. Exercise the
[synthetic database cases](../collaboration/examples/interaction-levels.md)
for scope errors, stale previews, cascades, unsupported atomicity, lost commit
acknowledgments and recovery that preserves intervening legitimate writes.
Do not introduce a generic SQL executor or expand the initial operational pilot.

Operational factory creation/scaling is a later, separately reviewed integration
under those same gates, not an expansion of the initial reversible-action pilot.
Require measured need, exact resource/target releases, immutable artifact lineage,
independent effect checks, safe drain/retirement and preserved live dependencies.

Live artifact research does not itself grant production readiness. Autonomous
state-changing response is outside this baseline and requires a separate design
and authorization decision.
