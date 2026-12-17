# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""ARDEX assistant (decision 0021): providers, credentials, configuration, read-only tools, agent loop and HTTP."""

import http.client
import json
import socket
import subprocess
import threading
import time
import uuid
from hashlib import sha256
from pathlib import Path

import pytest

from ardex import assistant, credentials, llm, ui
from ardex.errors import OfflineError
from tests.test_campaign import build_repo

_CREATE_CONNECTION = socket.create_connection
_POPEN = subprocess.Popen


@pytest.fixture(autouse=True)
def no_runtime_network_or_processes(monkeypatch):
    """Module override: loopback connections only, never a real provider; only local `git` processes."""

    def guarded(address, *args, **kwargs):
        assert address[0] in ("127.0.0.1", "::1", "localhost"), "the assistant tests never reach a real provider"
        return _CREATE_CONNECTION(address, *args, **kwargs)

    def git_only(args, *rest, **kwargs):
        assert isinstance(args, list) and args[0] == "git", "only local git processes are permitted"
        return _POPEN(args, *rest, **kwargs)

    monkeypatch.setattr(socket, "create_connection", guarded)
    monkeypatch.setattr(subprocess, "Popen", git_only)


def profile(api: str, **extra) -> llm.Profile:
    return llm.Profile(name=api, api=api, model=f"{api}-model", base_url=llm.base_url(None, api), credential="key",
                       **extra)


class Recorder:
    """Fake transport: records requests and returns scripted provider replies."""

    def __init__(self, *replies):
        self.replies = list(replies)
        self.requests: list[dict] = []

    def __call__(self, url, headers, body, timeout):
        self.requests.append({"url": url, "headers": headers, "body": json.loads(body), "timeout": timeout})
        status, payload = self.replies.pop(0)
        return status, json.dumps(payload).encode()


def openai_reply(text="", calls=()):
    return 200, {"choices": [{"finish_reason": "tool_calls" if calls else "stop", "message": {
        "content": text or None, "tool_calls": [{"id": f"c{i}", "type": "function", "function": {
            "name": name, "arguments": json.dumps(args)}} for i, (name, args) in enumerate(calls)] or None}}],
        "usage": {"prompt_tokens": 10, "completion_tokens": 5}}


# ----- providers -----
def test_openai_compatible_request_reply_and_tool_round_trip():
    transport = Recorder(openai_reply(calls=[("search_records", {"query": "alert"})]))
    reply = llm.complete(profile("openai"), "secret-key", "system", [{"role": "user", "text": "hi"}],
                         assistant.TOOLS, transport=transport)
    request = transport.requests[0]
    assert request["url"] == "https://api.openai.com/v1/chat/completions"
    assert request["headers"]["Authorization"] == "Bearer secret-key" and "secret-key" not in request["url"]
    assert request["body"]["messages"][0] == {"role": "system", "content": "system"}
    assert request["body"]["max_tokens"] == 4096 and request["body"]["tools"][0]["type"] == "function"
    assert reply.tool_calls == [llm.ToolCall("c0", "search_records", {"query": "alert"})]
    assert reply.usage == {"input_tokens": 10, "output_tokens": 5}
    # The tool exchange is sent back in OpenAI's shape.
    transport = Recorder(openai_reply("done"))
    llm.complete(profile("openai", token_field="max_completion_tokens"), None, "s", [
        {"role": "user", "text": "hi"}, {"role": "assistant", "text": "", "tool_calls": reply.tool_calls},
        {"role": "tool", "results": [{"id": "c0", "name": "search_records", "content": "{}"}]}], [], transport=transport)
    body = transport.requests[0]["body"]
    assert "Authorization" not in transport.requests[0]["headers"] and "tools" not in body
    assert body["max_completion_tokens"] == 4096
    assert body["messages"][2]["tool_calls"][0]["function"] == {"name": "search_records", "arguments": '{"query": "alert"}'}
    assert body["messages"][3] == {"role": "tool", "tool_call_id": "c0", "content": "{}"}


