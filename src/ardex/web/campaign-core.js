// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";

  const SCHEMA = "ardex.campaign/1";
  const INDEX_SCHEMA = "ardex.campaign-index/1";
  const TLP = ["TLP:CLEAR", "TLP:GREEN", "TLP:AMBER", "TLP:AMBER+STRICT", "TLP:RED"];
  const PAP = ["PAP:CLEAR", "PAP:WHITE", "PAP:GREEN", "PAP:AMBER", "PAP:RED"];
  const ROLES = [
    "threat-intelligence", "vulnerability-management", "detection", "investigation", "response",
    "command-and-control", "risk-evaluation", "victim-profiler", "deception",
  ];
  const ROLE_LABELS = {
    "threat-intelligence": "Threat intelligence", "vulnerability-management": "Vulnerability mgmt",
    detection: "Detection", investigation: "Investigation", response: "Response",
    "command-and-control": "Command & control", "risk-evaluation": "Risk evaluation",
    "victim-profiler": "Victim profiler", deception: "Deception",
  };
  const STAGES = ["todo", "designed", "developed", "deployed", "tested"];
  const LIFECYCLE = ["detection", "posture-item", "kill-chain-antigen", "security-kit"];
  const KIND_LABELS = {
    activity: "Agent activity", alert: "Alert", transition: "Lifecycle transition", detection: "Detection",
    "posture-item": "Posture item", "kill-chain-antigen": "Kill-chain antigen", "security-kit": "Security kit",
    qualification: "Qualification", "evidence-review": "Evidence review", timeline: "Timeline",
    "timeline-event": "Timeline event", dna: "Attack Path DNA", "dna-node": "DNA node",
    "dna-context-lock": "DNA context lock", "antigen-design": "Antigen design", hunt: "Hunt",
    "hunt-query": "Hunt query", "hunt-result": "Hunt result", "c2-decision": "C2 decision",
    proposal: "Defense proposal", release: "Release decision", execution: "Execution result",
    "stix-curation": "STIX curation", assessment: "Assessment", "processed-record": "Situation report",
    "evidence-manifest": "Evidence manifest", stix: "STIX object", record: "Record", exchange: "Exchange",
    correlation: "Tracking correlation", "defense-test": "Defense test", document: "Document",
    "mission-report": "Mission report", commit: "Data commit", "evidence-group": "Evidence source",
    "alert-group": "Alerts", "victim-profile": "Victim profile", "threat-profile": "Threat profile",
    knowledge: "Knowledge", validation: "Validation", playbook: "Playbook",
  };

  function fail(code = "invalid-campaign") { throw new Error(code); }
  function requireValue(condition, code = "invalid-campaign") { if (!condition) fail(code); }
  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const text = (value) => (typeof value === "string" ? value : value === null || value === undefined ? "" : String(value));

  function parseTime(value) {
    if (typeof value !== "string") return null;
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }

  function pad(value, size = 2) { return String(value).padStart(size, "0"); }
  function formatUtc(ms, withSeconds = true) {
    if (!Number.isFinite(ms)) return "Unknown time";
    const d = new Date(ms);
    const base = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
    return withSeconds ? `${base}:${pad(d.getUTCSeconds())}Z` : `${base}Z`;
  }
  function formatClock(ms) {
    if (!Number.isFinite(ms)) return "--:--:--";
    const d = new Date(ms);
    return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  }
  function formatDate(ms) {
    if (!Number.isFinite(ms)) return "";
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  function relative(ms, now) {
    if (!Number.isFinite(ms) || !Number.isFinite(now)) return "unknown";
    const seconds = Math.round((now - ms) / 1000);
    const future = seconds < 0;
    const abs = Math.abs(seconds);
    let value;
    if (abs < 5) return "just now";
    if (abs < 60) value = `${abs}s`;
    else if (abs < 3600) value = `${Math.floor(abs / 60)}m`;
    else if (abs < 86400) value = `${Math.floor(abs / 3600)}h ${Math.floor((abs % 3600) / 60)}m`;
    else value = `${Math.floor(abs / 86400)}d ${Math.floor((abs % 86400) / 3600)}h`;
    return future ? `in ${value}` : `${value} ago`;
  }
  function duration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return "unknown";
    const minutes = Math.round(ms / 60000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    return `${hours} h ${pad(minutes % 60)} min`;
  }

  function handlingOf(value, code) {
    requireValue(isObject(value) && TLP.includes(value.tlp) && PAP.includes(value.pap), code);
    return { tlp: value.tlp, pap: value.pap };
  }

  function validateIndex(value) {
    requireValue(isObject(value) && value.schema_version === INDEX_SCHEMA, "invalid-index");
    requireValue(Array.isArray(value.campaigns) && value.campaigns.length <= 200, "invalid-index");
    requireValue(parseTime(value.checked_at) !== null, "invalid-index");
    value.campaigns.forEach((entry) => {
      requireValue(isObject(entry) && typeof entry.branch === "string" && /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/.test(entry.branch), "invalid-index");
      requireValue(typeof entry.file === "string" && /^campaign-[a-z0-9-]{1,120}\.js$/.test(entry.file), "invalid-index");
      requireValue(["data", "empty", "error", "pending"].includes(entry.status), "invalid-index");
    });
    return value;
  }

  function validate(value) {
    requireValue(isObject(value) && value.schema_version === SCHEMA, "unsupported-schema");
    requireValue(value.environment_kind === "synthetic" && value.authority_verified === false, "unsupported-context");
    requireValue(["data", "empty"].includes(value.status), "invalid-campaign");
    requireValue(isObject(value.campaign) && typeof value.campaign.branch === "string", "invalid-campaign");
    requireValue(isObject(value.campaign.commit) && /^[0-9a-f]{40,64}$/.test(value.campaign.commit.sha), "invalid-campaign");
    requireValue(parseTime(value.generated_at) !== null, "invalid-campaign");
    requireValue(Array.isArray(value.items) && Array.isArray(value.documents) && Array.isArray(value.commits), "invalid-campaign");
    requireValue(value.items.length <= 20000 && value.documents.length <= 5000, "campaign-too-large");
    requireValue(value.handling === null || isObject(value.handling), "invalid-campaign");
    if (value.handling) handlingOf(value.handling, "unsupported-data-marking");
    const ids = new Set();
    value.items.forEach((item) => {
      requireValue(isObject(item) && typeof item.id === "string" && typeof item.kind === "string", "invalid-item");
      requireValue(!ids.has(item.id), "duplicate-item");
      ids.add(item.id);
      handlingOf(item.handling, "data-markings-required");
      requireValue(Array.isArray(item.refs) && isObject(item.body), "invalid-item");
      requireValue(item.time === null || parseTime(item.time) !== null, "invalid-item-time");
    });
    value.documents.forEach((doc) => {
      requireValue(isObject(doc) && typeof doc.path === "string" && typeof doc.text === "string", "invalid-document");
      handlingOf(doc.handling, "data-markings-required");
    });
    return value;
  }

  function nodeKey(value) { return text(value).split(" (")[0].trim(); }
  function nodeShort(value) { return nodeKey(value).split("-")[0]; }

  function itemLabel(item) {
    if (item.kind === "alert") return `${text(item.body.severity || "alert").toUpperCase()} · ${text(item.body.detection_key)}`;
    if (item.kind === "activity") return `${text(item.body.action)} · ${text(item.body.goal || item.role)}`;
    if (item.kind === "transition") return `${text(item.body.from_status)} → ${text(item.body.to_status)}`;
    if (item.kind === "qualification") return `${text(item.body.verdict).toUpperCase()} · ${text(item.summary || item.title)}`;
    return text(item.title || item.id);
  }

  function shortTitle(item, max = 34) {
    let label = item.kind === "stix" ? text(item.title) :
      item.kind === "dna-node" ? nodeKey(item.body.node_id) :
        item.kind === "alert-group" || item.kind === "evidence-group" ? item.title : text(item.title);
    label = label.replace(/\s+/g, " ").trim();
    return label.length > max ? `${label.slice(0, max - 1)}…` : label;
  }

  function build(projection) {
    const campaign = projection.campaign;
    const items = projection.items.map((item) => ({ ...item, t: parseTime(item.time) }));
    const byId = new Map();
    const byPath = new Map();
    const rawToManifest = new Map();
    items.forEach((item) => {
      byId.set(item.id, item);
      if (item.kind !== "stix" && item.kind !== "timeline-event" && !byPath.has(item.path)) byPath.set(item.path, item);
      if (item.kind === "evidence-manifest" && isObject(item.body.storage)) {
        const raw = item.body.storage.original_object_ref;
        if (typeof raw === "string") rawToManifest.set(raw, item);
      }
    });
    const documents = new Map(projection.documents.map((doc) => [doc.path, doc]));

    // Derived DNA nodes keep the DNA record's own markings.
    const dnaNodes = [];
    items.filter((item) => item.kind === "dna").forEach((dna) => {
      (Array.isArray(dna.body.nodes) ? dna.body.nodes : []).forEach((node) => {
        if (!isObject(node) || typeof node.node_id !== "string") return;
        const hypothesis = /HYPOTHESIS/i.test(node.node_id) || /^h\d/.test(node.node_id);
        const derived = {
          id: `${dna.path}#${nodeKey(node.node_id)}`, kind: "dna-node", path: dna.path, role: "investigation",
          t: dna.t, time: dna.time, title: nodeKey(node.node_id), summary: text(node.semantic_action),
          status: hypothesis ? "hypothesis" : "observed", handling: dna.handling, marking_basis: dna.marking_basis,
          refs: [], body: node, dna: dna.id, hypothesis, derived: true,
        };
        dnaNodes.push(derived);
        byId.set(derived.id, derived);
      });
    });
    const allItems = items.concat(dnaNodes);

    function resolve(ref) {
      if (typeof ref !== "string") return null;
      if (byId.has(ref)) return byId.get(ref);
      const clean = ref.split("#")[0];
      if (byPath.has(clean)) return byPath.get(clean);
      if (rawToManifest.has(clean)) return rawToManifest.get(clean);
      return null;
    }

    const links = [];
    const seen = new Set();
    function link(source, target, type, extra = {}) {
      if (!source || !target || source.id === target.id) return;
      const key = `${source.id}|${target.id}|${type}`;
      if (seen.has(key)) return;
      seen.add(key);
      links.push({ id: key, source: source.id, target: target.id, type, ...extra });
    }

    const detectionsByKey = new Map(items.filter((item) => item.kind === "detection")
      .map((item) => [text(item.body.item_key), item]));
    const dnaNodeMatch = (ref) => dnaNodes.find((node) => nodeKey(node.body.node_id) === nodeKey(ref) ||
      nodeShort(node.body.node_id) === nodeKey(ref));

    allItems.forEach((item) => {
      if (item.kind === "stix" && item.body.type === "relationship") {
        link(byId.get(item.body.source_ref), byId.get(item.body.target_ref), text(item.body.relationship_type || "related-to"),
          { relationship: item.id, explicit: true });
      }
      (item.refs || []).forEach((ref) => {
        const target = resolve(ref);
        if (target) link(item, target, item.kind === "stix" ? "embedded-ref" : "references");
      });
      if (item.kind === "alert") link(item, detectionsByKey.get(text(item.body.detection_key)), "fired-by");
      if (LIFECYCLE.includes(item.kind) && isObject(item.body.mitigates)) {
        (item.body.mitigates.dna_node_refs || []).forEach((ref) => link(item, dnaNodeMatch(ref), "mitigates"));
      }
      if (item.kind === "dna-node") {
        link(item, byId.get(item.dna), "part-of");
        (item.body.observed_instances || []).forEach((instance) => {
          (instance.element_refs || []).forEach((ref) => link(item, resolve(ref), "observed-as"));
        });
      }
      if (item.kind === "dna") {
        (item.body.typed_edges || []).forEach((edge) => {
          link(dnaNodeMatch(edge.from), dnaNodeMatch(edge.to), text(edge.type || "precedes"),
            { dnaEdge: true, status: text(edge.status) });
        });
      }
    });

    const outgoing = new Map();
    const incoming = new Map();
    links.forEach((entry) => {
      if (!outgoing.has(entry.source)) outgoing.set(entry.source, []);
      if (!incoming.has(entry.target)) incoming.set(entry.target, []);
      outgoing.get(entry.source).push(entry);
      incoming.get(entry.target).push(entry);
    });

    const timed = allItems.filter((item) => Number.isFinite(item.t) && item.kind !== "dna-node");
    const commitTimes = projection.commits.map((commit) => parseTime(commit.time)).filter(Number.isFinite);
    const times = timed.map((item) => item.t).concat(commitTimes);
    const start = times.length ? Math.min(...times) : null;
    const end = times.length ? Math.max(...times) : null;

    const steps = Array.from(new Set(timed.map((item) => item.t).concat(commitTimes))).sort((a, b) => a - b);

    const roles = new Map(ROLES.map((role) => [role, { role, label: ROLE_LABELS[role], items: [], activity: [] }]));
    allItems.forEach((item) => {
      if (!item.role || !roles.has(item.role) || item.derived) return;
      roles.get(item.role).items.push(item);
      if (item.kind === "activity") roles.get(item.role).activity.push(item);
    });
    roles.forEach((entry) => {
      entry.items.sort((a, b) => (a.t || 0) - (b.t || 0));
      entry.activity.sort((a, b) => (a.t || 0) - (b.t || 0));
    });

    const lifecycle = items.filter((item) => LIFECYCLE.includes(item.kind));
    const transitionsByItem = new Map();
    items.filter((item) => item.kind === "transition").forEach((item) => {
      const target = resolve(item.body.item_ref);
      const key = target ? target.id : text(item.body.item_ref);
      if (!transitionsByItem.has(key)) transitionsByItem.set(key, []);
      transitionsByItem.get(key).push(item);
    });
    transitionsByItem.forEach((list) => list.sort((a, b) => (a.t || 0) - (b.t || 0)));

    const alerts = items.filter((item) => item.kind === "alert");
    const cycles = Array.from(new Set(alerts.map((item) => text(item.body.cycle))))
      .sort((a, b) => (Number(a) - Number(b)) || a.localeCompare(b));
    const alertKeys = Array.from(new Set(alerts.map((item) => text(item.body.detection_key)))).sort();
    const cycleTimes = new Map();
    alerts.forEach((item) => {
      const cycle = text(item.body.cycle);
      if (Number.isFinite(item.t) && (!cycleTimes.has(cycle) || item.t < cycleTimes.get(cycle))) cycleTimes.set(cycle, item.t);
    });

    const evidence = new Map();
    items.filter((item) => item.kind === "evidence-manifest").forEach((item) => {
      const group = item.source_group || "unknown";
      if (!evidence.has(group)) evidence.set(group, []);
      evidence.get(group).push(item);
    });

    const commits = projection.commits.map((commit) => ({ ...commit, t: parseTime(commit.time) }))
      .sort((a, b) => (a.t || 0) - (b.t || 0));

    return {
      projection, campaign, items: allItems, records: items, byId, byPath, documents, links, outgoing, incoming,
      resolve, start, end, steps, roles, lifecycle, transitionsByItem, alerts, cycles, alertKeys, cycleTimes,
      evidence, commits, dnaNodes, dna: items.filter((item) => item.kind === "dna"),
      kinds: Array.from(new Set(allItems.map((item) => item.kind))).sort(),
    };
  }

  function defaultFilters() {
    return { search: "", tlp: [], pap: [], roles: [], kinds: [] };
  }

  function matches(item, filters, cutoff) {
    if (Number.isFinite(cutoff) && Number.isFinite(item.t) && item.t > cutoff) return false;
    if (filters.tlp.length && !filters.tlp.includes(item.handling.tlp)) return false;
    if (filters.pap.length && !filters.pap.includes(item.handling.pap)) return false;
    if (filters.roles.length && !filters.roles.includes(item.role)) return false;
    if (filters.kinds.length && !filters.kinds.includes(item.kind)) return false;
    if (filters.search) {
      const needle = filters.search.toLowerCase();
      const hay = `${item.id} ${item.title || ""} ${item.summary || ""} ${item.status || ""} ${item.kind} ${item.role || ""}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  }

  // Stage at the cursor: the latest of the item's own revision and its visible transitions.
  function statusAt(model, item, cutoff) {
    if (!Number.isFinite(cutoff)) return item.status;
    const transitions = model.transitionsByItem.get(item.id) || [];
    const events = transitions.filter((entry) => Number.isFinite(entry.t)).map((entry) => ({ t: entry.t, status: text(entry.body.to_status), own: false }));
    if (Number.isFinite(item.t)) events.push({ t: item.t, status: item.status, own: true });
    events.sort((a, b) => (a.t - b.t) || (a.own ? 1 : -1));
    let status = null;
    events.forEach((entry) => { if (entry.t <= cutoff) status = entry.status; });
    if (status) return status;
    if (transitions.length) return text(transitions[0].body.from_status) || "todo";
    return item.status;
  }

  function existsAt(model, item, cutoff) {
    if (!Number.isFinite(cutoff) || !Number.isFinite(item.t) || item.t <= cutoff) return true;
    return (model.transitionsByItem.get(item.id) || []).some((entry) => Number.isFinite(entry.t) && entry.t <= cutoff);
  }

  function diff(previous, next) {
    if (!previous) return { added: [], changed: [] };
    const added = [];
    const changed = [];
    next.records.forEach((item) => {
      const before = previous.byId.get(item.id);
      if (!before) added.push(item.id);
      else if (before.blob !== item.blob || before.status !== item.status) changed.push(item.id);
    });
    return { added, changed };
  }

  function histogram(values, start, end, buckets) {
    const counts = new Array(buckets).fill(0);
    if (!Number.isFinite(start) || !Number.isFinite(end) || buckets < 1) return counts;
    const span = Math.max(1, end - start);
    values.forEach((value) => {
      if (!Number.isFinite(value)) return;
      const index = Math.min(buckets - 1, Math.max(0, Math.floor(((value - start) / span) * buckets)));
      counts[index] += 1;
    });
    return counts;
  }

  // Minimal, inert Markdown tokenizer: blocks and inline spans only; no HTML, no links followed.
  function markdown(source) {
    const lines = text(source).replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    let index = 0;
    const isTableRow = (line) => /^\s*\|.*\|\s*$/.test(line);
    const splitRow = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
    while (index < lines.length) {
      const line = lines[index];
      if (/^\s*$/.test(line)) { index += 1; continue; }
      const fence = line.match(/^\s*(```|~~~)/);
      if (fence) {
        const body = [];
        index += 1;
        while (index < lines.length && !lines[index].trim().startsWith(fence[1])) { body.push(lines[index]); index += 1; }
        index += 1;
        blocks.push({ type: "code", text: body.join("\n") });
        continue;
      }
      const heading = line.match(/^(#{1,6})\s+(.*)$/);
      if (heading) { blocks.push({ type: "heading", level: heading[1].length, text: heading[2].trim() }); index += 1; continue; }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { blocks.push({ type: "rule" }); index += 1; continue; }
      if (isTableRow(line) && index + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[index + 1])) {
        const header = splitRow(line);
        const rows = [];
        index += 2;
        while (index < lines.length && isTableRow(lines[index])) { rows.push(splitRow(lines[index])); index += 1; }
        blocks.push({ type: "table", header, rows });
        continue;
      }
      if (/^\s*>/.test(line)) {
        const body = [];
        while (index < lines.length && /^\s*>/.test(lines[index])) { body.push(lines[index].replace(/^\s*>\s?/, "")); index += 1; }
        blocks.push({ type: "quote", text: body.join(" ") });
        continue;
      }
      const listMatch = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
      if (listMatch) {
        const ordered = /\d/.test(listMatch[2]);
        const entries = [];
        while (index < lines.length) {
          const current = lines[index].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
          if (current) { entries.push({ depth: Math.floor(current[1].length / 2), text: current[3] }); index += 1; continue; }
          if (/^\s{2,}\S/.test(lines[index]) && entries.length) { entries[entries.length - 1].text += ` ${lines[index].trim()}`; index += 1; continue; }
          break;
        }
        blocks.push({ type: "list", ordered, entries });
        continue;
      }
      const body = [];
      while (index < lines.length && !/^\s*$/.test(lines[index]) && !/^(#{1,6})\s/.test(lines[index]) &&
        !/^\s*(```|~~~)/.test(lines[index]) && !(isTableRow(lines[index]) && index + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[index + 1])) &&
        !/^(\s*)([-*+]|\d+[.)])\s+/.test(lines[index])) {
        body.push(lines[index].trim());
        index += 1;
      }
      if (!body.length) { body.push(line.trim()); index += 1; }
      blocks.push({ type: "paragraph", text: body.join(" ") });
    }
    return blocks;
  }

  function inline(source) {
    const spans = [];
    const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(__[^_]+__)|(\*[^*\s][^*]*\*)/g;
    let last = 0;
    let match;
    const value = text(source);
    while ((match = pattern.exec(value))) {
      if (match.index > last) spans.push({ type: "text", text: value.slice(last, match.index) });
      const token = match[0];
      if (token.startsWith("`")) spans.push({ type: "code", text: token.slice(1, -1) });
      else if (token.startsWith("**") || token.startsWith("__")) spans.push({ type: "strong", text: token.slice(2, -2) });
      else spans.push({ type: "em", text: token.slice(1, -1) });
      last = match.index + token.length;
    }
    if (last < value.length) spans.push({ type: "text", text: value.slice(last) });
    return spans;
  }

  const api = {
    SCHEMA, INDEX_SCHEMA, TLP, PAP, ROLES, ROLE_LABELS, STAGES, LIFECYCLE, KIND_LABELS,
    validate, validateIndex, build, parseTime, formatUtc, formatClock, formatDate, relative, duration,
    defaultFilters, matches, statusAt, existsAt, diff, histogram, markdown, inline, itemLabel, shortTitle, nodeKey,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexCampaign = api;
})(globalThis);
