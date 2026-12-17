# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Optional local-file checks: python -m tests.browser.check_dashboard."""

import json
import re
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ardex.dashboard import SNAPSHOT_NAME, WEB_DIRECTORY, build_snapshot
from ardex.inputs import load_scenario
from ardex.replay import replay


def contrast_ratio(foreground, background):
    def luminance(colour):
        channels = [float(value) / 255 for value in re.findall(r"[\d.]+", colour)[:3]]
        linear = [value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4
                  for value in channels]
        return sum(value * weight for value, weight in zip(linear, (0.2126, 0.7152, 0.0722), strict=True))

    first, second = sorted((luminance(foreground), luminance(background)))
    return (second + 0.05) / (first + 0.05)


class DashboardBrowserChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        fixture = Path(__file__).parents[2] / "examples" / "synthetic" / "access-review.yml"
        scenario, original = load_scenario(fixture)
        cls.scenario, cls.original = scenario, original
        cls.records = replay(scenario, original)
        cls.snapshot = build_snapshot(cls.records, scenario.context,
                                      source=(scenario, original))
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch(headless=True, chromium_sandbox=True)
        cls.addClassCleanup(cls.browser.close)
        print(f"Local-file browser: Chromium {cls.browser.version}")

    def setUp(self):
        self.context = self.browser.new_context(offline=True, viewport={"width": 1440, "height": 1000})
        self.page = self.context.new_page()
        self.errors = []
        self.network = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("request", lambda request: self.network.append(request.url)
                     if request.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
        self.context.route("http://**/*", lambda route: route.abort())
        self.context.route("https://**/*", lambda route: route.abort())

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])
        self.assertEqual(self.network, [])

    def open(self):
        self.page.goto((WEB_DIRECTORY / "index.html").absolute().as_uri() + "?profile=offline")
        expect(self.page.locator("#browser-support")).not_to_contain_text("Checking")
        self.page.locator("#connection-settings > summary").click()

    def load(self, snapshot):
        self.page.locator("#snapshot-file").set_input_files({
            "name": SNAPSHOT_NAME,
            "mimeType": "application/json",
            "buffer": json.dumps(snapshot).encode(),
        })

    def install_folder(self):
        self.page.add_init_script("""
            window.permission = "granted";
            window.reads = [];
            window.showDirectoryPicker = async (options) => {
                if (options.mode !== "read") throw Error("write access requested");
                return {
                    kind: "directory", name: "synthetic-projections",
                    queryPermission: async () => window.permission,
                    getFileHandle: async (name, options) => {
                        window.reads.push([name, options.create]);
                        return {getFile: async () => new File(
                            [JSON.stringify(window.syntheticSnapshot)], name, {type: "application/json"}
                        )};
                    }
                };
            };
        """)

    def test_shared_brand_pages_are_readable_responsive_and_keyboard_accessible(self):
        self.page.emulate_media(reduced_motion="reduce")
        for path in sorted(WEB_DIRECTORY.glob("*.html")):
            with self.subTest(page=path.name):
                self.page.goto(path.absolute().as_uri())
                self.page.keyboard.press("Tab")
                expect(self.page.locator(".skip-link")).to_be_focused()
                self.assertEqual(self.page.locator(".skip-link").evaluate(
                    "(node) => getComputedStyle(node).outlineStyle"), "solid")
                self.page.keyboard.press("Enter")
                for mode in ("light-corporate", "dark-event"):
                    self.page.evaluate("(mode) => { document.documentElement.dataset.brandMode = mode; }", mode)
                    colours = self.page.evaluate("""() => {
                        const selectors = "h1, h2, .muted, .eyebrow, .notice strong, .badge, nav a, button:not(:disabled)";
                        return [...document.querySelectorAll(selectors)]
                            .filter(node => node.getClientRects().length)
                            .map(node => {
                                const style = getComputedStyle(node);
                                let ancestor = node;
                                let background;
                                do {
                                    background = getComputedStyle(ancestor).backgroundColor;
                                    ancestor = ancestor.parentElement;
                                } while (background === "rgba(0, 0, 0, 0)" && ancestor);
                                return {label: node.textContent.trim().slice(0, 60),
                                    foreground: style.color, background,
                                    large: parseFloat(style.fontSize) >= 24 ||
                                        (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700)};
                            });
                    }""")
                    self.assertTrue(colours)
                    for pair in colours:
                        self.assertGreaterEqual(contrast_ratio(pair["foreground"], pair["background"]),
                                                3 if pair["large"] else 4.5, (path.name, mode, pair))
                self.page.evaluate("document.documentElement.dataset.brandMode = 'light-corporate'")
                for width in (320, 390, 768, 1440):
                    self.page.set_viewport_size({"width": width, "height": 900})
                    self.assertTrue(self.page.evaluate(
                        "document.documentElement.scrollWidth <= window.innerWidth"), (path.name, width))

    def test_every_page_has_the_application_bar_with_its_current_page(self):
        # Decision 0023: three pages and three global selectors. Situation and paperwork views remain reachable
        # (paperwork publications, `ardex paperwork` links) but are not pages of the bar.
        for name, query, current in (("index.html", "?view=campaign", "Campaign view"), ("mission.html", "", "Mission data"),
                                     ("console.html", "", "Console"), ("index.html", "?view=situation", None),
                                     ("paperwork.html", "", None)):
            with self.subTest(page=name, view=query):
                self.page.goto((WEB_DIRECTORY / name).absolute().as_uri() + query)
                bar = self.page.locator("#app-bar")
                expect(bar).to_be_visible()
                expect(bar.get_by_role("link")).to_have_text(["Campaign view", "Mission data", "Console"])
                if current:
                    expect(bar.locator("a[aria-current=page]")).to_have_text(current)
                else:
                    expect(bar.locator("a[aria-current=page]")).to_have_count(0)
                for select in ("#app-tlp", "#app-pap", "#app-mode"):
                    expect(bar.locator(select)).to_be_visible()
                expect(bar.get_by_role("button", name="Go to…")).to_be_visible()

    def test_every_page_control_meets_the_44_px_target(self):
        for path in sorted(WEB_DIRECTORY.glob("*.html")):
            with self.subTest(page=path.name):
                self.page.goto(path.absolute().as_uri() + ("?view=situation" if path.name == "index.html" else ""))
                self.page.evaluate("document.querySelectorAll('details').forEach((node) => { node.open = true; })")
                self.assertEqual(self.page.evaluate("""() => [...document.querySelectorAll('button, summary, select')]
              .filter((node) => node.offsetParent !== null && node.getBoundingClientRect().height < 44)
              .map((node) => `${node.tagName.toLowerCase()} ${Math.round(node.getBoundingClientRect().height)}px ${node.textContent.trim().slice(0, 40)}`)"""), [])

    def test_official_logo_loads_locally_on_every_page_without_distortion(self):
        for path in sorted(WEB_DIRECTORY.glob("*.html")):
            with self.subTest(page=path.name):
                self.page.goto(path.absolute().as_uri())
                logo = self.page.get_by_role("img", name="Sopra Steria", exact=True)
                expect(logo).to_be_visible()
                image = logo.evaluate("""node => ({
                    loaded: node.complete && node.naturalWidth > 0,
                    source: node.currentSrc,
                    naturalRatio: node.naturalWidth / node.naturalHeight,
                    renderedRatio: node.getBoundingClientRect().width / node.getBoundingClientRect().height
                })""")
                self.assertTrue(image["loaded"])
                self.assertEqual(image["source"],
                                 (WEB_DIRECTORY / "assets" / "sopra-steria-logo.svg").absolute().as_uri())
                self.assertAlmostEqual(image["naturalRatio"], image["renderedRatio"], places=2)

    def test_manual_history_inert_text_provenance_and_mobile_layout(self):
        self.open()
        expect(self.page.locator("#empty-state")).to_be_visible()
        snapshot = json.loads(json.dumps(self.snapshot))
        injection = '<img src="https://invalid.example/image" onerror="window.injected=true">'
        snapshot["events"][0]["statement"] = injection
        self.load(snapshot)
        self.page.locator("#snapshot-audit > summary").click()
        expect(self.page.locator("#claim-count")).to_have_text("3")
        expect(self.page.locator("#connection-badge")).to_have_text("HISTORICAL / MANUAL")
        expect(self.page.locator("#freshness")).to_have_text("SOURCE EXPIRED")
        expect(self.page.locator("#activity-rows")).to_contain_text(injection)
        expect(self.page.locator("#activity-rows img")).to_have_count(0)
        expect(self.page.locator("#activity-rows")).to_contain_text("UTC unresolved: ambiguous")
        expect(self.page.locator("#activity-rows")).to_contain_text("2026-01-01T01:00:00+01:00")
        self.assertIsNone(self.page.evaluate("window.injected"))
        self.assertEqual(self.page.locator("textarea, form, input[type=text]").count(), 0)
        self.page.get_by_role("button", name="View provenance").first.click()
        expect(self.page.locator("#record-dialog")).to_be_visible()
        expect(self.page.locator("#record-details")).to_contain_text("not a signature")
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#record-dialog")).not_to_be_visible()
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        self.page.get_by_role("button", name="Clear & disconnect").click()
        expect(self.page.locator("#projection")).not_to_be_visible()
        expect(self.page.locator("#activity-rows")).to_be_empty()

    def test_actual_selected_file_and_malformed_replacement(self):
        self.open()
        with tempfile.TemporaryDirectory(prefix="ardex-browser-synthetic-") as directory:
            path = Path(directory) / SNAPSHOT_NAME
            path.write_text(json.dumps(self.snapshot), encoding="utf-8")
            self.page.locator("#snapshot-file").set_input_files(path)
            expect(self.page.locator("#record-count")).to_have_text("2")
            path.write_text('{"partial":', encoding="utf-8")
            self.page.locator("#snapshot-file").set_input_files(path)
            expect(self.page.locator("#connection-badge")).to_have_text("UNAVAILABLE")
            expect(self.page.locator("#projection")).not_to_be_visible()
            expect(self.page.locator("#activity-rows")).to_be_empty()

    def test_unsupported_folder_api_and_invalid_interval(self):
        self.page.add_init_script("window.showDirectoryPicker = undefined;")
        self.open()
        expect(self.page.locator("#open-folder")).to_be_disabled()
        expect(self.page.locator("#browser-support")).to_contain_text("unavailable")
        self.load(self.snapshot)
        expect(self.page.locator("#claim-count")).to_have_text("3")
        self.page.locator("#poll-interval").fill("0")
        self.page.locator("#poll-interval").press("Tab")
        expect(self.page.locator("#control-feedback")).to_contain_text("1 to 300")
        expect(self.page.locator("#poll-interval")).to_have_attribute("aria-invalid", "true")

    def test_denied_picker_has_explicit_fallback(self):
        self.page.add_init_script("""
            window.showDirectoryPicker = async () => {
                throw new DOMException("Synthetic denial", "NotAllowedError");
            };
        """)
        self.open()
        self.page.locator("#open-folder").click()
        expect(self.page.locator("#read-status")).to_contain_text("denied or cancelled")
        expect(self.page.locator("#projection")).not_to_be_visible()

    def test_folder_adapter_updates_and_context_denial(self):
        self.install_folder()
        self.open()
        self.page.evaluate("(snapshot) => { window.syntheticSnapshot = snapshot; }", self.snapshot)
        self.page.locator("#poll-interval").fill("1")
        self.page.locator("#poll-interval").press("Tab")
        self.page.locator("#open-folder").click()
        expect(self.page.locator("#claim-count")).to_have_text("3")
        first_read = self.page.locator("#last-read").inner_text()
        self.page.locator("#snapshot-audit > summary").click()
        self.page.get_by_role("button", name="View provenance").first.click()
        expect(self.page.locator("#last-read")).not_to_have_text(first_read)
        expect(self.page.locator("#record-dialog")).to_be_visible()
        self.page.keyboard.press("Escape")
        self.page.evaluate("""() => {
            window.syntheticSnapshot.events[0].statement = "Updated synthetic observation.";
            window.syntheticSnapshot.generated_at =
                new Date(Date.parse(window.syntheticSnapshot.generated_at) + 1).toISOString();
        }""")
        expect(self.page.locator("#activity-rows")).to_contain_text("Updated synthetic observation.")
        self.assertTrue(all(read == [SNAPSHOT_NAME, False] for read in self.page.evaluate("window.reads")))
        self.page.locator("#pause").click()
        expect(self.page.locator("#connection-badge")).to_have_text("PAUSED / HISTORICAL")
        self.page.evaluate("window.syntheticSnapshot.context.customer_id = 'synthetic-other';")
        self.page.locator("#pause").click()
        expect(self.page.locator("#read-status")).to_contain_text("Context changed")
        expect(self.page.locator("#projection")).not_to_be_visible()

    def test_source_expiry_changes_without_new_file(self):
        self.page.clock.install(time=datetime(2026, 1, 1, 0, 5, tzinfo=timezone.utc))
        self.open()
        snapshot = json.loads(json.dumps(self.snapshot))
        snapshot["generated_at"] = "2026-01-01T00:05:00Z"
        self.load(snapshot)
        expect(self.page.locator("#freshness")).to_have_text("WITHIN SYNTHETIC WINDOW")
        self.page.clock.fast_forward(360000)
        expect(self.page.locator("#freshness")).to_have_text("SOURCE EXPIRED")
        expect(self.page.locator("#connection-badge")).to_have_text("HISTORICAL / MANUAL")

    def test_graph_tabs_inspector_agents_and_unplaced_times_share_the_cursor(self):
        self.open()
        expect(self.page.locator(".agent-action")).to_have_count(9)
        self.assertTrue(all(not text for text in self.page.locator(".agent-action").all_text_contents()))
        self.load(self.snapshot)
        expect(self.page.locator("#timeline-mode")).to_contain_text("MANUAL HISTORY")
        expect(self.page.locator(".agent-action:not(:empty)")).to_have_count(1)
        self.page.get_by_role("tab", name="Attack Flow", exact=True).click()
        expect(self.page.locator(".graph-node")).to_have_count(4)
        second = self.snapshot["events"][1]["claim_id"]
        self.page.get_by_role("button", name=f"node: {second}", exact=True).click()
        expect(self.page.locator("#inspector-details")).to_contain_text("accepted")
        slider = self.page.locator("#timeline-slider")
        slider.focus()
        slider.press("Home")
        expect(self.page.locator("#timeline-mode")).to_contain_text("PAUSED")
        expect(self.page.locator("#inspector-details")).to_be_empty()
        expect(self.page.locator(".agent-action:not(:empty)")).to_have_count(0)
        expect(self.page.locator(".graph-node")).to_have_count(3)
        first = self.snapshot["events"][0]["claim_id"]
        self.page.get_by_role("button", name=f"node: {first}", exact=True).click()
        expect(self.page.locator("#inspector-details")).to_contain_text("2026-01-01T01:00:00+01:00")
        self.page.get_by_role("tab", name="Infrastructure Flow", exact=True).click()
        expect(self.page.locator(".graph-node")).to_have_count(2)
        expect(self.page.locator(".graph-edge")).to_have_count(1)
        expect(self.page.locator("#inspector-details")).to_contain_text(first)
        self.page.locator("#timeline-play").click()
        expect(self.page.locator(".graph-edge")).to_have_count(2)
        expect(self.page.locator(".agent-action:not(:empty)")).to_have_count(1)
        expect(self.page.locator("#unplaced-summary")).to_have_text("Unplaced source times / 1")
        expect(self.page.locator("#graph-canvas")).not_to_contain_text("synthetic-user-2")
        for width in (320, 390, 768, 1440):
            self.page.set_viewport_size({"width": width, "height": 1000})
            self.assertTrue(self.page.evaluate(
                "document.documentElement.scrollWidth <= window.innerWidth"), width)
        self.page.locator("#clear").click()
        expect(self.page.locator("#graph-canvas")).to_be_empty()
        expect(self.page.locator("#inspector-details")).to_be_empty()
        expect(self.page.locator("#timeline-play")).to_be_disabled()

    def test_desktop_workspace_does_not_hide_graph_controls_behind_timeline(self):
        self.page.set_viewport_size({"width": 1600, "height": 1100})
        self.open()
        self.load(self.snapshot)
        self.page.locator("#connection-settings > summary").click()
        controls = self.page.locator(".graph-tools").bounding_box()
        timeline = self.page.locator(".timeline-panel").bounding_box()
        self.assertLessEqual(controls["y"] + controls["height"], timeline["y"])
        self.page.get_by_role("tab", name="Infrastructure Flow", exact=True).click()
        labels = self.page.locator(".edge-label").evaluate_all(
            "(nodes) => nodes.map(node => { const box = node.getBoundingClientRect(); "
            "return {y: box.y, height: box.height}; })")
        self.assertEqual(len(labels), 2)
        self.assertGreaterEqual(abs(labels[0]["y"] - labels[1]["y"]),
                                max(label["height"] for label in labels) + 4)
        self.page.set_viewport_size({"width": 1600, "height": 768})
        self.assertTrue(self.page.locator(".agent-rail").evaluate(
            "(node) => node.scrollHeight > node.clientHeight"))

    def test_compact_workspace_fills_desktop_viewport_on_resize(self):
        self.open()
        self.load(self.snapshot)
        self.page.locator("#connection-settings > summary").click()
        for width, height in ((1440, 900), (1920, 1080), (2560, 1440)):
            with self.subTest(width=width, height=height):
                self.page.set_viewport_size({"width": width, "height": height})
                self.page.evaluate("window.scrollTo(0, 0)")
                workspace = self.page.locator(".graph-workspace").bounding_box()
                self.assertLessEqual(workspace["x"], 12)
                self.assertGreaterEqual(workspace["width"], width - 24)
                # 440 -> 480 px budget: the connection and unplaced-times headers are now 44 px targets
                # (Sopra Steria visual standard); the graph canvas keeps at least half the workspace.
                self.assertGreaterEqual(workspace["height"], height - 480)
                timeline = self.page.locator(".timeline-panel").bounding_box()
                self.assertGreaterEqual(timeline["y"] + timeline["height"], height - 16)
                self.assertLessEqual(timeline["y"] + timeline["height"], height)
                for name in ("Relationship Graph", "Attack Flow", "Infrastructure Flow"):
                    self.page.get_by_role("tab", name=name, exact=True).click()
                    controls = self.page.locator(".graph-tools").bounding_box()
                    self.assertLessEqual(controls["y"] + controls["height"], timeline["y"])
                    for selector in (".agent-rail", ".graph-panel", ".inspector"):
                        pane = self.page.locator(selector).bounding_box()
                        self.assertAlmostEqual(pane["height"], workspace["height"])
                    canvas = self.page.locator("#graph-canvas").bounding_box()
                    self.assertGreaterEqual(canvas["height"], workspace["height"] / 2)

    def test_expanded_controls_and_short_windows_do_not_overlap_panes(self):
        self.open()
        self.load(self.snapshot)
        for width, height in ((1366, 768), (1024, 600), (768, 600), (390, 844), (320, 600)):
            with self.subTest(width=width, height=height):
                self.page.set_viewport_size({"width": width, "height": height})
                self.page.evaluate("window.scrollTo(0, 0)")
                workspace = self.page.locator(".graph-workspace").bounding_box()
                connection = self.page.locator("#connection-settings").bounding_box()
                timeline = self.page.locator(".timeline-panel").bounding_box()
                self.assertGreaterEqual(workspace["y"], connection["y"] + connection["height"])
                self.assertGreaterEqual(timeline["y"], workspace["y"] + workspace["height"])
                self.assertTrue(self.page.evaluate(
                    "document.documentElement.scrollWidth <= window.innerWidth"))
                self.page.locator("#timeline-slider").focus()
                self.page.keyboard.press("Home")
                expect(self.page.locator("#timeline-slider")).to_have_value("0")
                self.page.keyboard.press("End")
                expect(self.page.locator("#timeline-slider")).to_have_value("2")

    def test_replay_speed_pause_resume_keyboard_and_reduced_motion(self):
        self.page.clock.install(time=datetime(2026, 1, 1, 0, 5, tzinfo=timezone.utc))
        self.page.clock.pause_at(datetime(2026, 1, 1, 0, 6, tzinfo=timezone.utc))
        self.open()
        self.load(self.snapshot)
        tab = self.page.get_by_role("tab", name="Relationship Graph", exact=True)
        tab.focus()
        tab.press("ArrowRight")
        expect(self.page.get_by_role("tab", name="Attack Flow", exact=True)).to_be_focused()
        slider = self.page.locator("#timeline-slider")
        slider.focus()
        slider.press("Home")
        self.page.locator("#timeline-replay").click()
        self.page.clock.run_for(999)
        expect(slider).to_have_value("0")
        self.page.clock.run_for(1)
        expect(slider).to_have_value("1")
        expect(self.page.locator(".recent")).not_to_have_count(0)
        self.page.locator("#timeline-play").click()
        self.page.clock.run_for(3000)
        expect(slider).to_have_value("1")
        self.page.locator("#replay-speed").fill("2")
        self.page.locator("#replay-speed").press("Tab")
        self.page.locator("#timeline-replay").click()
        self.page.clock.run_for(1999)
        expect(slider).to_have_value("1")
        self.page.clock.run_for(1)
        expect(slider).to_have_value("2")
        expect(self.page.locator("#timeline-mode")).to_contain_text("PAUSED")
        expect(self.page.locator("#timeline-replay")).to_be_disabled()
        self.page.locator("#replay-speed").fill("0")
        self.page.locator("#replay-speed").press("Tab")
        expect(self.page.locator("#replay-feedback")).to_contain_text("0.1 to 60")
        self.page.emulate_media(reduced_motion="reduce")
        self.page.locator("#timeline-play").click()
        self.assertEqual(self.page.locator(".node-outline").first.evaluate(
            "(node) => getComputedStyle(node).animationName"), "none")

    def test_paused_graph_pins_inspector_while_polling_and_permission_loss_clears_it(self):
        self.install_folder()
        self.open()
        self.page.evaluate("(snapshot) => { window.syntheticSnapshot = snapshot; }", self.snapshot)
        self.page.locator("#poll-interval").fill("1")
        self.page.locator("#poll-interval").press("Tab")
        self.page.locator("#open-folder").click()
        self.page.get_by_role("tab", name="Attack Flow", exact=True).click()
        first = self.snapshot["events"][0]
        self.page.get_by_role("button", name=f"node: {first['claim_id']}", exact=True).click()
        self.page.locator("#timeline-play").click()
        self.page.evaluate("""() => {
            window.syntheticSnapshot.events[0].statement = "A new synthetic correction.";
            window.syntheticSnapshot.generated_at =
                new Date(Date.parse(window.syntheticSnapshot.generated_at) + 1).toISOString();
        }""")
        expect(self.page.locator("#timeline-mode")).to_contain_text("NEW SNAPSHOT WAITING")
        expect(self.page.locator("#inspector-details")).to_contain_text(first["statement"])
        expect(self.page.locator("#inspector-details")).not_to_contain_text("A new synthetic correction.")
        self.page.locator("#timeline-play").click()
        expect(self.page.locator("#inspector-details")).to_contain_text("A new synthetic correction.")
        self.page.locator("#timeline-play").click()
        self.page.evaluate("window.permission = 'denied'")
        expect(self.page.locator("#connection-badge")).to_have_text("UNAVAILABLE")
        expect(self.page.locator("#graph-canvas")).to_be_empty()
        expect(self.page.locator("#inspector-details")).to_be_empty()
        expect(self.page.locator("#unplaced-events")).to_be_empty()
        expect(self.page.locator("#timeline-play")).to_be_disabled()

    def test_legacy_graph_gaps_and_inert_inspector_text(self):
        self.open()
        snapshot = json.loads(json.dumps(self.snapshot))
        snapshot["schema_version"] = "ardex.dashboard/1"
        for record in snapshot["records"]:
            del record["handling"]
        for event in snapshot["events"]:
            del event["access"]
        injection = '<img src="https://invalid.example/image" onerror="window.injected=true">'
        snapshot["events"][0]["statement"] = injection
        self.load(snapshot)
        self.page.get_by_role("tab", name="Attack Flow", exact=True).click()
        first = snapshot["events"][0]["claim_id"]
        node = self.page.get_by_role("button", name=f"node: {first}", exact=True)
        node.focus()
        node.press("Enter")
        expect(self.page.locator("#inspector-details")).to_contain_text(injection)
        expect(self.page.locator("#inspector-details img")).to_have_count(0)
        self.assertIsNone(self.page.evaluate("window.injected"))
        self.page.get_by_role("tab", name="Infrastructure Flow", exact=True).click()
        expect(self.page.locator("#graph-gap")).to_contain_text("no structured endpoint binding")
        expect(self.page.locator("#graph-canvas")).to_be_empty()

    def test_data_markings_filter_graph_inspector_audit_and_unplaced_history_without_moving_time(self):
        manifest, finding = self.records
        marked = finding.model_copy(update={
            "handling": finding.handling.model_copy(update={
                "tlp": finding.handling.tlp.model_copy(update={
                    "original_label": "TLP:AMBER+STRICT", "effective_label": "TLP:AMBER+STRICT",
                }),
                "pap": finding.handling.pap.model_copy(update={
                    "original_label": "PAP:WHITE", "effective_label": "PAP:WHITE",
                }),
            }),
        })
        snapshot = build_snapshot((manifest, marked), self.scenario.context,
                                  source=(self.scenario, self.original))
        self.open()
        self.load(snapshot)
        expect(self.page.locator(".graph-node")).to_have_count(4)
        self.page.locator("#timeline-play").click()
        cursor = self.page.locator("#timeline-position").inner_text()
        self.page.locator("#filter-pap").select_option("PAP:WHITE")
        expect(self.page.locator(".graph-node")).to_have_count(3)
        expect(self.page.locator(".graph-edge")).to_have_count(2)
        expect(self.page.locator("#record-count")).to_have_text("1")
        expect(self.page.locator("#data-markings")).to_contain_text("TLP:AMBER+STRICT")
        expect(self.page.locator("#data-markings")).not_to_contain_text("PAP:CLEAR")
        expect(self.page.locator("#timeline-position")).to_have_text(cursor)
        first = snapshot["events"][0]["claim_id"]
        self.page.get_by_role("button", name=f"node: {first}", exact=True).click()
        expect(self.page.locator("#inspector-details")).to_contain_text("TLP:AMBER+STRICT")
        expect(self.page.locator("#inspector-details")).to_contain_text("PAP:WHITE")
        expect(self.page.get_by_role("button", name="Supporting evidence:")).to_be_disabled()
        expect(self.page.locator("#unplaced-summary")).to_have_text("Unplaced source times / 1")
        self.page.locator("#filter-tlp").select_option("TLP:CLEAR")
        expect(self.page.locator(".graph-node")).to_have_count(0)
        expect(self.page.locator("#inspector-details")).to_be_empty()
        expect(self.page.locator("#record-details")).to_be_empty()
        expect(self.page.locator("#graph-gap")).to_contain_text("match the data filters")
        expect(self.page.locator("#unplaced-summary")).to_have_text("Unplaced source times / 0")
        expect(self.page.locator("#record-count")).to_have_text("0")
        expect(self.page.locator("#activity-rows")).not_to_contain_text(snapshot["events"][0]["statement"])
        expect(self.page.locator("#timeline-position")).to_have_text(cursor)
        self.page.locator("#reset-handling-filters").click()
        expect(self.page.locator(".graph-node")).to_have_count(4)
        expect(self.page.locator("#record-count")).to_have_text("2")
        snapshot["records"][0]["handling"] = None
        self.load(snapshot)
        expect(self.page.locator("#read-status")).to_contain_text("missing its required markings")
        expect(self.page.locator("#data-markings")).to_be_empty()
        expect(self.page.locator("#graph-canvas")).to_be_empty()


if __name__ == "__main__":
    unittest.main()
