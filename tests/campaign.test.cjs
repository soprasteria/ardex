// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/ardex/web/campaign-core.js");

const MARK = { tlp: "TLP:AMBER", pap: "PAP:CLEAR" };
const INCIDENT = "incident--00000000-0000-4000-8000-000000000001";
const DNA = "agents/investigation/dna/synthetic/00000000-0000-4000-8000-000000000002/dna.yaml";
const DETECTION = "agents/detection/detections/synthetic-intake/detection.yaml";

function item(id, kind, time, body = {}, extra = {}) {
  return { id, kind, path: extra.path || id, blob: "b".repeat(40), role: extra.role || "detection", instance_id: null,
    time, time_original: time, time_field: "t", title: extra.title || id, summary: null, status: extra.status || null,
    handling: { ...MARK }, marking_basis: "record-metadata", lifecycle: null, taxonomy: null, refs: extra.refs || [],
    note: null, body };
}

function projection(items = [], extra = {}) {
  return {
    schema_version: "ardex.campaign/1", producer: "ardex-campaign-exporter", environment_kind: "synthetic",
    authority_verified: false, generated_at: "2026-01-02T00:00:00.000Z", status: items.length ? "data" : "empty",
    campaign: { key: "c901-01", branch: "c901-01", ref: "refs/heads/c901-01", modes: ["training"], scopes: [], sessions: [], customers: [],
      commit: { sha: "c".repeat(40), committed_at: "2026-01-01T12:00:00.000Z", subject: "synthetic" }, base_commit: null },
    policy: {}, handling: items.length ? { ...MARK } : null, counts: { projected: {}, withheld: {}, unreadable: {} },
    inventory: { areas: {}, raw_evidence_by_source: {}, work_files_by_area: {} }, withheld: [], unreadable: [],
    items, documents: [], commits: [{ sha: "c".repeat(40), time: "2026-01-01T12:00:00.000Z", subject: "synthetic", author: "s" }],
    ...extra,
  };
}

function fixture() {
  return projection([
    item(INCIDENT, "stix", "2026-01-01T09:00:00.000Z", { type: "incident", id: INCIDENT }),
    item(DNA, "dna", "2026-01-01T09:30:00.000Z", {
      nodes: [{ node_id: "n1-open-intake", semantic_action: "submit" }, { node_id: "h1-install (HYPOTHESIS - unobserved)" }],
      typed_edges: [{ from: "n1-open-intake", to: "h1-install (HYPOTHESIS - unobserved)", type: "precedes", status: "inferred" }],
    }, { role: "investigation" }),
    item(DETECTION, "detection", "2026-01-01T10:30:00.000Z", {
      item_key: "synthetic-intake", mitigates: { stix_refs: [INCIDENT], dna_node_refs: ["h1"] },
    }, { status: "deployed", refs: [INCIDENT] }),
    item("agents/detection/detections/synthetic-intake/transitions/t1.yaml", "transition", "2026-01-01T10:00:00.000Z",
      { item_ref: DETECTION, from_status: "designed", to_status: "developed" }, { refs: [DETECTION] }),
    item("agents/detection/alerts/2026-01-01/a1.yaml", "alert", "2026-01-01T11:00:00.000Z",
      { detection_key: "synthetic-intake", cycle: "1", severity: "high" }),
  ]);
}

test("validates projections and rejects unmarked, unsafe or unsupported input", () => {
  assert.ok(C.validate(fixture()));
  assert.ok(C.validate(projection()));
  const unmarked = fixture();
  delete unmarked.items[0].handling;
  assert.throws(() => C.validate(unmarked), /data-markings-required/);
  const operational = fixture();
  operational.authority_verified = true;
  assert.throws(() => C.validate(operational), /unsupported-context/);
  const duplicate = fixture();
  duplicate.items.push({ ...duplicate.items[0] });
  assert.throws(() => C.validate(duplicate), /duplicate-item/);
  assert.throws(() => C.validate({ ...fixture(), schema_version: "ardex.mission/1" }), /unsupported-schema/);
});

test("index validation pins publication file names", () => {
  const index = { schema_version: "ardex.campaign-index/1", checked_at: "2026-01-01T00:00:00.000Z",
    campaigns: [{ branch: "c901-01", file: "campaign-c901-01.js", status: "data" }] };
  assert.ok(C.validateIndex(index));
  for (const file of ["../selection.js", "campaign-x.json", "https://example.invalid/campaign-a.js"]) {
    assert.throws(() => C.validateIndex({ ...index, campaigns: [{ ...index.campaigns[0], file }] }), /invalid-index/);
  }
});

