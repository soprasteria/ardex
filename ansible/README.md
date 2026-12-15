# ARDEX credential-storage setup

This is a manual procedure for the
[ARDEX-only storage design](../docs/secrets-and-configuration.md), not a running
broker, loader or playbook. No password or encrypted credential file is included.
The [credential template](vars/credentials.example.yml) is empty; the
[configuration template](../config/infrastructure.example.yml) contains no target
or active identity.

## Prerequisites

Use only dedicated approved infrastructure and an authorized operator account.
Do not run real setup on this shared development host, a cloud-synced checkout,
or ordinary CI. Ansible Vault must be separately installed from an approved,
pinned distribution; selecting this mechanism does not install it.

Approve separate ARDEX configuration, vault and password-delivery roots outside
the checkout. Apply campaign/mode/customer/case partitions and file/process
isolation under the storage design. Reject existing files, path aliases or
access shared with target infrastructure or external projects. Prepare private parent directories with mode `0700`
and files with `0600` on Unix; verify effective host ACLs separately on Windows/
WSL mounts. Mode bits alone do not prove isolation.

Provision a fresh strong ARDEX vault password through an approved password
manager, separately from encrypted files and backups. Never reuse another project's or target system's
password, service accounts, keys, configuration or authentication profiles.
Use a trusted editor without swap, backup or persistent undo files and a
protected temporary directory; Vault editing exposes temporary plaintext.

## Create and edit an independent vault

From the ARDEX repository root, the authorized operator sets these **non-secret
path/label variables** in a private shell:

- `ARDEX_VAULT_FILE`: new absolute encrypted-file path in the approved ARDEX
  vault root and exact scope partition; never a source checkout or external project path.
- `ARDEX_VAULT_ID`: an ARDEX-only identity label for that file/scope, such as
  `ardex-synthetic` for a synthetic example. A label is not an encryption key.

After verifying those bindings and permissions, create the empty encrypted
template interactively. This command block is documentation and has not been run:

```sh
(
  set -eu
  umask 077
  : "${ARDEX_VAULT_FILE:?Set an approved new ARDEX vault path}"
  : "${ARDEX_VAULT_ID:?Set the independently assigned ARDEX vault identity}"
  if [ -e "$ARDEX_VAULT_FILE" ] || [ -L "$ARDEX_VAULT_FILE" ]; then
    printf '%s\n' 'Refusing to replace an existing vault path.' >&2
    exit 1
  fi
  unset ANSIBLE_VAULT_PASSWORD_FILE ANSIBLE_VAULT_IDENTITY_LIST
  export ANSIBLE_CONFIG="$PWD/ansible/ansible.cfg"
  export ANSIBLE_VAULT_ID_MATCH=true
  ansible-vault encrypt \
    --vault-id "$ARDEX_VAULT_ID@prompt" \
    --output "$ARDEX_VAULT_FILE" \
    ansible/vars/credentials.example.yml
  chmod 600 "$ARDEX_VAULT_FILE"
)
```

The block does not implement root, ownership or tenant validation; those are
operator prerequisites here and mandatory trusted-runtime checks later.
An empty encrypted template is not a usable credential or an authorization.
Use `ansible-vault edit` with the same explicit ARDEX configuration and
`--vault-id` in a controlled environment to populate only that scope's
approved credential fields. Never use `view`/`decrypt` to print secrets into
this conversation or plaintext repository files.

Create the actual infrastructure YAML from its empty template in the separately
approved configuration root. Set its own scope, source and credential references;
do not copy or import another project's configuration. Keep encrypted-file path and vault
identity consistent with the independently authorized credential binding.

## Noninteractive use and lifecycle

Any future unattended consumer must use an approved ARDEX password-delivery
path outside both checkout and vault root, explicitly bound to the requested
file/scope. Do not inherit a global `ANSIBLE_VAULT_PASSWORD_FILE`, identity list,
Ansible configuration or provider credential chain. Never put the password
itself in environment variables, arguments, configuration or logs.

Keep strict vault-identity matching enabled. Verify the intended encrypted-file
identity as well; Vault IDs alone do not authenticate ownership or scope.
Rotation uses `ansible-vault rekey` with explicitly selected old/new ARDEX
password sources and a coordinated delivery update, not another project's key.
Follow the storage design for provider rotation, backups, temporary-file cleanup,
revocation and sanitized failure reporting.