def test_anthropic_request_reply_and_tool_round_trip():
    transport = Recorder((200, {"stop_reason": "tool_use", "usage": {"input_tokens": 3, "output_tokens": 4}, "content": [
        {"type": "text", "text": "Looking."}, {"type": "tool_use", "id": "t1", "name": "get_record", "input": {"id": "a"}}]}))
    reply = llm.complete(profile("anthropic"), "k", "system", [{"role": "user", "text": "hi"}], assistant.TOOLS,
                         transport=transport)
    request = transport.requests[0]
    assert request["url"] == "https://api.anthropic.com/v1/messages"
    assert request["headers"]["x-api-key"] == "k" and request["headers"]["anthropic-version"] == llm.ANTHROPIC_VERSION
    assert request["body"]["system"] == "system" and "input_schema" in request["body"]["tools"][0]
    assert reply.text == "Looking." and reply.tool_calls == [llm.ToolCall("t1", "get_record", {"id": "a"})]
    transport = Recorder((200, {"content": [{"type": "text", "text": "ok"}]}))
    llm.complete(profile("anthropic"), "k", "s", [
        {"role": "user", "text": "hi"}, {"role": "assistant", "text": "", "tool_calls": reply.tool_calls},
        {"role": "tool", "results": [{"id": "t1", "name": "get_record", "content": "{}"}]}], [], transport=transport)
    messages = transport.requests[0]["body"]["messages"]
    assert messages[1]["content"] == [{"type": "tool_use", "id": "t1", "name": "get_record", "input": {"id": "a"}}]
    assert messages[2] == {"role": "user", "content": [{"type": "tool_result", "tool_use_id": "t1", "content": "{}"}]}


def test_google_request_reply_signature_and_tool_round_trip():
    transport = Recorder((200, {"candidates": [{"finishReason": "STOP", "content": {"parts": [
        {"thought": True, "text": "hidden"},
        {"functionCall": {"name": "list_commits", "args": {"limit": 2}}, "thoughtSignature": "sig"}]}}],
        "usageMetadata": {"promptTokenCount": 7, "candidatesTokenCount": 2}}))
    reply = llm.complete(profile("google", ), "gk", "system", [{"role": "user", "text": "hi"}], assistant.TOOLS,
                         transport=transport)
    request = transport.requests[0]
    assert request["url"] == ("https://generativelanguage.googleapis.com/v1beta/models/google-model:generateContent")
    assert request["headers"]["x-goog-api-key"] == "gk" and "gk" not in request["url"]
    assert request["body"]["systemInstruction"] == {"parts": [{"text": "system"}]}
    assert reply.text == "" and reply.tool_calls[0].name == "list_commits" and reply.tool_calls[0].extra == {"thoughtSignature": "sig"}
    assert reply.usage == {"input_tokens": 7, "output_tokens": 2}
    transport = Recorder((200, {"candidates": [{"content": {"parts": [{"text": "ok"}]}}]}))
    llm.complete(profile("google"), "gk", "s", [
        {"role": "user", "text": "hi"}, {"role": "assistant", "text": "", "tool_calls": reply.tool_calls},
        {"role": "tool", "results": [{"id": "call-1", "name": "list_commits", "content": "{}"}]}], [], transport=transport)
    contents = transport.requests[0]["body"]["contents"]
    assert contents[1] == {"role": "model", "parts": [{"functionCall": {"name": "list_commits", "args": {"limit": 2}},
                                                       "thoughtSignature": "sig"}]}
    assert contents[2]["parts"][0]["functionResponse"] == {"name": "list_commits", "response": {"content": "{}"}}


@pytest.mark.parametrize(("status", "code"), [(401, "assistant-provider-denied"), (403, "assistant-provider-denied"),
                                              (429, "assistant-provider-rate-limited"), (500, "assistant-provider-http-500")])