test("index validation accepts the live interface's waiting and loading states", () => {
  const live = { schema_version: "ardex.campaign-index/1", checked_at: "2026-01-01T00:00:00.000Z", producer: "ardex-ui",
    watch_interval_seconds: 2, campaigns: [], server: { data_repository: { status: "missing", candidates: [] } } };
  assert.ok(C.validateIndex(live));
  const pending = { branch: "c901-01", file: "campaign-c901-01.js", status: "pending", sha256: null };
  assert.ok(C.validateIndex({ ...live, campaigns: [pending] }));
  assert.throws(() => C.validateIndex({ ...live, campaigns: [{ ...pending, status: "unknown" }] }), /invalid-index/);
});

test("builds links, DNA nodes, lifecycle replay and alert matrix", () => {
  const model = C.build(C.validate(fixture()));
  const types = model.links.map((entry) => entry.type);
  assert.ok(types.includes("fired-by") && types.includes("mitigates") && types.includes("precedes"));
  assert.equal(model.dnaNodes.length, 2);
  assert.equal(model.dnaNodes.find((node) => node.title === "h1-install").hypothesis, true);
  assert.deepEqual(model.cycles, ["1"]);
  const detection = model.byId.get(DETECTION);
  assert.equal(C.statusAt(model, detection, Date.parse("2026-01-01T09:59:00Z")), "designed");
  assert.equal(C.statusAt(model, detection, Date.parse("2026-01-01T10:10:00Z")), "developed");
  // The item's own later revision wins over withheld transitions.
  assert.equal(C.statusAt(model, detection, Date.parse("2026-01-01T10:30:00Z")), "deployed");
  assert.equal(C.existsAt(model, detection, Date.parse("2026-01-01T09:00:00Z")), false);
  assert.equal(C.existsAt(model, detection, Date.parse("2026-01-01T10:05:00Z")), true);
  assert.equal(model.start, Date.parse("2026-01-01T09:00:00Z"));
  assert.equal(model.end, Date.parse("2026-01-01T12:00:00Z"));
});

test("filters apply time cursor, markings and search without defaulting", () => {
  const model = C.build(C.validate(fixture()));
  const filters = C.defaultFilters();
  const cut = Date.parse("2026-01-01T10:00:00Z");
  const visible = model.items.filter((value) => C.matches(value, filters, cut)).map((value) => value.kind);
  assert.ok(!visible.includes("alert") && visible.includes("transition"));
  assert.equal(model.items.filter((value) => C.matches(value, { ...filters, tlp: ["TLP:RED"] }, null)).length, 0);
  assert.equal(model.items.filter((value) => C.matches(value, { ...filters, search: "synthetic-intake" }, null)).length >= 1, true);
});

test("diff reports new and changed records between generations", () => {
  const before = C.build(C.validate(fixture()));
  const next = fixture();
  next.items[2].blob = "d".repeat(40);
  next.items.push(item("agents/detection/alerts/2026-01-01/a2.yaml", "alert", "2026-01-01T11:30:00.000Z", { detection_key: "synthetic-intake", cycle: "2" }));
  const change = C.diff(before, C.build(C.validate(next)));
  assert.deepEqual(change.added, ["agents/detection/alerts/2026-01-01/a2.yaml"]);
  assert.deepEqual(change.changed, [DETECTION]);
});

test("markdown is tokenized as inert text", () => {
  const blocks = C.markdown("# Title\n\n<script>alert(1)</script> **bold** `code`\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n- one\n- two\n");
  assert.deepEqual(blocks.map((block) => block.type), ["heading", "paragraph", "table", "list"]);
  assert.equal(blocks[1].text.includes("<script>"), true);
  assert.deepEqual(C.inline(blocks[1].text).map((span) => span.type), ["text", "strong", "text", "code"]);
  assert.deepEqual(blocks[2].rows, [["1", "2"]]);
});

test("formats UTC times and relative ages", () => {
  const ms = Date.parse("2026-01-01T10:00:05Z");
  assert.equal(C.formatUtc(ms), "2026-01-01 10:00:05Z");
  assert.equal(C.relative(ms, ms + 3 * 3600e3 + 5 * 60e3), "3h 5m ago");
  assert.equal(C.formatUtc(NaN), "Unknown time");
});

