# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""ARDEX-owned credentials for the assistant (decision 0006 mechanism, decision 0021 use).

The vault is an Ansible Vault-encrypted YAML mapping of credential names to values, outside every Git checkout.
It is decrypted with `ansible-vault view` in a cleaned environment (no inherited ANSIBLE_* settings, ARDEX's own
ansible.cfg), with a separately delivered password file or Ansible's interactive prompt. Values stay in memory and
never appear in errors, logs, the browser or the projection.
"""

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import yaml

from .errors import OfflineError
from .paths import local_path

ANSIBLE_CONFIG = Path(__file__).resolve().parents[2] / "ansible" / "ansible.cfg"
# Same setting as ARDEX's ansible.cfg, for installs without the checkout. Ansible rejects /dev/null as a config.
FALLBACK_CONFIG = "[defaults]\nvault_id_match = True\n"
KEPT_ENVIRONMENT = ("PATH", "HOME", "USERPROFILE", "SYSTEMROOT", "LANG", "LC_ALL", "TERM", "TMPDIR", "TEMP", "TMP")
MAX_VAULT_BYTES = 1 << 20


def private_file(path: Path, code: str) -> Path:
    """An existing regular file outside every Git checkout (credentials never live in a repository)."""
    resolved = local_path(Path(path))
    if any((parent / ".git").exists() for parent in resolved.parents):
        raise OfflineError(f"{code}-inside-checkout")
    if resolved.is_symlink() or not resolved.is_file():
        raise OfflineError(f"{code}-missing")
    return resolved


def _environment(config: Path) -> dict:
    environment = {key: os.environ[key] for key in KEPT_ENVIRONMENT if key in os.environ}
    environment["ANSIBLE_CONFIG"] = str(config)
    return environment


def load_vault(vault: Path, password_file: Path | None = None, *, run=subprocess.run) -> dict[str, str]:
    """Decrypt an ARDEX vault into {name: value}. Raises OfflineError with a sanitized code."""
    vault = private_file(vault, "assistant-vault")
    command = [shutil.which("ansible-vault") or "ansible-vault", "view"]
    if password_file is not None:
        command += ["--vault-password-file", str(private_file(password_file, "assistant-vault-password"))]
    command.append(str(vault))
    with tempfile.TemporaryDirectory(prefix="ardex-ansible-") as scratch:
        config = ANSIBLE_CONFIG
        if not config.is_file():
            config = Path(scratch) / "ansible.cfg"
            config.write_text(FALLBACK_CONFIG, encoding="utf-8")
        try:
            # stdin stays the terminal so Ansible can prompt for the password when no file is given.
            result = run(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=_environment(config),
                         check=False, timeout=120)
        except FileNotFoundError as exc:
            raise OfflineError("assistant-vault-tool-missing") from exc
        except subprocess.TimeoutExpired as exc:
            raise OfflineError("assistant-vault-timeout") from exc
    if result.returncode != 0:
        raise OfflineError("assistant-vault-decrypt-failed")
    if len(result.stdout) > MAX_VAULT_BYTES:
        raise OfflineError("assistant-vault-too-large")
    try:
        values = yaml.safe_load(result.stdout.decode("utf-8"))
    except (UnicodeDecodeError, yaml.YAMLError) as exc:
        raise OfflineError("assistant-vault-invalid") from exc
    if not isinstance(values, dict) or not all(isinstance(key, str) and isinstance(value, str) and value
                                               for key, value in values.items()):
        raise OfflineError("assistant-vault-invalid")
    return dict(values)
