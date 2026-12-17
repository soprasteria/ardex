# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Producer-to-browser checks for the campaign console on a synthetic ardex-data repository."""

import shutil
import tempfile
import unittest
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ardex import campaign
from tests.test_campaign import build_repo, git, metadata, window_review_record, write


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
        for tab in ("roles", "graph", "dna", "timeline", "detection", "defense", "findings", "evidence", "report", "provenance", "overview"):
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
        for tab in ("roles", "graph", "dna", "timeline", "detection", "defense", "findings", "evidence", "report", "provenance"):
            self.page.click(f"#cc-tab-{tab}")
            expect(self.page.locator(f"#cc-panel-{tab}")).to_be_visible()
        expect(self.page.get_by_role("img", name="Sopra Steria", exact=True)).to_be_visible()
        self.assertEqual(self.page.locator("#cc-tab-assistant, #cc-panel-assistant").count(), 0)  # decision 0021
        self.assertEqual(requests, [])
        # The --uncompressed variant (plain embedded JSON) renders the same campaign.
        plain = Path(self.temp.name) / "plain"
        plain.mkdir()
        path = campaign.write_report(projection, plain, web=self.web, compress=False)
        self.page.goto(path.as_uri())
        expect(self.page.locator("#cc-title")).to_have_text("ARDEX report · Campaign c901-01")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")
        self.assertEqual(requests, [])

    def test_mitre_tab_shows_only_referenced_identifiers_as_a_flow(self):
        git(self.repo, "checkout", "-q", "c901-01")
        write(self.repo, "agents/investigation/dna/intake/00000000-0000-4000-8000-0000000000d1/dna.yaml", {
            "record_type": "attack-path-dna", "dna_key": "intake", "behavioral_objective": "Synthetic path",
            "nodes": [{"node_id": "n1-scan", "semantic_action": "scan", "attack_refs": ["T1595.003"], "capec_refs": ["CAPEC-169"]},
                      {"node_id": "n2-runbook", "semantic_action": "read runbook", "attack_refs": ["T1552.001"]}],
            "typed_edges": [{"from": "n1-scan", "to": "n2-runbook", "type": "precedes", "status": "inferred"}],
            "unknowns": [{"candidates_unasserted": [{"id": "T1199", "label": "Trusted Relationship"}]}],
            "metadata": metadata("investigation")})
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "synthetic DNA with ATT&CK and CAPEC references")
        git(self.repo, "checkout", "-q", "main")
        self.publish()
        self.open("?tab=mitre")
        expect(self.page.locator("#cc-panel-mitre")).to_be_visible()
        kpis = self.page.locator(".mitre-kpi strong")
        expect(kpis).to_have_text(["3", "1", "0", "0"])  # ATT&CK incl. one candidate, CAPEC, no CWE without catalog, no D3FEND
        expect(self.page.locator(".mitre-card.technique")).to_have_count(3)
        expect(self.page.locator(".mitre-column-head").first).to_contain_text("No tactic")  # no pinned catalog in this repo
        expect(self.page.locator(".mitre-card.candidate")).to_contain_text("CANDIDATE")
        expect(self.page.locator(".mitre-arrow-path")).to_have_count(1)
        expect(self.page.locator(".mitre-arrow-path.inferred")).to_have_count(1)
        self.page.locator(".mitre-card[data-mitre-id='T1595.003'] .mitre-id[data-mitre-ref='CAPEC-169']").click()
        expect(self.page.locator(".mitre-detail")).to_contain_text("CAPEC CAPEC-169")
        expect(self.page.locator(".mitre-detail")).to_contain_text("Pinned catalog not available here")
        self.page.locator(".mitre-detail .insp-links button").first.click()
        expect(self.page.locator(".insp-title")).to_be_visible()
        self.page.get_by_label("Show candidates (unasserted)").uncheck()
        expect(self.page.locator(".mitre-card.technique")).to_have_count(2)
        # The standalone report carries the same tab.
        reports = Path(self.temp.name) / "reports"
        reports.mkdir()
        path = campaign.write_report(campaign.build_campaign(campaign.GitSource(self.repo), "c901-01"), reports, web=self.web)
        self.page.goto(path.as_uri() + "?tab=mitre")
        expect(self.page.locator(".mitre-card.technique")).to_have_count(3)

    def test_defense_tab_shows_window_reviews_on_the_reviewed_item(self):
        self.publish()
        self.open("?tab=defense")
        expect(self.page.locator("#cc-window-reviews")).to_contain_text("No window review is recorded")
        git(self.repo, "checkout", "-q", "c901-01")
        write(self.repo, "agents/detection/detections/unsigned-intake/window-reviews/r1.yaml",
              window_review_record("agents/detection/detections/unsigned-intake/detection.yaml"))
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "window review")
        git(self.repo, "checkout", "-q", "main")
        self.publish()
        self.open("?tab=defense")
        row = self.page.locator("#cc-window-reviews tbody tr")
        expect(row).to_have_count(1)
        expect(row).to_contain_text("Unsigned intake")
        expect(row).to_contain_text("not preventive (count rule)")
        expect(row).to_contain_text("HOLD")
        expect(row).to_contain_text("no-evidenced-discriminator")
        expect(self.page.locator(".kanban-card", has_text="Unsigned intake")).to_contain_text("Window review: HOLD")

    def test_without_publication_the_situation_view_remains_the_default(self):
        self.open()
        expect(self.page.locator("#situation-root")).to_be_visible()
        expect(self.page.locator("#campaign-console")).to_be_hidden()
        self.open("?view=campaign")
        expect(self.page.locator("#cc-empty")).to_contain_text("No campaign publication yet")

    def test_timeline_and_graph_work_from_the_keyboard_and_have_text_equivalents(self):
        self.publish()
        self.open()
        self.page.click("#cc-tab-timeline")
        stop = self.page.locator(".lane-dot[tabindex='0']")
        expect(stop).to_have_count(1)  # one roving tab stop, not one per event
        stop.focus()
        first = stop.get_attribute("aria-label")
        self.page.keyboard.press("ArrowDown")
        moved = self.page.evaluate("document.activeElement.getAttribute('aria-label')")
        self.assertNotEqual(moved, first)
        self.page.keyboard.press("Enter")
        expect(self.page.locator("#cc-inspector-body")).to_contain_text("Source path")
        # Focus survives the re-render that the selection triggers.
        self.assertEqual(self.page.evaluate("document.activeElement.getAttribute('aria-label')"), moved)
        self.page.click("#cc-tab-graph")
        self.page.locator("#cc-graph-table-details > summary").click()
        rows = self.page.locator("#cc-graph-table tr")
        expect(rows.first).to_be_visible()
        expect(self.page.locator("#cc-graph-table-caption")).to_contain_text("not proven attack paths")
        self.page.locator("#cc-graph-table").get_by_role("button").first.click()
        expect(self.page.locator("#cc-inspector-body")).to_contain_text("Source path")

    def test_every_visible_console_button_meets_the_44_px_target(self):
        self.publish()
        self.open()
        self.page.locator("#cc-feed .feed-item button").first.click()  # populates the inspector's controls too
        for tab in ("overview", "roles", "graph", "dna", "timeline", "detection", "defense", "findings", "evidence", "report", "provenance"):
            self.page.click(f"#cc-tab-{tab}")
            small = self.page.evaluate("""() => [...document.querySelectorAll('#campaign-console button, #campaign-console summary')]
              .filter((node) => node.offsetParent !== null && getComputedStyle(node).visibility !== 'hidden')
              .filter((node) => node.getBoundingClientRect().height < 44)
              .map((node) => node.id || node.className || node.textContent.trim().slice(0, 40))""")
            self.assertEqual(small, [], f"{tab}: targets below 44 px")

    def test_relationship_graph_columns_use_the_stage_without_overlap_and_switch_to_force(self):
        self.publish()
        self.open()
        self.page.click("#cc-tab-graph")
        titles = self.page.locator("#cc-graph-canvas .column-title")
        expect(titles.first).to_contain_text("STIX KNOWLEDGE")
        geometry = self.page.evaluate("""() => {
          const stage = document.getElementById('cc-graph-canvas').getBoundingClientRect();
          const boxes = [...document.querySelectorAll('#cc-graph-canvas .node')].map((node) => node.getBoundingClientRect());
          let overlaps = 0;
          for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) {
            const a = boxes[i], b = boxes[j];
            if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps += 1;
          }
          return { overlaps, spread: (Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left))) / stage.width,
                   stageBottom: stage.bottom, viewport: innerHeight };
        }""")
        self.assertEqual(geometry["overlaps"], 0, "node and label boxes overlap")
        self.assertGreater(geometry["spread"], 0.6, "the layout should use the stage width")
        # Each element states its type under its label, so meaning never relies on colour alone.
        expect(self.page.locator("#cc-graph-canvas .node-kind").first).to_be_visible()
        self.page.select_option("#cc-graph-layout", "force")
        expect(self.page.locator("#cc-graph-canvas .column-title")).to_have_count(0)
        expect(self.page.locator("#cc-graph-canvas .node").first).to_be_visible()
        self.page.select_option("#cc-graph-layout", "columns")
        expect(self.page.locator("#cc-graph-canvas .column-title").first).to_be_visible()

    def test_unplaced_times_taxonomy_reasons_and_forced_colours(self):
        self.publish()
        self.open()
        self.page.click("#cc-tab-timeline")
        expect(self.page.locator("#cc-unplaced-summary")).to_contain_text("Unplaced source times")
        self.page.click("#cc-tab-overview")
        self.page.locator("#cc-feed .feed-item.kind-alert button").first.click()
        expect(self.page.locator(".insp-taxonomy")).to_contain_text("ATT&CK mapping reason")
        expect(self.page.locator(".insp-taxonomy")).to_contain_text("catalog-unavailable")
        self.page.emulate_media(forced_colors="active")
        self.page.click("#cc-tab-graph")
        border = self.page.locator(".chip").first.evaluate("(node) => getComputedStyle(node).borderTopStyle")
        self.assertEqual(border, "solid")
        self.page.emulate_media(forced_colors="none")


    def test_application_bar_palette_and_shortcut_sheet(self):
        self.publish()
        self.open()
        bar = self.page.locator("#app-bar")
        expect(bar.get_by_role("link", name="Campaign view")).to_have_attribute("aria-current", "page")
        expect(bar.get_by_role("link")).to_have_text(["Campaign view", "Mission data", "Console"])
        expect(bar.locator("#app-clock")).not_to_have_text("--:--:--")
        # Ctrl+K opens the navigation palette; it filters and moves to a console tab.
        self.page.keyboard.press("Control+k")
        palette = self.page.locator("#app-palette")
        expect(palette).to_be_visible()
        expect(palette).to_contain_text("Navigation only")
        self.page.keyboard.type("campaign relationship")
        expect(palette.locator("[role=option]")).to_have_count(1)
        self.page.keyboard.press("Enter")
        expect(palette).to_be_hidden()
        expect(self.page.locator("#cc-panel-graph")).to_be_visible()
        expect(self.page.locator("#cc-tab-graph")).to_be_focused()
        # Escape closes and returns focus to where it was.
        self.page.locator("#app-goto").click()
        expect(palette).to_be_visible()
        self.page.keyboard.press("Escape")
        expect(palette).to_be_hidden()
        expect(self.page.locator("#app-goto")).to_be_focused()
        # The palette offers navigation entries only: pages and sections, never commands.
        self.page.locator("#app-goto").click()
        groups = set(palette.locator(".app-palette-group").all_text_contents())
        self.assertEqual(groups, {"Campaign view", "Pages"})
        self.page.keyboard.press("Escape")
        # "?" opens the shortcut sheet, except while typing.
        self.page.locator("#cc-search").focus()
        self.page.keyboard.type("?")
        expect(self.page.locator("#app-shortcuts-dialog")).to_have_count(0)
        self.page.locator("#cc-search").fill("")
        self.page.locator("body").click(position={"x": 5, "y": 300})
        self.page.keyboard.press("?")
        sheet = self.page.locator("#app-shortcuts-dialog")
        expect(sheet).to_be_visible()
        expect(sheet).to_contain_text("Focus the search field")
        self.page.keyboard.press("Escape")
        expect(sheet).to_be_hidden()

    def test_global_tlp_pap_ceilings_and_running_mode_follow_every_page(self):
        self.publish()
        self.open()
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")
        self.assertEqual(self.page.locator("#cc-tlp, #cc-pap").count(), 0)  # no page-local marking filters any more
        expect(self.page.locator("#app-mode")).to_have_value("paperwork")
        self.page.locator("#app-tlp").select_option("TLP:CLEAR")  # training records are TLP:GREEN: all hidden
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("0")
        self.page.locator("#app-pap").select_option("PAP:GREEN")
        self.page.locator("#app-mode").select_option("operation")
        expect(self.page.locator("body")).to_have_attribute("data-running-mode", "operation")
        self.assertIn("tlp=TLP%3ACLEAR", self.page.url)
        self.assertIn("mode=operation", self.page.url)
        for name in ("Mission data", "Console"):
            href = self.page.locator("#app-bar").get_by_role("link", name=name).get_attribute("href")
            self.assertIn("tlp=TLP%3ACLEAR", href)
            self.assertIn("pap=PAP%3AGREEN", href)
            self.assertIn("mode=operation", href)
        # Reset filters keeps the global ceilings; raising the ceiling shows the records again.
        self.page.locator("#cc-reset").click()
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("0")
        self.page.locator("#app-tlp").select_option("")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("1")
        # A fresh load of an address with settings restores them.
        self.page.goto((self.web / "index.html").as_uri() + "?view=campaign&tlp=TLP%3ACLEAR&mode=training")
        expect(self.page.locator("#app-tlp")).to_have_value("TLP:CLEAR")
        expect(self.page.locator("#app-mode")).to_have_value("training")
        expect(self.page.locator("#kpi-alerts-value")).to_have_text("0")

    def test_view_state_is_kept_in_the_address_and_unknown_items_are_reported(self):
        self.publish()
        alert = "agents/detection/alerts/2026-01-01/20260101T110000000Z--a1.yaml"
        self.open(f"?tab=timeline&item={alert}")
        expect(self.page.locator("#cc-panel-timeline")).to_be_visible()
        expect(self.page.locator("#cc-inspector-body")).to_contain_text("Source path")
        expect(self.page.locator("#cc-context")).to_contain_text("Reference timezone")
        expect(self.page.locator("#cc-context")).to_contain_text("not recorded")
        expect(self.page.locator("#cc-context")).to_contain_text("Coordination")
        self.page.click("#cc-tab-findings")
        self.assertIn("tab=findings", self.page.url)
        self.assertIn("item=", self.page.url)
        self.page.keyboard.press("Escape")
        self.page.wait_for_function("!location.search.includes('item=')")
        self.open("?item=agents/not/a/record.yaml")
        expect(self.page.locator(".toast")).to_contain_text("not in this projection")
        expect(self.page.locator("#cc-inspector-body")).not_to_contain_text("Source path")
        self.open("?q=unsigned-intake")
        expect(self.page.locator("#cc-search")).to_have_value("unsigned-intake")

    def test_report_shell_has_no_page_links_and_never_writes_the_address(self):
        reports = Path(self.temp.name) / "reports"
        reports.mkdir()
        projection = campaign.build_campaign(campaign.GitSource(self.repo), "c901-01")
        path = campaign.write_report(projection, reports, web=self.web)
        self.page.goto(path.as_uri())
        bar = self.page.locator("#app-bar")
        expect(bar).to_contain_text("Standalone report")
        expect(bar.locator("a")).to_have_count(0)
        self.page.click("#cc-tab-graph")
        self.assertNotIn("tab=", self.page.url)
        self.page.keyboard.press("Control+k")
        groups = set(self.page.locator("#app-palette .app-palette-group").all_text_contents())
        self.assertEqual(groups, {"Report sections"})

    def test_long_lists_show_more_instead_of_silently_capping(self):
        git(self.repo, "checkout", "-q", "c901-01")
        for index in range(130):
            write(self.repo, f"agents/detection/alerts/2026-01-01/20260101T12{index // 60:02d}{index % 60:02d}000Z--m{index}.yaml", {
                "record_type": "alert", "detection_key": "unsigned-intake", "cycle": "3", "severity": "medium",
                "status": "firing", "fired_at": f"2026-01-01T12:{index // 60:02d}:{index % 60:02d}.000Z",
                "metadata": metadata("detection")})
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "many alerts")
        git(self.repo, "checkout", "-q", "main")
        self.publish()
        self.open("?tab=detection")
        rows = self.page.locator("#cc-alert-rows tr:not(.more-row)")
        expect(rows).to_have_count(100)
        button = self.page.locator("#cc-alert-rows .more-button")
        expect(button).to_contain_text("31 not shown")
        button.click()
        expect(rows).to_have_count(131)
        expect(self.page.locator("#cc-alert-rows .more-button")).to_have_count(0)
        # The expanded count survives a re-render of the same list.
        self.page.click("#cc-tab-overview")
        self.page.click("#cc-tab-detection")
        expect(rows).to_have_count(131)

    def test_defense_posture_shows_confidence_levels_chain_steps_and_explicit_unknowns(self):
        git(self.repo, "checkout", "-q", "c901-01")
        antigens = {"gate": ("medium", "2099-01-01T00:00:00Z"), "rotate": ("high", "window end 2026-01-01T13:00:00Z")}
        for key, (level, deadline) in antigens.items():
            write(self.repo, f"agents/response/antigens/{key}/item.yaml", {
                "item_kind": "kill-chain-antigen", "item_key": key, "name": f"Synthetic {key} antigen", "status": "developed",
                "updated_at": "2026-01-01T12:00:00.000Z", "metadata": metadata("response")})
            write(self.repo, f"processed/assessments/antigen-confidence-{key}.yaml", {
                "record_type": "assessment", "subject": {"antigen_ref": f"agents/response/antigens/{key}/item.yaml"},
                "confidence": {"level": level, "scope": "effect if applied", "basis": ["synthetic basis"],
                               "freshness": {"as_of": "2026-01-01T12:30:00Z", "review_deadline": deadline},
                               "not_claimed": ["no percentage"]},
                "metadata": metadata("risk-evaluation")})
        write(self.repo, "actions/proposals/p1/proposal.yaml", {
            "record_type": "proposal", "proposal_key": "P-1", "title": "Gate the synthetic intake", "approval_status": "submitted",
            "submitted_at": "2026-01-01T12:10:00.000Z", "requested_authority": "apply-separately-approved-defense",
            "metadata": metadata("command-and-control")})
        write(self.repo, "actions/releases/r1/release.yaml", {
            "record_type": "release", "decision": "approved", "decided_at": "2026-01-01T12:20:00.000Z", "proposal_key": "P-1",
            "protected_approval_service_gap": "no protected approval service (synthetic)", "metadata": metadata("command-and-control")})
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "defense posture records")
        git(self.repo, "checkout", "-q", "main")
        self.publish()
        self.open("?tab=defense")
        cards = self.page.locator(".confidence-card")
        expect(cards).to_have_count(2)
        gate = cards.filter(has_text="Synthetic gate antigen")
        expect(gate.locator(".confidence-level strong")).to_have_text("MEDIUM")
        expect(gate).to_contain_text("current")
        # A passed review deadline makes the current level unknown and keeps the assessed level as historical.
        rotate = cards.filter(has_text="Synthetic rotate antigen")
        expect(rotate.locator(".confidence-level strong")).to_have_text("UNKNOWN")
        expect(rotate).to_contain_text("Last assessed level (historical)")
        expect(rotate).to_contain_text("high")
        expect(self.page.locator("#cc-confidence-count")).to_contain_text("combined unknown")
        expect(self.page.locator("#cc-context")).to_contain_text("Antigen confidence")
        chain = self.page.locator(".cm-card").filter(has_text="P-1")
        expect(chain.locator(".step-release")).to_contain_text("approved")
        expect(chain.locator(".step-release")).to_contain_text("no protected approval service (synthetic)")
        expect(chain.locator(".step-execution")).to_contain_text("not recorded")
        expect(chain.locator(".step-effect")).to_contain_text("not recorded")
        expect(self.page.locator("#cc-authority")).to_contain_text("No interaction-ceiling (L1–L5) or relative-privilege assessment record")
        self.assertNotIn("%", self.page.locator("#cc-panel-defense").inner_text())

    def test_roles_tab_taxonomy_coverage_profiles_and_tests(self):
        git(self.repo, "checkout", "-q", "c901-01")
        write(self.repo, "agents/victim-profiler/profile/synthetic-estate.yaml", {
            "record_type": "victim-profile", "title": "Synthetic estate profile", "metadata": metadata("victim-profiler")})
        write(self.repo, "agents/response/posture/gate/tests/t1.yaml", {
            "record_type": "defense-test", "title": "Synthetic gate replay", "outcome": "inconclusive",
            "tested_at": "2026-01-01T12:40:00.000Z", "metadata": metadata("response")})
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "profile and test records")
        git(self.repo, "checkout", "-q", "main")
        self.publish()
        self.open("?tab=roles")
        cards = self.page.locator(".role-card")
        expect(cards).to_have_count(9)
        expect(cards.filter(has_text="Vulnerability management")).to_contain_text("not projected yet")
        expect(cards.filter(has_text="Vulnerability management")).to_contain_text("Silence is not idleness")
        detection = cards.filter(has_text="Develop detections")
        expect(detection.locator(".role-outputs")).to_contain_text("Alerts")
        detection.get_by_role("button", name="Filter every view").click()
        expect(self.page.locator("#cc-role")).to_have_value("detection")
        expect(cards).to_have_count(9)  # every role stays visible while filtered
        detection.get_by_role("button", name="Remove role filter").click()
        expect(self.page.locator("#cc-role")).to_have_value("")
        self.page.click("#cc-tab-findings")
        taxonomy = self.page.locator("#cc-taxonomy")
        expect(taxonomy).to_contain_text("ATT&CK")
        expect(taxonomy).to_contain_text("unknown:")
        expect(taxonomy).to_contain_text("recorded reasons for unmapped records")
        expect(self.page.locator("#cc-profiles")).to_contain_text("Synthetic estate profile")
        expect(self.page.locator("#cc-validations")).to_contain_text("Synthetic gate replay")

    def test_compressed_report_without_decompression_support_fails_closed(self):
        reports = Path(self.temp.name) / "reports"
        reports.mkdir()
        path = campaign.write_report(campaign.build_campaign(campaign.GitSource(self.repo), "c901-01"), reports, web=self.web)
        self.context.add_init_script("delete window.DecompressionStream;")
        page = self.context.new_page()
        page.goto(path.as_uri())
        expect(page.locator("#cc-empty-title")).to_have_text("This report could not be read")
        expect(page.locator("#cc-empty-text")).to_contain_text("ardex report --uncompressed")
        expect(page.locator("#cc-body")).to_be_hidden()
        page.close()

if __name__ == "__main__":
    unittest.main()
