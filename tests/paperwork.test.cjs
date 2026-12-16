// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const core = require("../src/ardex/web/dashboard-core.js");
const paperwork = require("../src/ardex/web/paperwork-core.js");
const graphs = require("../src/ardex/web/dashboard-graph.js");
const publication = require("../src/ardex/web/paperwork-source.js");

function snapshot() {
  return {
    schema_version: "ardex.paperwork/1", project: "ardex", profile: "paperwork",
    mode: "example", classification: "public-synthetic", audience: "ardex-operator",
    authority_verified: false, prompt_delivery: "not-dispatched",
    handling: { tlp: "TLP:CLEAR", pap: "PAP:CLEAR" },
    context: { campaign_id: "example-campaign", session_id: "example-session", run_id: "example-run",
      profile_revision: "example/1", project_revision: "example", reference_timezone: "UTC", instance_id: "example-instance" },
    state: { status: "preparing", phase: "Written briefing", turn: 0 },
    events: [{ id: "initialized", sequence: 1, kind: "activity", at: "2026-12-05T00:00:00Z",
      accepted_at: "2026-12-05T00:00:01Z", turn: 0, summary: "Example only", evidence: [],
      reply_to: null, corrects: null }],
    updated_at: "2026-12-05T00:00:00Z", pending_prompts: [],
    generated_at: "2026-12-05T00:00:02Z", heartbeat_at: "2026-12-05T00:00:02Z",
    last_progress_at: "2026-12-05T00:00:01Z", generation: 1, source_stale_seconds: 30,
    heartbeat_stale_seconds: 10, watermark: "a".repeat(64),
    publication: { state: "available", reason: null, attempts: 1, payload_bytes: 2000,
      max_attempts: 1200, max_payload_bytes: 134217728, deadline_at: "2026-12-05T01:30:01Z" },
  };
}

function file(data) {
  const buffer = Buffer.from(JSON.stringify(data));
  return { name: paperwork.FILE_NAME, size: buffer.length, arrayBuffer: async () => buffer };
}

function markedSnapshot() {
  const data = snapshot();
  data.schema_version = "ardex.paperwork/2";
  const original = data.events[0];
  original.handling = { tlp: "TLP:CLEAR", pap: "PAP:CLEAR" };
  data.events.push(
    { ...original, id: "green-note", sequence: 2, kind: "observation", summary: "Synthetic green note",
      at: "2026-12-05T00:00:02Z", accepted_at: "2026-12-05T00:00:03Z",
      handling: { tlp: "TLP:GREEN", pap: "PAP:WHITE" } },
    { ...original, id: "red-prompt", sequence: 3, kind: "prompt",
      at: "2026-12-05T00:00:03Z", accepted_at: "2026-12-05T00:00:04Z",
      handling: { tlp: "TLP:RED", pap: "PAP:AMBER" } },
    { ...original, id: "red-correction", sequence: 4, kind: "correction", corrects: "red-prompt",
      at: "2026-12-05T00:00:03Z", accepted_at: "2026-12-05T00:00:05Z",
      handling: { tlp: "TLP:RED", pap: "PAP:RED" } },
  );
  data.pending_prompts = ["red-prompt"];
  data.updated_at = "2026-12-05T00:00:03Z";
  data.last_progress_at = "2026-12-05T00:00:05Z";
  data.generated_at = data.heartbeat_at = "2026-12-05T00:00:06Z";
  data.handling = core.labelSummary(data.events.map((event) => event.handling));
  return paperwork.validate(data);
}

test("native data markings filter written history without restoring hidden correction targets", () => {
  const data = markedSnapshot();
  const before = structuredClone(data);
  const filters = { tlp: "TLP:RED", pap: "PAP:RED" };
  const current = graphs.frame(data, graphs.points(data).at(-1), filters);
  assert.deepEqual(current.written.map((event) => event.id), ["red-correction"]);
  const diagram = graphs.graph(current, "relationship");
  assert.equal(diagram.nodes.length, 1);
  assert.equal(diagram.edges.length, 0);
  assert.equal(diagram.totalEdges, 0);
  const green = core.dataView(data, { tlp: "TLP:GREEN", pap: "PAP:WHITE" });
  assert.equal(green.events.length, 1);
  assert.ok(paperwork.eventEntries(green.events[0], data).some(
    ([name, value]) => name === "Data PAP" && value === "PAP:WHITE"));
  assert.equal(core.dataView(data, { tlp: "TLP:GREEN", pap: "PAP:RED" }).events.length, 0);
  assert.deepEqual(data, before);
});

