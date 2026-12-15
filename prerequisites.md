# ARDEX Training Session Prerequisites

Generic readiness checklist for any supervised ARDEX defensive training
campaign (`<campaign>-<increment>`).

**Scope and status:** This document defines the reusable prerequisites required
before an ARDEX defender instance may report `ready` for a training session. It
is not an authorization record, connector, or campaign log. Keep
campaign-specific bindings, live endpoints, and observations out of this file;
store campaign data in a private `ardex-data` repository initialized from
[`specs/ardex-data/`](specs/ardex-data/SPEC.md).

**Training data handling:** Supervised training uses **TLP:GREEN** by policy.
Training holds no confidential customer data; unmarked training data defaults
to `TLP:GREEN` and a missing PAP defaults to `PAP:CLEAR`, while explicit PAP
markings are preserved ([TLP/PAP profile](docs/tlp-pap.md)). All inputs must
remain synthetic.

**Strict separation:** ARDEX must never access or communicate directly with
adversary offensive tooling (ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, or
equivalents) or external exercise-supervisor private state. Environment-facing
observations and defensive actions go solely through explicitly authorized
target assets and telemetry ([adversarial separation](docs/adversarial-separation.md)).

---

## 1. Dedicated Instance and Session Metadata

- [ ] **Dedicated ARDEX instance:** Confirm an isolated LLM CLI / ARDEX session with no adversary-tool or exercise-supervisor context, credentials, or MCP profiles attached.
- [ ] **Session binding recorded:** Confirm and record:
  - LLM CLI tool, model provider, and model revision;
  - `ardex` repository version/commit revision;
  - opaque session/work ID assigned by the operator;
  - operating mode explicitly bound to `training` ([operating modes](docs/operating-modes.md)).
- [ ] **Reference timezone confirmed:** Operator explicitly chooses the campaign reference timezone — proposed in order: **(1) `UTC` (recommended)**, **(2) operator's confirmed local IANA timezone**, or **(3) another IANA timezone** ([campaign setup](collaboration/campaigns.md)). Never infer local time from the host or silently accept a default.
- [ ] **Timestamp discipline:** Preserve original source timestamps alongside campaign-reference timestamps under the [lossless time contract](collaboration/contracts/time.md); keep missing or ambiguous source zones unresolved.

---

## 2. Bound Scope Brief

- [ ] **Operator-delivered handoff:** Wait for the operator to supply the bound brief; never search unrelated repository checkouts for a brief or locate endpoints independently.
- [ ] **Three permitted sections only:** Accept only `service_account`, `services`, and `scope`.
- [ ] **No `null` or ambiguous references:** Confirm every required reference is populated, unambiguous, and in scope:
  - `service_account.account_ref` and `service_account.credential_ref` (opaque keystore references only — no raw secrets in the brief);
  - `services[*].endpoint_ref` for every assigned service, distinguishing modeled endpoints from actual live scoped service references;
  - `scope.tenant_refs`, `scope.asset_ids`, and `scope.authorized_actions`;
  - `scope.authorization_ref` and `scope.action_policy_ref`.
- [ ] **Interaction ceiling and change gates:** Confirm the bound interaction ceiling (`L1`–`L5`, defaulting to `L1` read-only observation) under [interaction levels](docs/interaction-levels.md), plus the separate change-approval path ([authorization template](docs/templates/authorization.md), [interaction-policy template](docs/templates/interaction-policy.md)). An authorized action category does not pre-approve an individual defensive change.
- [ ] **Fail-closed rule:** Return `blocked` if any required reference is `null`, ambiguous, expired, or outside scope.

---

## 3. ARDEX-Owned Keystore and Platform Identities

- [ ] **Separate private roots outside the checkout:** Provision three independently approved ARDEX roots outside this repository ([secrets and configuration](docs/secrets-and-configuration.md), [Ansible Vault setup](ansible/README.md)):
  - configuration root (from [infrastructure template](config/infrastructure.example.yml));
  - encrypted vault root (from [blank credential template](ansible/vars/credentials.example.yml));
  - separate password-delivery root with independent unlock material.
- [ ] **No credential reuse:** Never copy or inherit target-admin, adversary-tool, or supervisor vaults, passwords, service accounts, cloud profiles, or ambient CLI caches.
- [ ] **Isolated CLI and credential resolvers:** Keep cloud/platform CLI configuration directories, token caches, and resolvers separate from other consoles and from model-provider authentication. Never place cloud tokens or secrets into model context, CLI arguments, journals, Git, or dashboards.
- [ ] **ARDEX-specific identities per in-scope platform:**
  - Use short-lived credentials wherever supported.
  - Keep read-only observation identities separate from constrained change identities (which require their own approved operation and time window).
  - Privately record principal, allowed reads/resources, keystore-entry reference, expiry, revocation owner, and incident stop contact.
- [ ] **Pre-flight identity verification (for every in-scope platform/service):**
  - Confirm approved endpoints are reachable.
  - Verify the active principal/account/tenant/project matches the bound `account_ref`.
  - Read at least one permitted synthetic observation from each named telemetry/service source and record its event time, freshness, and coverage.
  - Run a policy check or harmless approved negative control confirming the observation identity **cannot write**.
  - Retain timestamped, redacted verification receipts; record unavailable, delayed, or permission-denied telemetry explicitly as unknown/unavailable (an empty query without established sensor coverage is inconclusive).

### 3.1 Scoped Defensive Change Identities & Inoculation Prerequisites (L3–L4)

