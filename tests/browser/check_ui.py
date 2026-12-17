# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Producer-to-browser checks for `ardex ui`: served console, waiting states and live commits."""

import json
import re
import tempfile
import threading
import unittest
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ardex import assistant, llm, opencode_console, ui
from tests.test_campaign import build_repo, git, metadata, write
from tests.test_opencode_console import DATA, ROOT, FakeOpenCode


class InterfaceBrowserChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch(headless=True, chromium_sandbox=True)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="ardex-ui-browser-")
        self.addCleanup(self.temp.cleanup)
        self.repo = Path(self.temp.name) / "ardex-data"
        self.errors, self.foreign = [], []
        self.model_calls, self.model_status = [], 200

    def serve(self, follow="checkout", init_script=None, helper=None, session=None, address=""):
        self.feed = ui.CampaignFeed(self.repo, interval=0.5, follow=follow)
        if helper == "assistant":
            helper = assistant.Assistant(
                assistant.Config([llm.Profile("local", "openai", "fake-model", "http://127.0.0.1:9/v1")], "local", {}),
                self.feed.projection, transport=self.fake_model)
        self.server = ui.bind(self.feed, "127.0.0.1", 0, assistant=helper, session=session)
        self.base = self.server.url
        threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True).start()
        self.feed.start()
        self.addCleanup(self.stop)
        self.context = self.browser.new_context(viewport={"width": 1440, "height": 900})
        self.addCleanup(self.context.close)
        if init_script:
            self.context.add_init_script(init_script)
        # Only the loopback interface may be contacted; anything else is recorded and aborted.
        self.context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(self.base)
                           else (self.foreign.append(route.request.url), route.abort()))
        self.page = self.context.new_page()
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.goto(self.base + address)

    def fake_model(self, url, headers, body, timeout):
        """In-process model for the checks: one tool call, then an answer quoting record ids and markup."""
        self.model_calls.append(json.loads(body))
        messages = self.model_calls[-1]["messages"]
        if self.model_status != 200:
            return self.model_status, b""
        if messages[-1]["role"] == "user":
            message = {"role": "assistant", "content": None, "tool_calls": [{"id": "c1", "type": "function", "function": {
                "name": "search_records", "arguments": json.dumps({"kind": "alert"})}}]}
        else:
            found = json.loads(messages[-1]["content"])
            message = {"role": "assistant", "content": f"{found['total']} alert(s): " + ", ".join(
                result["id"] for result in found["results"]) + "\n<img src=x onerror=alert(1)><b>bold</b>"}
        return 200, json.dumps({"choices": [{"message": message}], "usage": {"prompt_tokens": 9, "completion_tokens": 3}}).encode()

    def stop(self):
        if self.server is not None:
            self.server.shutdown()
            self.server.server_close()
            self.server = None
        self.feed.stop()

    def tearDown(self):
        self.assertEqual(self.errors, [])
        self.assertEqual(self.foreign, [])

    def commit_alert(self, cycle):
        write(self.repo, f"agents/detection/alerts/2026-01-01/20260101T12000000{cycle}Z--a{cycle}.yaml", {
            "record_type": "alert", "detection_key": "unsigned-intake", "cycle": cycle, "severity": "medium",
            "status": "firing", "fired_at": "2026-01-01T12:00:00.000Z", "metadata": metadata("detection")})
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", f"watcher cycle {cycle}")

    def test_ready_without_data_then_data_and_commits_arrive_live(self):
        self.serve()
        expect(self.page.locator("#campaign-console")).to_be_visible()
        expect(self.page.locator("#cc-empty-title")).to_have_text("Waiting for an ardex-data repository")
        expect(self.page.locator("#cc-command")).to_contain_text("--data-repo")
        # Searched locations are named by their last folders, not printed as full local paths.
        expect(self.page.locator("#cc-empty-text")).to_contain_text("…/")
        expect(self.page.locator("#cc-empty-text")).not_to_contain_text(str(self.repo.parent))
        expect(self.page.locator("#cc-live")).to_have_text("LIVE")
        # The repository is created after the page opened: no reload, no restart.
        build_repo(self.repo)
        git(self.repo, "checkout", "-q", "c901-01")
        expect(self.page.locator("#cc-title")).to_have_text("Campaign c901-01", timeout=15000)
        expect(self.page.locator("#cc-campaign")).to_be_disabled()
        expect(self.page.locator("#cc-campaign")).to_contain_text(re.compile(r"^c901-01 · \d+ records \(checked out\)"))
        expect(self.page.locator("#cc-live-detail")).to_contain_text("Showing branch c901-01, checked out in ardex-data")
        expect(self.page.locator("#cc-marking")).to_contain_text("TLP:GREEN · PAP:CLEAR")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")
        self.commit_alert("2")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("2", timeout=15000)
        expect(self.page.locator(".toast")).to_contain_text("1 new")
        # Switching the data checkout switches the page; the other campaign's data is gone.
        git(self.repo, "checkout", "-q", "c902-01")
        expect(self.page.locator("#cc-empty-campaign")).to_contain_text("no campaign records yet", timeout=15000)
        expect(self.page.locator("#cc-title")).to_have_text("Campaign c902-01")
        expect(self.page.locator("#cc-campaign option")).to_have_count(1)

    def test_scaffold_only_repository_waits_for_its_first_campaign_branch(self):
        build_repo(self.repo)
        git(self.repo, "branch", "-D", "c901-01", "c902-01")
        self.serve(follow="all")
        expect(self.page.locator("#cc-empty-title")).to_have_text("Waiting for campaign data", timeout=15000)
        expect(self.page.locator("#cc-empty-text")).to_contain_text("appear here automatically")
        git(self.repo, "branch", "c903-01", "main")
        expect(self.page.locator("#cc-empty-campaign")).to_contain_text("no campaign records yet", timeout=15000)
        expect(self.page.locator("#cc-campaign")).to_contain_text("c903-01 · no records yet")

    def test_situation_choice_survives_polling_and_a_stopped_server_is_reported(self):
        build_repo(self.repo)
        git(self.repo, "checkout", "-q", "c901-01")
        # The situation view is no longer a page of the bar (decision 0023), but its explicit address still works.
        self.serve(address="?view=situation")
        expect(self.page.locator("#situation-root")).to_be_visible()
        self.page.wait_for_timeout(2500)
        expect(self.page.locator("#campaign-console")).to_be_hidden()
        expect(self.page.locator("#app-bar [data-view-link=situation]")).to_have_count(0)
        self.page.locator('#app-bar [data-view-link="campaign"]').click()
        expect(self.page.locator("#cc-title")).to_have_text("Campaign c901-01")
        self.stop()
        expect(self.page.locator("#cc-live")).to_contain_text("DISCONNECTED", timeout=10000)
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")

    def test_failed_rebuild_keeps_the_last_generation_but_never_labels_it_live(self):
        build_repo(self.repo)
        git(self.repo, "checkout", "-q", "c901-01")
        self.serve()
        expect(self.page.locator("#cc-live")).to_have_text("LIVE", timeout=15000)
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")
        # A new commit that the exporter refuses: the server keeps the previous projection and records the error.
        write(self.repo, "agents/detection/alerts/2026-01-01/20260101T120000009Z--op.yaml", {
            "record_type": "alert", "detection_key": "unsigned-intake", "cycle": "9", "severity": "medium",
            "status": "firing", "fired_at": "2026-01-01T12:00:00.000Z", "metadata": metadata("detection", mode="operation")})
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "operation-mode record")
        expect(self.page.locator("#cc-live")).to_have_text("REBUILD ERROR", timeout=15000)
        expect(self.page.locator("#cc-live-detail")).to_contain_text("campaign-mode-not-synthetic")
        expect(self.page.locator("#cc-live-detail")).to_contain_text("it is not current")
        expect(self.page.locator("#cc-announcer")).to_contain_text("REBUILD ERROR")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")  # last valid generation, not the refused commit

    def test_a_late_response_for_the_previous_branch_is_discarded(self):
        build_repo(self.repo)
        self.context_script = """(() => {
          const original = window.fetch;
          let delayed = false;
          window.fetch = (input, init) => {
            const response = original(input, init);
            if (delayed || !String(input).includes("branch=c901-01")) return response;
            delayed = true;  // only the first projection read for c901-01 is slow
            window.__slowReadStarted = true;
            return response.then((value) => new Promise((resolve) => setTimeout(() => resolve(value), 3000)));
          };
        })();"""
        self.serve(follow="all", init_script=self.context_script)
        expect(self.page.locator("#cc-campaign option")).to_have_count(2, timeout=15000)
        self.page.wait_for_function("window.__slowReadStarted === true", timeout=15000)
        # Record every title shown after the switch: a stale view is a bug even if a later poll repairs it.
        self.page.evaluate("""() => {
          window.__titles = [];
          new MutationObserver(() => window.__titles.push(document.getElementById("cc-title").textContent))
            .observe(document.getElementById("cc-title"), { childList: true, characterData: true, subtree: true });
        }""")
        self.page.select_option("#cc-campaign", "c902-01")
        expect(self.page.locator("#cc-title")).to_have_text("Campaign c902-01", timeout=15000)
        self.page.wait_for_timeout(4000)  # the slow c901-01 response has arrived by now
        expect(self.page.locator("#cc-title")).to_have_text("Campaign c902-01")
        expect(self.page.locator("#cc-campaign")).to_have_value("c902-01")
        self.assertNotIn("Campaign c901-01", self.page.evaluate("window.__titles"))


    def assistant_repo(self):
        build_repo(self.repo)
        git(self.repo, "checkout", "-q", "c901-01")

    def test_assistant_answers_through_read_only_tools_and_renders_inert_text(self):
        self.assistant_repo()
        # ardex ui opens the browser with the token in the fragment; any page keeps it for this tab only.
        self.serve(helper="assistant", session="synthetic-session-token-0001", address="#session=synthetic-session-token-0001")
        self.assertNotIn("session=", self.page.url)  # the token leaves the address at once
        self.page.locator("#app-bar").get_by_role("link", name="Console").click()
        expect(self.page.locator("#as-status")).to_have_text("READY", timeout=20000)
        expect(self.page.locator("#app-bar a[aria-current=page]")).to_have_text("Console")
        expect(self.page.locator("#as-notice")).to_contain_text("cannot change data, run commands or approve actions")
        expect(self.page.locator("#as-context")).to_contain_text("c901-01")
        self.page.fill("#as-input", "Which alerts fired?")
        self.page.keyboard.press("Shift+Enter")  # a new line, not a send
        self.assertEqual(self.model_calls, [])
        self.page.keyboard.press("Enter")
        reply = self.page.locator(".as-reply .as-text").last
        expect(reply).to_contain_text("1 alert(s): agents/detection/alerts/", timeout=20000)
        expect(reply).to_contain_text("<img src=x onerror=alert(1)><b>bold</b>")
        self.assertEqual(self.page.locator("#as-log img, #as-log b").count(), 0)
        expect(self.page.locator(".as-tool summary")).to_contain_text("Read with search_records")
        expect(self.page.locator(".as-reply .as-meta").last).to_contain_text("MODEL OUTPUT")
        expect(self.page.locator("#as-status")).to_have_text("READY")
        self.assertEqual(len(self.model_calls), 2)
        self.assertIn("read-only", json.dumps(self.model_calls[0]["messages"][0]).lower())
        self.assertIn("Paperwork mode", json.dumps(self.model_calls[0]["messages"][0]))
        # A later poll never resends anything.
        self.page.wait_for_timeout(1500)
        self.assertEqual(len(self.model_calls), 2)
        # Running modes: operation is blocked before sending; training fits this training campaign.
        self.page.locator("#app-mode").select_option("operation")
        expect(self.page.locator("#as-mode")).to_contain_text("approval service that would record your decision")
        self.page.fill("#as-input", "Contain the host")
        expect(self.page.locator("#as-send")).to_be_disabled()
        self.page.locator("#app-mode").select_option("training")
        expect(self.page.locator("#as-send")).to_be_enabled()
        # A mentioned record opens in the campaign view, keeping the global settings.
        self.page.locator(".as-refs .as-ref").first.click()
        expect(self.page.locator("#cc-inspector-body")).to_contain_text("Alert", timeout=20000)
        self.assertIn("mode=training", self.page.url)

    def test_assistant_failures_are_explicit_and_a_tab_without_its_session_is_read_only(self):
        self.assistant_repo()
        self.model_status = 401
        self.serve(helper="assistant", session="synthetic-session-token-0002", address="console.html#session=synthetic-session-token-0002")
        expect(self.page.locator("#as-status")).to_have_text("READY", timeout=20000)
        self.page.fill("#as-input", "Anything?")
        self.page.click("#as-send")
        expect(self.page.locator(".as-failure")).to_contain_text("refused the credential", timeout=20000)
        expect(self.page.locator(".as-failure")).to_contain_text("assistant-provider-denied")
        other = self.context.new_page()
        other.on("pageerror", lambda error: self.errors.append(str(error)))
        other.goto(self.base + "console.html")
        expect(other.locator("#as-status")).to_have_text("READ-ONLY", timeout=20000)
        expect(other.locator("#as-input")).to_be_disabled()
        expect(other.locator("#as-notice")).to_contain_text("no assistant session")
        self.stop()
        expect(self.page.locator("#as-status")).to_have_text("DISCONNECTED", timeout=20000)
        expect(self.page.locator("#as-input")).to_be_disabled()

    def test_opencode_console_lists_sessions_models_efforts_and_answers_approvals(self):
        build_repo(self.repo)
        git(self.repo, "checkout", "-q", "c901-01")
        self.feed = ui.CampaignFeed(self.repo, interval=0.5)
        fake = FakeOpenCode()
        engine = opencode_console.OpenCodeConsole(fake, Path(ROOT), roots=lambda: [DATA], index=self.feed.index)
        token = "s" * 43
        self.server = ui.bind(self.feed, "127.0.0.1", 0, console=engine, session=token)
        self.base = self.server.url
        threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True).start()
        self.feed.start()
        self.addCleanup(self.stop)
        self.context = self.browser.new_context(viewport={"width": 1440, "height": 900})
        self.addCleanup(self.context.close)
        self.context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(self.base)
                           else (self.foreign.append(route.request.url), route.abort()))
        page = self.page = self.context.new_page()
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        page.goto(self.base + "console.html?mode=training&session=ses_inardex0001#session=" + token)
        expect(page.locator("#as-status")).to_have_text("WAITING FOR YOU", timeout=20000)
        expect(page.locator("#as-profile-field")).to_be_hidden()
        expect(page.locator("#oc-session option")).to_have_count(3)  # new + the two in-scope sessions
        expect(page.locator("#oc-session")).not_to_contain_text("artex")
        expect(page.locator("#oc-model option[value='p/m']")).to_have_count(1)
        expect(page.locator("#oc-model option[value='p/old']")).to_have_count(0)
        expect(page.locator("#oc-effort option")).to_have_text(["Model default", "low", "high"])
        expect(page.locator(".oc-approval pre")).to_have_text("git status")
        expect(page.locator(".oc-tool .oc-summary")).to_have_text("git status")
        reply = page.locator(".as-reply .as-text")
        expect(reply).to_have_text("All <b>clean</b>.")
        expect(page.locator(".as-reply b")).to_have_count(0)
        expect(page.locator(".as-user .as-text")).to_have_text("Is the tree clean?")
        fake.permissions.clear()
        page.click(".oc-approval button:has-text('Allow once')")
        expect(page.locator(".oc-approval")).to_have_count(0, timeout=10000)
        self.assertIn(("POST", "/api/session/ses_inardex0001/permission/per_1/reply", {"decision": "once", "message": None},
                       None), fake.calls)
        page.click("#oc-new")
        page.select_option("#oc-model", "p/m")
        page.select_option("#oc-effort", "high")
        page.fill("#as-input", "Summarise the campaign")
        page.click("#as-send")
        expect(page.locator("#oc-session option:checked")).not_to_have_text("New session (created when you send)", timeout=10000)
        created = next(call for call in fake.calls if call[0] == "POST" and call[1] == "/api/session")[2]
        self.assertEqual((created["model"], created["metadata"]["ardex_mode"]),
                         ({"providerID": "p", "id": "m", "variant": "high"}, "training"))
        prompt = next(call for call in fake.calls if call[1].endswith("/prompt"))[2]["text"]
        self.assertTrue(prompt.endswith(opencode_console.CONTEXT_MARKER + "Summarise the campaign"))

    def test_without_assistant_the_tab_says_how_to_enable_it(self):
        self.assistant_repo()
        self.serve(address="console.html")
        expect(self.page.locator("#as-status")).to_have_text("UNAVAILABLE", timeout=20000)
        expect(self.page.locator("#as-notice")).to_contain_text("--assistant-config")
        expect(self.page.locator("#as-input")).to_be_disabled()


if __name__ == "__main__":
    unittest.main()
