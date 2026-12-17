# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from pydantic import ValidationError

from ardex.cli import main
from ardex.errors import OfflineError
from ardex.paperwork import (
    FORMAT,
    LEGACY_FORMAT,
    Store,
    dashboard_file,
    private_path,
    publication_lock,
    read_dashboard_script,
    scope_key,
)
from ardex.paperwork_models import FILE_NAME, Event, Limits, Session

pytestmark = pytest.mark.skipif(os.name != "posix", reason="Paperwork private storage requires POSIX")
EXAMPLES = Path(__file__).parents[1] / "examples/paperwork"
NOW = datetime(2026, 12, 5, 0, 0, 10, tzinfo=timezone.utc)
KEY = scope_key("example-paperwork", "example-s01")


def fixture(name):
    return json.loads((EXAMPLES / f"{name}.json").read_text())


@pytest.fixture
def workspace(tmp_path):
    output = tmp_path / "display"
    output.mkdir(mode=0o700)
    return tmp_path / "paperwork.sqlite", output


def initialize(workspace, **limits):
    database, output = workspace
    store = Store(database, create=True)
    store.initialize(Session.model_validate(fixture("session")), output, Limits(**limits), NOW)
    store.publish(KEY, NOW)
    return store


def test_written_turns_prompt_threads_and_closure_keep_content_private(workspace):
    database, output = workspace
    with initialize(workspace) as store:
        for index, name in enumerate(("ready", "prompt", "response", "turn-1", "close"), 1):
            event = Event.model_validate(fixture(name))
            at = NOW + timedelta(seconds=index)
            assert store.accept(KEY, event, at)
            assert not store.accept(KEY, event, at)
            store.publish(KEY, at)
        status = store.status(KEY, NOW + timedelta(seconds=5))
        assert status["state"]["turn"] == 1
        assert status["publisher_status"] == "stopped"
        assert status["accepted_records"] == 6
        assert status["pending_prompts"] == []
        assert status["pending_records"] == 0
        messages = store.messages(KEY)
        assert len(messages["messages"]) == 2
        assert all("content" not in row for row in messages["messages"])
        private = store.messages(KEY, include_content=True)
        assert private["messages"][0]["content"] == fixture("prompt")["content"]
        snapshot = json.loads((output / FILE_NAME).read_text())
        assert snapshot["state"]["status"] == "completed"
        assert snapshot["prompt_delivery"] == "not-dispatched"
        assert fixture("prompt")["content"] not in json.dumps(snapshot)
        assert fixture("response")["content"] not in json.dumps(snapshot)
        assert snapshot["events"][2]["kind"] == "prompt"
        assert snapshot["events"][3]["reply_to"] == "example-prompt"
        assert "at" in snapshot["events"][0] and "accepted_at" in snapshot["events"][0]
        with pytest.raises(OfflineError, match="session-closed"):
            store.accept(KEY, Event.model_validate({**fixture("ready"), "id": "after-close"}), NOW + timedelta(seconds=6))
    with Store(database) as restarted:
        assert restarted.status(KEY, NOW + timedelta(seconds=6))["accepted_records"] == 6


def test_wrong_scope_turn_response_and_identity_conflicts_leave_history_unchanged(workspace):
    with initialize(workspace) as store:
        for data in (
            fixture("turn-1"), fixture("response"),
            {**fixture("ready"), "run_id": "foreign-run"},
            {**fixture("ready"), "campaign_id": "foreign-campaign"},
            {**fixture("ready"), "session_id": "foreign-session"},
            {**fixture("ready"), "source_at": "2026-12-06T00:00:00Z"},
        ):
            with pytest.raises(OfflineError):
                store.accept(KEY, Event.model_validate(data), NOW)
            assert store.status(KEY, NOW)["accepted_records"] == 1
        store.accept(KEY, Event.model_validate(fixture("ready")), NOW)
        with pytest.raises(OfflineError, match="id-collision"):
            store.accept(KEY, Event.model_validate({**fixture("ready"), "summary": "Changed identity"}), NOW)
        store.accept(KEY, Event.model_validate(fixture("prompt")), NOW)
        with pytest.raises(OfflineError, match="unanswered-prompts"):
            store.accept(KEY, Event.model_validate(fixture("close")), NOW)


