# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Actual producer-to-browser checks; folder permission is an injected test adapter."""

import json
import shutil
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ardex.errors import OfflineError
from ardex.paperwork import Store, WEB_PAGE, dashboard_file, dashboard_script, scope_key
from ardex.paperwork_models import Event, FILE_NAME, Limits, Session


EXAMPLES = Path(__file__).parents[2] / "examples/paperwork"


def fixture(name):
    return json.loads((EXAMPLES / f"{name}.json").read_text())


class PaperworkBrowserChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch(headless=True, chromium_sandbox=True)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="ardex-paperwork-browser-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.web = self.root / "web"
        shutil.copytree(WEB_PAGE.parent, self.web, ignore=shutil.ignore_patterns("published"))
        self.main_page = self.web / "index.html"
        self.detail_page = self.web / "paperwork.html"
        self.output = self.root / "display"
        self.output.mkdir(mode=0o700)
        self.path = self.output / FILE_NAME
        self.store = Store(self.root / "records.sqlite", create=True)
        self.addCleanup(self.store.connection.close)
        self.key = scope_key("example-paperwork", "example-s01")
        self.context = self.browser.new_context(offline=True, viewport={"width": 1280, "height": 900})
        self.addCleanup(self.context.close)
        self.page = self.context.new_page()
        self.errors = []
        self.network = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("request", lambda request: self.network.append(request.url)
                     if request.url.startswith(("http:", "https:", "ws:", "wss:")) else None)

    def initialize(self, session=None, *, dashboard=False, **limits):
        now = datetime.now(timezone.utc)
        session = Session.model_validate(fixture("session") if session is None else session)
        self.key = scope_key(session.campaign_id, session.session_id)
        self.store.initialize(session, self.output, Limits(**limits), now,
                              dashboard_page=self.main_page if dashboard else None)
        self.store.publish(self.key, now)
        if dashboard:
            self.store.select_dashboard(self.key)

    def tearDown(self):
        self.assertEqual(self.errors, [])
        self.assertEqual(self.network, [])

    def install_folder(self):
        self.page.expose_function("readProjection", lambda: self.path.read_text())
        self.page.add_init_script("""
            window.permission = "granted";
            window.showDirectoryPicker = async (options) => {
                if (options.mode !== "read") throw Error("not read-only");
                return {
                    kind: "directory", name: "ardex-projection",
                    queryPermission: async () => window.permission,
                    getFileHandle: async (name, options) => {
                        if (name !== "ardex-paperwork.json" || options.create !== false) throw Error("unexpected access");
                        return {getFile: async () => new File([await window.readProjection()], name)};
                    }
                };
            };
        """)

    def open_main(self):
        self.page.goto(self.main_page.absolute().as_uri())
        self.page.locator("#connection-settings > summary").click()

    def test_primary_dashboard_publication_graphs_privacy_turn_and_closure(self):
        self.initialize()
        self.install_folder()
        self.open_main()
        self.page.locator("#open-folder").click()
        expect(self.page.locator("#feed-fidelity")).to_have_text("EXAMPLE PAPERWORK / MODELED")
        expect(self.page.locator("#source-health")).to_contain_text("SOURCE STALE")
        expect(self.page.locator("#render-at")).not_to_have_text("Not rendered")
        self.page.locator("#snapshot-audit > summary").click()
        for name in ("ready", "prompt", "response", "turn-1", "close"):
            data = fixture(name)
            if name == "prompt":
                data["summary"] = "<img src=https://invalid.example onerror=alert(1)>"
            now = datetime.now(timezone.utc)
            self.store.accept(self.key, Event.model_validate(data), now)
            self.store.publish(self.key, now)
            expect(self.page.locator("#activity-rows")).to_contain_text(data["summary"], timeout=7000)
            expect(self.page.locator("#activity-rows img")).to_have_count(0)
            expect(self.page.locator("body")).not_to_contain_text(fixture("prompt")["content"])
        expect(self.page.locator("#source-health")).to_contain_text("SESSION CLOSED")
        expect(self.page.locator("#feed-summary")).to_contain_text("completed, turn 1")
        expect(self.page.locator("#record-count")).to_have_text("6")
        expect(self.page.locator("#claim-count")).to_have_text("0")
        expect(self.page.locator(".graph-node")).to_have_count(6)
        expect(self.page.locator(".agent-action:not(:empty)")).to_have_count(1)
        self.page.get_by_role("button", name="node: 4. response", exact=True).click()
        expect(self.page.locator("#inspector-details")).to_contain_text("example-prompt")
        expect(self.page.locator("#inspector-details")).to_contain_text("not-dispatched")
        slider = self.page.locator("#timeline-slider")
        slider.focus()
        slider.press("Home")
        expect(self.page.locator("#inspector-details")).to_be_empty()
        expect(self.page.locator(".graph-node")).to_have_count(1)
        self.page.locator("#timeline-play").click()
        expect(self.page.locator(".graph-node")).to_have_count(6)
        for view in ("Attack Flow", "Infrastructure Flow"):
            self.page.get_by_role("tab", name=view, exact=True).click()
            expect(self.page.locator(".graph-node")).to_have_count(0)
            expect(self.page.locator("#graph-gap")).to_contain_text("No flow is inferred")
        self.page.get_by_role("tab", name="Relationship Graph", exact=True).click()
        self.page.locator("#pause").click()
        expect(self.page.locator("#connection-badge")).to_have_text("PAUSED / HISTORICAL")
        self.page.locator("#pause").click()
        changed = json.loads(self.path.read_text())
        changed["context"]["session_id"] = "different-session"
        self.path.write_text(json.dumps(changed))
        expect(self.page.locator("#read-status")).to_contain_text("Context changed", timeout=7000)
        expect(self.page.locator("#projection")).not_to_be_visible()
        expect(self.page.locator(".graph-node")).to_have_count(0)
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))

    def test_exhausted_checkpoint_manual_history_and_invalid_replacement(self):
        self.initialize(max_publications=2)
        with self.assertRaises(OfflineError):
            self.store.publish(self.key, datetime.now(timezone.utc))
        self.page.goto(self.detail_page.absolute().as_uri())
        self.page.locator("#file").set_input_files(self.path)
        expect(self.page.locator("#health")).to_contain_text("PUBLICATION EXHAUSTED")
        expect(self.page.locator("#connection")).to_contain_text("HISTORICAL / MANUAL")
        expect(self.page.locator("#context")).to_contain_text("publication-count-reserve-reached")
        self.path.write_text("{")
        self.page.locator("#file").set_input_files(self.path)
        expect(self.page.locator("#projection")).not_to_be_visible()
        expect(self.page.locator("#connection")).to_contain_text("invalid-json")

    def test_compact_history_uses_available_width_without_page_overflow(self):
        self.initialize()
        now = datetime.now(timezone.utc)
        event = fixture("ready")
        self.store.accept(self.key, Event.model_validate(event), now)
        self.store.publish(self.key, now)
        self.page.goto(self.detail_page.absolute().as_uri())
        self.page.locator("#file").set_input_files(self.path)
        expect(self.page.locator("#events")).to_contain_text(event["summary"])
        for width, height in ((2560, 1440), (1024, 768), (390, 844), (320, 600)):
            with self.subTest(width=width, height=height):
                self.page.set_viewport_size({"width": width, "height": height})
                history = self.page.locator("#written-history").bounding_box()
                self.assertGreaterEqual(history["x"] + history["width"], width - 12)
                self.assertTrue(self.page.evaluate(
                    "document.documentElement.scrollWidth <= window.innerWidth"))
                entry = self.page.locator("#events > li").first.bounding_box()
                self.assertLessEqual(entry["x"] - history["x"], 16)
                self.assertGreaterEqual(entry["width"], history["width"] - 32)

    def test_primary_dashboard_current_campaign_manual_history_and_source_expiry(self):
        session = fixture("session")
        session.update(mode="live", campaign_id="another-campaign", session_id="another-session",
                       source_at=datetime.now(timezone.utc).isoformat())
        self.initialize(session=session)
        data = json.loads(self.path.read_text())
        self.page.clock.install(time=datetime.fromisoformat(data["generated_at"].replace("Z", "+00:00")))
        self.install_folder()
        self.open_main()
        self.page.locator("#snapshot-file").set_input_files(self.path)
        expect(self.page.locator("#feed-fidelity")).to_have_text("HISTORICAL PAPERWORK / MODELED")
        expect(self.page.locator("#feed-summary")).to_contain_text("another-campaign / another-session")
        self.page.locator("#open-folder").click()
        expect(self.page.locator("#feed-fidelity")).to_have_text("LIVE PAPERWORK / MODELED")
        self.page.clock.fast_forward((data["heartbeat_stale_seconds"] + 1) * 1000)
        expect(self.page.locator("#feed-fidelity")).to_have_text("HISTORICAL PAPERWORK / MODELED")
        expect(self.page.locator("#source-health")).to_contain_text("PUBLISHER STALE")
        for width in (320, 390, 768, 1440):
            self.page.set_viewport_size({"width": width, "height": 900})
            self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))

    def test_primary_dashboard_rejects_older_rewritten_invalid_and_denied_updates(self):
        self.initialize()
        original = self.path.read_text()
        self.install_folder()
        self.open_main()
        self.page.locator("#open-folder").click()
        expect(self.page.locator(".graph-node")).to_have_count(1)
        self.store.publish(self.key, datetime.now(timezone.utc))
        expect(self.page.locator("#snapshot-details")).to_contain_text("generation2", timeout=7000)
        newer = json.loads(self.path.read_text())
        self.page.locator("#timeline-play").click()
        self.path.write_text(original)
        expect(self.page.locator("#read-status")).to_contain_text("older export", timeout=7000)
        expect(self.page.locator(".graph-node")).to_have_count(0)
        expect(self.page.locator("#timeline-mode")).to_have_text("NO DATA")
        newer["generation"] = newer["publication"]["attempts"] = 3
        newer["events"][0]["summary"] = "Rewritten history"
        self.path.write_text(json.dumps(newer))
        expect(self.page.locator("#read-status")).to_contain_text("rewritten retained history", timeout=7000)
        expect(self.page.locator("#record-rows")).to_be_empty()
        self.path.write_text("{")
        expect(self.page.locator("#read-status")).to_contain_text("malformed", timeout=7000)
        self.page.evaluate("window.permission = 'denied'")
        expect(self.page.locator("#read-status")).to_contain_text("Read permission was lost", timeout=7000)

    def test_profile_switch_cancels_pending_picker_and_manual_native_file_selects_its_schema(self):
        self.initialize()
        self.page.add_init_script("""
            window.permissionChecks = 0;
            window.showDirectoryPicker = async () => {
                await new Promise(resolve => { window.finishPicker = resolve; });
                window.pickerReturned = true;
                return {kind: "directory", name: "ardex-projection",
                    queryPermission: async () => { window.permissionChecks += 1; return "denied"; }};
            };
        """)
        self.open_main()
        self.page.locator("#open-folder").click()
        self.page.locator("#feed-profile").select_option("offline")
        self.page.evaluate("window.finishPicker()")
        self.page.wait_for_function("window.pickerReturned === true")
        self.assertEqual(self.page.evaluate("window.permissionChecks"), 0)
        expect(self.page.locator("#connection-badge")).to_have_text("NOT CONNECTED")
        self.page.locator("#snapshot-file").set_input_files(self.path)
        expect(self.page.locator("#feed-profile")).to_have_value("paperwork")
        expect(self.page.locator("#connection-badge")).to_have_text("HISTORICAL / MANUAL")
        expect(self.page.locator(".graph-node")).to_have_count(1)

    def test_fresh_main_page_loads_native_publication_without_picker_import_or_browser_storage(self):
        self.initialize(dashboard=True)
        self.page.goto(self.main_page.absolute().as_uri())
        expect(self.page.locator(".graph-node")).to_have_count(1)
        expect(self.page.locator("#feed-fidelity")).to_have_text("EXAMPLE PAPERWORK / MODELED")
        for name in ("ready", "prompt", "response", "turn-1", "close"):
            event = fixture(name)
            if name == "prompt":
                event["summary"] = '</script><img src="https://invalid.example" onerror="window.injected=true">'
            now = datetime.now(timezone.utc)
            self.store.accept(self.key, Event.model_validate(event), now)
            self.store.publish(self.key, now)
            expect(self.page.locator("#activity-rows")).to_contain_text(event["summary"], timeout=7000)
            expect(self.page.locator("#activity-rows img")).to_have_count(0)
            expect(self.page.locator("body")).not_to_contain_text(fixture("prompt")["content"])
        self.assertIsNone(self.page.evaluate("window.injected"))
        self.page.reload()
        expect(self.page.locator(".graph-node")).to_have_count(6)
        expect(self.page.locator("#feed-summary")).to_contain_text("completed, turn 1")
        expect(self.page.locator("#connection-badge")).to_have_text("LOCAL FEED / SESSION CLOSED")
        self.page.locator("#connection-settings > summary").click()
        self.page.locator("#pause").click()
        expect(self.page.locator("#connection-badge")).to_have_text("PAUSED / HISTORICAL")
        self.page.locator("#clear").click()
        expect(self.page.locator(".graph-node")).to_have_count(0)
        self.page.locator("#open-publication").click()
        expect(self.page.locator(".graph-node")).to_have_count(6)

    def test_new_publication_selection_does_not_retarget_an_open_session(self):
        self.initialize(dashboard=True)
        self.page.goto(self.main_page.absolute().as_uri())
        expect(self.page.locator("#feed-summary")).to_contain_text("example-s01")
        original_key = self.key
        other = Session.model_validate({**fixture("session"), "session_id": "example-s02", "run_id": "second-run"})
        output = self.root / "second-display"
        output.mkdir(mode=0o700)
        now = datetime.now(timezone.utc)
        other_key = self.store.initialize(other, output, Limits(), now, dashboard_page=self.main_page)
        self.store.publish(other_key, now)
        self.store.select_dashboard(other_key)
        self.store.publish(original_key, datetime.now(timezone.utc))
        expect(self.page.locator("#snapshot-details")).to_contain_text("generation2", timeout=7000)
        expect(self.page.locator("#feed-summary")).to_contain_text("example-s01")
        self.page.reload()
        expect(self.page.locator("#feed-summary")).to_contain_text("example-s02")
        value, _ = self.store._load(other_key)
        dashboard_file(value).write_bytes(dashboard_script(json.loads(self.path.read_text())))
        expect(self.page.locator("#empty-status")).to_contain_text("Context changed", timeout=7000)
        expect(self.page.locator(".graph-node")).to_have_count(0)

    def test_published_record_markings_drive_both_readers_and_survive_filtered_live_updates(self):
        self.initialize(dashboard=True)
        for name, tlp, pap in (
            ("ready", "TLP:GREEN", "PAP:WHITE"),
            ("prompt", "TLP:RED", "PAP:AMBER"),
        ):
            now = datetime.now(timezone.utc)
            self.store.accept(self.key, Event.model_validate({**fixture(name), "tlp": tlp, "pap": pap}), now)
            self.store.publish(self.key, now)
        original = self.path.read_bytes()
        self.page.goto(self.main_page.absolute().as_uri())
        expect(self.page.locator(".graph-node")).to_have_count(3)
        self.page.get_by_role("button", name="node: 3. prompt", exact=True).click()
        expect(self.page.locator("#inspector-details")).to_contain_text("TLP:RED")
        self.page.locator("#timeline-play").click()
        cursor = self.page.locator("#timeline-position").inner_text()
        self.page.locator("#filter-tlp").select_option("TLP:GREEN")
        expect(self.page.locator(".graph-node")).to_have_count(1)
        expect(self.page.locator("#inspector-details")).to_be_empty()
        self.page.get_by_role("button", name="node: 2. activity", exact=True).click()
        expect(self.page.locator("#inspector-details")).to_contain_text("TLP:GREEN")
        expect(self.page.locator("#inspector-details")).to_contain_text("PAP:WHITE")
        self.page.locator("#filter-pap").select_option("PAP:AMBER")
        expect(self.page.locator(".graph-node")).to_have_count(0)
        expect(self.page.locator("#record-count")).to_have_text("0")
        expect(self.page.locator("#inspector-details")).to_be_empty()
        expect(self.page.locator("#timeline-position")).to_have_text(cursor)
        self.page.locator("#filter-pap").select_option("PAP:WHITE")
        expect(self.page.locator(".graph-node")).to_have_count(1)
        self.assertEqual(self.path.read_bytes(), original)
        now = datetime.now(timezone.utc)
        update = {**fixture("ready"), "id": "green-update", "source_at": now.isoformat(),
                  "summary": "Another synthetic marked record.", "tlp": "TLP:GREEN", "pap": "PAP:WHITE"}
        self.store.accept(self.key, Event.model_validate(update), now)
        self.store.publish(self.key, now)
        expect(self.page.locator("#timeline-mode")).to_contain_text("NEW SNAPSHOT WAITING", timeout=7000)
        expect(self.page.locator(".graph-node")).to_have_count(1)
        expect(self.page.locator("#record-count")).to_have_text("2")
        self.page.locator("#timeline-play").click()
        expect(self.page.locator(".graph-node")).to_have_count(2)
        expect(self.page.locator("#filter-tlp")).to_have_value("TLP:GREEN")
        expect(self.page.locator("#filter-pap")).to_have_value("PAP:WHITE")
        self.page.locator("#reset-handling-filters").click()
        expect(self.page.locator(".graph-node")).to_have_count(4)
        self.page.goto(self.detail_page.absolute().as_uri())
        self.page.locator("#file").set_input_files(self.path)
        expect(self.page.locator("#events > li")).to_have_count(4)
        self.page.locator("#filter-pap").select_option("PAP:WHITE")
        expect(self.page.locator("#events > li")).to_have_count(2)
        expect(self.page.locator("#events")).to_contain_text("PAP:WHITE")
        self.page.locator("#filter-tlp").select_option("TLP:RED")
        expect(self.page.locator("#events > li")).to_have_count(0)
        self.page.locator("#reset-handling-filters").click()
        expect(self.page.locator("#events > li")).to_have_count(4)


if __name__ == "__main__":
    unittest.main()
