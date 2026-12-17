# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""OpenCode Console engine (decision 0024): scope, mode rules, prompt flow, approvals, pairing and HTTP boundaries."""

import http.client
import json
import socket
import subprocess
import threading
from pathlib import Path
from types import SimpleNamespace

import pytest

from ardex import opencode_console as oc
from ardex import ui
from ardex.errors import OfflineError

_CREATE_CONNECTION = socket.create_connection


@pytest.fixture(autouse=True)
def no_runtime_network_or_processes(monkeypatch):
    """Module override: loopback connections for the HTTP check only; no process may start."""

    def loopback_only(address, *args, **kwargs):
        assert address[0] in ("127.0.0.1", "::1", "localhost"), "console attempted non-loopback dispatch"
        return _CREATE_CONNECTION(address, *args, **kwargs)

    def denied(*args, **kwargs):
        raise AssertionError("console tests must not start processes")

    monkeypatch.setattr(socket, "create_connection", loopback_only)
    monkeypatch.setattr(subprocess, "Popen", denied)


ROOT = "/work/ardex"
DATA = "/work/ardex-data"
CAMPAIGNS = {"campaigns": [
    {"branch": "c901-01", "status": "data", "sha256": "a" * 64, "commit": "b" * 40, "modes": ["training"],
     "handling": {"tlp": "TLP:GREEN", "pap": "PAP:CLEAR"}},
    {"branch": "c902-01", "status": "data", "sha256": "c" * 64, "commit": "d" * 40, "modes": ["learning"],
     "handling": {"tlp": "TLP:CLEAR", "pap": "PAP:CLEAR"}},
    {"branch": "c903-01", "status": "data", "sha256": "e" * 64, "commit": "f" * 40, "modes": ["training"],
     "handling": {"tlp": "TLP:AMBER", "pap": "PAP:CLEAR"}},
    {"branch": "c904-01", "status": "data", "sha256": "1" * 64, "commit": "2" * 40, "modes": ["operation"],
     "handling": {"tlp": "TLP:GREEN", "pap": "PAP:CLEAR"}},
], "server": {"data_repository": {"name": "ardex-data"}}}


def session(ident, directory, **extra):
    return {"id": ident, "title": f"title {ident}", "location": {"directory": directory},
            "time": {"created": 1, "updated": 2, "busy": 3, "idle": 4}, "model": {"providerID": "p", "id": "m"},
            **extra}


class FakeOpenCode:
    """In-memory stand-in for the OpenCode HTTP API, recording every call."""

    def __init__(self):
        self.calls = []
        self.sessions = {
            "ses_inardex0001": session("ses_inardex0001", ROOT),
            "ses_indata00002": session("ses_indata00002", DATA + "/agents"),
            "ses_artex000003": session("ses_artex000003", "/work/artex"),
            "ses_parent00004": session("ses_parent00004", "/work"),
            "ses_supervisor05": session("ses_supervisor05", ROOT + "/../supervisor"),
            "ses_child000006": session("ses_child000006", ROOT, parentID="ses_inardex0001"),
        }
        self.permissions = {"ses_inardex0001": [{"id": "per_1", "sessionID": "ses_inardex0001", "action": "shell",
                                                 "resources": ["git status"]}]}

    def call(self, method, path, body=None, query=None):
        self.calls.append((method, path, body, query))
        if path == "/api/info":
            return {"version": "2.4.5"}
        if path == "/api/model/default":
            return {"data": {"providerID": "p", "id": "m"}}
        if path == "/api/model":
            return {"data": [
                {"providerID": "p", "id": "m", "name": "Model M", "enabled": True, "status": "active",
                 "variants": [{"id": "low"}, {"id": "high"}]},
                {"providerID": "p", "id": "old", "name": "Old", "enabled": True, "status": "deprecated", "variants": []},
                {"providerID": "q", "id": "off", "name": "Off", "enabled": False, "status": "active", "variants": []},
            ]}
        if path == "/api/session" and method == "GET":
            return {"data": list(self.sessions.values()), "cursor": {"next": None}}
        if path == "/api/session" and method == "POST":
            created = {**session(body["id"], body["location"]["directory"]), "title": body["title"],
                       "permissions": body["permissions"], "metadata": body["metadata"],
                       "model": body.get("model", {})}
            created["time"] = {"created": 5, "updated": 5}
            self.sessions[body["id"]] = created
            return {"data": created}
        parts = path.split("/")
        ident = parts[3]
        if len(parts) == 4 and method == "GET":
            return {"data": self.sessions[ident]}
        if len(parts) == 4 and method == "PATCH":
            self.sessions[ident].update(body)
            return {"data": self.sessions[ident]}
        tail = parts[4]
        if tail == "message":
            return {"data": [
                {"id": "msg_2", "type": "assistant", "time": {"created": 1700000001000, "completed": 1700000002000},
                 "model": {"providerID": "p", "id": "m", "variant": "low"},
                 "content": [{"type": "tool", "id": "t1", "name": "shell", "time": {"created": 1},
                              "state": {"status": "completed", "input": {"command": "git status"},
                                        "content": [{"type": "text", "text": "clean"}]}},
                             {"type": "text", "text": "All <b>clean</b>."}]},
                {"id": "msg_1", "type": "user", "time": {"created": 1700000000000},
                 "text": "[ARDEX Console] context" + oc.CONTEXT_MARKER + "Is the tree clean?"},
            ], "cursor": {"next": None}}
        if tail == "permission" and method == "GET":
            return {"data": self.permissions.get(ident, [])}
        if tail == "permission":
            return None
        if tail == "model":
            self.sessions[ident]["model"] = body["model"]
            return None
        if tail == "prompt":
            return {"data": {"id": body["id"]}}
        if tail == "interrupt":
            return {"data": {"interrupted": True}}
        raise AssertionError(path)


