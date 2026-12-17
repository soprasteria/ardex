// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const M = require("../src/ardex/web/mission-core.js");

const SHA = "a".repeat(64);
const MARK = { tlp: "TLP:AMBER", pap: "PAP:AMBER" };
const ID = {
  od1: "observed-data--00000000-0000-4000-8000-000000000001",
  od2: "observed-data--00000000-0000-4000-8000-000000000002",
  ip: "ipv4-addr--00000000-0000-4000-8000-000000000003",
  indicator: "indicator--00000000-0000-4000-8000-000000000004",
  sighting: "sighting--00000000-0000-4000-8000-000000000005",
  event: "event--00000000-0000-4000-8000-000000000006",
  identity: "identity--00000000-0000-4000-8000-000000000007",
};
const T = (clock) => Date.UTC(2025, 2, 3, ...clock.split(":").map(Number));

function item(object, extra = {}) {
  return {
    object: { spec_version: "2.1", ...object }, curated: true, common: false,
    path: `agents/threat-intelligence/stix/objects/${object.type}/${object.id}.json`, sha256: SHA,
    handling: { ...MARK }, instance_id: null, role: "threat-intelligence", contribution_id: null, ...extra,
  };
}

function snapshot() {
  return {
    schema_version: "ardex.mission/1", environment_kind: "synthetic", authority_verified: false,
    producer: "ardex-mission-exporter", generated_at: "2025-03-04T00:00:00.000Z",
    context: { namespace_id: "ns", threat_actor_key: "ta001", campaign_key: "ta001-campaign001",
      attack_key: "ta001-campaign001-attack001", campaign_id: "campaign-1", mode: "learning" },
    handling: { ...MARK },
    source: { file_count: 0, unprojected_file_count: 0, tree_sha256: SHA, files: [] },
    stix: [
      item({ type: "observed-data", id: ID.od1, first_observed: "2025-03-03T07:50:00Z",
        last_observed: "2025-03-03T08:00:00Z", number_observed: 3, object_refs: [ID.ip] }),
      // 10:00+01:00 is 09:00 UTC.
      item({ type: "observed-data", id: ID.od2, first_observed: "2025-03-03T09:55:00+01:00",
        last_observed: "2025-03-03T10:00:00+01:00", number_observed: 2, object_refs: [ID.ip] }),
      item({ type: "ipv4-addr", id: ID.ip, value: "192.0.2.10" }),
      item({ type: "indicator", id: ID.indicator, name: "Synthetic indicator", pattern_type: "stix",
        pattern: "[ipv4-addr:value = '192.0.2.10']", valid_from: "2025-03-01T00:00:00Z" }),
      item({ type: "sighting", id: ID.sighting, sighting_of_ref: ID.indicator, count: 3,
        last_seen: "2025-03-03T08:00:00Z", observed_data_refs: [ID.od1] }),
      item({ type: "event", id: ID.event, name: "Synthetic event", start_time: "2025-03-03T08:30:00Z" }),
      item({ type: "identity", id: ID.identity, name: "Synthetic Org", identity_class: "organization" }),
    ],
    records: [], documents: [], integrity: { dangling_refs: [] },
  };
}

function rejects(mutate, code) {
  const value = snapshot();
  mutate(value);
  assert.throws(() => M.validate(value), { message: code });
}

test("validator accepts the synthetic snapshot and rejects unsafe or malformed ones", () => {
  assert.equal(M.validate(snapshot()).schema_version, "ardex.mission/1");
  rejects((v) => { v.schema_version = "ardex.mission/2"; }, "invalid-snapshot");
  rejects((v) => { v.environment_kind = "production"; }, "unsupported-context");
  rejects((v) => { v.authority_verified = true; }, "unsupported-context");
  rejects((v) => { v.context.mode = "operation"; }, "unsupported-context");
  rejects((v) => { v.stix[0].handling.tlp = null; }, "data-markings-required");
  rejects((v) => { v.records.push({ kind: "activity", role: "detection", path: "agents/detection/a.yaml",
    sha256: SHA, handling: { tlp: "TLP:AMBER", pap: null }, instance_id: null, record: {} }); },
  "data-markings-required");
  rejects((v) => { v.handling.tlp = "TLP:WHITE"; }, "unsupported-data-marking");
  rejects((v) => { delete v.stix[0].handling; }, "invalid-snapshot");
  rejects((v) => { v.generated_at = "2025-02-30T00:00:00Z"; }, "invalid-snapshot");
  rejects((v) => { v.generated_at = "2025-03-04T01:00:00+01:00"; }, "invalid-snapshot");
  rejects((v) => { v.stix[0].path = "agents/../secret.json"; }, "invalid-snapshot");
  rejects((v) => { v.stix.push(v.stix[0]); }, "invalid-snapshot");
});

