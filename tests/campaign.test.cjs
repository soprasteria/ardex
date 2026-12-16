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