@pytest.fixture
def engine():
    fake = FakeOpenCode()
    console = oc.OpenCodeConsole(fake, Path(ROOT), roots=lambda: [DATA, "/work/artex"], index=lambda: CAMPAIGNS)
    return console, fake


def test_rulesets_follow_the_running_mode_and_always_end_with_separation():
    paperwork, training = oc.ruleset("paperwork"), oc.ruleset("training")
    assert {"action": "shell", "resource": "*", "effect": "ask"} in paperwork
    assert {"action": "webfetch", "resource": "*", "effect": "ask"} in paperwork
    assert not any(rule["effect"] == "ask" for rule in training)
    for rules in (paperwork, training):
        assert {"action": "question", "resource": "*", "effect": "deny"} in rules
        tail = rules[-len(oc.SEPARATION_RULES):]
        assert tail == oc.SEPARATION_RULES and all(rule["effect"] == "deny" for rule in tail)
        assert {"action": "read", "resource": "*/artex/*", "effect": "deny"} in tail
        assert {"action": "shell", "resource": "*supervisor*", "effect": "deny"} in tail
    with pytest.raises(OfflineError, match="console-mode-invalid"):
        oc.ruleset("operation")


def test_only_sessions_in_ardex_checkouts_are_listed(engine):
    console, _ = engine
    assert console.roots() == [ROOT, DATA]  # the separated root is dropped
    assert [item["id"] for item in console.sessions()] == ["ses_inardex0001", "ses_indata00002"]
    assert not console.allowed("/work") and not console.allowed("/work/artex/x") and not console.allowed("relative")
    with pytest.raises(OfflineError, match="console-session-out-of-scope"):
        console.session("ses_artex000003")
    with pytest.raises(OfflineError, match="console-session-invalid"):
        console.session("../../etc")
    with pytest.raises(OfflineError, match="adversary-path-denied"):
        oc.OpenCodeConsole(FakeOpenCode(), Path("/work/ARTEX"), roots=list, index=dict)