def test_event_fields_handling_and_actor_bindings_are_not_optional():
    for changed in (
        {"actor": "supervisor"}, {"actor": "artex"}, {"tlp": "TLP:WHITE"}, {"pap": "PAP:BLACK"},
        {"kind": "execute"}, {"source_at": "2026-12-05T00:00:00"},
        {"reply_to": "unexpected"}, {"turn": True},
    ):
        with pytest.raises((OfflineError, ValidationError)):
            Event.model_validate({**fixture("prompt"), **changed})
    session = fixture("session")
    session.pop("reference_timezone")
    with pytest.raises(ValidationError):
        Session.model_validate(session)
    for field in ("tlp", "pap"):
        event = fixture("prompt")
        event.pop(field)
        with pytest.raises(ValidationError):
            Event.model_validate(event)


def test_markings_are_per_event_persisted_and_not_a_session_identity(workspace):
    database, output = workspace
    with initialize(workspace) as store:
        for name, tlp, pap in (
            ("ready", "TLP:GREEN", "PAP:WHITE"),
            ("prompt", "TLP:RED", "PAP:AMBER"),
            ("response", "TLP:RED", "PAP:AMBER"),
        ):
            event = Event.model_validate({**fixture(name), "tlp": tlp, "pap": pap})
            store.accept(KEY, event, NOW)
        store.publish(KEY, NOW + timedelta(seconds=1))
        data = json.loads((output / FILE_NAME).read_text())
        assert data["schema_version"] == "ardex.paperwork/2"
        assert [event["handling"] for event in data["events"]] == [
            {"tlp": "TLP:CLEAR", "pap": "PAP:CLEAR"},
            {"tlp": "TLP:GREEN", "pap": "PAP:WHITE"},
            {"tlp": "TLP:RED", "pap": "PAP:AMBER"},
            {"tlp": "TLP:RED", "pap": "PAP:AMBER"},
        ]
        assert data["handling"] == {"tlp": "TLP:RED", "pap": "PAP:AMBER"}
        assert data["classification"] == "public-synthetic"
        assert data["authority_verified"] is False and data["prompt_delivery"] == "not-dispatched"
        assert fixture("prompt")["content"] not in json.dumps(data)
        with pytest.raises(OfflineError, match="id-collision"):
            store.accept(KEY, Event.model_validate({**fixture("ready"), "tlp": "TLP:RED"}), NOW)
    with Store(database) as restarted:
        restarted.publish(KEY, NOW + timedelta(seconds=2))
        assert json.loads((output / FILE_NAME).read_text())["events"] == data["events"]


def test_heartbeat_does_not_advance_source_or_model_and_failed_writes_reconcile(workspace, monkeypatch):
    database, output = workspace
    with initialize(workspace) as store:
        original = (output / FILE_NAME).read_bytes()
        assert store.publish(KEY, NOW + timedelta(seconds=2), coalesce=True)["state"] == "unchanged"
        assert store.status(KEY, NOW)["attempts"] == 1
        store.publish(KEY, NOW + timedelta(seconds=40))
        later = json.loads((output / FILE_NAME).read_bytes())
        assert later["updated_at"] == json.loads(original)["updated_at"]
        assert later["state"]["turn"] == 0
        assert store.status(KEY, NOW + timedelta(seconds=40))["source_status"] == "stale"
        assert store.status(KEY, NOW + timedelta(seconds=40))["publisher_status"] == "fresh"
        store.accept(KEY, Event.model_validate(fixture("ready")), NOW + timedelta(seconds=41))
        before = (output / FILE_NAME).read_bytes()
        with monkeypatch.context() as patch:
            def denied(*args):
                raise OSError("synthetic write failure")
            patch.setattr(store, "_write", denied)
            with pytest.raises(OSError):
                store.publish(KEY, NOW + timedelta(seconds=41))
        assert (output / FILE_NAME).read_bytes() == before
        status = store.status(KEY, NOW + timedelta(seconds=41))
        assert status["attempts"] == 3 and status["pending_records"] == 1
    with Store(database) as restarted:
        restarted.publish(KEY, NOW + timedelta(seconds=42))
        assert restarted.status(KEY, NOW + timedelta(seconds=42))["pending_records"] == 0
        assert len(json.loads((output / FILE_NAME).read_bytes())["events"]) == 2