test("projections missing fields the console reads are rejected, not half-rendered", () => {
  const cases = [
    [(value) => { delete value.counts; }, /invalid-counts/],
    [(value) => { value.counts.withheld = { "scope-mismatch": -1 }; }, /invalid-counts/],
    [(value) => { delete value.inventory.areas; }, /invalid-inventory/],
    [(value) => { value.campaign.modes = "training"; }, /invalid-campaign/],
    [(value) => { delete value.campaign.sessions; }, /invalid-campaign/],
    [(value) => { value.campaign.key = ""; }, /invalid-campaign/],
    [(value) => { value.policy = null; }, /invalid-campaign/],
    [(value) => { value.withheld = [{ path: "a" }]; }, /invalid-campaign/],
    [(value) => { value.commits = [{ sha: "c".repeat(40) }]; }, /invalid-campaign/],
  ];
  for (const [mutate, code] of cases) {
    const value = fixture();
    mutate(value);
    assert.throws(() => C.validate(value), code);
  }
});

test("graph colours come from the shared brand tokens", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const G = require("../src/ardex/web/campaign-graph.js");
  const css = fs.readFileSync(path.join(__dirname, "../src/ardex/web/brand.css"), "utf8");
  const token = (name) => new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(css)[1].toUpperCase();
  const expected = { purple: "--brand-purple", magenta: "--brand-magenta", red: "--brand-red", orange: "--brand-orange",
    ink: "--brand-ink", grey: "--brand-grey-muted", greyDark: "--brand-grey-text", soft1: "--brand-soft-1",
    soft2: "--brand-soft-2", soft3: "--brand-soft-3", soft4: "--brand-soft-4" };
  for (const [key, name] of Object.entries(expected)) assert.equal(G.PALETTE[key].toUpperCase(), token(name), key);
  assert.ok(Object.isFrozen(G.PALETTE));
});

test("column layout fills the width, keeps rows apart and reads in column order", () => {
  const G = require("../src/ardex/web/campaign-graph.js");
  const columns = [{ label: "A" }, { label: "B" }, { label: "C" }];
  const nodes = [];
  for (let i = 0; i < 30; i += 1) nodes.push({ id: `a${i}`, kind: "stix", label: `a${i}`, column: 0 });
  for (let i = 0; i < 4; i += 1) nodes.push({ id: `b${i}`, kind: "dna", label: `b${i}`, column: 1 });
  nodes.push({ id: "c0", kind: "detection", label: "c0", column: 2 });
  const links = [{ source: "a29", target: "b0" }, { source: "b0", target: "c0" }];
  const layout = G.columnLayout(nodes, links, { columnOf: (node) => node.column, columns, width: 1600, height: 600 });
  const at = (id) => layout.positions.get(id);
  assert.equal(layout.columns.length, 3);
  assert.ok(at("a0").x < at("b0").x && at("b0").x < at("c0").x, "columns read left to right");
  assert.ok(layout.columns[2].x + layout.columns[2].width >= 1600 - 40, "the layout spans the stage width");
  // No two elements share a row slot: same sub-column rows are at least the minimum row height apart.
  const points = [...layout.positions.values()];
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      if (Math.abs(points[i].x - points[j].x) < 1) assert.ok(Math.abs(points[i].y - points[j].y) >= 39.9, "rows overlap");
    }
  }
  // The crowded column split into sub-columns because the width allowed it.
  assert.ok(new Set(nodes.filter((node) => node.column === 0).map((node) => at(node.id).x)).size > 1);
  // Barycenter ordering lifts the linked element of the crowded column towards its neighbours.
  assert.ok(Math.abs(at("a29").y - at("b0").y) < 200);
});

test("a narrow stage grows taller instead of shrinking text", () => {
  const G = require("../src/ardex/web/campaign-graph.js");
  const nodes = Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, kind: "stix", label: `n${i}` }));
  const layout = G.columnLayout(nodes, [], { columnOf: () => 0, columns: [{ label: "Only" }], width: 500, height: 300 });
  assert.equal(new Set([...layout.positions.values()].map((point) => point.x)).size, 2); // only as many sub-columns as fit
  assert.ok(layout.height > 300, "content height reports the space actually needed");
  assert.equal(G.fitText("abcdefghijklmnop", 40, 5), "abcdefg…");
});

