// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const core = require("../src/ardex/web/dashboard-core.js");
const graphs = require("../src/ardex/web/dashboard-graph.js");

function snapshot() {
  return {
    schema_version: "ardex.dashboard/1",
    environment_kind: "synthetic",
    classification: "public",
    audience: "public-synthetic",
    authority_verified: false,
    producer: "synthetic-offline-core",
    context: {
      campaign_id: "synthetic-campaign", time_policy_ref: "synthetic-time",
      customer_id: "synthetic-customer", case_id: "synthetic-case", mode: "learning",
      scope_ref: "synthetic-scope", interaction_policy_ref: "synthetic-interaction",
      handling_policy_ref: "synthetic-handling", coordination_context_ref: "synthetic-coordination",
      producer_instance_id: "synthetic-instance", coordination_mode: "standalone",
      reference_timezone: "UTC",
    },
    handling: { tlp: "TLP:CLEAR", pap: "PAP:CLEAR" },
    generated_at: "2026-12-05T00:01:00Z",
    source_valid_until: "2026-12-05T00:11:00Z",
    watermark: "a".repeat(64),
    records: [{
      record_id: "synthetic-evidence", object_id: "synthetic-evidence-object", revision: 1,
      record_type: "evidence-manifest", producer: "synthetic-evidence-service",
      created_at: "2026-12-05T00:00:00Z", valid_until: "2026-12-05T00:11:00Z",
      digest: "b".repeat(64), source_refs: ["synthetic-source"],
      evidence_refs: [], derived_from: [], restrictions: ["Synthetic only."],
    }, {
      record_id: "synthetic-finding", object_id: "synthetic-finding-object", revision: 1,
      record_type: "finding", producer: "synthetic-investigation",
      created_at: "2026-12-05T00:00:00Z", valid_until: "2026-12-05T00:11:00Z",
      digest: "c".repeat(64), source_refs: ["synthetic-source"],
      evidence_refs: ["synthetic-evidence"], derived_from: ["synthetic-evidence"],
      restrictions: ["Synthetic only."],
    }],
    events: [{
      claim_id: "synthetic-claim", record_id: "synthetic-finding",
      statement: "Synthetic access reported.", status: "reported", outcome: "unknown",
      confidence: "unknown", confidence_basis: "Fabricated input.",
      alternatives: ["Legitimate administration."], coverage_limits: "Fixture only.",
      supporting_refs: ["synthetic-evidence"], contradicting_refs: [],
      time: { original: "2026-12-05T00:00:00", source_zone: null, status: "ambiguous",
        reason: "Missing source zone.", utc: null },
    }],
  };
}

function file(value = snapshot()) {
  const bytes = Buffer.from(JSON.stringify(value));
  return { name: core.FILE_NAME, size: bytes.length, arrayBuffer: async () => bytes };
}

function folder(getFile) {
  return {
    kind: "directory", name: "synthetic-projections",
    queryPermission: async (options) => {
      assert.deepEqual(options, { mode: "read" });
      return "granted";
    },
    getFileHandle: async (name, options) => {
      assert.equal(name, core.FILE_NAME);
      assert.deepEqual(options, { create: false });
      return { getFile };
    },
  };
}

function reader() {
  const timers = new Map();
  let next = 0;
  const instance = new core.Reader(() => {}, {
    now: () => Date.parse("2026-12-05T00:01:10Z"),
    schedule: (callback, delay) => { timers.set(++next, { callback, delay }); return next; },
    unschedule: (id) => timers.delete(id),
  });
  return { instance, timers };
}

test("bounded snapshots retain unresolved times and untrusted text", async () => {
  const data = snapshot();
  data.events[0].statement = '<img src="https://invalid.example" onerror="alert(1)">';
  assert.equal((await core.readSnapshot(file(data))).events[0].statement, data.events[0].statement);
  assert.equal(data.events[0].time.utc, null);
  data.events[0].time.original = "";
  data.events[0].time.status = "unsupported";
  assert.equal((await core.readSnapshot(file(data))).events[0].time.original, "");
});

test("reject malformed, oversize, wrong-name and non-UTF8 files before rendering", async () => {
  await assert.rejects(core.readSnapshot({ ...file(), size: core.MAX_BYTES + 1,
    arrayBuffer: () => assert.fail("oversize file was read") }), /snapshot-size-limit/);
  await assert.rejects(core.readSnapshot({ ...file(), name: "other.json" }), /unexpected-filename/);
  await assert.rejects(core.readSnapshot({ ...file(), size: 1,
    arrayBuffer: async () => Buffer.from("{") }), /invalid-json/);
  await assert.rejects(core.readSnapshot({ ...file(), size: 1,
    arrayBuffer: async () => Buffer.from([255]) }), /invalid-json/);
  await assert.rejects(core.readSnapshot({ ...file(), size: 1 }), /snapshot-size-limit/);
});

