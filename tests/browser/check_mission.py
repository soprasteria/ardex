# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Optional local-file checks: python -m tests.browser.check_mission."""

import json
import unittest
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ardex.dashboard import WEB_DIRECTORY
from ardex.mission import MISSION_NAME, build_mission

FIXTURE = Path(__file__).parents[2] / "examples" / "synthetic" / "mission"
TABS = ("relationship", "attack", "infrastructure", "findings", "times", "mapping", "objects",
        "provenance", "activity", "detection", "dna", "posture", "victim")


class MissionBrowserChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.snapshot = build_mission(FIXTURE, now=datetime(2025, 3, 4, tzinfo=timezone.utc))
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch(headless=True, chromium_sandbox=True)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.context = self.browser.new_context(offline=True, viewport={"width": 1440, "height": 1000})
        self.page = self.context.new_page()
        self.errors = []
        self.network = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("console", lambda message: self.errors.append(message.text)
                     if message.type == "error" else None)
        self.page.on("request", lambda request: self.network.append(request.url)
                     if request.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
        self.context.route("http://**/*", lambda route: route.abort())
        self.context.route("https://**/*", lambda route: route.abort())

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])
        self.assertEqual(self.network, [])

    def load(self, snapshot):
        self.page.goto((WEB_DIRECTORY / "mission.html").absolute().as_uri())
        self.page.locator("#snapshot-file").set_input_files({
            "name": MISSION_NAME, "mimeType": "application/json",
            "buffer": json.dumps(snapshot).encode(),
        })

    def test_every_tab_renders_fixture(self):
        self.load(self.snapshot)
        expect(self.page.locator("#workspace")).to_be_visible()
        expect(self.page.locator("#clock-time")).to_have_text("14:20:00")
        expect(self.page.locator("#panel-relationship svg .node")).to_have_count(37)
        self.page.locator("#tab-relationship").focus()
        for name in TABS[1:]:
            self.page.keyboard.press("ArrowRight")
            expect(self.page.locator(f"#tab-{name}")).to_have_attribute("aria-selected", "true")
            expect(self.page.locator(f"#panel-{name}")).to_be_visible()
            self.assertGreater(len(self.page.locator(f"#panel-{name}").inner_text().strip()), 20)
        self.assertEqual(self.page.locator("[role=tab][aria-selected=true]").count(), 1)
        self.page.keyboard.press("Home")
        expect(self.page.locator("#tab-relationship")).to_have_attribute("aria-selected", "true")
        nav = self.page.get_by_role("navigation", name="Interfaces")
        expect(nav.get_by_role("link", name="Campaign view")).to_have_attribute("href", "index.html?view=campaign")
        expect(nav.get_by_role("link")).to_have_text(["Campaign view", "Mission data", "Console"])
        expect(nav.get_by_role("link", name="Mission data")).to_have_attribute("aria-current", "page")

    def test_every_tab_control_meets_the_44_px_target(self):
        self.load(self.snapshot)
        expect(self.page.locator("#panel-relationship svg .node").first).to_be_visible()
        for tab in self.page.locator("[role=tab]").all():
            tab.click()
            self.page.evaluate("document.querySelectorAll('details').forEach((node) => { node.open = true; })")
            self.assertEqual(self.page.evaluate("""() => [...document.querySelectorAll('button, summary, select')]
              .filter((node) => node.offsetParent !== null && node.getBoundingClientRect().height < 44)
              .map((node) => `${node.tagName.toLowerCase()} ${Math.round(node.getBoundingClientRect().height)}px ${node.textContent.trim().slice(0, 40)}`)"""), [], tab.text_content())

    def test_timeline_inspector_and_flows(self):
        self.load(self.snapshot)
        self.page.locator("#inspector > summary").click()
        expect(self.page.locator("#inspector-body")).to_contain_text("When - UTC")
        expect(self.page.locator("#inspector-body")).to_contain_text("unknown — not recorded")
        self.page.locator("#cutoff").fill("0")
        expect(self.page.locator("#clock-time")).to_have_text("07:58:00")
        self.page.locator("#play").click()
        expect(self.page.locator("#play")).to_have_text("Pause")
        self.page.locator("#dwell").fill("0")
        expect(self.page.locator("#dwell")).to_have_attribute("aria-invalid", "true")
        self.page.locator("#tab-attack").click()
        expect(self.page.locator("#play")).not_to_have_text("Pause")
        self.page.locator("#cutoff").fill("7")
        expect(self.page.locator(".flow-card")).to_have_count(3)
        self.page.locator("#tab-infrastructure").click()
        expect(self.page.locator("#panel-infrastructure .enclosure.victim")).to_have_count(2)
        self.page.locator("#tab-relationship").click()
        self.page.locator("#filters > summary").click()
        self.page.locator("#filter-search").fill("no-such-object")
        expect(self.page.locator("#panel-relationship .graph-empty")).to_be_visible()

    def test_selection_focus_and_tables(self):
        self.load(self.snapshot)
        self.page.locator("#panel-relationship .edges .relationship .hit").first.dispatch_event("click")
        expect(self.page.locator("#inspector")).to_have_attribute("open", "")
        expect(self.page.locator("#inspector-body")).to_contain_text(" -> ")
        self.page.locator("#panel-relationship g.node").first.dispatch_event("click")
        expect(self.page.locator("#inspector-body")).to_contain_text("Provenance")
        expect(self.page.locator("#inspector-body")).to_contain_text("sha256")
        self.page.get_by_role("button", name="Focus graph").click()
        expect(self.page.locator("body")).to_have_class("mission-page mission-focus")
        expect(self.page.locator("#connection-panel")).to_be_hidden()
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#connection-panel")).to_be_visible()
        self.page.locator("#tab-objects").click()
        self.page.locator("#panel-objects button", has_text="Open JSON").first.click()
        expect(self.page.locator("#panel-objects pre.raw")).to_contain_text('"spec_version"')
        self.page.locator("#filters > summary").click()
        self.page.locator("#app-tlp").select_option("TLP:CLEAR")  # global ceiling (decision 0023)
        expect(self.page.locator("#filter-badge")).to_have_text("FILTERED")
        self.assertIn("tlp=TLP%3ACLEAR", self.page.url)
        self.page.locator("#filter-reset").click()
        expect(self.page.locator("#filter-badge")).to_have_text("FILTERED")  # reset keeps the global ceiling
        self.page.locator("#app-tlp").select_option("")
        expect(self.page.locator("#filter-badge")).to_have_text("DEFAULTS")
        expect(self.page.locator("#filter-uncurated")).to_be_checked()
        self.assertEqual(self.page.evaluate(
            "[...document.querySelectorAll('pre')].some((node) => node.children.length)"), False)

    def test_single_tick_is_not_playable(self):
        snapshot = json.loads(json.dumps(self.snapshot))
        observed = [item for item in snapshot["stix"] if item["object"]["type"] == "observed-data"]
        snapshot["stix"] = [item for item in snapshot["stix"]
                            if item["object"]["type"] not in {"campaign", "event", "impact", "task",
                                                              "observed-data"}] + observed[:1]
        self.load(snapshot)
        expect(self.page.locator("#timeline-status")).to_contain_text("not a playable sequence")
        expect(self.page.locator("#play")).to_be_disabled()


if __name__ == "__main__":
    unittest.main()