test("antigen confidence keeps ordinal levels, expires at the review deadline and never upgrades unknown", () => {
  const ANTIGEN = "agents/response/antigens/gate/item.yaml";
  const assessment = (id, level, deadline, asOf) => item(`processed/assessments/${id}.yaml`, "assessment", asOf, {
    subject: { antigen_ref: ANTIGEN }, confidence: { level, scope: "effect if applied", basis: ["one observed instance"],
      freshness: { as_of: asOf, review_deadline: deadline }, not_claimed: ["no percentage"] } }, { role: "risk-evaluation" });
  const model = C.build(C.validate(projection([
    item(ANTIGEN, "kill-chain-antigen", "2026-01-01T09:00:00.000Z", { name: "Gate", status: "developed" }, { role: "response" }),
    assessment("a1", "high", "window end 2026-01-01T10:00:00Z", "2026-01-01T09:30:00.000Z"),
    assessment("a2", "medium", "window end 2026-01-02T00:00:00Z", "2026-01-01T11:00:00.000Z"),
  ])));
  const antigen = model.byId.get(ANTIGEN);
  const at = (cut, reference) => C.antigenConfidence(model, antigen, Date.parse(cut), Date.parse(reference));
  assert.equal(at("2026-01-01T09:10:00Z", "2026-01-01T09:10:00Z").status, "pending");
  assert.equal(at("2026-01-01T09:10:00Z", "2026-01-01T09:10:00Z").level, "unknown");
  assert.deepEqual([at("2026-01-01T09:45:00Z", "2026-01-01T09:45:00Z").level, at("2026-01-01T09:45:00Z", "2026-01-01T09:45:00Z").status], ["high", "current"]);
  // Past the deadline the current level is unknown; the assessed level stays visible as historical.
  const stale = at("2026-01-01T10:30:00Z", "2026-01-01T10:30:00Z");
  assert.deepEqual([stale.level, stale.status, stale.recorded], ["unknown", "stale", "high"]);
  const latest = at("2026-01-01T12:00:00Z", "2026-01-01T12:00:00Z");
  assert.deepEqual([latest.level, latest.history.length], ["medium", 1]);
  const unreadable = C.build(C.validate(projection([model.byId.get(ANTIGEN), { ...assessment("a3", "low", "end of the window", "2026-01-01T09:30:00.000Z") }])));
  assert.equal(C.antigenConfidence(unreadable, unreadable.byId.get(ANTIGEN), NaN, Date.now()).status, "unverifiable");
  assert.equal(C.combinedConfidence(["medium", "high"]), "medium");
  assert.equal(C.combinedConfidence(["medium", "unknown"]), "unknown");
  assert.equal(C.CONFIDENCE_LEVELS.some((level) => /\d|%/.test(level)), false);
});

test("countermeasure chain links proposal, C2 decision, release and execution and keeps recorded gaps", () => {
  const PROPOSAL = "actions/proposals/p1/proposal.yaml";
  const RELEASE = "actions/releases/r1/release.yaml";
  const model = C.build(C.validate(projection([
    item(PROPOSAL, "proposal", "2026-01-01T09:00:00.000Z", { proposal_key: "P-1", title: "Gate intake", approval_status: "submitted",
      requested_authority: "apply-separately-approved-defense" }, { role: "command-and-control" }),
    item("agents/command-and-control/exchange/decision-p1.yaml", "c2-decision", "2026-01-01T09:10:00.000Z",
      { decision: "endorse", proposal_ref: PROPOSAL }, { role: "command-and-control" }),
    item(RELEASE, "release", "2026-01-01T09:20:00.000Z", { decision: "approved", proposal_key: "P-1",
      protected_approval_service_gap: "no protected approval service" }, { role: "command-and-control" }),
    item("actions/executions/e1/execution.yaml", "execution", "2026-01-01T09:30:00.000Z", { outcome: "success", release_ref: RELEASE,
      independent_validation_gap: "no independent validator", protected_executor_gap: "no protected executor" }, { role: "response" }),
    item("actions/proposals/p2/proposal.yaml", "proposal", "2026-01-01T09:40:00.000Z", { proposal_key: "P-2", title: "Other" }, { role: "command-and-control" }),
  ])));
  const [first, second] = C.countermeasures(model, model.items);
  const step = (chain, key) => chain.steps.find((value) => value.key === key);
  assert.equal(step(first, "c2").status, "endorse");
  assert.equal(step(first, "release").status, "approved");
  assert.deepEqual(step(first, "release").gaps, ["no protected approval service"]);
  assert.equal(step(first, "execution").status, "success");
  assert.equal(step(first, "validation").status, "gap recorded");
  // Effect and retained function are never inferred from an approval or a successful execution.
  assert.equal(step(first, "effect").status, "not recorded");
  assert.equal(step(first, "function").status, "not recorded");
  assert.deepEqual(second.steps.filter((value) => value.done).map((value) => value.key), ["proposed"]);
  assert.equal(step(second, "release").status, "not recorded");
});