@pytest.mark.parametrize("limits,advance", [
    ({"max_publications": 2}, 1),
    ({"max_publication_bytes": 4 * 1024 * 1024}, 1),
    ({"duration_seconds": 2}, 3),
])
def test_shared_durable_limits_stop_acceptance_and_publish_one_final_checkpoint(workspace, limits, advance):
    database, output = workspace
    with initialize(workspace, **limits):
        initial = (output / FILE_NAME).read_bytes()
    at = NOW + timedelta(seconds=advance)
    with Store(database) as store:
        with pytest.raises(OfflineError, match="budget-exhausted"):
            store.accept(KEY, Event.model_validate(fixture("ready")), at)
        with pytest.raises(OfflineError, match="budget-exhausted"):
            store.publish(KEY, at)
        final = (output / FILE_NAME).read_bytes()
        data = json.loads(final)
        assert data["publication"]["state"] == "exhausted"
        assert data["publication"]["payload_bytes"] == len(initial) + len(final)
        assert data["state"]["status"] == "preparing"
        assert data["events"] == json.loads(initial)["events"]
        with pytest.raises(OfflineError, match="budget-exhausted"):
            store.publish(KEY, at)
        assert (output / FILE_NAME).read_bytes() == final
        different = output.parent / "other-display"
        different.mkdir(mode=0o700)
        with pytest.raises(OfflineError, match="session-already-bound"):
            store.initialize(Session.model_validate(fixture("session")), different, Limits(), at)


def test_private_storage_and_output_conflicts_do_not_overwrite_data(workspace):
    database, output = workspace
    with initialize(workspace) as store:
        with publication_lock(database), pytest.raises(OfflineError, match="publisher-busy"):
            store.publish(KEY, NOW)
        path = output / FILE_NAME
        path.write_text('{"foreign": "unchanged"}')
        with pytest.raises(OfflineError, match="output-conflict"):
            store.publish(KEY, NOW)
        assert path.read_text() == '{"foreign": "unchanged"}'
        assert store.status(KEY, NOW)["attempts"] == 1
    database.chmod(0o644)
    with pytest.raises(OfflineError, match="owner-only"):
        Store(database)
    repo = output.parent / "other-repository"
    repo.mkdir(mode=0o700)
    (repo / ".git").mkdir()
    with pytest.raises(OfflineError, match="inside-git"):
        private_path(repo / "private.sqlite")


def test_late_correction_preserves_prior_source_and_content(workspace):
    with initialize(workspace) as store:
        store.accept(KEY, Event.model_validate(fixture("ready")), NOW)
        correction = {**fixture("prompt"), "id": "correction", "kind": "correction",
                      "source_at": fixture("session")["source_at"], "corrects": "example-ready"}
        store.accept(KEY, Event.model_validate(correction), NOW + timedelta(seconds=1))
        store.publish(KEY, NOW + timedelta(seconds=1))
        data = json.loads((workspace[1] / FILE_NAME).read_text())
        assert data["updated_at"] == fixture("ready")["source_at"]
        assert data["events"][-1]["corrects"] == "example-ready"
        assert data["events"][1]["id"] == "example-ready"
        assert data["state"]["turn"] == 0


def test_cli_receipts_and_explicit_private_message_read(workspace, capsys, monkeypatch):
    import ardex.paperwork as paperwork

    database, output = workspace
    page = output.parent / "web/index.html"
    page.parent.mkdir()
    page.write_text("<!doctype html>")
    monkeypatch.setattr(paperwork, "WEB_PAGE", page)
    assert main(["paperwork", "init", "--database", str(database),
                 "--session", str(EXAMPLES / "session.json"), "--output-directory", str(output)]) == 0
    initialized = json.loads(capsys.readouterr().out)
    assert initialized["supervisor_reader"] == "not-implemented"
    assert initialized["dashboard_url"].startswith("file:///")
    assert initialized["dashboard_url"].endswith("/web/index.html")
    assert initialized["dashboard_publication"] == "configured"
    selection = read_dashboard_script(page.parent / "published/selection.js")
    assert selection["context"]["session_id"] == "example-s01"
    binding = ["--database", str(database), "--campaign-id", "example-paperwork", "--session-id", "example-s01"]
    assert main(["paperwork", "accept", *binding, "--event", str(EXAMPLES / "prompt.json")]) == 0
    accepted = json.loads(capsys.readouterr().out)
    assert accepted["pending_prompts"] == ["example-prompt"]
    assert accepted["dashboard_url"] == initialized["dashboard_url"]
    assert main(["paperwork", "messages", *binding]) == 0
    assert "content" not in json.loads(capsys.readouterr().out)["messages"][0]
    assert main(["paperwork", "messages", *binding, "--include-content"]) == 0
    assert json.loads(capsys.readouterr().out)["messages"][0]["content"] == fixture("prompt")["content"]
    missing = database.with_name("missing.sqlite")
    assert main(["paperwork", "status", "--database", str(missing),
                 "--campaign-id", "none", "--session-id", "none"]) == 2
    assert json.loads(capsys.readouterr().err)["error"] == "local-io-failed"
    assert not missing.exists()


