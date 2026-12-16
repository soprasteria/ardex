# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Producer-to-browser checks for the campaign console on a synthetic ardex-data repository."""

import shutil
import tempfile
import unittest
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ardex import campaign
from tests.test_campaign import build_repo, git, metadata, write


class CampaignBrowserChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch(headless=True, chromium_sandbox=True)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="ardex-campaign-browser-")
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.web = root / "web"
        shutil.copytree(campaign.WEB_DIRECTORY, self.web, ignore=shutil.ignore_patterns("published"))
        self.repo = build_repo(root / "data-repo")
        self.context = self.browser.new_context(offline=True, viewport={"width": 1440, "height": 900})
        self.addCleanup(self.context.close)
        self.page = self.context.new_page()
        self.errors, self.network = [], []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("request", lambda request: self.network.append(request.url)
                     if request.url.startswith(("http:", "https:", "ws:", "wss:")) else None)

    def publish(self, watch=None):
        return campaign.run(self.repo, ["c901-01", "c902-01"], watch=watch, web=self.web, cycles=1)

    def open(self, query=""):
        self.page.goto((self.web / "index.html").as_uri() + query)

    def tearDown(self):
        self.assertEqual(self.errors, [])
        self.assertEqual(self.network, [])

    def test_fresh_load_shows_published_campaign_with_markings_and_every_view(self):
        self.publish()
        self.open()
        expect(self.page.locator("#campaign-console")).to_be_visible()
        expect(self.page.locator("#situation-root")).to_be_hidden()
        expect(self.page.locator("#cc-title")).to_have_text("Campaign c901-01")
        expect(self.page.locator("#cc-marking")).to_contain_text("TLP:GREEN · PAP:CLEAR")
        expect(self.page.locator("#cc-live")).to_contain_text("SNAPSHOT")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")
        expect(self.page.locator("#kpi-detections-value")).to_have_text("1")
        for tab in ("graph", "dna", "timeline", "detection", "defense", "findings", "evidence", "report", "provenance", "overview"):
            self.page.click(f"#cc-tab-{tab}")
            expect(self.page.locator(f"#cc-panel-{tab}")).to_be_visible()
        # Withheld records are reported, never rendered as data.
        self.page.click("#cc-tab-provenance")
        # Training mode is TLP:GREEN: only the out-of-scope record remains withheld.
        expect(self.page.locator("#cc-provenance")).to_contain_text("scope-mismatch")
        expect(self.page.locator("#cc-provenance")).not_to_contain_text("tlp-above-display-ceiling")
        self.page.click("#cc-tab-findings")
        expect(self.page.locator(".qual-card")).to_have_count(1)
        expect(self.page.locator(".qual-card")).to_contain_text("COMPROMISED")  # latest revision; RED is GREEN in training
        # Imported text stays inert.
        self.page.click("#cc-tab-report")
        expect(self.page.locator("#cc-doc table td").first).to_have_text("1")

    def test_inspector_resolves_references_and_time_cursor_replays(self):
        self.publish()
        self.open()
        self.page.locator("#cc-feed .feed-item.kind-alert button").first.click()
        inspector = self.page.locator("#cc-inspector-body")
        expect(inspector).to_contain_text("Source path")
        expect(inspector).to_contain_text("TLP:GREEN")
        expect(inspector).to_contain_text("Recorded marking")
        expect(inspector).to_contain_text("TLP:AMBER / PAP:CLEAR → shown as TLP:GREEN / PAP:CLEAR")
        expect(inspector).not_to_contain_text("null")
        inspector.get_by_role("button", name="Detection: Unsigned intake").click()
        expect(self.page.locator(".insp-title")).to_have_text("Unsigned intake")
        self.page.locator("#cc-slider").focus()
        self.page.keyboard.press("Home")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("0")
        expect(self.page.locator("#cc-live")).to_contain_text("PAUSED")
        self.page.click("#cc-live-jump")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")

    def test_new_commits_reach_an_open_page_and_empty_branches_are_explicit(self):
        self.publish(watch=2)
        self.open()
        expect(self.page.locator("#cc-live")).to_contain_text("LIVE")
        git(self.repo, "checkout", "-q", "c901-01")
        write(self.repo, "agents/detection/alerts/2026-01-01/20260101T120000000Z--a2.yaml", {
            "record_type": "alert", "detection_key": "unsigned-intake", "cycle": "2", "severity": "medium",
            "status": "firing", "fired_at": "2026-01-01T12:00:00.000Z", "metadata": metadata("detection")})
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "watcher cycle 2")
        git(self.repo, "checkout", "-q", "main")
        self.publish(watch=2)
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("2", timeout=10000)
        expect(self.page.locator(".toast")).to_contain_text("1 new")
        self.page.select_option("#cc-campaign", "c902-01")
        expect(self.page.locator("#cc-empty-campaign")).to_contain_text("no campaign records yet")
        expect(self.page.locator("#cc-marking")).to_contain_text("NO MARKED DATA")

    def test_standalone_report_renders_offline_without_any_request(self):
        reports = Path(self.temp.name) / "reports"
        reports.mkdir()
        projection = campaign.build_campaign(campaign.GitSource(self.repo), "c901-01")
        path = campaign.write_report(projection, reports, web=self.web)
        requests = []
        self.page.on("request", lambda request: requests.append(request.url)
                     if not request.url.startswith(("data:", path.as_uri())) else None)
        self.page.goto(path.as_uri())
        expect(self.page.locator("#cc-title")).to_have_text("ARDEX report · Campaign c901-01")
        expect(self.page.locator("#cc-live")).to_have_text("FINAL REPORT")
        expect(self.page.locator("#cc-live-detail")).to_contain_text("not a live feed")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")
        expect(self.page.locator("#cc-campaign")).to_be_disabled()
        for tab in ("graph", "dna", "timeline", "detection", "defense", "findings", "evidence", "report", "provenance"):
            self.page.click(f"#cc-tab-{tab}")
            expect(self.page.locator(f"#cc-panel-{tab}")).to_be_visible()
        expect(self.page.get_by_role("img", name="Sopra Steria", exact=True)).to_be_visible()
        self.assertEqual(requests, [])

    def test_without_publication_the_situation_view_remains_the_default(self):
        self.open()
        expect(self.page.locator("#situation-root")).to_be_visible()
        expect(self.page.locator("#campaign-console")).to_be_hidden()
        self.open("?view=campaign")
        expect(self.page.locator("#cc-empty")).to_contain_text("No campaign publication yet")


if __name__ == "__main__":
    unittest.main()
