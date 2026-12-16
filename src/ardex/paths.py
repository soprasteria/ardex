# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import os
import stat
from pathlib import Path

from .errors import OfflineError


def local_path(path: Path) -> Path:
    text = str(path).replace("\\", "/")
    absolute = Path(os.path.abspath(path))
    components = text.split("/") + list(absolute.parts)
    # Deny the adversary path lexically, before even inspecting its metadata.
    if any(component.rstrip(" .").casefold() == "artex" for component in components):
        raise OfflineError("adversary-path-denied")
    if any(component.rstrip(" .").casefold() == "supervisor" for component in components):
        raise OfflineError("supervisor-path-denied")
    if "\x00" in text or text.startswith("//") or "://" in text:
        raise OfflineError("nonlocal-or-invalid-path")
    current = Path(absolute.anchor)
    for component in absolute.parts[1:]:
        current /= component
        try:
            info = current.lstat()
        except FileNotFoundError:
            break
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise OfflineError("path-alias-denied")
        if current == absolute:
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                raise OfflineError("unsupported-local-file")
        elif not stat.S_ISDIR(info.st_mode):
            raise OfflineError("invalid-parent-directory")
    return absolute