def test_provider_errors_are_sanitized_codes(status, code):
    with pytest.raises(OfflineError, match=f"^{code}$"):
        llm.complete(profile("openai"), "k", "s", [{"role": "user", "text": "x"}], [],
                     transport=Recorder((status, {"error": {"message": "secret echo"}})))
    with pytest.raises(OfflineError, match="^assistant-provider-invalid-response$"):
        llm.complete(profile("anthropic"), "k", "s", [{"role": "user", "text": "x"}], [],
                     transport=Recorder((200, {"unexpected": True})))


def test_base_urls_must_be_https_or_loopback_http():
    assert llm.base_url("https://api.deepseek.com/v1/", "openai") == "https://api.deepseek.com/v1"
    assert llm.base_url("http://127.0.0.1:8000/v1", "openai") == "http://127.0.0.1:8000/v1"
    assert llm.base_url("http://localhost:11434/v1", "openai") == "http://localhost:11434/v1"
    for bad, code in [("http://10.0.0.5:8000/v1", "not-https"), ("ftp://example.invalid", "not-https"),
                      ("https://user:pw@example.invalid", "invalid"), ("https://example.invalid/v1?key=1", "invalid")]:
        with pytest.raises(OfflineError, match=code):
            llm.base_url(bad, "openai")


# ----- credentials and configuration -----
def test_vault_is_decrypted_in_a_clean_environment_outside_checkouts(tmp_path, monkeypatch):
    vault, password = tmp_path / "assistant.vault.yml", tmp_path / "vault-password"
    vault.write_text("$ANSIBLE_VAULT;1.1;AES256\n00\n")
    password.write_text("synthetic\n")
    monkeypatch.setenv("ANSIBLE_VAULT_PASSWORD_FILE", "/elsewhere/ambient")
    calls = []

    def run(command, **kwargs):
        calls.append((command, kwargs))
        return subprocess.CompletedProcess(command, 0, stdout=b"openai_key: sk-synthetic\n")

    assert credentials.load_vault(vault, password, run=run) == {"openai_key": "sk-synthetic"}
    command, kwargs = calls[0]
    assert command[1:] == ["view", "--vault-password-file", str(password), str(vault)]
    assert not any(key.startswith("ANSIBLE_") and key != "ANSIBLE_CONFIG" for key in kwargs["env"])
    assert kwargs["env"]["ANSIBLE_CONFIG"] == str(credentials.ANSIBLE_CONFIG)
    # Without the checkout's ansible.cfg, a temporary one with the same setting is used, never an ambient one.
    monkeypatch.setattr(credentials, "ANSIBLE_CONFIG", tmp_path / "absent.cfg")
    seen = []
    credentials.load_vault(vault, password, run=lambda command, **kw: (
        seen.append(Path(kw["env"]["ANSIBLE_CONFIG"]).read_text()), subprocess.CompletedProcess(command, 0, b"a: b\n"))[1])
    assert seen == [credentials.FALLBACK_CONFIG]
    with pytest.raises(OfflineError, match="^assistant-vault-decrypt-failed$"):
        credentials.load_vault(vault, password, run=lambda command, **_: subprocess.CompletedProcess(command, 1, b""))
    with pytest.raises(OfflineError, match="^assistant-vault-invalid$"):
        credentials.load_vault(vault, None, run=lambda command, **_: subprocess.CompletedProcess(command, 0, b"- a\n"))
    with pytest.raises(OfflineError, match="^assistant-vault-missing$"):
        credentials.load_vault(tmp_path / "absent.yml", None, run=run)
    checkout = tmp_path / "checkout"
    (checkout / ".git").mkdir(parents=True)
    (checkout / "v.yml").write_text("x")
    with pytest.raises(OfflineError, match="^assistant-vault-inside-checkout$"):
        credentials.load_vault(checkout / "v.yml", None, run=run)


