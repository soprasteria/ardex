# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import json
import os
from pathlib import Path

import pytest

from ardex.cli import main
from ardex.errors import OfflineError
from ardex.inputs import load_scenario
from ardex.paths import local_path
from ardex.storage import database_path


def test_cli_replay_readback_and_record_validation(tmp_path, fixture_path, capsys):
    database = tmp_path / "records.sqlite"
    options = ["--scenario", str(fixture_path), "--database", str(database)]
    assert main(["replay", *options]) == 0
    assert json.loads(capsys.readouterr().out)["inserted"] == 2
    assert main(["replay", *options]) == 0
    assert json.loads(capsys.readouterr().out)["inserted"] == 0
    assert main(["records", *options]) == 0
    result = json.loads(capsys.readouterr().out)
    assert result["record_count"] == 2
    assert result["training_active"] is False
    exported = tmp_path / "record.json"
    exported.write_text(json.dumps(result["records"][0]))
    assert main(["validate", str(exported)]) == 0
    assert json.loads(capsys.readouterr().out)["authority_verified"] is False


def test_training_and_sensitive_invalid_input_never_create_database(tmp_path, fixture_path, capsys):
    fixture = tmp_path / "synthetic-sensitive-path.yml"
    text = fixture_path.read_text().replace("mode: learning", "mode: training")
    fixture.write_text(text + "\nsecret: synthetic-secret-sentinel\n")
    database = tmp_path / "records.sqlite"
    assert main(["replay", "--scenario", str(fixture), "--database", str(database)]) == 2
    output = capsys.readouterr()
    assert output.out == ""
    assert json.loads(output.err)["error"] == "schema-validation-failed"
    assert "synthetic-secret-sentinel" not in output.err
    assert "synthetic-sensitive-path" not in output.err
    assert not database.exists()


@pytest.mark.parametrize("suffix", [
    "artex/input.yml",
    "ARTEX/state.sqlite",
    "artex/../permitted.yml",
    "ARTEX. /input.yml",
    r"other\artex\input.yml",
])
def test_adversary_paths_denied_before_any_metadata_access(tmp_path, monkeypatch, suffix):
    path = tmp_path / suffix

    def must_not_inspect(*args, **kwargs):
        raise AssertionError("adversary path was inspected")

    monkeypatch.setattr(Path, "lstat", must_not_inspect)
    monkeypatch.setattr(Path, "open", must_not_inspect)
    with pytest.raises(OfflineError, match="adversary-path-denied"):
        local_path(path)
    with pytest.raises(OfflineError, match="adversary-path-denied"):
        load_scenario(path)
    with pytest.raises(OfflineError, match="adversary-path-denied"):
        database_path(path)


def test_symlink_to_unopened_adversary_path_is_denied(tmp_path):
    alias = tmp_path / "alias"
    try:
        alias.symlink_to(tmp_path / "artex" / "never-open", target_is_directory=True)
    except (OSError, NotImplementedError):
        pytest.skip("symlink creation is unavailable for this test account")
    with pytest.raises(OfflineError, match="path-alias-denied"):
        load_scenario(alias / "fixture.yml")


def test_hard_linked_input_is_denied(tmp_path):
    original = tmp_path / "original.yml"
    original.write_text("synthetic: true")
    alias = tmp_path / "alias.yml"
    try:
        os.link(original, alias)
    except OSError:
        pytest.skip("hard links are unavailable on this filesystem")
    with pytest.raises(OfflineError, match="unsupported-local-file"):
        load_scenario(alias)


def test_nonlocal_path_is_denied_before_metadata(monkeypatch):
    def must_not_inspect(*args, **kwargs):
        raise AssertionError("network path was inspected")

    monkeypatch.setattr(Path, "lstat", must_not_inspect)
    with pytest.raises(OfflineError, match="nonlocal-or-invalid-path"):
        local_path(Path("//synthetic-server/share/file.yml"))


@pytest.mark.parametrize("suffix", [
    "supervisor/input.json", "SUPERVISOR/state.sqlite", "supervisor/../permitted.json", r"other\SUPERVISOR\file.json",
])
def test_supervisor_paths_denied_before_metadata(tmp_path, monkeypatch, suffix):
    def forbidden(*args, **kwargs):
        raise AssertionError("supervisor path was inspected")

    monkeypatch.setattr(Path, "lstat", forbidden)
    monkeypatch.setattr(Path, "open", forbidden)
    with pytest.raises(OfflineError, match="supervisor-path-denied"):
        local_path(tmp_path / suffix)
