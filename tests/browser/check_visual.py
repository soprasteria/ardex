# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Visual comparison of key synthetic pages with per-environment baselines (decision 0020).

ARDEX packages no font files, so pixels depend on the host's fonts and renderer: a baseline is only valid in the
environment that produced it. Set ARDEX_VISUAL_ENV to that environment's name (CI uses the Playwright image), then:

- ARDEX_VISUAL_UPDATE=1 writes the screenshots as baselines in tests/browser/baselines/<env>/ (review before committing);
- otherwise each screenshot is compared with its baseline; a missing baseline or environment skips with the reason.

Screenshots, and a diff image for each mismatch, go to ARDEX_VISUAL_OUTPUT (default: a temporary folder).
"""

import base64
import json
import os
import shutil
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest import mock

from playwright.sync_api import expect, sync_playwright

from ardex import campaign
from ardex.dashboard import WEB_DIRECTORY
from ardex.mission import MISSION_NAME, build_mission
from tests.test_campaign import build_repo

BASELINES = Path(__file__).parent / "baselines"
MISSION_FIXTURE = Path(__file__).parents[2] / "examples" / "synthetic" / "mission"
NOW = datetime(2026, 1, 15, 12, 0, tzinfo=timezone.utc)
GIT_DATE = "2026-01-15T10:00:00+00:00"
# A pixel differs when a channel moves by more than CHANNEL_TOLERANCE; a view fails above MAX_DIFFERING of its pixels.
CHANNEL_TOLERANCE = 24
MAX_DIFFERING = 0.001
DESKTOP = {"width": 1440, "height": 900}
MOBILE = {"width": 390, "height": 844}

COMPARE = """async ([actual, expected, tolerance]) => {
  const load = (b64) => createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))],
    { type: "image/png" }));
  const [a, e] = await Promise.all([load(actual), load(expected)]);
  if (a.width !== e.width || a.height !== e.height) {
    return { size: [a.width, a.height, e.width, e.height] };
  }
  const pixels = (bitmap) => {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height);
  };
  const pa = pixels(a), pe = pixels(e);
  const diff = new ImageData(a.width, a.height);
  let differing = 0;
  for (let i = 0; i < pa.data.length; i += 4) {
    const moved = Math.max(Math.abs(pa.data[i] - pe.data[i]), Math.abs(pa.data[i + 1] - pe.data[i + 1]),
      Math.abs(pa.data[i + 2] - pe.data[i + 2]), Math.abs(pa.data[i + 3] - pe.data[i + 3]));
    const grey = (pe.data[i] + pe.data[i + 1] + pe.data[i + 2]) / 12 + 170;
    if (moved > tolerance) {
      differing += 1;
      diff.data.set([255, 0, 0, 255], i);
    } else {
      diff.data.set([grey, grey, grey, 255], i);
    }
  }
  const canvas = new OffscreenCanvas(a.width, a.height);
  canvas.getContext("2d").putImageData(diff, 0, 0);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { differing, total: a.width * a.height, diff: btoa(binary) };
}"""


class VisualChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.environment = os.environ.get("ARDEX_VISUAL_ENV", "").strip()
        cls.update = os.environ.get("ARDEX_VISUAL_UPDATE") == "1"
        cls.temp = tempfile.TemporaryDirectory(prefix="ardex-visual-")
        cls.addClassCleanup(cls.temp.cleanup)
        root = Path(cls.temp.name)
        cls.output = Path(os.environ.get("ARDEX_VISUAL_OUTPUT") or root / "output")
        cls.output.mkdir(parents=True, exist_ok=True)
        cls.web = root / "web"
        shutil.copytree(campaign.WEB_DIRECTORY, cls.web, ignore=shutil.ignore_patterns("published"))
        # Fixed Git dates give fixed commit hashes and times, so the report is the same bytes on every run.
        dates = {"GIT_AUTHOR_DATE": GIT_DATE, "GIT_COMMITTER_DATE": GIT_DATE}
        with mock.patch.dict(os.environ, dates):
            repo = build_repo(root / "data-repo")
            projection = campaign.build_campaign(campaign.GitSource(repo), "c901-01")
        (root / "reports").mkdir()
        cls.report = campaign.write_report(projection, root / "reports", web=cls.web, now=NOW)
        cls.mission = build_mission(MISSION_FIXTURE, now=NOW)
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch(headless=True, chromium_sandbox=True)
        cls.addClassCleanup(cls.browser.close)
        # Comparisons run on a blank page, outside the pages under test and their security policies.
        cls.comparer = cls.browser.new_context(offline=True).new_page()
        print(f"Visual checks: Chromium {cls.browser.version}, environment {cls.environment or 'unset'}, "
              f"output {cls.output}")

    def setUp(self):
        self.errors, self.network = [], []

    def open(self, url, viewport=DESKTOP):
        context = self.browser.new_context(offline=True, viewport=viewport, device_scale_factor=1,
                                           reduced_motion="reduce", color_scheme="light", locale="en-GB",
                                           timezone_id="UTC")
        self.addCleanup(context.close)
        context.route("http://**/*", lambda route: route.abort())
        context.route("https://**/*", lambda route: route.abort())
        page = context.new_page()
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        page.on("request", lambda request: self.network.append(request.url)
                if request.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
        page.clock.set_fixed_time(NOW)
        page.goto(url)
        return page

    def tearDown(self):
        self.assertEqual(self.errors, [])
        self.assertEqual(self.network, [])

    def check(self, page, name):
        page.evaluate("document.fonts.ready")
        actual = page.screenshot(animations="disabled", caret="hide", scale="css")
        (self.output / f"{name}.png").write_bytes(actual)
        if not self.environment:
            self.skipTest("ARDEX_VISUAL_ENV is not set: baselines are valid only in the environment that made them")
        baseline = BASELINES / self.environment / f"{name}.png"
        if self.update:
            baseline.parent.mkdir(parents=True, exist_ok=True)
            baseline.write_bytes(actual)
            return
        if not baseline.is_file():
            self.skipTest(f"no baseline {baseline.relative_to(BASELINES)} for environment {self.environment!r}; "
                          f"the screenshot is in {self.output}")
        result = self.comparer.evaluate(COMPARE, [base64.b64encode(actual).decode(), base64.b64encode(baseline.read_bytes()).decode(),
                                         CHANNEL_TOLERANCE])
        if "size" in result:
            self.fail(f"{name}: screenshot is {result['size'][0]}x{result['size'][1]}, "
                      f"baseline {result['size'][2]}x{result['size'][3]}")
        (self.output / f"{name}.diff.png").write_bytes(base64.b64decode(result["diff"]))
        share = result["differing"] / result["total"]
        self.assertLessEqual(share, MAX_DIFFERING,
                             f"{name}: {result['differing']} of {result['total']} pixels differ ({share:.3%}); "
                             f"see {self.output / (name + '.diff.png')}")

    def report_page(self, tab=None, viewport=DESKTOP):
        page = self.open(self.report.as_uri(), viewport)
        expect(page.locator("#cc-live")).to_have_text("FINAL REPORT")
        if tab:
            page.click(f"#cc-tab-{tab}")
            expect(page.locator(f"#cc-panel-{tab}")).to_be_visible()
        return page

    def test_report_situation(self):
        self.check(self.report_page(), "report-situation")

    def test_report_relationship_graph(self):
        self.check(self.report_page("graph"), "report-graph")

    def test_report_timeline(self):
        self.check(self.report_page("timeline"), "report-timeline")

    def test_report_defense(self):
        self.check(self.report_page("defense"), "report-defense")

    def test_report_roles(self):
        self.check(self.report_page("roles"), "report-roles")

    def test_report_on_a_phone(self):
        self.check(self.report_page(viewport=MOBILE), "report-situation-mobile")

    def test_console_without_data(self):
        page = self.open((self.web / "index.html").as_uri())
        expect(page.locator("#browser-support")).not_to_contain_text("Checking")
        self.check(page, "console-no-data")

    def test_mission_relationship(self):
        page = self.open((WEB_DIRECTORY / "mission.html").absolute().as_uri())
        page.locator("#snapshot-file").set_input_files({
            "name": MISSION_NAME, "mimeType": "application/json", "buffer": json.dumps(self.mission).encode()})
        expect(page.locator("#panel-relationship svg .node")).to_have_count(37)
        self.check(page, "mission-relationship")


if __name__ == "__main__":
    unittest.main()