test("reject unsupported contexts, markings, references, fields and claimed authority", () => {
  for (const modify of [
    (data) => { data.context.mode = "training"; },
    (data) => { data.context.customer_id = "actual-customer"; },
    (data) => { data.context.coordination_mode = "collaborative"; },
    (data) => { data.classification = "confidential"; },
    (data) => { data.handling.tlp = "TLP:RED"; },
    (data) => { data.authority_verified = true; },
    (data) => { data.records[1].evidence_refs = ["synthetic-missing"]; },
    (data) => { data.events[0].record_id = "synthetic-evidence"; },
    (data) => { data.events[0].supporting_refs = ["synthetic-missing"]; },
    (data) => { data.events[0].time.utc = "2026-12-05T00:00:00Z"; },
    (data) => { data.events.push(data.events[0]); },
    (data) => { data.records.push(data.records[0]); },
    (data) => { data.generated_at = "2026-02-30T00:00:00Z"; },
    (data) => { data.source_valid_until = "2027-12-05T00:11:00Z"; },
    (data) => { data.shell = "not allowed"; },
  ]) {
    const data = snapshot();
    modify(data);
    assert.throws(() => core.validateSnapshot(data));
  }
});

test("interval settings reject invalid values explicitly", () => {
  for (const value of ["", " ", 0, -1, 301, "oops", "1.5", Infinity]) {
    assert.throws(() => core.intervalValue(value), /invalid-poll-interval/);
  }
  assert.equal(core.intervalValue("5"), 5);
  assert.equal(core.intervalValue(300), 300);
});

test("successful polling never renews source validity or export age", () => {
  const data = snapshot();
  assert.equal(core.freshness(data, Date.parse(data.generated_at)), "within-synthetic-window");
  assert.equal(core.freshness(data, Date.parse("2026-12-05T00:02:00Z")), "export-stale");
  assert.equal(core.freshness(data, Date.parse(data.source_valid_until)), "source-expired");
  data.generated_at = "2026-12-05T00:12:00Z";
  assert.equal(core.freshness(data, Date.parse(data.generated_at)), "source-expired");
  assert.equal(core.freshness(data, Date.parse("2026-12-05T00:00:00Z")), "clock-mismatch");
});

test("polls only declared file with read permission; scope change clears the previous view", async () => {
  const { instance, timers } = reader();
  let data = snapshot();
  await instance.useFolder(folder(async () => file(data)));
  assert.equal(instance.snapshot.events.length, 1);
  assert.equal(timers.size, 1);
  assert.equal([...timers.values()][0].delay, 5000);
  data = snapshot();
  data.context.customer_id = "synthetic-another";
  await instance.refresh();
  assert.equal(instance.error, "context-changed");
  assert.equal(instance.snapshot, null);
  data = snapshot();
  await instance.refresh();
  assert.ok(instance.snapshot);
  instance.clear();
  assert.equal(timers.size, 0);
  assert.equal(instance.pinnedContext, null);
});

test("missing file and revoked permission clear prior data; no silent fallback", async () => {
  const { instance } = reader();
  let deny = false;
  const handle = folder(async () => {
    if (deny) throw new Error("synthetic-sensitive-path");
    return file();
  });
  await instance.useFolder(handle);
  deny = true;
  await instance.refresh();
  assert.equal(instance.error, "snapshot-unreadable");
  assert.equal(instance.snapshot, null);
  handle.queryPermission = async () => "denied";
  await instance.refresh();
  assert.equal(instance.error, "folder-permission-denied");
  assert.equal(instance.snapshot, null);
});

test("unchanged polls retain the rendered generation while updating read health", async () => {
  const { instance } = reader();
  await instance.useFolder(folder(async () => file()));
  const rendered = instance.snapshot;
  const firstRead = instance.lastRead;
  instance.now = () => firstRead + 5000;
  await instance.refresh();
  assert.equal(instance.snapshot, rendered);
  assert.equal(instance.lastRead, firstRead + 5000);
});