def test_output_binding_is_reserved_before_first_publication(workspace):
    database, output = workspace
    with Store(database, create=True) as store:
        session = Session.model_validate(fixture("session"))
        store.initialize(session, output, Limits(), NOW)
        other = Session.model_validate({**fixture("session"), "session_id": "different-session"})
        with pytest.raises(OfflineError, match="output-already-bound"):
            store.initialize(other, output, Limits(), NOW)
        assert not (output / FILE_NAME).exists()
        assert store.status(KEY, NOW)["publisher_status"] == "missing"


def test_projection_limit_rejects_work_before_acceptance(workspace, monkeypatch):
    import ardex.paperwork as paperwork

    with initialize(workspace) as store:
        monkeypatch.setattr(paperwork, "MAX_BYTES", (workspace[1] / FILE_NAME).stat().st_size + 100)
        with pytest.raises(OfflineError, match="snapshot-limit"):
            store.accept(KEY, Event.model_validate(fixture("ready")), NOW)
        assert store.status(KEY, NOW)["accepted_records"] == 1


def test_watch_reconciles_another_writer_and_stops_at_persistent_deadline(workspace, monkeypatch, capsys):
    import ardex.paperwork as paperwork

    database, output = workspace
    with Store(database, create=True) as store:
        clock = [NOW]

        class Clock(datetime):
            @classmethod
            def now(cls, tz=None):
                return clock[0]

        def advance(seconds):
            clock[0] += timedelta(seconds=seconds)
            if clock[0] == NOW + timedelta(seconds=2):
                store.accept(KEY, Event.model_validate(fixture("ready")), clock[0])

        store.initialize(Session.model_validate(fixture("session")), output, Limits(duration_seconds=3), NOW)
        store.publish(KEY, NOW)
        monkeypatch.setattr(paperwork, "datetime", Clock)
        monkeypatch.setattr(paperwork.time, "sleep", advance)
        command = [
            "paperwork", "publish", "--database", str(database),
            "--campaign-id", "example-paperwork", "--session-id", "example-s01", "--watch",
        ]
        assert main(command) == 2
        assert json.loads(capsys.readouterr().err)["error"] == "paperwork-publication-budget-exhausted"
        snapshot = json.loads((output / FILE_NAME).read_text())
        assert snapshot["publication"]["state"] == "exhausted"
        assert snapshot["events"][-1]["id"] == "example-ready"
        assert snapshot["state"]["status"] == "running"
        assert store.status(KEY, clock[0])["pending_records"] == 0


