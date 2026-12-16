# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Producer-to-browser checks for `ardex ui`: served console, waiting states and live commits."""

import re
import tempfile
import threading
import unittest
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ardex import ui
from tests.test_campaign import build_repo, git, metadata, write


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

    def serve(self, follow="checkout"):
        self.feed = ui.CampaignFeed(self.repo, interval=0.5, follow=follow)
        self.server = ui.bind(self.feed, "127.0.0.1", 0)
        self.base = self.server.url
        threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True).start()
        self.feed.start()
        self.addCleanup(self.stop)
        self.context = self.browser.new_context(viewport={"width": 1440, "height": 900})
        self.addCleanup(self.context.close)
        # Only the loopback interface may be contacted; anything else is recorded and aborted.
        self.context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(self.base)
                           else (self.foreign.append(route.request.url), route.abort()))
        self.page = self.context.new_page()
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.goto(self.base)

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
        self.serve()
        expect(self.page.locator("#cc-title")).to_have_text("Campaign c901-01", timeout=15000)
        self.page.locator('#campaign-console [data-view-link="situation"]').click()
        expect(self.page.locator("#situation-root")).to_be_visible()
        self.page.wait_for_timeout(2500)
        expect(self.page.locator("#campaign-console")).to_be_hidden()
        self.page.locator('#situation-root [data-view-link="campaign"]').click()
        expect(self.page.locator("#cc-title")).to_have_text("Campaign c901-01")
        self.stop()
        expect(self.page.locator("#cc-live")).to_contain_text("DISCONNECTED", timeout=10000)
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")


if __name__ == "__main__":
    unittest.main()