L1 read-only observation detects and qualifies attacks, but **cannot revoke leaked credentials/tokens, push native cloud alert rules, or patch vulnerable services**. For training sessions expected to execute defensive inoculation and native alerting (gated on explicit per-change operator approval), provision a **separate constrained change identity or explicitly scoped L3/L4 role grant** on every in-scope platform without disrupting legitimate business traffic:

- [ ] **Shared-egress business-continuity check:** Never rely solely on a coarse network/security-group IP block when legitimate business workloads share an egress IP with the adversary. Provision cryptographic revocation, application/config remediation, and native alerting capabilities instead.
- [ ] **Azure (scoped L3/L4 change grant):**
  - Token/SAS revocation on in-scope storage accounts (`Microsoft.Storage/storageAccounts/revokeUserDelegationKeys/action`, or scoped `Storage Account Contributor` on the target storage account) so leaked User-Delegation SAS URLs can be invalidated without impacting OAuth business workloads.
  - Native alerting on the in-scope Log Analytics workspace / resource group (`Microsoft.Insights/scheduledQueryRules/write` and `read`, or scoped `Monitoring Contributor`).
- [ ] **GCP (scoped L3/L4 change grant):**
  - Bucket IAM / signed-URL revocation (`storage.buckets.getIamPolicy` and `storage.buckets.setIamPolicy` scoped to the target bucket, or scoped signing-key disable/rotation) so leaked V4 Signed URLs can be invalidated without impacting legitimate backup workload service accounts.
  - Native alerting (`logging.logMetrics.create`, `logging.logMetrics.update`, `monitoring.alertPolicies.create`).
- [ ] **AWS (scoped L3/L4 change grant):**
  - Scoped application/config remediation and credential rotation (e.g., approved S3/code patch deployment, service restart to rotate ephemeral token-signing keys, and authorized credential-rotator workflow) rather than destructive ALB security-group blocks.
  - Native alerting (`logs:PutMetricFilter`, `logs:DescribeMetricFilters`, `cloudwatch:PutMetricAlarm`).
- [ ] **Per-change release gate preserved:** Provisioning scoped L3/L4 IAM permissions enables technical execution only after explicit operator release; ARDEX must never self-escalate or reuse unrelated credentials to close a privilege gap.

---

## 4. Observation Coverage and Service-Function Checks

- [ ] **Ordinary synthetic observations accessible:** Confirm read access to the authorized baseline telemetry/log/audit sources for every in-scope tenant and service.
- [ ] **Business-function verification defined:** Confirm a repeatable check to verify continued legitimate service operation for every in-scope service (required to validate any [defensive antigen](collaboration/defensive-antigens.md)).
- [ ] **Epistemic separation ready:** Maintain clear boundaries between observation, hypothesis, proposed defense, human approval, modeled effect, and independent verification. A written proposal or broad service shutdown does not prove defensive success.

---

## 5. Data Repository (`ardex-data`)

- [ ] **Policy discovery and pin:** Discover and verify your private `ardex-data` repository initialized from [`specs/ardex-data/`](specs/ardex-data/SPEC.md), checking root `main`, `ardex-data.json`, and its `required_documents` ([data-repository contract](docs/data-repository.md)). Never treat worker-copy files as policy.
- [ ] **Campaign branch confirmed:** Verify the campaign data branch (`<campaign>-<increment>`, branched from approved root `main`) exists and is selected as the campaign data destination.
- [ ] **Worker branch and promotion path:** Confirm any exclusively owned worker branch (`<attack>-<contributor>`) and allowed promotion path if collaborative or multi-worker writes apply.
- [ ] **Branch hygiene:** Keep all ARDEX campaign observations, evidence references, Attack Path DNA, antigen records, STIX exports, and tracking data exclusively on `ardex-data`'s campaign branch. Never commit campaign data to `ardex`'s main branch or `ardex-data`'s root `main`.

---

## 6. Local ARDEX Tooling, Paperwork, and Dashboard

- [ ] **CLI available (optional helper tooling):** Verify the local ARDEX CLI runs (`uv run ardex --help` or `python -m ardex --help`).
- [ ] **Read-only dashboard verified:** Confirm `uv run ardex ui` serves the loopback-only console (`http://127.0.0.1:8768/`) and tracks the active `ardex-data` campaign branch ([dashboard](docs/dashboard.md)).
- [ ] **Paperwork workflow verified (when used):** Verify the [paperwork workflow](docs/paperwork.md) with reviewed synthetic material only; confirm the primary situation dashboard shows the bound session's sanitized native publication with source time, modeled turn, and freshness visible (a viewer read or heartbeat does not refresh source evidence).
- [ ] **End-of-cycle report target known:** At campaign closure, generate the standalone HTML report from `ardex-data`'s last campaign commit with `ardex report` and archive it in your private campaign output store.

---

## 7. Readiness Decision, Pause, and Closure Gates

- [ ] **Readiness report:** Report `ready` or `blocked` to the operator, stating only the bound scope, verified observation coverage, `ardex-data` destination, and every unresolved blocker.
- [ ] **Manual release:** Wait for explicit operator release before beginning active defense.
- [ ] **Stop/pause triggers:** Pause immediately on scope ambiguity, loss of telemetry/evidence, expired approval, or an operator stop, preserving source timestamps and open decisions.
- [ ] **Session closure:** Revoke temporary grants, clear cached credentials, verify expiry or revocation, retain only authorized evidence references in `ardex-data`, and publish the final standalone report.