def write_config(directory: Path, **overrides) -> Path:
    config = {"schema_version": assistant.CONFIG_SCHEMA,
              "credentials": {"vault": "assistant.vault.yml", "password_file": "vault-password"},
              "default_profile": "glm",
              "profiles": [
                  {"name": "claude", "api": "anthropic", "model": "claude-synthetic", "credential": "anthropic_key"},
                  {"name": "gemini", "api": "google", "model": "gemini-synthetic", "credential": "google_key"},
                  {"name": "glm", "api": "openai", "model": "glm-synthetic", "base_url": "http://127.0.0.1:8000/v1"},
                  {"name": "deepseek", "api": "openai", "model": "deepseek-chat", "base_url": "https://api.deepseek.com",
                   "credential": "deepseek_key"}]}
    config.update(overrides)
    path = directory / "assistant.yml"
    path.write_text(json.dumps(config))  # JSON is valid YAML.
    return path


def test_configuration_loads_profiles_and_only_the_referenced_credentials(tmp_path):
    path = write_config(tmp_path)
    seen = []

    def decrypt(vault, password):
        seen.append((vault, password))
        return {"anthropic_key": "sk-ant-synthetic", "google_key": "g-synthetic", "deepseek_key": "sk-ds-synthetic",
                "unrelated": "u-synthetic"}

    config = assistant.load_config(path, decrypt=decrypt)
    assert seen == [(tmp_path / "assistant.vault.yml", tmp_path / "vault-password")]
    assert sorted(config.profiles) == ["claude", "deepseek", "gemini", "glm"] and config.default == "glm"
    assert config.key(config.profiles["glm"]) is None and config.key(config.profiles["deepseek"]) == "sk-ds-synthetic"
    assert "unrelated" not in config._keys and "synthetic" not in repr(config)
    with pytest.raises(OfflineError, match="^assistant-credential-missing$"):
        assistant.load_config(path, decrypt=lambda *_: {"anthropic_key": "a"})
    for overrides, code in [({"schema_version": "x"}, "config-invalid"), ({"default_profile": "none"}, "default-unknown"),
                            ({"profiles": [{"name": "x", "api": "cohere", "model": "m"}]}, "profile-0-invalid"),
                            ({"profiles": [{"name": "x", "api": "openai", "model": "m", "base_url": "http://10.1.1.1"}]},
                             "base-url-not-https")]:
        with pytest.raises(OfflineError, match=code):
            assistant.load_config(write_config(tmp_path, **overrides), decrypt=decrypt)


def test_the_configuration_template_is_refused_until_filled_and_then_loads(tmp_path):
    import yaml

    template = yaml.safe_load((Path(__file__).parents[1] / "config" / "assistant.example.yml").read_text())
    (tmp_path / "assistant.yml").write_text(json.dumps(template))
    with pytest.raises(OfflineError, match="profile-0-invalid"):  # empty model names
        assistant.load_config(tmp_path / "assistant.yml", decrypt=lambda *_: {})
    for entry in template["profiles"]:
        entry["model"] = f"{entry['name']}-synthetic"
        if entry.get("base_url") == "":
            with pytest.raises(OfflineError, match="invalid"):
                assistant._profile(entry, 0)  # an empty base URL never falls back to the provider default
            entry["base_url"] = "https://example.invalid/v1"
    (tmp_path / "assistant.yml").write_text(json.dumps(template))
    keys = {entry["credential"]: "synthetic" for entry in template["profiles"] if entry.get("credential")}
    config = assistant.load_config(tmp_path / "assistant.yml", decrypt=lambda *_: keys)
    assert {profile.api for profile in config.profiles.values()} == set(llm.APIS)
    assert config.profiles["local-open-weights"].credential is None


