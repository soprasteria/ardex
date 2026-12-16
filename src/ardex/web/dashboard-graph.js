// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";

  const core = typeof module !== "undefined" && module.exports ?
    require("./dashboard-core.js") : root.ArdexDashboard;
  const PAGE_SIZE = 48;
  const ROLES = [
    ["threat-intelligence", "Threat intelligence", "CTI"],
    ["vulnerability-management", "Vulnerability management", "VM"],
    ["detection", "Detection", "DET"],
    ["investigation", "Investigation", "INV"],
    ["response", "Response", "RESP"],
    ["command-and-control", "Command and control", "C2"],
    ["risk-evaluation", "Risk evaluation", "RISK"],
    ["victim-profiler", "Victim profiler", "VP"],
    ["deception", "Deception", "DEC"],
  ];
  const eventKey = (event) => `event:${event.record_id}/${event.claim_id}`;
  const recordKey = (record) => `record:${record.record_id}`;
  const entityKey = (kind, id) => `${kind}:${id}`;
  const paperworkKey = (event) => `paperwork:${event.id}`;
  const isPaperwork = core.isPaperwork;

  function points(snapshot) {
    if (isPaperwork(snapshot)) {
      return [...new Set(snapshot.events.map((event) => Date.parse(event.accepted_at)))].sort((a, b) => a - b);
    }
    return [...new Set([
      ...snapshot.events.filter((event) => event.time.utc !== null).map(
        (event) => Date.parse(event.time.utc)),
      ...snapshot.records.map((record) => Date.parse(record.created_at)),
    ])].sort((a, b) => a - b);
  }

  function frame(snapshot, at, filters = {}) {
    const data = core.dataView(snapshot, filters);
    if (isPaperwork(snapshot)) {
      return {
        at, paperwork: true,
        written: data.events.filter((event) => Date.parse(event.accepted_at) <= at),
        events: [], records: [], unplaced: [],
        agents: ROLES.map(([id, label, chip]) => ({ id, label, chip, latest: null })),
      };
    }
    const events = data.events.filter(
      (event) => event.time.utc !== null && Date.parse(event.time.utc) <= at).sort(
      (a, b) => Date.parse(a.time.utc) - Date.parse(b.time.utc) ||
        eventKey(a).localeCompare(eventKey(b)));
    const included = new Set(events.flatMap((event) => [
      event.record_id, ...event.supporting_refs, ...event.contradicting_refs,
    ]));
    data.records.filter((record) => Date.parse(record.created_at) <= at).forEach(
      (record) => included.add(record.record_id));
    const recordsById = new Map(data.records.map((record) => [record.record_id, record]));
    for (const id of included) {
      const record = recordsById.get(id);
      if (!record) continue;
      [...record.evidence_refs, ...record.derived_from].forEach((ref) => included.add(ref));
    }
    return {
      at, events, records: data.records.filter((record) => included.has(record.record_id)),
      unplaced: data.events.filter((event) => event.time.utc === null),
      agents: ROLES.map(([id, label, chip]) => {
        const latest = data.records.filter((record) =>
          record.producer === `synthetic-${id}` && Date.parse(record.created_at) <= at)
          .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) ||
            b.revision - a.revision || a.record_id.localeCompare(b.record_id))[0];
        return { id, label, chip, latest: latest || null };
      }),
    };
  }

  function graph(current, view, page = 0) {
    const nodes = new Map();
    const edges = new Map();
    const addNode = (id, label, kind, column, data, marking = data.handling) => {
      if (!nodes.has(id)) nodes.set(id, { id, label, kind, column, data, markings: [] });
      const item = nodes.get(id);
      if (marking && !item.markings.some((value) => value.tlp === marking.tlp && value.pap === marking.pap)) {
        item.markings.push(marking);
      }
    };
    const addEdge = (id, from, to, label, data) => {
      edges.set(id, { id, from, to, label, data });
    };
    if (current.paperwork) {
      if (view === "relationship") current.written.forEach((event) => {
        const column = event.kind === "prompt" ? 0 : event.kind === "response" ? 1 : 2;
        addNode(paperworkKey(event), `${event.sequence}. ${event.kind}`, "paperwork", column, event);
        for (const [reference, label] of [[event.reply_to, "reply to"], [event.corrects, "corrects"]]) {
          if (reference) addEdge(`${label}:${event.id}`, paperworkKey(event), `paperwork:${reference}`,
            label, { written: [event] });
        }
      });
    } else if (view === "relationship") {
      current.records.forEach((record) => {
        addNode(recordKey(record), `${record.record_type} / r${record.revision}`,
          "record", record.record_type === "evidence-manifest" ? 0 : 1, record);
      });
      current.records.forEach((record) => {
        const refs = new Set([...record.evidence_refs, ...record.derived_from]);
        refs.forEach((ref) => {
          const labels = [];
          if (record.evidence_refs.includes(ref)) labels.push("evidence");
          if (record.derived_from.includes(ref)) labels.push("derived from");
          addEdge(`lineage:${record.record_id}/${ref}`, recordKey(record), `record:${ref}`,
            labels.join(" / "), { record });
        });
      });
      current.events.forEach((event) => {
        addNode(eventKey(event), event.claim_id, "event", 2, event);
        addEdge(`reports:${eventKey(event)}`, `record:${event.record_id}`, eventKey(event),
          "reports", { events: [event] });
        event.supporting_refs.forEach((ref) => {
          addEdge(`supports:${eventKey(event)}/${ref}`, `record:${ref}`, eventKey(event),
            "supports", { events: [event] });
        });
        event.contradicting_refs.forEach((ref) => {
          addEdge(`contradicts:${eventKey(event)}/${ref}`, `record:${ref}`, eventKey(event),
            "contradicts", { events: [event] });
        });
      });
    } else {
      current.events.forEach((event) => {
        if (view === "attack") addNode(eventKey(event), event.claim_id, "event", 1, event);
        if (!event.access) return;
        const principal = entityKey("principal", event.access.principal_id);
        const resource = entityKey("resource", event.access.resource_id);
        addNode(principal, event.access.principal_id, "principal", 0, event.access.principal_id, event.handling);
        addNode(resource, event.access.resource_id, "resource", 2, event.access.resource_id, event.handling);
        if (view === "attack") {
          addEdge(`actor:${eventKey(event)}`, principal, eventKey(event), "reported principal",
            { events: [event] });
          addEdge(`target:${eventKey(event)}`, eventKey(event), resource, event.outcome,
            { events: [event] });
        } else {
          const key = `access:${principal}/${resource}/${event.outcome}`;
          if (!edges.has(key)) addEdge(key, principal, resource, event.outcome, { events: [] });
          const edge = edges.get(key);
          edge.data.events.push(event);
          edge.label = `${event.outcome} / ${edge.data.events.length} reported`;
        }
      });
    }
    const allNodes = [...nodes.values()];
    const allEdges = [...edges.values()].filter((edge) => nodes.has(edge.from) && nodes.has(edge.to));
    allEdges.forEach((edge) => {
      const records = [nodes.get(edge.from), nodes.get(edge.to)]
        .filter((node) => ["record", "paperwork"].includes(node.kind)).map((node) => node.data);
      edge.markings = [...records, ...(edge.data.events || []), ...(edge.data.written || [])]
        .map((item) => item.handling);
    });
    const pages = Math.max(1, Math.ceil(allNodes.length / PAGE_SIZE));
    const index = Math.min(Math.max(0, page), pages - 1);
    const visible = allNodes.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE);
    const ids = new Set(visible.map((node) => node.id));
    const links = allEdges.filter((edge) => ids.has(edge.from) && ids.has(edge.to));
    return { nodes: visible, edges: links, page: index, pages,
      totalNodes: nodes.size, totalEdges: allEdges.length };
  }

  function speedValue(value) {
    const speed = Number(value);
    if (String(value).trim() === "" || !Number.isFinite(speed) || speed < 0.1 || speed > 60) {
      throw new Error("invalid-replay-speed");
    }
    return speed;
  }

  class Timeline {
    constructor(onChange, options = {}) {
      this.onChange = onChange;
      this.schedule = options.schedule || ((callback, delay) => setTimeout(callback, delay));
      this.unschedule = options.unschedule || ((timer) => clearTimeout(timer));
      this.timer = null;
      this.epoch = 0;
      this.seconds = 1;
      this.latest = null;
      this.snapshot = null;
      this.points = [];
      this.index = 0;
      this.mode = "live";
      this.filters = { tlp: "", pap: "" };
    }

    cancel() {
      this.epoch += 1;
      if (this.timer !== null) this.unschedule(this.timer);
      this.timer = null;
    }

    update(snapshot) {
      this.latest = snapshot;
      if (snapshot === null) {
        this.cancel();
        this.snapshot = null;
        this.points = [];
        this.index = 0;
        this.mode = "live";
        this.onChange(this);
      } else if (this.mode === "live" || this.snapshot === null) {
        this.snapshot = snapshot;
        this.points = points(snapshot);
        this.index = this.points.length - 1;
        this.onChange(this);
      }
    }

    pause() {
      this.cancel();
      this.mode = "paused";
      this.onChange(this);
    }

    live() {
      this.cancel();
      this.mode = "live";
      this.update(this.latest);
    }

    seek(index) {
      if (!Number.isInteger(index) || index < 0 || index >= this.points.length) {
        throw new Error("invalid-timeline-position");
      }
      this.cancel();
      this.mode = "paused";
      this.index = index;
      this.onChange(this);
    }

    setSpeed(value) {
      this.seconds = speedValue(value);
      if (this.mode === "replay") {
        this.cancel();
        this.queue();
      }
    }

    setFilters(filters) {
      this.filters = core.validateFilters(filters);
      this.onChange(this);
    }

    replay() {
      this.cancel();
      this.mode = this.snapshot && this.index < this.points.length - 1 ? "replay" : "paused";
      this.onChange(this);
      this.queue();
    }

    queue() {
      if (this.mode !== "replay") return;
      const epoch = this.epoch;
      this.timer = this.schedule(() => {
        if (epoch !== this.epoch) return;
        this.timer = null;
        this.index += 1;
        if (this.index >= this.points.length - 1) this.mode = "paused";
        this.onChange(this);
        this.queue();
      }, this.seconds * 1000);
    }

    current() {
      return this.snapshot ? frame(this.snapshot, this.points[this.index], this.filters) : null;
    }
  }

  const api = { PAGE_SIZE, ROLES, eventKey, recordKey, entityKey, paperworkKey, isPaperwork, points, frame, graph,
    speedValue, Timeline };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexGraph = api;
})(globalThis);