test("native legacy upgrades preserve explicit inherited markings and reject retained-event relabeling", () => {
  const previous = snapshot();
  const next = markedSnapshot();
  next.generation = next.publication.attempts = 2;
  paperwork.verifyNext(paperwork.validate(next), previous);
  const changed = structuredClone(next);
  changed.events[0].handling.tlp = "TLP:RED";
  assert.throws(() => paperwork.verifyNext(paperwork.validate(changed), previous), /conflicting-generation/);
  for (const modify of [
    (data) => { delete data.events[1].handling; },
    (data) => { data.events[1].handling = null; },
    (data) => { data.events[1].handling.tlp = "TLP:WHITE"; },
    (data) => { data.events[1].handling.pap = "PAP:AMBER+STRICT"; },
    (data) => { data.handling.pap = "PAP:CLEAR"; },
    (data) => { data.events[1].content = "private"; },
    (data) => { data.classification = "confidential"; },
  ]) {
    const invalid = structuredClone(next);
    modify(invalid);
    assert.throws(() => paperwork.validate(invalid));
  }
});

test("native paperwork preserves source time and rejects private or malformed display fields", async () => {
  const data = snapshot();
  assert.equal((await paperwork.options().readSnapshot(file(data))).state.turn, 0);
  for (const change of [
    (d) => { d.events[0].content = "private body"; },
    (d) => { d.authority_verified = true; },
    (d) => { d.prompt_delivery = "delivered"; },
    (d) => { d.handling.tlp = "TLP:RED"; },
    (d) => { d.generation = true; },
    (d) => { d.events[0].at = "2026-02-30T00:00:00Z"; },
    (d) => { d.events[0].at = "2026-12-05T00:00:00"; },
    (d) => { d.events[0].sequence = 2; },
    (d) => { d.events[0].turn = 1; },
    (d) => { d.events[0].corrects = "missing"; },
    (d) => { d.pending_prompts = ["missing"]; },
    (d) => { d.publication.state = "exhausted"; },
  ]) {
    const invalid = structuredClone(data);
    change(invalid);
    assert.throws(() => paperwork.validate(invalid));
  }
});

test("publisher freshness cannot renew source records, closure or budget expiry", () => {
  const data = snapshot();
  const at = Date.parse("2026-12-05T00:00:40Z");
  assert.equal(paperwork.freshness(data, at), "PUBLISHER STALE");
  data.generated_at = data.heartbeat_at = "2026-12-05T00:00:40Z";
  assert.equal(paperwork.freshness(data, at), "SOURCE STALE");
  data.state.status = "completed";
  assert.equal(paperwork.freshness(data, at), "SESSION CLOSED");
  assert.equal(paperwork.freshness(data, Date.parse(data.publication.deadline_at)), "PUBLICATION EXHAUSTED");
});

test("folder reader rejects changed bindings, decreasing generations and rewritten events", async () => {
  let data = snapshot();
  const reader = new core.Reader(() => {}, {
    ...paperwork.options(), schedule: () => 1, unschedule: () => {},
  });
  const handle = {
    kind: "directory", name: "ardex-projections", queryPermission: async () => "granted",
    getFileHandle: async (name, options) => {
      assert.equal(name, paperwork.FILE_NAME);
      assert.deepEqual(options, { create: false });
      return { getFile: async () => file(data) };
    },
  };
  await reader.useFolder(handle);
  assert.equal(reader.snapshot.generation, 1);
  data = structuredClone(data);
  data.generation = data.publication.attempts = 2;
  data.generated_at = data.heartbeat_at = "2026-12-05T00:00:03Z";
  await reader.refresh();
  assert.equal(reader.snapshot.generation, 2);
  data.generation = data.publication.attempts = 1;
  data.generated_at = data.heartbeat_at = "2026-12-05T00:00:04Z";
  await reader.refresh();
  assert.equal(reader.error, "older-generation");
  assert.equal(reader.snapshot, null);
  data.generation = data.publication.attempts = 3;
  data.events[0].summary = "rewritten";
  await reader.refresh();
  assert.equal(reader.error, "conflicting-generation");
  data = snapshot();
  data.context.session_id = "other-session";
  await reader.refresh();
  assert.equal(reader.error, "context-changed");
  await reader.useFolder({ ...handle, name: "supervisor", queryPermission: () => assert.fail("forbidden read") });
  assert.equal(reader.error, "folder-denied");
});