test("adversary-named folder is rejected without reading permissions or entries", async () => {
  const { instance } = reader();
  await instance.useFolder({
    kind: "directory", name: "ARTEX. ",
    queryPermission: () => assert.fail("forbidden folder inspected"),
    getFileHandle: () => assert.fail("forbidden folder inspected"),
  });
  assert.equal(instance.error, "folder-denied");
});

test("out-of-order or conflicting generations cannot replace pinned history", async () => {
  const { instance } = reader();
  let data = snapshot();
  await instance.useFolder(folder(async () => file(data)));
  data = snapshot();
  data.generated_at = "2026-12-05T00:00:59Z";
  await instance.refresh();
  assert.equal(instance.error, "older-generation");
  data = snapshot();
  data.events[0].statement = "Changed under the same timestamp.";
  await instance.refresh();
  assert.equal(instance.error, "conflicting-generation");
  data.generated_at = "2026-12-05T00:01:01Z";
  await instance.refresh();
  assert.equal(instance.snapshot.events[0].statement, data.events[0].statement);
});

test("reads never overlap and a cleared selection cannot be resurrected", async () => {
  const { instance } = reader();
  let release;
  let calls = 0;
  const pending = instance.useFolder(folder(() => {
    calls += 1;
    return new Promise((resolve) => { release = resolve; });
  }));
  await new Promise((resolve) => setImmediate(resolve));
  await instance.refresh();
  assert.equal(calls, 1);
  instance.clear();
  release(file());
  await pending;
  assert.equal(instance.snapshot, null);
  assert.equal(instance.mode, null);
});

test("source switches during a pending read discard old context and serialize new read", async () => {
  const { instance } = reader();
  let release;
  const pending = instance.useFolder(folder(() => new Promise((resolve) => { release = resolve; })));
  await new Promise((resolve) => setImmediate(resolve));
  const other = snapshot();
  other.context.customer_id = "synthetic-new-customer";
  await instance.useFile(file(other));
  assert.equal(instance.snapshot, null);
  release(file());
  await pending;
  assert.equal(instance.snapshot.context.customer_id, "synthetic-new-customer");
  assert.equal(instance.mode, "manual");
});

test("format switches serialize pending reads and discard the previous schema and scope", async () => {
  const { instance } = reader();
  let release;
  const pending = instance.useFolder(folder(() => new Promise((resolve) => { release = resolve; })));
  await new Promise((resolve) => setImmediate(resolve));
  let reads = 0;
  instance.setFormat({
    filename: "alternate.json",
    readSnapshot: async (selected) => {
      reads += 1;
      return core.readSnapshot(selected, "alternate.json");
    },
    contextKey: (context) => `alternate:${context.customer_id}`,
    verifyNext: () => assert.fail("old generation must not carry over"),
  });
  const other = snapshot();
  other.context.customer_id = "synthetic-new-customer";
  await instance.useFile({ ...file(other), name: "alternate.json" });
  assert.equal(reads, 0, "the new format must wait for the existing read to finish");
  release(file());
  await pending;
  assert.equal(reads, 1);
  assert.equal(instance.snapshot.context.customer_id, other.context.customer_id);
  assert.equal(instance.pinnedContext, `alternate:${other.context.customer_id}`);
  instance.setFormat();
  assert.equal(instance.snapshot, null);
  assert.equal(instance.filename, core.FILE_NAME);
  await instance.useFile(file());
  assert.equal(instance.snapshot.context.customer_id, "synthetic-customer");
  assert.equal(instance.pinnedContext, core.contextKey(snapshot().context));
});

test("pause/suspension stops reads; resume rechecks data and manual files never poll", async () => {
  const { instance, timers } = reader();
  let calls = 0;
  await instance.useFolder(folder(async () => { calls += 1; return file(); }));
  await instance.setPaused(true);
  await instance.refresh();
  assert.equal(calls, 1);
  assert.equal(timers.size, 0);
  await instance.setPaused(false);
  assert.equal(calls, 2);
  await instance.setVisible(false);
  await instance.refresh();
  assert.equal(calls, 2);
  await instance.setVisible(true);
  assert.equal(calls, 3);
  await instance.useFile(file());
  assert.equal(instance.mode, "manual");
  assert.equal(timers.size, 0);
});

test("a timed-out read cannot overlap retries or restore a late success", async () => {
  const { instance, timers } = reader();
  let release;
  const pending = instance.useFolder(folder(() => new Promise((resolve) => { release = resolve; })));
  await new Promise((resolve) => setImmediate(resolve));
  [...timers.values()].find((timer) => timer.delay === 10000).callback();
  assert.equal(instance.error, "read-timeout");
  await instance.refresh();
  assert.equal(instance.busy, true);
  release(file());
  await pending;
  assert.equal(instance.snapshot, null);
  assert.equal(instance.busy, false);
});