def test_models_and_session_state_are_normalized_as_inert_data(engine):
    console, _ = engine
    assert console.describe()["default_model"] == "p/m"
    assert console.models() == [{"ref": "p/m", "provider": "p", "id": "m", "name": "Model M", "status": "active",
                                 "variants": ["low", "high"]}]
    state = console.session("ses_inardex0001")
    user, reply = state["messages"]
    assert user["text"] == "Is the tree clean?" and user["context"] == "[ARDEX Console] context"
    assert reply["model"] == "p/m" and reply["variant"] == "low"
    assert reply["parts"][0] == {"type": "tool", "name": "shell", "status": "completed", "summary": "git status",
                                 "input": '{"command": "git status"}', "output": "clean", "error": None}
    assert reply["parts"][1] == {"type": "text", "text": "All <b>clean</b>."}
    assert state["approvals"] == [{"id": "per_1", "action": "shell", "resources": ["git status"], "message": None}]
    assert state["session"]["busy"] is False


def test_campaign_mode_and_marking_checks(engine):
    console, _ = engine
    base = {"session": "ses_inardex0001", "text": "hello"}
    refusals = [({"campaign": "c901-01", "mode": "operation"}, "console-operation-unavailable"),
                ({"campaign": "c901-01", "mode": "nonsense"}, "console-mode-invalid"),
                ({"campaign": "c999-01", "mode": "paperwork"}, "console-campaign-unknown"),
                ({"campaign": "c902-01", "mode": "training"}, "console-mode-mismatch"),
                ({"campaign": "c903-01", "mode": "training"}, "console-marking-above-green"),
                ({"campaign": "c904-01", "mode": "paperwork"}, "console-mode-refused"),
                ({"campaign": "c901-01", "mode": "training", "text": " "}, "console-prompt-invalid"),
                ({"campaign": "c901-01", "mode": "training", "model": "no-slash"}, "console-model-invalid")]
    for extra, code in refusals:
        with pytest.raises(OfflineError, match=code):
            console.prompt({**base, **extra})


def test_prompt_applies_mode_rules_switches_model_and_sends_context(engine):
    console, fake = engine
    result = console.prompt({"session": "ses_inardex0001", "text": "Check the tree", "campaign": "c902-01",
                             "mode": "paperwork", "model": "p/m", "variant": "high",
                             "ceilings": {"tlp": "TLP:GREEN", "pap": None}})
    assert result["accepted"] and result["rules_applied"] == "paperwork"
    patch = next(call for call in fake.calls if call[0] == "PATCH")
    assert patch[2]["permissions"] == oc.ruleset("paperwork")
    assert patch[2]["metadata"]["ardex_mode"] == "paperwork"
    switch = next(call for call in fake.calls if call[1].endswith("/model"))
    assert switch[2] == {"model": {"providerID": "p", "id": "m", "variant": "high"}}
    prompt = next(call for call in fake.calls if call[1].endswith("/prompt"))
    context, marker, text = prompt[2]["text"].partition(oc.CONTEXT_MARKER)
    assert marker and text == "Check the tree"
    assert "Running mode: paperwork" in context and "c902-01" in context and "TLP:GREEN / any PAP" in context
    assert "Adversary tooling (ARTEX) and supervisor state are out of bounds" in context
    # Order: rules first, then the model, then the prompt.
    order = [call[1].rsplit("/", 1)[-1] for call in fake.calls if call[0] in ("PATCH", "POST")]
    assert order == ["ses_inardex0001", "model", "prompt"]


def test_new_sessions_start_in_the_source_checkout_with_mode_rules(engine):
    console, fake = engine
    created = console.create({"campaign": "c901-01", "mode": "training", "model": "p/m", "variant": "low"})
    request = next(call for call in fake.calls if call[0] == "POST" and call[1] == "/api/session")[2]
    assert request["location"] == {"directory": ROOT} and request["permissions"] == oc.ruleset("training")
    assert request["metadata"] == {"ardex_console": True, "ardex_mode": "training", "ardex_campaign": "c901-01"}
    assert request["model"] == {"providerID": "p", "id": "m", "variant": "low"}
    assert created["session"]["managed"] and created["session"]["id"] == request["id"]
    with pytest.raises(OfflineError, match="console-operation-unavailable"):
        console.create({"campaign": "c901-01", "mode": "operation"})


