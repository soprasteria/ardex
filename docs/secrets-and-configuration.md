# ARDEX-owned secrets and configuration

**Selected mechanism: YAML configuration plus Ansible Vault-encrypted credential
files, with the vault password stored separately.** All configuration, vaults,
passwords, accounts, and permissions are strictly ARDEX-owned and independent
of defended target systems or external projects.

**Status: documentation, empty templates and an Ansible configuration file,
plus one narrow loader.** The ARDEX assistant
([decision 0021](decisions/0021-browser-prompts-over-loopback.md)) decrypts model
API keys from an operator-created vault with `ansible-vault view`
(`src/ardex/credentials.py`). No other vault, password, provider identity,
credential loader, broker or connector has been created. Selecting this file format/tool does not select
Ansible as the agent runtime or authorize Terraform, deployment or live access.
See [the design decision](decisions/0006-isolated-configuration-and-secrets.md).

## Mechanism and deliberate differences

| Element | ARDEX rule |
| --- | --- |
| Infrastructure/source configuration | YAML containing scoped target/identity references and encrypted-credential references, never credential values |
| Credential material | Ansible Vault-encrypted YAML; a separately reviewed provider integration may use an individually encrypted JSON document |
| Vault password | Unique ARDEX password, held in an approved password manager or separately protected external password file |
| Tool configuration | ARDEX's own [Ansible configuration](../ansible/ansible.cfg); no inherited external or ambient configuration |
| Stored values and identities | Independently provisioned ARDEX values and least-privilege identities; no target administrator-account assumption |
| Actual file placement | Approved private storage outside this checkout, separate from target systems and from model-readable case records |

The outside-checkout requirement preserves ARDEX's
[data-handling rules](data-handling.md). Ignored in-checkout credential
directories are not approved locations for real ARDEX material.
Only [empty infrastructure](../config/infrastructure.example.yml) and
[credential](../ansible/vars/credentials.example.yml) templates belong in Git.
Non-secret configuration can still contain confidential customer metadata.

## Independent stores and scope

Use three independently approved ARDEX roots: configuration, encrypted vaults,
and password delivery. None may resolve into an external project store or this checkout.
Within each root, preserve the campaign/mode/customer/case partition:

```text
<approved-ardex-purpose-root>/
  campaigns/<campaign-id>/modes/<mode>/customers/<customer-id>/cases/<case-id>/
```

The configuration root holds infrastructure/source YAML; the vault root holds
encrypted credential files; password files, when used, belong only in the
separate password-delivery root. Root placeholders above are documentation,
not defaults or directories created by ARDEX. Registered IDs and trusted scope
bindings determine paths; untrusted evidence or model text cannot choose them.

Never share, copy, symlink or hard-link external project or target-admin configuration, encrypted vaults,
vault passwords, provider keys, authentication profiles or state into ARDEX.
Do not fall back to another project's store when ARDEX material is absent. There is no
submodule, sibling-checkout dependency or automatic import. Even when an
authorized target is a managed lab, ARDEX's configuration and
credentials must be provisioned separately.

Use independent passwords/keys and least-privilege identities across customers
and modes; constrain case/task access further through trusted authorization.
Keep each encrypted file narrow enough for its intended consumer: Ansible Vault
decrypts whole files, not permission-filtered fields. Do not aggregate unrelated
customers, modes or broader credentials into one decryptable bundle.

Distinct names and directories alone are insufficient. Deployment must enforce
ARDEX-only service identity, file ownership/ACLs and process boundaries so target
or peer systems cannot read ARDEX secrets/configuration and vice versa. A shared OS identity
with access to both does not establish this isolation. Check canonical paths,
file identity and ownership to reject aliases, hard links and escapes before
opening stores; preserve those guarantees during access, not just at startup.

## Configuration and credential references

The blank YAML files are proposed templates, not schemas consumed by a runtime.
`template_version` is independent of the collaboration contract version.
Empty bindings are intentionally unusable; they must not select a default
mission mode, customer, identity, endpoint, interaction ceiling or credential.

Infrastructure template version 2 adds the
[coordination settings](collaboration-modes.md): `collaboration.mode` defaults
to `standalone`, independently of the mandatory, non-defaulted `context.mode`.
Bind `instance_id` and an approved external `local_data_root` in both coordination
modes. Collaborative mode additionally requires explicit `shared_data_root`,
verified `shared_store_id` and independently authorized membership. These are
data roots, not configuration/vault/password-delivery roots; keep the purpose
boundaries separate. An invalid collaborative binding must fail visibly, not
select an ambient path or silently revert to standalone.