def test_legacy_dashboard_connection_preserves_history_and_charges_both_projections(workspace):
    database, output = workspace
    page = output.parent / "web/index.html"
    page.parent.mkdir()
    page.write_text("<!doctype html>")
    with initialize(workspace) as store:
        store.connection.execute("UPDATE metadata SET format=?", (LEGACY_FORMAT,))
        original = json.loads((output / FILE_NAME).read_text())
        before = store.status(KEY, NOW)
    with Store(database) as store:
        store.bind_dashboard(KEY, page, NOW + timedelta(seconds=1))
        store.publish(KEY, NOW + timedelta(seconds=1))
        store.select_dashboard(KEY)
        value, _ = store._load(KEY)
        script = dashboard_file(value)
        current = json.loads((output / FILE_NAME).read_text())
        assert read_dashboard_script(script) == current
        assert current["events"] == original["events"]
        assert current["updated_at"] == original["updated_at"]
        assert current["watermark"] == original["watermark"]
        assert current["publication"]["deadline_at"] == before["deadline_at"]
        assert current["publication"]["payload_bytes"] == (
            before["payload_bytes"] + (output / FILE_NAME).stat().st_size + script.stat().st_size
        )
        assert store.connection.execute("SELECT format FROM metadata").fetchone() == (FORMAT,)
        store.accept(KEY, Event.model_validate(fixture("prompt")), NOW + timedelta(seconds=2))
        store.publish(KEY, NOW + timedelta(seconds=2))
        assert fixture("prompt")["content"] not in script.read_text()
        assert read_dashboard_script(script)["pending_prompts"] == ["example-prompt"]
        other = output.parent / "other-web/index.html"
        other.parent.mkdir()
        other.write_text("<!doctype html>")
        with pytest.raises(OfflineError, match="dashboard-already-bound"):
            store.bind_dashboard(KEY, other, NOW + timedelta(seconds=3))


def test_dashboard_write_failure_keeps_backlog_and_reconciles_under_same_budget(workspace, monkeypatch):
    database, output = workspace
    page = output.parent / "web/index.html"
    page.parent.mkdir()
    page.write_text("<!doctype html>")
    with initialize(workspace) as store:
        store.bind_dashboard(KEY, page, NOW + timedelta(seconds=1))
        store.publish(KEY, NOW + timedelta(seconds=1))
        value, _ = store._load(KEY)
        script = dashboard_file(value)
        previous = script.read_bytes()
        store.accept(KEY, Event.model_validate(fixture("ready")), NOW + timedelta(seconds=2))
        original_write = store._write

        def denied(destination, snapshot, *, dashboard=False):
            if dashboard:
                raise OSError("synthetic dashboard write failure")
            original_write(destination, snapshot)

        with monkeypatch.context() as patch:
            patch.setattr(store, "_write", denied)
            with pytest.raises(OSError, match="dashboard write"):
                store.publish(KEY, NOW + timedelta(seconds=2))
        assert script.read_bytes() == previous
        assert store.status(KEY, NOW + timedelta(seconds=2))["pending_records"] == 1
        attempts = store.status(KEY, NOW + timedelta(seconds=2))["attempts"]
    with Store(database) as store:
        store.publish(KEY, NOW + timedelta(seconds=3), coalesce=True)
        assert store.status(KEY, NOW + timedelta(seconds=3))["attempts"] == attempts + 1
        assert store.status(KEY, NOW + timedelta(seconds=3))["pending_records"] == 0
        assert read_dashboard_script(script) == json.loads((output / FILE_NAME).read_text())
        script.write_bytes(b"foreign data must not be overwritten")
        with pytest.raises(OfflineError, match="dashboard-output-conflict"):
            store.publish(KEY, NOW + timedelta(seconds=4))
        assert script.read_bytes() == b"foreign data must not be overwritten"


def test_dashboard_final_checkpoint_reserves_and_counts_both_files(workspace):
    database, output = workspace
    page = output.parent / "web/index.html"
    page.parent.mkdir()
    page.write_text("<!doctype html>")
    with Store(database, create=True) as store:
        store.initialize(Session.model_validate(fixture("session")), output,
                         Limits(max_publication_bytes=8 * 1024 * 1024), NOW, dashboard_page=page)
        store.publish(KEY, NOW)
        initial_bytes = store.status(KEY, NOW)["payload_bytes"]
        with pytest.raises(OfflineError, match="budget-exhausted"):
            store.publish(KEY, NOW + timedelta(seconds=1))
        value, _ = store._load(KEY)
        script = dashboard_file(value)
        final = read_dashboard_script(script)
        assert final == json.loads((output / FILE_NAME).read_text())
        assert final["publication"]["state"] == "exhausted"
        assert final["publication"]["payload_bytes"] == (
            initial_bytes + (output / FILE_NAME).stat().st_size + script.stat().st_size
        )
        with pytest.raises(OfflineError, match="budget-exhausted"):
            store.bind_dashboard(KEY, page, NOW + timedelta(seconds=2))