test("a newer generation must not loosen a marking already displayed", () => {
  const previous = snapshot();
  const next = snapshot();
  next.stix[0].handling.tlp = "TLP:CLEAR";
  assert.throws(() => M.verifyNext(next, previous), { message: "unsupported-data-marking" });
  next.stix[0].handling.tlp = "TLP:RED";
  assert.doesNotThrow(() => M.verifyNext(next, previous));
});

test("parseTime normalizes offsets to UTC milliseconds and refuses ambiguous values", () => {
  assert.equal(M.parseTime("2025-03-03T10:00:00+01:00").ms, T("09:00"));
  assert.equal(M.parseTime("2025-03-03T08:00:00-00:30").ms, T("08:30"));
  assert.equal(M.parseTime("2025-03-03T08:00:00.120000Z").ms, T("08:00") + 120);
  assert.equal(M.parseTime("2025-03-03T08:00:00.1201Z").issue, "sub-millisecond");
  assert.equal(M.parseTime("2025-02-29T08:00:00Z").issue, "invalid-date");
  assert.equal(M.parseTime("2025-03-03T08:00:00").issue, "unsupported-syntax");
  assert.equal(M.parseTime(undefined).issue, "missing");
  const clock = M.formatClock(T("14:20"));
  assert.deepEqual(clock, { time: "14:20:00", day: "3", weekday: "Monday", month: "March", year: "2025" });
});

test("unknown impact stays gray while a recorded zero impact is green", () => {
  assert.equal(M.impactColor(null), M.IMPACT_UNKNOWN);
  assert.equal(M.impactColor(0), "#C9B4DE");
  // Steps round up, so an assessed non-zero impact never shows as zero, and every colour is a brand token.
  assert.equal(M.impactColor(5), M.impactColor(25));
  assert.equal(M.impactColor(90), M.impactColor(100));
  const brand = ["#4D1D82", "#8B1D82", "#CF022B", "#EF7D00", "#2A1449", "#595959", "#7F7F7F", "#C9B4DE"];
  for (const score of [null, 0, 5, 15, 30, 50, 65, 75, 90, 100]) assert.ok(brand.includes(M.impactColor(score)), String(score));
  for (const type of ["incident", "campaign", "ipv4-addr", "unknown-type"]) assert.ok(brand.includes(M.typeColor(type)), type);
  assert.equal(M.dim("#CF022B"), "rgba(207, 2, 43, 0.5)");
  assert.notEqual(M.impactColor(0), M.IMPACT_UNKNOWN);
  assert.equal(M.parseImpact("SSG-STIX-IMPACT/2.1/AV:NI/TR:-/IN:N/CF:N").score, 0);
  assert.equal(M.parseImpact("SSG-STIX-IMPACT/2.1/AV:NS/TR:UA/IN:U/CF:U").score, null);
  assert.equal(M.parseImpact("SSG-STIX-IMPACT/2.1/AV:NI/TR:PA/IN:U/CF:SL").score, 50);
  assert.equal(M.parseImpact("not a vector"), null);
});

test("counts are cumulative through the inclusive cutoff without double counting sightings", () => {
  const model = M.build(M.validate(snapshot()));
  assert.deepEqual(model.ticks, [T("08:00"), T("08:30"), T("09:00")]);
  assert.equal(model.population, 5);
  const early = M.state(model, T("08:00"), M.windowSince(null, T("08:00")));
  assert.equal(early.nodes.get(ID.ip).label, "n: 3");
  assert.equal(early.nodes.get(ID.od2).shown, false);
  const late = M.state(model, T("09:00"), M.windowSince(null, T("09:00")));
  assert.equal(late.nodes.get(ID.ip).label, "n: 5");
  // The sighting reuses the observed-data group: 3, not 3 + 3.
  assert.equal(late.nodes.get(ID.sighting).label, "n: 3");
  assert.equal(late.nodes.get(ID.indicator).label, "n: 3");
  assert.equal(late.nodes.get(ID.event).label, "n: 1*");
  assert.equal(late.nodes.get(ID.event).count, null);
  assert.equal(late.nodes.get(ID.identity).label, "undated");
  assert.equal(late.nodes.get(ID.identity).shown, false);
  const withUndated = M.state(model, T("09:00"), T("09:00") - 1, { ...M.defaultFilters(), undated: true });
  assert.equal(withUndated.nodes.get(ID.identity).shown, true);
  assert.equal(withUndated.nodes.get(ID.identity).current, false);
});