function timedSnapshot() {
  const data = snapshot();
  data.schema_version = "ardex.dashboard/2";
  data.records.forEach((record) => { record.created_at = "2026-12-05T00:01:00Z"; });
  const event = data.events[0];
  event.access = { principal_id: "synthetic-principal", resource_id: "synthetic-resource" };
  event.time = { original: "2026-12-05T00:00:00Z", source_zone: "UTC",
    status: "resolved", reason: "Explicit UTC.", utc: "2026-12-05T00:00:00Z" };
  const later = structuredClone(event);
  later.claim_id = "synthetic-later";
  later.access.resource_id = "synthetic-later-resource";
  later.time.original = later.time.utc = "2026-12-05T00:00:10Z";
  const unplaced = structuredClone(event);
  unplaced.claim_id = "synthetic-unplaced";
  unplaced.access.resource_id = "synthetic-unplaced-resource";
  unplaced.time = { original: null, source_zone: null, status: "missing",
    reason: "No time supplied.", utc: null };
  data.events.push(later, unplaced);
  return core.validateSnapshot(data);
}

test("v2 structured endpoints are strict; legacy snapshots never parse entities from prose", () => {
  assert.equal(core.validateSnapshot(timedSnapshot()).events[0].access.principal_id, "synthetic-principal");
  for (const access of [{}, { principal_id: "real-person", resource_id: "synthetic-resource" },
    { principal_id: "synthetic-principal", resource_id: "synthetic-resource", command: "no" }]) {
    const data = timedSnapshot();
    data.events[0].access = access;
    assert.throws(() => core.validateSnapshot(data), /invalid-snapshot/);
  }
  const legacy = snapshot();
  legacy.events[0].statement = "synthetic-user -> synthetic-service";
  const frame = graphs.frame(legacy, Date.parse(legacy.generated_at));
  assert.equal(graphs.graph(frame, "infrastructure").nodes.length, 0);
});

test("all graph views and agent outputs use one cursor without placing unresolved events", () => {
  const data = timedSnapshot();
  const points = graphs.points(data);
  assert.deepEqual(points, ["2026-12-05T00:00:00Z", "2026-12-05T00:00:10Z",
    "2026-12-05T00:01:00Z"].map(Date.parse));
  const early = graphs.frame(data, points[0]);
  assert.equal(early.events.length, 1);
  assert.equal(early.unplaced.length, 1);
  assert.ok(early.agents.every((agent) => agent.latest === null));
  assert.equal(early.records.length, 2, "supporting records are available only as later-recorded provenance");
  for (const view of ["relationship", "attack", "infrastructure"]) {
    const diagram = graphs.graph(early, view);
    assert.ok(diagram.nodes.length > 0);
    assert.ok(diagram.edges.length > 0);
    assert.ok(!JSON.stringify(diagram).includes("synthetic-later"));
    assert.ok(!JSON.stringify(diagram).includes("synthetic-unplaced"));
    assert.ok(diagram.edges.every((edge) => !edge.label.includes("causes")));
  }
  const latest = graphs.frame(data, points.at(-1));
  assert.equal(latest.events.length, 2);
  assert.equal(latest.agents.filter((agent) => agent.latest).length, 1);
  assert.equal(latest.agents.find((agent) => agent.latest).id, "investigation");
  const atCreation = graphs.frame(data, points.at(-2));
  assert.ok(atCreation.agents.every((agent) => agent.latest === null));
});

test("infrastructure aggregates only explicit access bindings visible at the cursor", () => {
  const data = timedSnapshot();
  data.events[1].access = { ...data.events[0].access };
  const early = graphs.graph(graphs.frame(data, graphs.points(data)[0]), "infrastructure");
  const later = graphs.graph(graphs.frame(data, graphs.points(data).at(-1)), "infrastructure");
  assert.equal(early.edges[0].label, "unknown / 1 reported");
  assert.equal(later.edges[0].label, "unknown / 2 reported");
  assert.equal(later.edges[0].data.events.length, 2);
});