# ----- tools -----
def projection(**campaign_extra) -> dict:
    def item(identifier, kind, title, tlp="TLP:GREEN", time="2026-01-01T10:00:00Z"):
        return {"id": identifier, "kind": kind, "role": "detection", "title": title, "summary": f"{title} summary",
                "time": time, "status": "firing", "handling": {"tlp": tlp, "pap": "PAP:CLEAR"}, "body": {"x": 1},
                "refs": [], "taxonomy": {}, "lifecycle": {}, "note": None, "time_original": time}
    return {"campaign": {"branch": "c901-01", "key": "c901-01", "modes": ["training"],
                         "commit": {"sha": "a" * 40, "committed_at": "2026-01-01T12:00:00Z"}, **campaign_extra},
            "handling": {"tlp": "TLP:GREEN", "pap": "PAP:CLEAR"},
            "items": [item("alerts/a1.yaml", "alert", "Unsigned intake fired"),
                      item("alerts/a2.yaml", "alert", "Second alert", time="2026-01-01T11:00:00Z"),
                      item("secret/red.yaml", "finding", "Restricted", tlp="TLP:RED")],
            "documents": [{"id": "BRIEF.md", "kind": "briefing", "text": "x" * 40000, "handling": {"tlp": "TLP:GREEN"}}],
            "commits": [{"sha": "b" * 40, "time": "2026-01-01T12:00:00Z", "author": "Synthetic", "subject": "data"}]}


def test_tools_read_only_shareable_records_with_paging():
    tools = assistant.CampaignTools(projection())
    overview = tools.run("campaign_overview", {})
    assert overview["records"] == 2 and overview["withheld_by_markings"] == 1
    assert overview["records_by_kind"] == {"alert": 2}
    found = tools.run("search_records", {"kind": "alert", "limit": 1})
    assert found["total"] == 2 and [r["id"] for r in found["results"]] == ["alerts/a2.yaml"]  # newest first
    assert tools.run("search_records", {"query": "UNSIGNED"})["total"] == 1
    assert tools.run("search_records", {"query": "restricted"})["total"] == 0
    assert tools.run("get_record", {"id": "alerts/a1.yaml"})["body"] == {"x": 1}
    assert tools.run("get_record", {"id": "secret/red.yaml"}) == {"error": "record-not-found-or-withheld"}
    page = tools.run("read_document", {"id": "BRIEF.md"})
    assert page["next_offset"] == len(page["text"]) and len(page["text"]) < assistant.MAX_TOOL_RESULT_CHARS
    assert tools.run("read_document", {"id": "BRIEF.md", "offset": 39990})["next_offset"] is None
    assert tools.run("list_commits", {})["commits"][0]["sha"] == "b" * 12
    assert tools.run("write_file", {}) == {"error": "unknown-tool"}
    assert tools.run("get_record", {"_invalid_arguments": True}) == {"error": "invalid-arguments"}


# ----- agent loop -----
def make_assistant(data: dict, transport, config_profiles=None):
    profiles = config_profiles or [llm.Profile("glm", "openai", "glm-synthetic", "http://127.0.0.1:8000/v1")]
    raw = json.dumps(data).encode()
    helper = assistant.Assistant(assistant.Config(profiles, profiles[0].name, {}),
                                 lambda branch: raw if branch == "c901-01" else None,
                                 transport=transport, spawn=lambda target: target())
    return helper, sha256(raw).hexdigest()


def prompt(digest: str, text="What fired?", **extra) -> dict:
    return {"schema_version": assistant.PROMPT_SCHEMA, "prompt_id": str(uuid.uuid4()), "text": text,
            "context": {"branch": "c901-01", "sha256": digest}, **extra}


