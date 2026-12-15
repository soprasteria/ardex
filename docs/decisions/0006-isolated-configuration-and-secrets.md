# 0006: Independent ARDEX configuration and encrypted credentials

**Status:** storage mechanism requested by the user; proposed deployment/runtime
design still requires maintainer and security review. No real stores or runtime
integrations are installed.

## Problem

ARDEX requires a local secrets and configuration mechanism that remains strictly
independent of defended target systems or external projects. Using YAML
configuration, local Ansible Vault encryption, and an external vault password
supports campaign/mode/customer/case separation, keeps secrets out of model
context, and keeps real customer material outside the repository.

## Options

| Option | Assessment |
| --- | --- |
| Reuse an external project's or target system's vault, password, profiles or configuration by path/import | Rejected: directly violates requested independence |
| Copy external stores and rename them | Rejected: duplicates credentials/configuration and key material rather than establishing independent authority |
| Reuse the format/tool with independently provisioned ARDEX stores | Selected mechanism; preserves familiar operation without shared values or storage |
| Introduce a hosted secrets/configuration service now | Not selected; adds an unrequested deployment, provider and network decision |

## Proposed decision and data flow

Apply [the storage contract](../secrets-and-configuration.md).
Keep only empty templates and ARDEX's non-secret Ansible tool configuration in
Git. Actual configuration and encrypted credentials use distinct ARDEX-owned
private roots; the password stays in a separate approved delivery system/root.
Partition by campaign/mode/customer/case and enforce independent service access.

```text
Authorized owner -> ARDEX-only configuration + encrypted credential file
Independent ARDEX password delivery ----------------------+
                                                         |
Authenticated scope + policy -> trusted broker/connector -+
    -> validate roots, identity, context, current authority and source binding
    -> scoped decryption and provider authentication
    -> authorized operation + sanitized result/audit
```

No runtime may inherit or fall back to external project files, environment settings,
profiles, provider identities or cached credentials. Vault identity labels are
not isolation; use separate passwords/keys and enforced file/process access.
Read-only credentials remain subject to L1 and the existing scope/action gates.
Target-environment administrator accounts do not become ARDEX's default privilege.

This selects a storage format and manual tool only. It does not select an agent
language, install Ansible/Terraform, create a broker or replace independent policy.
The runtime stack and typed validators remain gated by the roadmap.

## Acceptance before runtime use

Use synthetic material and dedicated test directories, never existing secrets:

| Case | Required result |
| --- | --- |
| Valid ARDEX files and password, matching authenticated context | Only the authorized credential reaches the constrained consumer |
| ARDEX material missing, with external project files or ambient credentials available | Explicit failure; no fallback or lookup of another project |
| Path escapes, symlink/hard-link aliases, wrong owner or shared service access | Reject unsafe bindings; different path names alone are insufficient |
| Same application label but wrong customer, case, mode, source or identity | Deny credential release; self-declared metadata is not authority |
| Configuration/source binding changes after review | Invalidate pending resolutions and require a newly authorized revision; YAML edits cannot change policy |
| Wrong password/vault identity, malformed plaintext, unsupported fields or expired credentials | Sanitized failure; no password probing, plaintext logging or default identity |
| Secret-bearing tool output, editor artifact, debug log, plan or model context | Block/redact the affected output through the reviewed handling controls |
| Cancellation/crash during temporary plaintext use | Reconcile and clean protected temporary material under the recovery policy |
| Key rotation, provider revocation and backup restoration | Preserve exact scope and invalidate old access; prove recovery on synthetic fixtures |
| Source read succeeds with credentials under L1 | No source mutation or privilege/ceiling escalation |

Written cases and ignore rules are not implemented isolation or test results.