test("bounded graph pages report omitted elements and keep displayed links joined", () => {
  const data = timedSnapshot();
  data.events = Array.from({ length: 100 }, (_, i) => ({
    ...data.events[0], claim_id: `synthetic-event-${i}`,
    access: { principal_id: `synthetic-principal-${i}`, resource_id: `synthetic-resource-${i}` },
  }));
  const current = graphs.frame(data, graphs.points(data).at(-1));
  const first = graphs.graph(current, "attack");
  const last = graphs.graph(current, "attack", 9999);
  assert.equal(first.nodes.length, graphs.PAGE_SIZE);
  assert.equal(first.totalNodes, 300);
  assert.equal(last.page, last.pages - 1);
  const ids = new Set(first.nodes.map((node) => node.id));
  assert.ok(first.edges.every((edge) => ids.has(edge.from) && ids.has(edge.to)));
  assert.ok(first.edges.length < first.totalEdges);
});

function timelineHarness() {
  const timers = new Map();
  let next = 0;
  const timeline = new graphs.Timeline(() => {}, {
    schedule: (callback, delay) => { timers.set(++next, { callback, delay }); return next; },
    unschedule: (id) => timers.delete(id),
  });
  const tick = () => {
    assert.equal(timers.size, 1);
    const [id, timer] = timers.entries().next().value;
    timers.delete(id);
    timer.callback();
  };
  timeline.update(timedSnapshot());
  return { timeline, timers, tick };
}

function markedSnapshot() {
  const data = timedSnapshot();
  data.schema_version = "ardex.dashboard/3";
  data.records[0].handling = { tlp: "TLP:GREEN", pap: "PAP:CLEAR" };
  data.records[1].handling = { tlp: "TLP:RED", pap: "PAP:WHITE" };
  data.records.push({
    ...structuredClone(data.records[1]), record_id: "synthetic-second-finding",
    object_id: "synthetic-second-object", handling: { tlp: "TLP:GREEN", pap: "PAP:AMBER" },
  });
  data.events[1].record_id = "synthetic-second-finding";
  data.handling = core.labelSummary(data.records.map((record) => record.handling));
  return core.validateSnapshot(data);
}

test("per-record markings are required, profile-specific and never guessed or overridden by claims", () => {
  const data = markedSnapshot();
  assert.equal(core.dataView(data).events[0].handling.pap, "PAP:WHITE");
  for (const change of [
    (value) => { delete value.records[0].handling; },
    (value) => { value.records[0].handling = null; },
    (value) => { value.records[0].handling.tlp = "TLP:WHITE"; },
    (value) => { value.records[0].handling.pap = "PAP:AMBER+STRICT"; },
    (value) => { value.records[0].handling.pap = "unknown"; },
    (value) => { value.events[0].handling = { tlp: "TLP:CLEAR", pap: "PAP:CLEAR" }; },
    (value) => { value.handling.tlp = "TLP:CLEAR"; },
    (value) => { value.classification = "confidential"; },
    (value) => { value.authority_verified = true; },
  ]) {
    const invalid = structuredClone(data);
    change(invalid);
    assert.throws(() => core.validateSnapshot(invalid));
  }
  assert.deepEqual(core.dataView(snapshot()).records[0].handling, snapshot().handling);
});

test("TLP and PAP filters intersect on each item without restoring hidden provenance, links or unplaced claims", () => {
  const data = markedSnapshot();
  const before = structuredClone(data);
  const at = graphs.points(data).at(-1);
  const filters = { tlp: "TLP:GREEN", pap: "PAP:AMBER" };
  const current = graphs.frame(data, at, filters);
  assert.deepEqual(current.records.map((record) => record.record_id), ["synthetic-second-finding"]);
  assert.deepEqual(current.events.map((event) => event.claim_id), ["synthetic-later"]);
  assert.equal(current.unplaced.length, 0);
  assert.equal(current.agents.find((agent) => agent.latest).latest.record_id, "synthetic-second-finding");
  for (const view of ["relationship", "attack", "infrastructure"]) {
    const diagram = graphs.graph(current, view);
    const ids = new Set(diagram.nodes.map((node) => node.id));
    assert.ok(!ids.has("record:synthetic-evidence"));
    assert.ok(diagram.edges.every((edge) => ids.has(edge.from) && ids.has(edge.to)));
    assert.equal(diagram.totalEdges, diagram.edges.length);
    assert.ok(diagram.nodes.every((node) => node.markings.every((marking) => core.matchesHandling(marking, filters))));
  }
  const empty = graphs.frame(data, at, { tlp: "TLP:RED", pap: "PAP:AMBER" });
  assert.equal(empty.events.length + empty.records.length + empty.unplaced.length, 0);
  const white = graphs.frame(data, at, { pap: "PAP:WHITE" });
  assert.equal(white.unplaced.length, 1);
  assert.ok(white.records.every((record) => record.handling.pap === "PAP:WHITE"));
  assert.deepEqual(data, before);
});