def test_agent_loop_uses_tools_then_answers_and_keeps_history():
    transport = Recorder(openai_reply("Checking.", [("search_records", {"kind": "alert"})]),
                         openai_reply("Two alerts fired: alerts/a2.yaml and alerts/a1.yaml."),
                         openai_reply("Still two."))
    helper, digest = make_assistant(projection(), transport)
    body = prompt(digest, mode="training")
    outcome, receipt = helper.submit(body)
    assert outcome == "accepted" and receipt["state"] == "accepted" and receipt["context"]["commit"] == "a" * 40
    assert (receipt["mode"], receipt["recorded_mode"]) == ("training", "training")
    assert helper.status(body["prompt_id"])["state"] == "answered"
    log = helper.activities(0)
    assert [entry["kind"] for entry in log["items"]] == ["user", "assistant", "tool", "assistant"]
    assert log["items"][2]["tool"] == "search_records" and log["items"][2]["summary"] == "2 of 2"
    assert log["items"][-1]["final"] is True and log["running"] is None
    system = transport.requests[0]["body"]["messages"][0]["content"]
    assert "c901-01" in system and "TLP:GREEN" in system and "untrusted" in system
    assert "Training mode: ARDEX may interact fully with its released lab environment" in system
    final = helper.activities(0)["items"][3]
    assert final["records"] == ["alerts/a2.yaml", "alerts/a1.yaml"]  # quoted ids, linked by the Console
    # A repeated prompt id never starts new work.
    assert helper.submit(body)[0] == "duplicate" and len(transport.requests) == 2
    # The next turn carries only the previous question and final answer, not the tool exchange.
    helper.submit(prompt(digest, "And now?"))
    messages = transport.requests[2]["body"]["messages"]
    assert [m["role"] for m in messages] == ["system", "user", "assistant", "user"]
    assert helper.activities(log["cursor"])["items"][0]["text"] == "And now?"
    assert helper.activities(10_000)["cursor"] == helper.activities(0)["cursor"]  # restarted-server cursor resets


def test_submissions_are_validated_and_refused_explicitly():
    helper, digest = make_assistant(projection(), Recorder())
    cases = [({"schema_version": "x"}, "prompt-schema-invalid"),
             ({**prompt(digest), "prompt_id": "not-a-uuid"}, "prompt-id-invalid"),
             ({**prompt(digest), "prompt_id": str(uuid.uuid1())}, "prompt-id-invalid"),
             (prompt(digest, text=" "), "prompt-text-invalid"),
             (prompt(digest, text="x" * (assistant.MAX_PROMPT_CHARS + 1)), "prompt-text-invalid"),
             ({**prompt(digest), "context": None}, "prompt-context-missing"),
             (prompt("0" * 64), "prompt-context-stale"),
             (prompt(digest, profile="unknown"), "prompt-profile-unknown")]
    for body, code in cases:
        outcome, receipt = helper.submit(body)
        assert (outcome, receipt["error"]) == ("rejected", code)
    for body, code in [(prompt(digest, mode="observe"), "prompt-settings-invalid"),
                       (prompt(digest, ceilings={"tlp": "TLP:PURPLE"}), "prompt-settings-invalid"),
                       (prompt(digest, ceilings={"pap": "PAP:BLUE"}), "prompt-settings-invalid"),
                       (prompt(digest, ceilings=["TLP:RED"]), "prompt-settings-invalid"),
                       (prompt(digest, mode="operation"), "assistant-operation-unavailable")]:
        assert helper.submit(body)[1]["error"] == code
    for modes in (["operation"], ["training", "operation"], [], None):
        refused, digest = make_assistant(projection(modes=modes), Recorder())
        assert refused.submit(prompt(digest))[1]["error"] == "assistant-mode-refused"


def test_running_mode_must_fit_the_recorded_campaign_mode():
    transport = Recorder(openai_reply("Paperwork answer."), openai_reply("Paperwork on training data."))
    paperwork, digest = make_assistant(projection(modes=["learning"]), transport)  # paperwork's stored value
    assert paperwork.submit(prompt(digest, mode="training"))[1]["error"] == "assistant-mode-mismatch"
    outcome, receipt = paperwork.submit(prompt(digest))  # mode defaults to paperwork
    assert outcome == "accepted" and (receipt["mode"], receipt["recorded_mode"]) == ("paperwork", "paperwork")
    system = transport.requests[0]["body"]["messages"][0]["content"]
    assert "Paperwork mode: ARDEX takes no action on any system" in system and "recorded in paperwork mode" in system
    # Paperwork (no action) may always be used on a training campaign.
    training, digest = make_assistant(projection(), transport)
    assert training.submit(prompt(digest, mode="paperwork"))[1]["recorded_mode"] == "training"