The local working set must remain available without the shared store. Validate
path identities, permissions and non-overlap rather than trusting different
names. Peer synchronization never distributes passwords, credential values,
private identity material or live approval capabilities as ordinary campaign data.
The credential template is unchanged; neither template initializes any store.

Each infrastructure configuration binds `application: ardex`, exact campaign/
mode/customer/case, authorization references, and explicitly configured sources.
For each source, record its stable local ID, direct-infrastructure or
data-location-only route, provider/type, target and principal references, plus:

- `storage: ansible-vault` and the expected plaintext format (`yaml` or a
  specifically supported `json` profile).
- An exact approved encrypted-file path, ARDEX vault identity and opaque
  credential reference; no password or inline credential value.
- The exact approved connector and operation scope from independent policy.

The credential template repeats the application/context and identifies one
credential/principal, with an initially empty provider-specific `values` map.
Add values only inside encrypted storage on approved infrastructure. A future
loader must validate the selected provider's reviewed fields; arbitrary
free-form configuration is not executable code or a grant.

Pin the reviewed configuration revision/digest in the trusted binding.
Source, identity or vault-selection changes need authorized review and a new
revision, invalidating dependent pending resolutions. Editing YAML cannot
change an interaction ceiling, source authorization or approved action.

Configuration and decrypted context must agree with independently authenticated
scope and authorization. A file's `application` label, vault identity, or
customer ID cannot authenticate itself. Vault IDs are selection labels, not
cryptographic separation; separate passwords, files and enforced access remain
mandatory. Verify the configured encrypted file and expected identity explicitly;
do not try unrelated passwords or another store after a mismatch.

## Setup and trusted use

Follow the [manual setup procedure](../ansible/README.md) only after private
storage, ownership, processing and mode authorization are approved. Do not
initialize real stores on this shared development host or in ordinary CI.

The future trusted broker/connector boundary must:

1. Validate current scope, source permissions, interaction ceiling and exact
   ARDEX configuration before resolving any credential.
2. Use explicit ARDEX-only tool settings and approved password delivery.
   Reject inherited vault-password/identity settings, cloud profiles, default
   credential chains and other ambient authentication/configuration that could
   resolve to another project, another customer or a broader identity.
3. Decrypt only in the approved trusted process; prefer short-lived provider
   credentials. Supply credentials only to the authorized connector/executor,
   never model context, collaboration records, ordinary logs or error messages.
4. Use protected temporary files only when required by the provider, with
   restricted permissions and cleanup on success, error, cancellation and crash
   recovery. Do not expose plaintext through editor backups, shell tracing,
   process arguments, diff output, caches or retained artifacts.
5. Recheck expiry/revocation and audit use with opaque references. Missing,
   mismatched or invalid configuration/credentials blocks the affected operation
   with a sanitized reason; it never falls back to external or broad host credentials.

Ansible Vault provides encryption at rest, not a running secret broker, tenant
authorization, tamper-proof configuration, or protection from an authorized
process leaking plaintext. Model-independent controls remain necessary.
If Ansible tasks later handle secrets, require `no_log: true` and `diff: false`
alongside the broader output and artifact controls.

[L1 access](interaction-levels.md) can authenticate but still cannot change the
source platform. Credential availability neither raises an interaction ceiling
nor supplies an approval. Learning never acquires live customer access, training
credentials stay isolated, and operational processing retains customer boundaries.

## Rotation, backups and recovery

Rotate provider credentials at their source through the authorized process,
then update the corresponding ARDEX vault and invalidate old sessions/caches.
Rotate the vault password separately using Ansible Vault rekey; retain the
correct ARDEX identity and coordinate its independent password-delivery update.
Block consumers during the handover or use a reviewed versioned switch so they
cannot combine mismatched file/password revisions. Test recovery using synthetic
material before live use.

Keep encrypted backups access-controlled and separated from their passwords.
Apply each scope's retention and legal-hold policy to configuration, encrypted
files, keys and temporary material. There is no vault-password recovery feature;
password loss is a recovery blocker, not a reason to reuse another project's storage.
Suspected exposure requires revocation/rotation and the private reporting process,
not only deletion of a local file or a new ignore rule.