def test_approvals_and_interrupt_are_bounded(engine):
    console, fake = engine
    assert console.reply({"session": "ses_inardex0001", "request": "per_1", "decision": "once"})["replied"] == "once"
    reply = next(call for call in fake.calls if call[1].endswith("/reply"))
    assert reply[2] == {"decision": "once", "message": None}
    for body in ({"session": "ses_inardex0001", "request": "per_1", "decision": "always"},
                 {"session": "ses_inardex0001", "request": "../x", "decision": "once"}):
        with pytest.raises(OfflineError, match="console-approval-invalid"):
            console.reply(body)
    with pytest.raises(OfflineError, match="console-session-out-of-scope"):
        console.reply({"session": "ses_artex000003", "request": "per_1", "decision": "once"})
    assert console.interrupt({"session": "ses_inardex0001"})["interrupted"] is True


def test_client_pairs_through_the_cli_and_keeps_the_token_in_memory():
    commands, requests = [], []

    def runner(args, **kwargs):
        commands.append(args)
        assert "OPENCODE_SERVER_PASSWORD" not in kwargs["env"]
        out = "http://127.0.0.1:4999\n" if args[1:] == ["service", "status"] else '{"code":"abcd1234","expires_in":60}'
        return SimpleNamespace(returncode=0, stdout=out)

    class Response:
        def __init__(self, data):
            self.data = data

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def read(self):
            return self.data

    def opener(request, timeout):
        requests.append((request.full_url, dict(request.header_items())))
        if "/auth/connect/" in request.full_url:
            return Response(b'{"token":"secret-token"}')
        return Response(b'{"version":"2.4.5"}')

    client = oc.OpenCodeClient(runner=runner, opener=opener)
    assert client.call("GET", "/api/info") == {"version": "2.4.5"}
    assert commands == [["opencode", "service", "status"], ["opencode", "api", "post", "/api/pair"]]
    assert requests[0][0] == "http://127.0.0.1:4999/auth/connect/abcd1234"
    assert requests[1][1]["Authorization"].startswith("Basic ") and "secret-token" not in str(commands)

    def remote(args, **kwargs):
        return SimpleNamespace(returncode=0, stdout="http://198.51.100.7:4999\n")

    with pytest.raises(OfflineError, match="opencode-not-loopback"):
        oc.OpenCodeClient(runner=remote, opener=opener).connect()


def test_http_routes_require_the_console_session(tmp_path, engine):
    console, fake = engine
    feed = ui.CampaignFeed(tmp_path / "missing", interval=1)
    server = ui.bind(feed, "127.0.0.1", 0, console=console, session="t" * 43)
    thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
    thread.start()
    port = server.server_address[1]

    def request(method, path, headers=None, body=None):
        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
        try:
            connection.request(method, path, body=body, headers={"Host": f"127.0.0.1:{port}", **(headers or {})})
            response = connection.getresponse()
            return response.status, json.loads(response.read() or b"{}")
        finally:
            connection.close()

    try:
        status, body = request("GET", "/api/console")
        assert status == 200 and body["engine"] == "opencode" and body["session_valid"] is False
        assert request("GET", "/api/console/sessions")[0] == 403
        good = {"X-ARDEX-Session": "t" * 43, "Origin": f"http://127.0.0.1:{port}", "Sec-Fetch-Site": "same-origin",
                "Content-Type": "application/json"}
        status, body = request("GET", "/api/console/sessions", good)
        assert status == 200 and [item["id"] for item in body["sessions"]] == ["ses_inardex0001", "ses_indata00002"]
        payload = json.dumps({"session": "ses_inardex0001", "request": "per_1", "decision": "once"})
        assert request("POST", "/api/console/permission", {**good, "Origin": "http://evil.invalid"}, payload)[0] == 403
        assert request("POST", "/api/console/permission", {**good, "X-ARDEX-Session": "x" * 43}, payload)[0] == 403
        assert request("POST", "/api/console/permission", good, payload) == (200, {"authority_verified": False,
                                                                                    "replied": "once"})
        status, body = request("POST", "/api/console/prompt", good, json.dumps(
            {"session": "ses_inardex0001", "text": "x", "campaign": "c901-01", "mode": "operation"}))
        assert status == 422 and body["error"] == "console-operation-unavailable"
        assert request("POST", "/api/console/other", good, payload)[0] == 501
    finally:
        server.shutdown()
        server.server_close()