def test_operator_ceilings_narrow_what_the_model_may_read_but_never_widen_it():
    data = projection()
    data["items"][0]["handling"] = {"tlp": "TLP:CLEAR", "pap": "PAP:CLEAR"}
    data["items"][1]["handling"] = {"tlp": "TLP:GREEN", "pap": "PAP:AMBER"}
    data["items"][2]["handling"] = {"tlp": "TLP:AMBER", "pap": "PAP:CLEAR"}
    assert assistant.CampaignTools(data, "TLP:RED")._by_id.keys() == {"alerts/a1.yaml", "alerts/a2.yaml"}  # cap stays GREEN
    assert assistant.CampaignTools(data, "TLP:CLEAR")._by_id.keys() == {"alerts/a1.yaml"}
    assert assistant.CampaignTools(data, None, "PAP:GREEN")._by_id.keys() == {"alerts/a1.yaml"}
    data["items"][0]["handling"] = {"tlp": "TLP:CLEAR", "pap": None}
    assert assistant.CampaignTools(data, None, "PAP:RED")._by_id.keys() == {"alerts/a2.yaml"}  # unknown PAP withheld
    overview = assistant.CampaignTools(data, "TLP:CLEAR", "PAP:GREEN").run("campaign_overview", {})
    assert overview["ceilings"] == {"tlp": "TLP:CLEAR", "pap": "PAP:GREEN"} and overview["records"] == 0
    transport = Recorder(openai_reply(calls=[("search_records", {})]), openai_reply("none"))
    helper, digest = make_assistant(data, transport)
    helper.submit(prompt(digest, ceilings={"tlp": "TLP:GREEN", "pap": "PAP:AMBER"}))
    sent = json.loads(transport.requests[1]["body"]["messages"][-1]["content"])
    assert [result["id"] for result in sent["results"]] == ["alerts/a2.yaml"]


def test_one_turn_at_a_time_stop_and_sanitized_failures():
    release = threading.Event()

    def slow(url, headers, body, timeout):
        release.wait(5)
        return 200, json.dumps(openai_reply(calls=[("campaign_overview", {})])[1]).encode()

    data = json.dumps(projection()).encode()
    helper = assistant.Assistant(assistant.Config([llm.Profile("glm", "openai", "m", "http://127.0.0.1:1/v1")], "glm", {}),
                                 lambda branch: data, transport=slow)
    digest = sha256(data).hexdigest()
    first = prompt(digest)
    assert helper.submit(first)[0] == "accepted"
    assert helper.submit(prompt(digest))[1]["error"] == "busy"
    assert "stop_requested_at" in helper.stop(first["prompt_id"])
    release.set()
    for _ in range(100):
        if helper.status(first["prompt_id"])["state"] in assistant.FINAL_STATES:
            break
        time.sleep(0.02)
    assert helper.status(first["prompt_id"])["state"] == "stopped"
    assert helper.activities(0)["items"][-1]["kind"] == "status"
    failing, digest = make_assistant(projection(), Recorder((500, {"error": {"message": "echo sk-secret"}})))
    body = prompt(digest)
    failing.submit(body)
    failed = failing.status(body["prompt_id"])
    assert (failed["state"], failed["error"]) == ("failed", "assistant-provider-http-500")
    assert "sk-secret" not in json.dumps(failing.activities(0))


def test_tool_rounds_are_bounded():
    replies = [openai_reply(calls=[("campaign_overview", {})])] * (assistant.MAX_TOOL_ROUNDS + 1)
    helper, digest = make_assistant(projection(), Recorder(*replies))
    body = prompt(digest)
    helper.submit(body)
    assert helper.status(body["prompt_id"])["error"] == "assistant-tool-rounds-exhausted"