test("primary graphs use acceptance history, preserve corrections and never infer attacks or agent outputs", () => {
  const data = snapshot();
  const event = data.events[0];
  event.summary = "Operator note: synthetic-user -> synthetic-service; no structured telemetry.";
  data.events.push(
    { ...event, id: "prompt", sequence: 2, kind: "prompt", at: "2026-12-05T00:00:01Z",
      accepted_at: "2026-12-05T00:00:03Z" },
    { ...event, id: "response", sequence: 3, kind: "response", reply_to: "prompt",
      at: "2026-12-05T00:00:02Z", accepted_at: "2026-12-05T00:00:04Z" },
    { ...event, id: "turn", sequence: 4, kind: "turn", turn: 1,
      at: "2026-12-05T00:00:03Z", accepted_at: "2026-12-05T00:00:05Z" },
    { ...event, id: "correction", sequence: 5, kind: "correction", corrects: "prompt", turn: 1,
      at: "2026-12-05T00:00:01Z", accepted_at: "2026-12-05T00:00:06Z" },
  );
  data.state.turn = 1;
  data.updated_at = "2026-12-05T00:00:03Z";
  data.last_progress_at = "2026-12-05T00:00:06Z";
  data.generated_at = data.heartbeat_at = "2026-12-05T00:00:07Z";
  paperwork.validate(data);
  const points = graphs.points(data);
  assert.equal(points[0], Date.parse(event.accepted_at));
  assert.equal(points.at(-1), Date.parse(data.last_progress_at));
  const early = graphs.frame(data, points[1]);
  assert.deepEqual(early.written.map((item) => item.id), ["initialized", "prompt"]);
  assert.equal(graphs.graph(early, "relationship").edges.length, 0);
  const latest = graphs.frame(data, points.at(-1));
  const graph = graphs.graph(latest, "relationship");
  assert.equal(graph.nodes.length, 5);
  assert.deepEqual(graph.edges.map((edge) => edge.label), ["reply to", "corrects"]);
  assert.ok(graph.edges.every((edge) => edge.to === "paperwork:prompt"));
  assert.ok(latest.agents.every((agent) => agent.latest === null));
  for (const view of ["attack", "infrastructure"]) {
    assert.equal(graphs.graph(latest, view).nodes.length, 0);
    assert.equal(graphs.graph(latest, view).edges.length, 0);
  }
  const timeline = new graphs.Timeline(() => {});
  timeline.update(data);
  timeline.seek(1);
  const newer = structuredClone(data);
  newer.generation += 1;
  newer.publication.attempts = newer.generation;
  newer.generated_at = newer.heartbeat_at = "2026-12-05T00:00:08Z";
  paperwork.validate(newer);
  timeline.update(newer);
  assert.equal(timeline.snapshot, data);
  assert.deepEqual(timeline.current().written.map((item) => item.id), ["initialized", "prompt"]);
  timeline.live();
  assert.equal(timeline.snapshot, newer);
  assert.equal(timeline.current().written.length, 5);
  timeline.update(null);
  assert.equal(timeline.current(), null);
});

test("published source pins the selected native session and uses the normal bounded reader", async () => {
  let data = snapshot();
  data.context.instance_id = "11111111-2222-4333-8444-555555555555";
  let selection = { schema_version: "ardex.paperwork-selection/1", mode: data.mode,
    context: structuredClone(data.context) };
  const reads = [];
  const source = publication.source(async (name) => {
    reads.push(name);
    return structuredClone(name === "selection.js" ? selection : data);
  });
  const reader = new core.Reader(() => {}, {
    ...paperwork.options(), schedule: () => 1, unschedule: () => {},
  });
  await reader.usePublication(source);
  assert.equal(reader.snapshot.context.session_id, "example-session");
  assert.equal(reader.automatic, true);
  assert.deepEqual(reads, ["selection.js", "11111111222243338444555555555555.js"]);
  selection.context.session_id = "next-session";
  data.generation = data.publication.attempts = 2;
  data.generated_at = data.heartbeat_at = "2026-12-05T00:00:03Z";
  await reader.refresh();
  assert.equal(reads.filter((name) => name === "selection.js").length, 1);
  assert.equal(reader.snapshot.generation, 2);
  data = structuredClone(data);
  data.context.session_id = "wrong-bound-session";
  await reader.refresh();
  assert.equal(reader.error, "context-changed");
  assert.equal(reader.snapshot, null);
  reader.clear();
  assert.equal(reader.automatic, false);
});

test("published source rejects non-declared paths before reading a data file", async () => {
  const source = publication.source(async (name) => {
    assert.equal(name, "selection.js");
    return { schema_version: "ardex.paperwork-selection/1", mode: "live",
      context: { instance_id: "../../other-file" } };
  });
  await assert.rejects(source, /invalid-snapshot/);
});