test("filters preserve paused chronology, generation and selection criteria across new snapshots", () => {
  const { timeline } = timelineHarness();
  timeline.live();
  timeline.update(markedSnapshot());
  timeline.seek(0);
  const { snapshot: pinned, points } = timeline;
  timeline.setFilters({ tlp: "TLP:GREEN", pap: "PAP:AMBER" });
  assert.equal(timeline.mode, "paused");
  assert.equal(timeline.index, 0);
  assert.deepEqual(timeline.points, points);
  assert.equal(timeline.current().events.length, 0, "the matching later event must not move back in time");
  const next = markedSnapshot();
  timeline.update(next);
  assert.equal(timeline.snapshot, pinned);
  timeline.live();
  assert.equal(timeline.snapshot, next);
  assert.equal(timeline.current().events.length, 1);
  assert.throws(() => timeline.setFilters({ tlp: "TLP:WHITE", pap: "" }), /invalid-handling-filter/);
  assert.equal(timeline.filters.pap, "PAP:AMBER");
  timeline.setFilters({ tlp: "", pap: "" });
  assert.equal(timeline.current().events.length, 2);
  timeline.update(null);
  assert.equal(timeline.current(), null);
});

test("changed markings on a retained record cannot silently replace a pinned generation", async () => {
  const { instance } = reader();
  let data = markedSnapshot();
  await instance.useFolder(folder(async () => file(data)));
  data = structuredClone(data);
  data.generated_at = "2026-12-05T00:01:02Z";
  data.records[0].handling.tlp = "TLP:RED";
  data.handling = core.labelSummary(data.records.map((record) => record.handling));
  await instance.refresh();
  assert.equal(instance.error, "conflicting-generation");
  assert.equal(instance.snapshot, null);
});

test("pause and scrub pin the whole snapshot; play jumps to latest instead of replaying", () => {
  const { timeline } = timelineHarness();
  const pinned = timeline.snapshot;
  timeline.seek(0);
  const next = timedSnapshot();
  next.events[0].statement = "A new corrected synthetic claim.";
  timeline.update(next);
  assert.equal(timeline.snapshot, pinned);
  assert.equal(timeline.current().events[0].statement, pinned.events[0].statement);
  assert.equal(timeline.index, 0);
  timeline.live();
  assert.equal(timeline.snapshot, next);
  assert.equal(timeline.index, timeline.points.length - 1);
  assert.equal(timeline.current().events[0].statement, next.events[0].statement);
});

test("replay advances one step per configurable interval then stops; pause cancels late ticks", () => {
  const { timeline, timers, tick } = timelineHarness();
  timeline.seek(0);
  timeline.replay();
  assert.equal([...timers.values()][0].delay, 1000);
  assert.equal(timeline.index, 0);
  tick();
  assert.equal(timeline.index, 1);
  timeline.setSpeed("2.5");
  assert.equal(timers.size, 1);
  assert.equal([...timers.values()][0].delay, 2500);
  tick();
  assert.equal(timeline.index, 2);
  assert.equal(timeline.mode, "paused");
  assert.equal(timers.size, 0);
  timeline.seek(0);
  timeline.replay();
  const late = [...timers.values()][0].callback;
  timeline.pause();
  late();
  assert.equal(timeline.index, 0);
  assert.equal(timers.size, 0);
  for (const speed of ["", 0, -1, 61, "oops", Infinity]) {
    assert.throws(() => timeline.setSpeed(speed), /invalid-replay-speed/);
  }
  assert.equal(timeline.seconds, 2.5);
});

test("replay keeps its original end when new data arrives; errors clear every pinned frame", () => {
  const { timeline, timers, tick } = timelineHarness();
  timeline.seek(0);
  timeline.replay();
  const original = timeline.snapshot;
  const next = timedSnapshot();
  next.events[1].time.original = next.events[1].time.utc = "2026-12-05T00:02:00Z";
  timeline.update(next);
  assert.equal(timeline.snapshot, original);
  tick();
  tick();
  assert.equal(timeline.mode, "paused");
  timeline.live();
  assert.equal(timeline.points.at(-1), Date.parse("2026-12-05T00:02:00Z"));
  timeline.seek(0);
  timeline.replay();
  timeline.update(null);
  assert.equal(timeline.current(), null);
  assert.equal(timeline.latest, null);
  assert.equal(timers.size, 0);
});