# ----- HTTP boundary -----
class Served:
    def __init__(self, feed, helper, session="synthetic-session-token"):
        self.server = ui.bind(feed, "127.0.0.1", 0, assistant=helper, session=session)
        self.port = self.server.server_address[1]
        self.session = session
        threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True).start()

    def request(self, method, path, body=None, headers=None, raw=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        base = {"Host": f"127.0.0.1:{self.port}", "Origin": f"http://127.0.0.1:{self.port}",
                "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json", ui.SESSION_HEADER: self.session}
        base.update(headers or {})
        base = {key: value for key, value in base.items() if value is not None}
        try:
            connection.request(method, path, body=raw if raw is not None else
                               (json.dumps(body).encode() if body is not None else None), headers=base)
            response = connection.getresponse()
            return response.status, json.loads(response.read() or b"null")
        finally:
            connection.close()

    def close(self):
        self.server.shutdown()
        self.server.server_close()


def test_http_prompt_routes_require_session_origin_and_json(tmp_path):
    repo = build_repo(tmp_path / "data-repo")
    feed = ui.CampaignFeed(repo, ["c901-01"])
    feed.refresh()
    transport = Recorder(openai_reply("Answer from synthetic data."))
    helper = assistant.Assistant(assistant.Config([llm.Profile("glm", "openai", "m", "http://127.0.0.1:1/v1")], "glm", {}),
                                 feed.projection, transport=transport, spawn=lambda target: target())
    served = Served(feed, helper)
    try:
        digest = feed.index()["campaigns"][0]["sha256"]
        body = prompt(digest)
        refusals = [({"Origin": "http://evil.invalid"}, 403, "cross-site-request-denied"),
                    ({"Origin": None}, 403, "cross-site-request-denied"),
                    ({"Sec-Fetch-Site": "cross-site"}, 403, "cross-site-request-denied"),
                    ({"Sec-Fetch-Site": None}, 403, "cross-site-request-denied"),
                    ({"Content-Type": "text/plain"}, 415, "prompt-content-type"),
                    ({"Content-Type": "application/x-www-form-urlencoded"}, 415, "prompt-content-type"),
                    ({ui.SESSION_HEADER: "wrong"}, 403, "assistant-session-invalid"),
                    ({ui.SESSION_HEADER: None}, 403, "assistant-session-invalid"),
                    ({"Host": "evil.invalid"}, 421, "host-not-allowed")]
        for headers, status, code in refusals:
            assert served.request("POST", "/api/prompts", body, headers) == (status, {"error": code})
        assert served.request("POST", "/api/prompts", raw=b"x" * (ui.MAX_PROMPT_BODY + 1))[0] == 413
        assert served.request("POST", "/api/prompts", raw=b"{not json")[1] == {"error": "prompt-body-invalid"}
        assert not transport.requests  # nothing refused reached the model
        status, receipt = served.request("POST", "/api/prompts", body)
        assert status == 202 and receipt["outcome"] == "accepted"
        assert served.request("POST", "/api/prompts", body)[1]["outcome"] == "duplicate"
        assert served.request("POST", "/api/prompts", prompt("0" * 64))[0] == 422
        assert served.request("GET", f"/api/prompts?id={body['prompt_id']}")[1]["state"] == "answered"
        log = served.request("GET", "/api/prompts?since=0")[1]
        assert [entry["kind"] for entry in log["items"]] == ["user", "assistant"]
        assert served.request("GET", "/api/prompts?since=0", headers={ui.SESSION_HEADER: "wrong"})[0] == 403
        described = served.request("GET", "/api/assistant")[1]
        assert described["available"] and described["session_valid"] and described["read_only"]
        assert served.request("GET", "/api/assistant", headers={ui.SESSION_HEADER: None})[1]["session_valid"] is False
        # Every other route keeps refusing writes.
        assert served.request("POST", "/api/campaigns", {})[0] == 501
        assert served.request("POST", "/index.html", {})[0] == 501
    finally:
        served.close()
    # Without an assistant the routes say so and accept nothing.
    plain = Served(feed, None)
    try:
        assert plain.request("POST", "/api/prompts", prompt("0" * 64)) == (503, {"error": "assistant-unavailable"})
        assert plain.request("GET", "/api/assistant")[1] == {"available": False, "reason": "assistant-not-configured",
                                                             "authority_verified": False, "session_valid": False}
        assert plain.request("GET", "/api/prompts?since=0")[0] == 403
    finally:
        plain.close()