test("current window covers a forward jump and only the cutoff instant on rewind", () => {
  const model = M.build(M.validate(snapshot()));
  const forward = M.windowSince(T("08:00"), T("09:00"));
  assert.equal(forward, T("08:00"));
  const ahead = M.state(model, T("09:00"), forward);
  assert.equal(ahead.nodes.get(ID.event).current, true);
  assert.equal(ahead.nodes.get(ID.od2).current, true);
  assert.equal(ahead.nodes.get(ID.od1).current, false);
  const rewind = M.windowSince(T("09:00"), T("08:30"));
  assert.equal(rewind, T("08:30") - 1);
  const back = M.state(model, T("08:30"), rewind);
  assert.equal(back.nodes.get(ID.event).current, true);
  assert.equal(back.nodes.get(ID.od1).current, false);
  assert.equal(back.nodes.get(ID.od2).shown, false);
});

test("auto-follow picks the heaviest current eligible node", () => {
  const model = M.build(M.validate(snapshot()));
  const view = M.state(model, T("09:00"), T("08:00"));
  assert.equal(M.autoFollow(model, view), ID.ip);
  assert.equal(M.autoFollow(model, view, (node) => !node.sco), ID.od2);
  assert.equal(M.autoFollow(model, view, () => false), null);
  const past = M.state(model, T("09:00"), T("09:00"));
  assert.equal(M.autoFollow(model, past), null);
});

test("timeline dwell accepts 0.001 to 2147483 seconds", () => {
  assert.equal(M.stepValue("8"), 8);
  assert.equal(M.stepValue(0.001), 0.001);
  assert.equal(M.stepValue(2147483), 2147483);
  for (const bad of [0, 0.0009, 2147484, "", " ", "abc", NaN, Infinity, -1]) {
    assert.throws(() => M.stepValue(bad), { message: "invalid-step" });
  }
});

test("the exported synthetic mission fixture loads into the model", (t) => {
  // CI exports the fixture in the Python job (ARDEX_MISSION_EXPORT) and requires it (ARDEX_REQUIRE_FIXTURE).
  const exported = process.env.ARDEX_MISSION_EXPORT;
  const python = process.env.ARDEX_PYTHON || path.join(__dirname, "..", ".venv", "bin", "python");
  let out = exported;
  if (!exported) {
    if (!fs.existsSync(python)) {
      assert.ok(!process.env.ARDEX_REQUIRE_FIXTURE, "ARDEX_REQUIRE_FIXTURE is set but no exported fixture or Python is available");
      t.skip("ARDEX Python environment unavailable");
      return;
    }
    out = fs.mkdtempSync(path.join(os.tmpdir(), "ardex-mission-"));
    t.after(() => fs.rmSync(out, { recursive: true, force: true }));
    const root = path.join(__dirname, "..");
    const run = spawnSync(python, ["-m", "ardex", "mission", "--data-root",
      path.join(root, "examples", "synthetic", "mission"), "--output-directory", out],
    { cwd: root, encoding: "utf8", env: { ...process.env, PYTHONPATH: path.join(root, "src") } });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.match(JSON.parse(run.stdout).dashboard_url, /mission\.html$/);
  }
  const value = M.validate(JSON.parse(fs.readFileSync(path.join(out, M.FILE_NAME), "utf8")));
  assert.deepEqual(value.integrity.dangling_refs, []);
  const model = M.build(value);
  assert.equal(model.ticks.length, 8);
  assert.deepEqual(model.issues, []);
  const last = model.ticks.at(-1);
  const view = M.state(model, last, M.windowSince(null, last));
  const flow = M.attackFlow(model);
  assert.equal(flow.length, 1);
  assert.equal(flow[0].actions.length, 3);
  const infrastructure = M.infrastructureFlow(model);
  assert.equal(infrastructure.enclosures.filter((e) => e.victim).length, 2);
  const legit = [...model.nodes.values()].find((node) => node.verdict === "legitimate");
  assert.ok(legit);
  assert.equal(view.nodes.get(legit.id).impact, 0);
});
