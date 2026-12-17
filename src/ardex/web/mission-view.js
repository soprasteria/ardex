// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  "use strict";
  // Read-only mission viewer. All data reaches the DOM through textContent/attributes only.
  const D = window.ArdexDashboard;
  const M = window.ArdexMission;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const byId = (id) => document.getElementById(id);
  const GRAPH_TABS = ["relationship", "attack", "infrastructure"];
  const PAGE_SIZE = 20;
  const CURRENT_OUTLINE = "#2A1449"; // brand ink
  // Brand palette; verdict text stays readable on white (WCAG AA) and is always written out, never colour alone.
  const VERDICT_COLORS = { compromised: "#CF022B", suspicious: "#8B1D82", legitimate: "#595959" };
  const STATUSES = ["todo", "designed", "developed", "deployed", "tested"];
  const GRAPH_SIZE = { relationship: [1600, 1000], infrastructure: [1600, 900] };
  const DEVIATIONS = [
    "Graphs are drawn with dependency-free SVG instead of the reference vis-network bundle.",
    "No provider icons: infrastructure uses neutral boxes; hosting comes only from victim-profile records.",
    "Digests are exporter-reported; the page does not recompute them with crypto.subtle (verification unavailable).",
    "One export covers one attack key, so no activity-set scope selector is offered.",
    "Impact comes from qualification records and is not time-gated by their decided_at time.",
    "The ATT&CK release is not pinned in the export; identifiers are shown as recorded.",
    "Evidence rows are whole STIX evidence objects, not raw log samples; no current-window aggregate rows are needed.",
    "Panels resize with the browser's native resize handle; per-edge keyboard resize handles are not implemented.",
    "All colours follow the Sopra Steria palette: STIX types share palette colours (shape, legend and label name the type); impact uses five palette steps, rounded up, instead of the green-to-red reference ramp; past support fades by transparency instead of darkening.",
  ];

  // ------------------------------------------------------------------ DOM helpers (no innerHTML)
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "text") node.textContent = String(value);
      else if (key === "class") node.className = value;
      else if (key === "on") Object.entries(value).forEach(([name, fn]) => node.addEventListener(name, fn));
      else if (key === "style") Object.entries(value).forEach(([name, v]) => node.style.setProperty(name, v));
      else node.setAttribute(key, value === true ? "" : String(value));
    }
    children.flat().forEach((child) => child !== null && child !== undefined && child !== false &&
      node.append(typeof child === "string" ? document.createTextNode(child) : child));
    return node;
  }
  function svg(tag, attrs = {}, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "text") node.textContent = String(value);
      else if (key === "on") Object.entries(value).forEach(([name, fn]) => node.addEventListener(name, fn));
      else node.setAttribute(key, String(value));
    }
    children.flat().forEach((child) => child && node.append(child));
    return node;
  }
  function pre(value) {
    return el("pre", { class: "raw", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) });
  }
  function table(caption, headers, rows, empty) {
    if (!rows.length) return el("p", { class: "empty-note", text: empty });
    return el("div", { class: "table-wrap" }, el("table", {},
      caption ? el("caption", { text: caption }) : null,
      el("thead", {}, el("tr", {}, headers.map((h) => el("th", { scope: "col", text: h })))),
      el("tbody", {}, rows.map((cells) => cells instanceof Node ? cells :
        el("tr", {}, cells.map((cell) => el("td", {}, cell instanceof Node ? cell : String(cell ?? "—"))))))));
  }
  function section(title, ...children) {
    return el("section", { class: "sub-section" }, el("h3", { text: title }), ...children);
  }
  function list(items, empty = "None recorded.") {
    if (!items || !items.length) return el("p", { class: "empty-note", text: empty });
    return el("ul", { class: "plain-list" }, items.map((item) => el("li", {}, item instanceof Node ? item : String(item))));
  }
  function verdictTag(verdict) {
    if (!verdict) return el("span", { class: "verdict-tag none", text: "no verdict" });
    return el("span", { class: `verdict-tag ${verdict}`, text: verdict, style: { "--verdict": VERDICT_COLORS[verdict] || "#595959" } });
  }
  function impactBadge(score, vector) {
    const text = score === null || score === undefined ? "impact N/A (unknown)" : `impact ${score}`;
    return el("span", { class: "impact-badge", title: vector || "no assessed vector" },
      el("span", { class: "swatch", "aria-hidden": "true", style: { background: M.impactColor(score) } }), text);
  }
  function doc(path) {
    const document_ = S.model?.snapshot.documents.find((item) => item.path === path);
    if (!path) return el("span", { class: "muted", text: "No rationale reference." });
    if (!document_) return el("span", { class: "muted", text: `${path} (not exported)` });
    return el("details", { class: "doc" }, el("summary", { text: path + (document_.truncated ? " (truncated)" : "") }),
      pre(document_.text));
  }
  function label(id) {
    const node = S.model?.nodes.get(id);
    if (node) return node.label;
    const item = S.model?.objects.get(id);
    return item ? M.shortLabel(item.object, S.model.objects) : id;
  }
  function refChip(id) {
    const node = S.model?.nodes.get(id);
    return el("span", { class: `chip${node?.victim ? " victim" : ""}`, title: id },
      label(id), node?.victim ? " (victim asset)" : "");
  }
  function handlingText(handling) {
    return handling ? `${handling.tlp} / ${handling.pap}` : "unknown";
  }
  function allowed(handling) {
    const f = S.filters;
    if (f.tlp && M.TLP_LABELS.indexOf(handling.tlp) > M.TLP_LABELS.indexOf(f.tlp)) return false;
    if (f.pap && M.PAP_LABELS.indexOf(handling.pap) > M.PAP_LABELS.indexOf(f.pap)) return false;
    return true;
  }
  function records(kind) {
    return (S.model?.snapshot.records || []).filter((item) => item.kind === kind && allowed(item.handling));
  }
  function utc(value) {
    const parsed = M.parseTime(value);
    return parsed.ms === null ? `${value ?? "missing"} (unparsed: ${parsed.issue})` : M.formatUtc(parsed.ms);
  }

  // ------------------------------------------------------------------ state
  const S = {
    snapshot: null, model: null, layout: null, ticks: [], index: 0, previous: null, since: null,
    filters: M.defaultFilters(), view: null, tab: "relationship", selection: null, playing: false,
    paused: false, timer: null, dwell: 8, dwellValid: true, viewKey: null, blinkKey: {}, viewports: {},
    userPanned: {}, legendOpen: {}, page: { evidence: 0, objects: 0, files: 0 }, objectJson: null,
    lastSelectionKey: null, focus: false, renderedAt: null,
  };
  const cutoff = () => (S.ticks.length ? S.ticks[S.index] : Number.NEGATIVE_INFINITY);
  function filtersKey(f = S.filters) {
    return [f.search, [...f.hiddenTypes].sort().join(","), f.evidenceOnly, f.uncurated, f.undated, f.tlp, f.pap].join("|");
  }

  const DEFAULT_FILTERS_KEY = filtersKey(M.defaultFilters());

  // ------------------------------------------------------------------ reader
  const reader = new D.Reader(onReader, {
    filename: M.FILE_NAME,
    readSnapshot: (file) => D.readSnapshot(file, M.FILE_NAME, M.validate),
    contextKey: (context) => M.contextKey(context),
    verifyNext: M.verifyNext,
  });
  reader.interval = 5;

  function onReader() {
    renderConnection();
    if (reader.snapshot !== S.snapshot) loadSnapshot(reader.snapshot);
  }

  function loadSnapshot(snapshot) {
    const wasLatest = !S.ticks.length || S.index === S.ticks.length - 1;
    const kept = cutoff();
    stopPlayback(false);
    S.snapshot = snapshot;
    S.model = null;
    S.selection = null;
    S.objectJson = null;
    if (!snapshot) {
      S.ticks = [];
      renderAll();
      return;
    }
    try {
      S.model = M.build(snapshot);
    } catch {
      S.model = null;
      reader.fail("snapshot-unreadable");
      return;
    }
    const ids = [...S.model.nodes.keys()].sort();
    const links = S.model.edges.map((edge) => [edge.source, edge.target]);
    S.layout = M.forceLayout(ids, links, ...GRAPH_SIZE.relationship);
    S.ticks = S.model.ticks;
    const index = S.ticks.indexOf(kept);
    S.index = !wasLatest && index >= 0 ? index : Math.max(0, S.ticks.length - 1);
    S.previous = null;
    S.since = M.windowSince(null, cutoff());
    S.viewports = {};
    S.userPanned = {};
    S.page = { evidence: 0, objects: 0, files: 0 };
    buildTypeFilters();
    S.renderedAt = new Date().toISOString();
    renderAll();
  }

  function renderConnection() {
    const folderMode = reader.mode === "folder";
    byId("pause-reads").disabled = !folderMode;
    byId("pause-reads").textContent = reader.paused ? "Resume reads" : "Pause reads";
    byId("clear").disabled = !reader.mode && !reader.error;
    byId("last-read").textContent = reader.lastRead === null ? "Not read" : new Date(reader.lastRead).toISOString();
    byId("error-code").textContent = reader.error || "None";
    byId("render-at").textContent = S.renderedAt || "Not rendered";
    let badge = "NOT CONNECTED";
    let status = "Waiting for an explicitly selected snapshot. No data loaded.";
    if (reader.error) {
      badge = "ERROR";
      status = `Unavailable (${reader.error}); displayed data cleared. Select an approved ARDEX mission export.`;
    } else if (reader.mode === "manual" && reader.snapshot) {
      badge = "HISTORICAL FILE";
      status = "HISTORICAL / MANUAL snapshot. No automatic updates.";
    } else if (folderMode && reader.snapshot) {
      badge = reader.paused || !reader.visible ? "PAUSED" : "FOLDER POLLING";
      status = reader.paused || !reader.visible ? "PAUSED / HISTORICAL. Automatic reads suspended." :
        `Read-only folder polling every ${reader.interval} s (best effort). Nothing is written.`;
    }
    byId("connection-badge").textContent = badge;
    byId("connection-badge").classList.toggle("warning", badge === "ERROR");
    byId("status-badge").textContent = reader.snapshot ? `${badge} / SYNTHETIC` : (reader.error ? "ERROR" : "NO DATA");
    byId("status-badge").classList.toggle("warning", Boolean(reader.error));
    byId("read-status").textContent = status;
  }

  // ------------------------------------------------------------------ timeline and playback
  function moveTo(index, { rewind = false } = {}) {
    const before = cutoff();
    S.index = Math.max(0, Math.min(S.ticks.length - 1, index));
    S.previous = rewind ? null : before;
    S.since = M.windowSince(rewind ? null : before, cutoff());
    S.selection = null;
    renderAll();
  }
  function stopPlayback(render = true) {
    if (S.timer !== null) clearTimeout(S.timer);
    S.timer = null;
    const wasPlaying = S.playing;
    S.playing = false;
    S.paused = wasPlaying && S.index < S.ticks.length - 1;
    if (render) renderTimeline();
  }
  function schedule() {
    S.timer = setTimeout(() => {
      S.timer = null;
      if (!S.playing) return;
      moveTo(S.index + 1);
      if (S.index >= S.ticks.length - 1) {
        S.playing = false;
        S.paused = false;
        renderTimeline();
      } else schedule();
    }, S.dwell * 1000);
  }
  function togglePlay() {
    if (S.playing) {
      stopPlayback();
      return;
    }
    if (!S.dwellValid || S.ticks.length < 2) return;
    if (S.index >= S.ticks.length - 1) moveTo(0, { rewind: true });
    S.playing = true;
    S.paused = false;
    renderTimeline();
    schedule();
  }
  function renderTimeline() {
    const count = S.ticks.length;
    const slider = byId("cutoff");
    slider.max = String(Math.max(0, count - 1));
    slider.value = String(S.index);
    slider.disabled = count < 2;
    const play = byId("play");
    play.disabled = count < 2 || !S.dwellValid;
    play.textContent = S.playing ? "Pause" : S.paused ? "Resume" : "Play";
    play.setAttribute("aria-pressed", String(S.playing));
    if (!count) {
      byId("clock-time").textContent = "--:--:--";
      byId("clock-date").textContent = "No supported event time";
      slider.setAttribute("aria-valuetext", "No checkpoints");
      byId("timeline-status").textContent = "No supported event times: nothing is placed on the timeline. Undated context is available through the filter.";
      return;
    }
    const clock = M.formatClock(cutoff());
    byId("clock-time").textContent = clock.time;
    byId("clock-date").textContent = `${clock.day} ${clock.weekday} ${clock.month} ${clock.year}`;
    slider.setAttribute("aria-valuetext", M.formatUtc(cutoff()));
    const window_ = S.previous === null ? `initial/rewind window (${M.formatUtc(cutoff() - 1)}, ${M.formatUtc(cutoff())}]` :
      `forward window (${M.formatUtc(S.since)}, ${M.formatUtc(cutoff())}]`;
    const playable = count < 2 ? " Fewer than two checkpoints: not a playable sequence." : "";
    const dwell = S.dwellValid ? "" : " Invalid duration: enter 0.001 to 2147483 seconds; playback disabled.";
    byId("timeline-status").textContent =
      `Checkpoint ${S.index + 1} / ${count}; cumulative through cutoff (inclusive); ${window_}.${playable}${dwell}`;
  }

  // ------------------------------------------------------------------ filters
  function buildTypeFilters() {
    const box = byId("filter-types");
    box.replaceChildren();
    if (!S.model) return;
    const types = [...new Set([...S.model.nodes.values()].map((node) => node.type))].sort();
    types.forEach((type) => {
      const input = el("input", { type: "checkbox", "data-type": type });
      input.checked = !S.filters.hiddenTypes.has(type);
      input.addEventListener("change", () => {
        if (input.checked) S.filters.hiddenTypes.delete(type);
        else S.filters.hiddenTypes.add(type);
        filtersChanged();
      });
      box.append(el("label", { class: "type-option" }, input,
        el("span", { class: "swatch", "aria-hidden": "true", style: { background: M.typeColor(type) } }), type));
    });
  }
  function filtersChanged() {
    stopPlayback(false);
    S.selection = null;
    S.page.evidence = 0;
    S.page.objects = 0;
    renderAll();
  }
  function applyCeilings() {
    const settings = window.ArdexShell ? window.ArdexShell.settings() : { tlp: "", pap: "" };
    S.filters.tlp = settings.tlp;
    S.filters.pap = settings.pap;
  }
  function syncFilterInputs() {
    byId("filter-search").value = S.filters.search;
    byId("filter-evidence").checked = S.filters.evidenceOnly;
    byId("filter-uncurated").checked = S.filters.uncurated;
    byId("filter-undated").checked = S.filters.undated;
    buildTypeFilters();
  }

  // ------------------------------------------------------------------ rendering entry point
  function renderAll() {
    const data = Boolean(S.model);
    byId("workspace").hidden = !data;
    byId("empty-state").hidden = data;
    renderConnection();
    if (!data) {
      document.body.classList.remove("mission-focus");
      return;
    }
    S.view = M.state(S.model, cutoff(), S.since, S.filters);
    const key = `${cutoff()}|${S.since}|${filtersKey()}|${S.tab}`;
    const changed = key !== S.viewKey;
    if (changed) S.userPanned = {};
    S.viewKey = key;
    renderContext();
    renderTimeline();
    renderFilterStatus();
    renderAgents();
    renderTabs();
    const panel = S.tab;
    if (GRAPH_TABS.includes(panel)) renderGraph(panel, changed);
    else RENDER[panel]();
    renderInspector();
  }

  function renderContext() {
    const s = S.model.snapshot;
    const curated = s.stix.filter((item) => item.curated).length;
    const entries = [
      ["Namespace", s.context.namespace_id], ["Threat actor", s.context.threat_actor_key],
      ["Campaign", `${s.context.campaign_key} (${s.context.campaign_id})`], ["Attack", s.context.attack_key],
      ["Mode", s.context.mode], ["Handling (most restrictive)", handlingText(s.handling)],
      ["Generated (UTC)", s.generated_at], ["Producer", s.producer],
      ["Content", `${s.stix.length} STIX objects (${curated} curated, ${s.stix.length - curated} uncurated), ` +
        `${s.records.length} records, ${s.documents.length} documents, ${s.source.file_count} files`],
      ["Data", "Public synthetic data only; authority not verified"],
    ];
    byId("context-list").replaceChildren(...entries.map(([term, value]) =>
      el("div", {}, el("dt", { text: term }), el("dd", { text: value }))));
  }

  function renderFilterStatus() {
    const shown = [...S.view.nodes.values()].filter((value) => value.shown).length;
    const defaults = filtersKey() === DEFAULT_FILTERS_KEY;
    byId("filter-badge").textContent = defaults ? "DEFAULTS" : "FILTERED";
    byId("filter-status").textContent = `${shown} of ${S.model.nodes.size} objects visible at this cutoff. ` +
      `Filters change visibility, not event-population totals (N = ${S.model.population} measured events). ` +
      "Markings belong to the data; filters grant no disclosure or action authority.";
  }

  function renderAgents() {
    const latest = new Map();
    for (const item of records("activity")) {
      const time = M.parseTime(item.record.occurred_at).ms;
      const prior = latest.get(item.role);
      if (time !== null && (!prior || time > prior.time)) latest.set(item.role, { item, time });
    }
    byId("agent-list").replaceChildren(...M.ROLES.map((role) => {
      const entry = latest.get(role);
      if (!entry) return el("li", { class: "agent idle" }, el("strong", { text: role }), el("span", { class: "muted", text: "No recorded activity." }));
      const after = entry.time > cutoff();
      return el("li", { class: "agent" }, el("strong", { text: role }),
        el("span", { class: "agent-meta", text: `${M.formatUtc(entry.time)} · ${entry.item.record.action}` }),
        el("span", { text: entry.item.record.summary }),
        entry.item.record.blocker ? el("span", { class: "blocker", text: `Blocker: ${entry.item.record.blocker}` }) : null,
        after ? el("span", { class: "badge", text: "after timeline cutoff" }) : null);
    }));
  }

  // ------------------------------------------------------------------ tabs
  const TAB_IDS = [...document.querySelectorAll('[role="tab"]')].map((tab) => tab.dataset.tab);
  function renderTabs() {
    document.querySelectorAll('[role="tab"]').forEach((tab) => {
      const selected = tab.dataset.tab === S.tab;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => { panel.hidden = panel.id !== `panel-${S.tab}`; });
    const graph = GRAPH_TABS.includes(S.tab);
    byId("inspector").hidden = !graph;
    byId("layout").classList.toggle("with-inspector", graph && byId("inspector").open);
    if (!graph) document.body.classList.remove("mission-focus");
  }
  function selectTab(tab, focus = false) {
    if (tab === S.tab) return;
    stopPlayback(false);
    S.tab = tab;
    if (S.selection && !S.selection.manual) S.selection = null;
    renderAll();
    if (focus) byId(`tab-${tab}`).focus();
  }

  // ------------------------------------------------------------------ selection and auto-follow
  function eligibleIds(tab) {
    if (!S.view) return new Set();
    if (tab === "attack") return S.attackIds || new Set();
    if (tab === "infrastructure") return S.infraIds || new Set();
    return new Set([...S.view.nodes].filter(([, value]) => value.shown).map(([id]) => id));
  }
  function follow(tab) {
    if (!byId("inspector").open || (S.selection && S.selection.manual)) return;
    const eligible = eligibleIds(tab);
    const preferred = S.selection && S.selection.kind === "node" ? S.selection.id : null;
    const id = M.autoFollow(S.model, S.view, (node) => eligible.has(node.id) &&
      (tab !== "infrastructure" || node.victim), preferred);
    S.selection = id ? { kind: "node", id, manual: false } : null;
  }
  function select(kind, id) {
    stopPlayback(false);
    S.selection = { kind, id, manual: true };
    S.page.evidence = 0;
    byId("inspector").open = true;
    renderAll();
  }

  // ------------------------------------------------------------------ graph frames, pan and zoom
  function frame(tab) {
    const panel = byId(`panel-${tab}`);
    let existing = panel.querySelector(".graph-frame");
    if (existing) return existing;
    const tools = el("div", { class: "graph-tools", role: "group", "aria-label": "Graph controls" },
      el("button", { type: "button", text: "−", "aria-label": "Zoom out", on: { click: () => zoom(tab, 1 / 1.25) } }),
      el("button", { type: "button", text: "+", "aria-label": "Zoom in", on: { click: () => zoom(tab, 1.25) } }),
      el("button", { type: "button", text: "Fit", on: { click: () => fit(tab) } }),
      el("button", { type: "button", class: "focus-toggle", text: "Focus graph", "aria-pressed": "false",
        on: { click: () => setFocus(!document.body.classList.contains("mission-focus")) } }));
    const canvas = el("div", { class: `graph-canvas ${tab}-canvas`, tabindex: "0",
      "aria-label": `${tab} graph canvas. Drag to pan, wheel or plus/minus to zoom.` });
    const legend = el("details", { class: "legend" }, el("summary", { text: "Legend" }), el("div", { class: "legend-body" }));
    legend.open = S.legendOpen[tab] ?? (tab === "relationship" && window.innerWidth >= 1200);
    legend.addEventListener("toggle", () => { S.legendOpen[tab] = legend.open; });
    const empty = el("p", { class: "empty-note graph-empty", role: "status" });
    existing = el("div", { class: "graph-frame" }, tools, empty, el("div", { class: "graph-stage" }, canvas, legend));
    panel.append(existing);
    if (typeof ResizeObserver === "function" && tab !== "attack") {
      let last = "";
      new ResizeObserver(() => {
        const size = `${canvas.clientWidth}x${canvas.clientHeight}`;
        if (size === last || !canvas.clientWidth) return;
        last = size;
        if (S.userPanned[tab]) applyViewport(tab);
        else fit(tab);
      }).observe(canvas);
    }
    canvas.addEventListener("keydown", (event) => {
      const step = event.shiftKey ? 100 : 30;
      const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      if (event.key === "+" || event.key === "=") zoom(tab, 1.25);
      else if (event.key === "-") zoom(tab, 1 / 1.25);
      else if (moves[event.key] && tab !== "attack") pan(tab, ...moves[event.key]);
      else return;
      event.preventDefault();
    });
    return existing;
  }
  function canvasSize(tab) {
    const canvas = byId(`panel-${tab}`)?.querySelector(".graph-canvas");
    const [w, h] = GRAPH_SIZE[tab] || [800, 600];
    return [Math.max(canvas?.clientWidth || 0, 1) > 1 ? canvas.clientWidth : w,
      Math.max(canvas?.clientHeight || 0, 1) > 1 ? canvas.clientHeight : h];
  }
  // Keeps relationship labels legible when zoomed out; flow text keeps a 16 px floor via the fit minimum.
  function labelScale(k) {
    return Math.max(1, 0.9 / k);
  }
  function viewport(tab) {
    if (!S.viewports[tab]) S.viewports[tab] = { x: 0, y: 0, k: 1, fitted: false };
    return S.viewports[tab];
  }
  function applyViewport(tab) {
    const canvas = byId(`panel-${tab}`).querySelector(".graph-canvas");
    const v = viewport(tab);
    if (tab === "attack") {
      const inner = canvas.querySelector(".flow-columns");
      if (inner) inner.style.setProperty("transform", `scale(${v.k})`);
      return;
    }
    const root = canvas.querySelector("svg.graph-svg");
    const group = canvas.querySelector("g.viewport");
    if (!root || !group) return;
    const [w, h] = canvasSize(tab);
    root.setAttribute("viewBox", `0 0 ${w} ${h}`);
    group.setAttribute("transform", `translate(${v.x.toFixed(2)} ${v.y.toFixed(2)}) scale(${v.k.toFixed(4)})`);
    if (tab === "relationship") root.style.setProperty("--label-scale", labelScale(v.k).toFixed(3));
  }
  function zoom(tab, factor, cx, cy) {
    const v = viewport(tab);
    const [w, h] = canvasSize(tab);
    const k = Math.max(0.15, Math.min(6, v.k * factor));
    const px = cx ?? w / 2;
    const py = cy ?? h / 2;
    v.x = px - (px - v.x) * (k / v.k);
    v.y = py - (py - v.y) * (k / v.k);
    v.k = k;
    S.userPanned[tab] = true;
    applyViewport(tab);
  }
  function pan(tab, dx, dy) {
    const v = viewport(tab);
    v.x += dx;
    v.y += dy;
    S.userPanned[tab] = true;
    applyViewport(tab);
  }
  function fit(tab, boxes) {
    const v = viewport(tab);
    if (tab === "attack") {
      v.k = 1;
      applyViewport(tab);
      return;
    }
    const bounds = boxes || S.bounds?.[tab];
    const [w, h] = canvasSize(tab);
    if (!bounds) return;
    const margin = 24;
    const floor = tab === "infrastructure" ? 0.9 : 0.15;
    const k = Math.max(floor, Math.min(1.6, Math.min((w - 2 * margin) / Math.max(bounds.w, 1),
      (h - 2 * margin) / Math.max(bounds.h, 1))));
    v.k = k;
    v.x = bounds.w * k <= w ? w / 2 - (bounds.x + bounds.w / 2) * k : margin - bounds.x * k;
    v.y = bounds.h * k <= h ? h / 2 - (bounds.y + bounds.h / 2) * k : margin - bounds.y * k;
    v.fitted = true;
    applyViewport(tab);
  }
  function centerOn(tab, point) {
    if (!point || S.userPanned[tab] || tab === "attack") return;
    const v = viewport(tab);
    const [w, h] = canvasSize(tab);
    v.x = w / 2 - point.x * v.k;
    v.y = h / 2 - point.y * v.k;
    applyViewport(tab);
  }
  function svgPoint(element, event) {
    const matrix = element.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    return { x: (event.clientX - matrix.e) / matrix.a, y: (event.clientY - matrix.f) / matrix.d };
  }
  function interactive(tab, root) {
    let drag = null;
    root.addEventListener("pointerdown", (event) => {
      if (event.target.closest(".hit")) return;
      drag = { id: event.pointerId, start: svgPoint(root, event), v: { ...viewport(tab) } };
      root.setPointerCapture(event.pointerId);
    });
    root.addEventListener("pointermove", (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      const point = svgPoint(root, event);
      const v = viewport(tab);
      v.x = drag.v.x + point.x - drag.start.x;
      v.y = drag.v.y + point.y - drag.start.y;
      S.userPanned[tab] = true;
      applyViewport(tab);
    });
    const end = (event) => { if (drag && drag.id === event.pointerId) drag = null; };
    root.addEventListener("pointerup", end);
    root.addEventListener("pointercancel", end);
    root.addEventListener("wheel", (event) => {
      event.preventDefault();
      const point = svgPoint(root, event);
      zoom(tab, event.deltaY < 0 ? 1.15 : 1 / 1.15, point.x, point.y);
    }, { passive: false });
  }
  function setFocus(on) {
    document.body.classList.toggle("mission-focus", on);
    document.querySelectorAll(".focus-toggle").forEach((button) => {
      button.setAttribute("aria-pressed", String(on));
      button.textContent = on ? "Exit focus (Esc)" : "Focus graph";
    });
  }

  // ------------------------------------------------------------------ graph rendering
  function renderGraph(tab, changed) {
    const box = frame(tab);
    const canvas = box.querySelector(".graph-canvas");
    const blink = changed || S.blinkKey[tab] !== S.viewKey;
    S.blinkKey[tab] = S.viewKey;
    const motion = blink ? "blink" : "steady";
    if (tab === "relationship") renderRelationship(box, canvas, motion);
    else if (tab === "attack") renderAttack(box, canvas, motion);
    else renderInfrastructure(box, canvas, motion);
    renderLegend(tab, box.querySelector(".legend-body"));
  }
  let markerCount = 0;
  function markerDefs(prefix) {
    return svg("defs", {}, svg("marker", { id: `${prefix}-arrow`, viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "7",
      markerHeight: "7", orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" },
    svg("path", { d: "M0,0 L10,5 L0,10 z", fill: "#2A1449" })),
    svg("marker", { id: `${prefix}-arrow-large`, viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "14",
      markerHeight: "14", orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" },
    svg("path", { d: "M0,0 L10,5 L0,10 z", fill: "#2A1449" })));
  }
  function nodeColor(value) {
    const base = M.impactColor(value.impact);
    return value.current || value.undated ? base : M.dim(base);
  }
  function shapeFor(type, sco, geometry, extra = 0) {
    if (M.RECT_TYPES.has(type)) {
      const w = geometry.box + extra * 2;
      const h = 42 + extra * 2;
      return { tag: "rect", attrs: { x: -w / 2, y: -h / 2, width: w, height: h, rx: 6 }, half: h / 2, halfW: w / 2 };
    }
    const r = geometry.radius + extra;
    if (sco) {
      const d = r * 1.25;
      return { tag: "polygon", attrs: { points: `0,${-d} ${d},0 0,${d} ${-d},0` }, half: d, halfW: d };
    }
    return { tag: "circle", attrs: { r }, half: r, halfW: r };
  }
  function wrap(text, width = 22, lines = 2) {
    const words = String(text).split(/\s+/);
    const out = [];
    let line = "";
    for (const word of words) {
      if ((line + " " + word).trim().length > width && line) {
        out.push(line);
        line = word;
      } else line = (line + " " + word).trim();
      if (out.length === lines) break;
    }
    if (out.length < lines && line) out.push(line);
    if (out.join(" ").length < String(text).length) out[out.length - 1] = out[out.length - 1].slice(0, width - 1) + "…";
    return out;
  }
  function edgeLine(a, b, ra, rb) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.max(Math.hypot(dx, dy), 0.01);
    const ux = dx / length;
    const uy = dy / length;
    return { x1: a.x + ux * ra, y1: a.y + uy * ra, x2: b.x - ux * (rb + 4), y2: b.y - uy * (rb + 4) };
  }

  function renderRelationship(box, canvas, motion) {
    const shown = [...S.view.nodes].filter(([, value]) => value.shown).map(([id]) => id);
    const shownEdges = S.model.edges.filter((edge) => S.view.edges.get(edge.id).shown);
    byId("relationship-count").textContent = `${shown.length} nodes / ${shownEdges.length} links`;
    const empty = box.querySelector(".graph-empty");
    empty.hidden = shown.length > 0;
    empty.textContent = "No objects match the filters at this cutoff. Adjust filters, enable undated context or move the cutoff.";
    follow("relationship");
    const [w, h] = canvasSize("relationship");
    const root = svg("svg", { viewBox: `0 0 ${w} ${h}`, class: "graph-svg", role: "group",
      "aria-label": `Relationship graph with ${shown.length} visible objects` });
    const group = svg("g", { class: "viewport" });
    root.append(markerDefs("rel"), svg("rect", { x: 0, y: 0, width: "100%", height: "100%", fill: "transparent" }), group);
    const edgesLayer = svg("g", { class: "edges" });
    const nodesLayer = svg("g", { class: "nodes" });
    group.append(edgesLayer, nodesLayer);
    const radius = new Map();
    for (const id of shown) {
      const node = S.model.nodes.get(id);
      radius.set(id, shapeFor(node.type, node.sco, S.view.nodes.get(id).geometry).half);
    }
    for (const edge of shownEdges) {
      const value = S.view.edges.get(edge.id);
      const a = S.layout.get(edge.source);
      const b = S.layout.get(edge.target);
      if (!a || !b || edge.source === edge.target) continue;
      const line = edgeLine(a, b, radius.get(edge.source), radius.get(edge.target));
      const width = value.geometry.edge;
      const color = value.current || value.undated ? M.impactColor(value.impact) : M.dim(M.impactColor(value.impact));
      const selected = S.selection?.kind === "edge" && S.selection.id === edge.id;
      const dash = edge.kind === "embedded" ? "8 6" : null;
      const g = svg("g", { class: `edge ${edge.kind}${selected ? " selected" : ""}` });
      if (value.current) {
        g.append(svg("line", { ...line, stroke: CURRENT_OUTLINE, "stroke-width": width + 4, "stroke-dasharray": dash,
          class: `current-outline ${motion}` }));
      }
      if (selected) g.append(svg("line", { ...line, stroke: "#4d1d82", "stroke-width": width + 8, opacity: 0.35 }));
      g.append(svg("line", { ...line, stroke: color, "stroke-width": width, "stroke-dasharray": dash, "marker-end": "url(#rel-arrow)" }));
      const hit = svg("line", { ...line, stroke: "transparent", "stroke-width": Math.max(width, 12), class: "hit",
        tabindex: "0", role: "button", "aria-label": edgeText(edge, value) });
      hit.append(svg("title", { text: edgeText(edge, value) }));
      hit.addEventListener("click", () => select("edge", edge.id));
      hit.addEventListener("keydown", (event) => activate(event, () => select("edge", edge.id)));
      g.append(hit);
      if (edge.kind === "relationship") {
        g.append(svg("text", { x: (line.x1 + line.x2) / 2, y: (line.y1 + line.y2) / 2 - 4, class: "edge-label",
          "text-anchor": "middle", text: edge.label }));
      }
      edgesLayer.append(g);
    }
    for (const id of shown) {
      const node = S.model.nodes.get(id);
      const value = S.view.nodes.get(id);
      const p = S.layout.get(id);
      const geometry = value.geometry;
      const shape = shapeFor(node.type, node.sco, geometry);
      const selected = S.selection?.kind === "node" && S.selection.id === id;
      const g = svg("g", { class: `node hit${selected ? " selected" : ""}`, transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`,
        tabindex: "0", role: "button", "aria-label": `${node.type} ${node.label}, ${value.label}${value.current ? ", current" : ""}` });
      if (selected) {
        const ring = shapeFor(node.type, node.sco, geometry, 9);
        g.append(svg(ring.tag, { ...ring.attrs, fill: "none", stroke: "#4d1d82", "stroke-width": 3, "stroke-dasharray": "4 3" }));
      }
      if (value.current) {
        const outline = shapeFor(node.type, node.sco, geometry, 4);
        g.append(svg(outline.tag, { ...outline.attrs, fill: "none", stroke: CURRENT_OUTLINE, "stroke-width": 3,
          class: `current-outline ${motion}` }));
      }
      g.append(svg(shape.tag, { ...shape.attrs, fill: nodeColor(value), stroke: M.typeColor(node.type), "stroke-width": 3 }));
      g.append(svg("title", { text: `${node.label}\n${node.id}` }));
      const lines = wrap(node.label);
      const top = shape.half + 2;
      const line = (i) => `${(1 + i * 1.15).toFixed(2)}em`;
      lines.forEach((text, i) => g.append(svg("text", { y: top, dy: line(i), class: "node-label", "text-anchor": "middle", text })));
      const extra = [value.label, node.curated ? null : "uncurated"].filter(Boolean).join(" · ");
      g.append(svg("text", { y: top, dy: line(lines.length), class: "node-count", "text-anchor": "middle", text: extra }));
      if (node.verdict) {
        g.append(svg("text", { y: top, dy: line(lines.length + 1), class: "verdict-text", "text-anchor": "middle",
          fill: VERDICT_COLORS[node.verdict], text: `[${node.verdict}]` }));
      }
      g.addEventListener("click", () => select("node", id));
      g.addEventListener("keydown", (event) => activate(event, () => select("node", id)));
      nodesLayer.append(g);
    }
    canvas.replaceChildren(root);
    interactive("relationship", root);
    const points = shown.map((id) => S.layout.get(id));
    S.bounds = S.bounds || {};
    S.bounds.relationship = points.length ? bounds(points.map((p) => ({ x: p.x - 60, y: p.y - 50, w: 120, h: 110 }))) : null;
    if (!viewport("relationship").fitted) fit("relationship");
    else applyViewport("relationship");
    if (S.selection && !S.selection.manual) centerOn("relationship", S.layout.get(S.selection.id));
  }
  function bounds(boxes) {
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
  }
  function activate(event, fn) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fn();
    }
  }
  function edgeText(edge, value) {
    return `${label(edge.source)} -> ${edge.label} -> ${label(edge.target)} [${value.impactVector || "impact N/A"}]`;
  }

  function renderAttack(box, canvas, motion) {
    const flows = M.attackFlow(S.model);
    const displayed = new Set();
    const columns = [];
    let actions = 0;
    for (const flow of flows) {
      const setValue = S.view.nodes.get(flow.set.id);
      const cards = [];
      for (const action of flow.actions) {
        const value = S.view.nodes.get(action.technique.id);
        if (!value.shown) continue;
        actions += 1;
        displayed.add(action.technique.id);
        const assets = action.assets.filter((id) => S.view.nodes.get(id)?.shown);
        assets.forEach((id) => displayed.add(id));
        const selected = S.selection?.kind === "node" && S.selection.id === action.technique.id;
        const card = el("article", { class: `flow-card${value.current ? ` current ${motion}` : " past"}${selected ? " selected" : ""}`,
          style: { width: `${value.geometry.card}px` }, tabindex: "0", role: "button",
          "aria-label": `${action.technique.label}, ${value.label}`,
          on: { click: () => select("node", action.technique.id), keydown: (e) => activate(e, () => select("node", action.technique.id)) } },
        el("p", { class: "flow-context", text: flow.set.label }),
        el("h4", { text: action.technique.object.name || action.technique.label }),
        el("p", { class: "flow-ids", text: [`ATT&CK ${action.attack.join(", ") || "unmapped"}`, action.capec.length ? `CAPEC ${action.capec.join(", ")}` : "CAPEC none recorded"].join(" · ") }),
        el("p", { class: "flow-tactics", text: `Tactics: ${action.tactics.join(", ") || "none recorded"}` }),
        el("p", { class: "flow-count", text: value.label }),
        el("p", {}, impactBadge(value.impact, value.impactVector),
          el("span", { class: "impact-fill", "aria-hidden": "true", style: { background: nodeColor(value) } })),
        el("div", { class: "asset-list", "aria-label": "Recorded targets" }, assets.length ? assets.map((id) => {
          const asset = S.model.nodes.get(id);
          return el("button", { type: "button", class: `chip asset${asset.victim ? " victim" : ""}`, text: `${asset.label}${asset.victim && !/\(victim\)/i.test(asset.label) ? " (victim)" : ""}`,
            on: { click: (event) => { event.stopPropagation(); select("node", id); } } });
        }) : el("span", { class: "muted", text: "No recorded target in the supporting groups." })));
        cards.push(card);
      }
      if (!cards.length && (S.filters.evidenceOnly || !setValue.shown)) continue;
      columns.push(el("div", { class: "flow-column" },
        S.filters.evidenceOnly ? null : el("div", { class: `flow-entry${setValue.current ? ` current ${motion}` : ""}` },
          el("p", { class: "eyebrow", text: flow.set.type }), el("h4", { text: flow.set.label }),
          el("p", { class: "flow-count", text: setValue.shown ? setValue.label : "not visible at this cutoff" })),
        cards.length ? cards : el("p", { class: "empty-note", text: "No supported action visible for this activity set." })));
    }
    S.attackIds = displayed;
    byId("attack-count").textContent = `${columns.length} activity sets / ${actions} actions`;
    const empty = box.querySelector(".graph-empty");
    empty.hidden = actions > 0;
    empty.textContent = flows.length ? "No supported ATT&CK action is visible at this cutoff with these filters." :
      "No campaign or intrusion-set with a uses relationship to an attack-pattern in this export.";
    follow("attack");
    canvas.replaceChildren(el("div", { class: "flow-columns" }, columns));
    applyViewport("attack");
  }

  function renderInfrastructure(box, canvas, motion) {
    const flow = M.infrastructureFlow(S.model);
    const value = (id) => S.view.nodes.get(id);
    const links = flow.links.filter((link) => {
      if (!value(link.source)?.shown || !value(link.target)?.shown) return false;
      return link.kind === "measured" ? value(link.id).shown : S.view.edges.get(link.id)?.shown;
    });
    const linked = new Set(links.flatMap((link) => [link.source, link.target]));
    const items = flow.items.filter((item) => value(item.id)?.shown &&
      (!S.filters.evidenceOnly || item.victim || linked.has(item.id)));
    const visibleIds = new Set(items.map((item) => item.id));
    const shownLinks = links.filter((link) => visibleIds.has(link.source) && visibleIds.has(link.target));
    S.infraIds = new Set(items.filter((item) => item.victim).map((item) => item.id));
    byId("infrastructure-count").textContent = `${items.length} assets / ${shownLinks.length} links`;
    const empty = box.querySelector(".graph-empty");
    empty.hidden = items.length > 0;
    empty.textContent = flow.items.length ? "No asset is visible at this cutoff with these filters." :
      "No infrastructure members, network traffic or asset-to-asset relationships in this export.";
    follow("infrastructure");
    const columns = [];
    const victims = flow.enclosures.filter((e) => e.victim);
    const others = flow.enclosures.filter((e) => !e.victim);
    for (const enclosure of [...victims, ...others]) {
      const members = items.filter((item) => item.enclosure === enclosure.id);
      if (members.length) columns.push({ enclosure, members });
    }
    const outside = items.filter((item) => !item.enclosure);
    if (outside.length) columns.push({ enclosure: null, members: outside });
    const positions = new Map();
    const colWidth = 400;
    const COLUMN_GAP = 150;
    const cardH = 84;
    const gap = 22;
    const elements = [];
    columns.forEach((column, ci) => {
      const x = 30 + ci * (colWidth + COLUMN_GAP);
      const height = 80 + column.members.length * (cardH + gap);
      const record = column.enclosure && S.model.snapshot.records.find((r) => r.kind === "victim-infrastructure" &&
        r.record.stix_infrastructure_ref === column.enclosure.id);
      const title = column.enclosure ? column.enclosure.node.label : "Outside known infrastructure";
      const qualifier = column.enclosure ? (column.enclosure.victim ?
        `Victim boundary (consists-of); hosting ${record?.record.hosting || "unknown"}` : "Reported boundary (consists-of), not victim") :
        "No recorded boundary; hosting unknown";
      const boxEl = svg("g", { class: `enclosure${column.enclosure?.victim ? " victim" : ""}${column.enclosure ? "" : " outside"}` },
        svg("rect", { x, y: 20, width: colWidth, height, rx: 12 }),
        svg("text", { x: x + 14, y: 48, class: "enclosure-title", text: title.length > 34 ? title.slice(0, 33) + "…" : title },
          svg("title", { text: title })),
        svg("text", { x: x + 14, y: 72, class: "enclosure-note", text: qualifier.length > 44 ? qualifier.slice(0, 43) + "…" : qualifier },
          svg("title", { text: qualifier })));
      elements.push(boxEl);
      column.members.forEach((item, i) => {
        positions.set(item.id, { x: x + colWidth / 2, y: 100 + i * (cardH + gap) + cardH / 2, w: colWidth - 30, h: cardH });
      });
    });
    const height = Math.max(400, ...[...positions.values()].map((p) => p.y + p.h / 2 + 40));
    const [vw, vh] = canvasSize("infrastructure");
    const root = svg("svg", { viewBox: `0 0 ${vw} ${vh}`, class: "graph-svg", role: "group",
      "aria-label": `Infrastructure flow with ${items.length} assets` });
    const group = svg("g", { class: "viewport" });
    root.append(markerDefs("infra"), svg("rect", { x: 0, y: 0, width: "100%", height: "100%", fill: "transparent" }), group);
    group.append(...elements);
    const linkLayer = svg("g", { class: "edges" });
    for (const link of shownLinks) {
      const a = positions.get(link.source);
      const b = positions.get(link.target);
      const v = link.kind === "measured" ? value(link.id) : S.view.edges.get(link.id);
      const sameColumn = Math.abs(a.x - b.x) < 1;
      const start = sameColumn ? { x: a.x + a.w / 2, y: a.y } : { x: a.x + Math.sign(b.x - a.x) * a.w / 2, y: a.y };
      const end = sameColumn ? { x: b.x + b.w / 2 + 6, y: b.y } : { x: b.x - Math.sign(b.x - a.x) * (b.w / 2 + 6), y: b.y };
      const path = sameColumn ? `M${start.x},${start.y} C${start.x + 60},${start.y} ${end.x + 60},${end.y} ${end.x},${end.y}` :
        `M${start.x},${start.y} C${(start.x + end.x) / 2},${start.y} ${(start.x + end.x) / 2},${end.y} ${end.x},${end.y}`;
      const width = Math.max(2, v.geometry.edge);
      const dash = link.kind === "reported" ? "9 6" : null;
      const selected = S.selection && S.selection.id === link.id;
      const color = v.current ? M.impactColor(v.impact) : M.dim(M.impactColor(v.impact));
      const g = svg("g", { class: `edge ${link.kind}${selected ? " selected" : ""}` });
      if (v.current) g.append(svg("path", { d: path, fill: "none", stroke: CURRENT_OUTLINE, "stroke-width": width + 4, "stroke-dasharray": dash, class: `current-outline ${motion}` }));
      g.append(svg("path", { d: path, fill: "none", stroke: color, "stroke-width": width, "stroke-dasharray": dash, "marker-end": "url(#infra-arrow-large)" }));
      const text = `${label(link.source)} -> ${link.kind === "measured" ? "network traffic" : link.label} -> ${label(link.target)} [${v.impactVector || "impact N/A"}] (${link.kind})`;
      const hit = svg("path", { d: path, fill: "none", stroke: "transparent", "stroke-width": 14, class: "hit", tabindex: "0", role: "button", "aria-label": text },
        svg("title", { text }));
      const pick = () => (link.kind === "measured" ? select("node", link.id) : select("edge", link.id));
      hit.addEventListener("click", pick);
      hit.addEventListener("keydown", (event) => activate(event, pick));
      g.append(hit, svg("text", { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 - 8, class: "edge-label", "text-anchor": "middle",
        text: `${link.kind === "measured" ? "measured" : "reported"} · ${v.count === null ? "n: unknown" : `n: ${v.count}`}` }));
      linkLayer.append(g);
    }
    const cardLayer = svg("g", { class: "nodes" });
    for (const item of items) {
      const p = positions.get(item.id);
      const v = value(item.id);
      const selected = S.selection?.kind === "node" && S.selection.id === item.id;
      const g = svg("g", { class: `node hit${selected ? " selected" : ""}`, tabindex: "0", role: "button",
        "aria-label": `${item.node.type} ${item.node.label}${item.victim ? " victim asset" : ""}, ${v.label}` });
      if (selected) g.append(svg("rect", { x: p.x - p.w / 2 - 8, y: p.y - p.h / 2 - 8, width: p.w + 16, height: p.h + 16, rx: 12, fill: "none", stroke: "#4d1d82", "stroke-width": 3, "stroke-dasharray": "4 3" }));
      if (v.current) g.append(svg("rect", { x: p.x - p.w / 2 - 4, y: p.y - p.h / 2 - 4, width: p.w + 8, height: p.h + 8, rx: 10, fill: "none", stroke: CURRENT_OUTLINE, "stroke-width": 3, class: `current-outline ${motion}` }));
      g.append(svg("rect", { x: p.x - p.w / 2, y: p.y - p.h / 2, width: p.w, height: p.h, rx: 8, fill: nodeColor(v), stroke: M.typeColor(item.node.type), "stroke-width": item.victim ? 4 : 2 }));
      g.append(svg("rect", { x: p.x - p.w / 2 + 6, y: p.y - p.h / 2 + 6, width: p.w - 12, height: p.h - 12, rx: 6, fill: "#ffffff", opacity: 0.9 }));
      g.append(svg("text", { x: p.x, y: p.y - 12, class: "card-title", "text-anchor": "middle", text: item.node.label.length > 32 ? item.node.label.slice(0, 31) + "…" : item.node.label }));
      g.append(svg("text", { x: p.x, y: p.y + 10, class: "card-meta", "text-anchor": "middle",
        text: `${item.node.type}${item.victim ? " · victim asset" : " · observed context"} · ${v.label}` }));
      if (item.node.verdict) g.append(svg("text", { x: p.x, y: p.y + 30, class: "verdict-text", "text-anchor": "middle", fill: VERDICT_COLORS[item.node.verdict], text: `[${item.node.verdict}]` }));
      g.append(svg("title", { text: `${item.node.label}\n${item.id}` }));
      g.addEventListener("click", () => select("node", item.id));
      g.addEventListener("keydown", (event) => activate(event, () => select("node", item.id)));
      cardLayer.append(g);
    }
    group.append(linkLayer, cardLayer);
    canvas.replaceChildren(root);
    interactive("infrastructure", root);
    S.bounds = S.bounds || {};
    S.bounds.infrastructure = columns.length ? { x: 10, y: 10, w: columns.length * (colWidth + COLUMN_GAP) - COLUMN_GAP + 40, h: height } : null;
    if (!viewport("infrastructure").fitted) fit("infrastructure");
    else applyViewport("infrastructure");
    if (S.selection && !S.selection.manual) centerOn("infrastructure", positions.get(S.selection.id));
  }

  // ------------------------------------------------------------------ legends (types/shapes first)
  function legendGlyph(kind, color, fill = "#ffffff") {
    const s = svg("svg", { width: 30, height: 22, viewBox: "0 0 30 22", "aria-hidden": "true", class: "glyph" });
    if (kind === "rect") s.append(svg("rect", { x: 2, y: 4, width: 26, height: 14, rx: 3, fill, stroke: color, "stroke-width": 2.5 }));
    else if (kind === "diamond") s.append(svg("polygon", { points: "15,1 26,11 15,21 4,11", fill, stroke: color, "stroke-width": 2.5 }));
    else if (kind === "circle") s.append(svg("circle", { cx: 15, cy: 11, r: 8, fill, stroke: color, "stroke-width": 2.5 }));
    else if (kind === "solid" || kind === "dashed") {
      markerCount += 1;
      s.append(markerDefs(`legend-${markerCount}`));
      s.append(svg("line", { x1: 2, y1: 11, x2: 26, y2: 11, stroke: color, "stroke-width": 3, "stroke-dasharray": kind === "dashed" ? "5 3" : null, "marker-end": `url(#legend-${markerCount}-arrow)` }));
    } else if (kind === "current") s.append(svg("circle", { cx: 15, cy: 11, r: 8, fill, stroke: CURRENT_OUTLINE, "stroke-width": 3 }));
    else if (kind === "enclosure") s.append(svg("rect", { x: 2, y: 2, width: 26, height: 18, rx: 4, fill: "#f3eef8", stroke: color, "stroke-width": 2, "stroke-dasharray": "4 2" }));
    return s;
  }
  function legendRow(glyph, text) {
    return el("li", {}, glyph, el("span", { text }));
  }
  function renderLegend(tab, body) {
    const parts = [];
    if (tab === "relationship") {
      const types = [...new Set([...S.view.nodes].filter(([, v]) => v.shown).map(([id]) => S.model.nodes.get(id).type))].sort();
      parts.push(el("h4", { text: "Node types (outline color) and shapes" }), el("ul", {},
        types.map((type) => legendRow(legendGlyph(M.RECT_TYPES.has(type) ? "rect" : M.SCO_TYPES.has(type) ? "diamond" : "circle", M.typeColor(type)), type))),
      el("p", { text: "Rectangle: incident, campaign, grouping, report, infrastructure. Diamond: cyber observable (SCO). Circle: other STIX domain objects." }));
      parts.push(el("h4", { text: "Links" }), el("ul", {},
        legendRow(legendGlyph("solid", "#2A1449"), "Solid: explicit STIX relationship, arrow from source_ref to target_ref."),
        legendRow(legendGlyph("dashed", "#2A1449"), "Dashed: embedded reference, arrow from the referencing object to the referenced object."),
        el("li", { text: "Neither is a proven attack path; direction is STIX reference direction, not attacker/victim role." })));
    } else if (tab === "attack") {
      parts.push(el("h4", { text: "Cards" }), el("ul", {},
        el("li", { text: "Column header: independent activity set (campaign / intrusion set); hidden in evidence-only mode." }),
        el("li", { text: "Card: one supported uses relationship to an ATT&CK technique, with ATT&CK/CAPEC ids, tactics and recorded targets." }),
        el("li", { text: "No arrows between actions: no causal sequence is recorded." })));
    } else {
      parts.push(el("h4", { text: "Assets and boundaries" }), el("ul", {},
        legendRow(legendGlyph("rect", M.typeColor("ipv4-addr")), "Card: asset or account; thick outline = victim asset (member of a victim-profile infrastructure)."),
        legendRow(legendGlyph("enclosure", "#4d1d82"), "Enclosure: recorded consists-of boundary. Logical grouping, not a network or trust zone."),
        el("li", { text: "Outside known infrastructure: no recorded boundary; hosting unknown, not on-premises." })),
      el("h4", { text: "Links" }), el("ul", {},
        legendRow(legendGlyph("solid", "#2A1449"), "Solid: measured network traffic, arrow from src_ref to dst_ref."),
        legendRow(legendGlyph("dashed", "#2A1449"), "Dashed: source-reported communicates-with relationship; count unknown.")));
    }
    parts.push(el("h4", { text: "Counts" }), el("ul", {},
      el("li", { text: `n: 12 = 12 distinct supporting events through the cutoff (union of groups, not additive across items). Size uses log scale over the full population N = ${S.model.population}.` }),
      el("li", { text: "n: 1* = source-backed item without a measured count; weight 1, not one measured event." }),
      el("li", { text: "undated = no supported event time; shown only with the undated filter, never current." })));
    parts.push(el("h4", { text: "Impact (fill / inner line)" }), el("ul", {},
      M.IMPACT_STOPS.map(([limit], index) => legendRow(legendGlyph("circle", "#2A1449", M.impactColor(limit)),
        index ? `score ${M.IMPACT_STOPS[index - 1][0] + 1}–${limit}` : "score 0 (assessed, no impact)")),
      legendRow(legendGlyph("circle", "#2A1449", M.IMPACT_UNKNOWN), "N/A: unknown or unassessed (grey). Not the same as assessed zero (lavender)."),
      el("li", { text: "Local ordinal model: maximum dimension weight, not CVSS, probability or severity." })));
    parts.push(el("h4", { text: "Time" }), el("ul", {},
      legendRow(legendGlyph("current", "#2A1449", M.impactColor(null)), "Current: new support in the selected window; dark outline that blinks three times on a new view, then stays solid (steady with reduced motion)."),
      legendRow(legendGlyph("circle", "#2A1449", M.dim(M.impactColor(null))), "Past: unchanged earlier support, colours faded (50% opacity)."),
      el("li", { text: "A forward window can include different event times: current items are not necessarily simultaneous or causal." })));
    parts.push(el("h4", { text: "Verdict tags" }), el("ul", {},
      ["compromised", "suspicious", "legitimate"].map((verdict) => el("li", {}, verdictTag(verdict), " latest recorded qualification"))));
    body.replaceChildren(...parts);
  }

  // ------------------------------------------------------------------ inspector
  const dnaOutcomes = () => {
    const map = new Map();
    for (const item of records("dna")) {
      for (const node of item.record.nodes || []) {
        for (const instance of node.observed_instances || []) {
          (instance.element_refs || []).forEach((ref) => {
            if (!map.has(ref)) map.set(ref, []);
            map.get(ref).push({ dna: item.record.dna_key, node });
          });
        }
      }
    }
    return map;
  };
  function explanation(group, owner) {
    const object = owner?.object || {};
    let text;
    if (group.kind === "measured" && group.type === "observed-data") {
      text = `${group.n} observation(s) recorded from ${object.first_observed} to ${object.last_observed}; placed at last_observed (aggregate end).`;
    } else if (group.kind === "measured") text = `Sighting count ${group.n}; placed at last_seen.`;
    else if (group.kind === "boundary") text = `Reported ${group.type} boundary (last_seen/first_seen); not an exact event time.`;
    else text = `Source-backed ${group.type} without a measured count (n: 1*); placed at its end/start time.`;
    if (object.description) text += ` Description: ${object.description}`;
    if (!group.curated) text += " Uncurated contribution.";
    return text;
  }
  function participants(item, groups) {
    const who = new Map();
    const where = new Map();
    const objects = S.model.objects;
    const add = (map, id, role) => { if (id && objects.has(id) && !map.has(id)) map.set(id, role); };
    const inspect = (object) => {
      if (!object) return;
      if (object.type === "network-traffic") {
        add(who, object.src_ref, "network-traffic src_ref");
        add(where, object.dst_ref, "network-traffic dst_ref");
      }
      if (object.type === "user-account") add(who, object.id, "user-account");
      if (object.type === "sighting") (object.where_sighted_refs || []).forEach((ref) => add(where, ref, "sighting where_sighted_refs"));
    };
    inspect(item?.object);
    for (const group of groups) {
      const owner = objects.get(group.objectId)?.object;
      inspect(owner);
      (owner?.object_refs || []).forEach((ref) => inspect(objects.get(ref)?.object));
    }
    return { who, where };
  }
  function participantList(map, empty) {
    if (!map.size) return el("p", { class: "empty-note", text: empty });
    return el("ul", { class: "plain-list" }, [...map].map(([id, role]) => el("li", {}, refChip(id), el("small", { text: `${role} · ${id}` }))));
  }
  function renderInspector() {
    const body = byId("inspector-body");
    if (!GRAPH_TABS.includes(S.tab)) {
      body.replaceChildren();
      return;
    }
    if (!S.selection) {
      body.replaceChildren(el("p", { class: "empty-note", role: "status", text: byId("inspector").open ?
        "No eligible current node at this cutoff; no automatic selection. Select a node or link to inspect it." +
        (S.tab === "infrastructure" ? " Infrastructure Flow follows victim assets only." : "") :
        "Select a node or link." }));
      return;
    }
    const { kind, id, manual } = S.selection;
    const node = kind === "node" ? S.model.nodes.get(id) : null;
    const edge = kind === "edge" ? S.model.edges.find((e) => e.id === id) : null;
    const value = node ? S.view.nodes.get(id) : S.view.edges.get(id);
    if ((!node && !edge) || !value) {
      body.replaceChildren(el("p", { class: "empty-note", text: "Selection is not available in this snapshot." }));
      return;
    }
    const support = node ? node.support : edge.support;
    const groups = [...support].map((gid) => S.model.groups.get(gid)).filter((g) => g && g.time <= cutoff())
      .sort((a, b) => Number(b.time > S.since) - Number(a.time > S.since) || b.time - a.time || a.id.localeCompare(b.id));
    const item = node ? node.item : edge.item;
    const heading = node ? [el("h3", { text: node.label }),
      el("p", { class: "muted", text: `${node.type} · ${id}` }),
      el("p", {}, el("span", { class: "badge", text: value.label }), " ", verdictTag(node.verdict), " ",
        impactBadge(value.impact, value.impactVector), " ", el("span", { class: "badge", text: value.current ? "current" : value.undated ? "undated" : "past" }),
        node.curated ? null : el("span", { class: "badge warning", text: "uncurated" }))] :
      [el("h3", { text: edgeText(edge, value) }),
        el("p", { class: "muted", text: `${edge.kind === "relationship" ? "Explicit STIX relationship" : `Embedded reference (${edge.label})`} · supporting count ${value.count === null ? (value.visible ? "n: 1*" : "unknown") : `n: ${value.count}`}` }),
        el("p", { class: "muted", text: `Impact basis: highest assessed impact of supporting events visible at the cutoff (${value.impactVector || "none assessed: N/A"}). A link is a reference, not proof of causality or an attack path.` })];
    const { who, where } = participants(item, groups);
    const outcomes = dnaOutcomes();
    const pages = Math.max(1, Math.ceil(groups.length / PAGE_SIZE));
    S.page.evidence = Math.min(S.page.evidence, pages - 1);
    const pageRows = groups.slice(S.page.evidence * PAGE_SIZE, (S.page.evidence + 1) * PAGE_SIZE);
    const key = `${kind}|${id}|${S.viewKey}`;
    const fresh = key !== S.lastSelectionKey;
    S.lastSelectionKey = key;
    const rows = pageRows.map((group) => {
      const owner = S.model.objects.get(group.objectId);
      const current = group.time > S.since;
      const recorded = outcomes.get(group.objectId);
      const outcome = recorded ? recorded.map((entry) => `${(entry.node.outcomes || []).join(", ") || "unknown"} (DNA ${entry.dna} node ${entry.node.node_id})`).join("; ") :
        "unknown — not recorded";
      return el("tr", { class: current ? `current-row ${fresh ? "blink" : "steady"}` : null },
        el("td", {}, el("strong", { text: M.formatUtc(group.time) }), el("small", { text: `original ${group.original}` }),
          group.firstOriginal && group.firstOriginal !== group.original ? el("small", { text: `first ${group.firstOriginal}` }) : null,
          el("small", { text: group.n === null ? "n: 1*" : `n: ${group.n}` }), current ? el("small", { class: "current-flag", text: "current window" }) : null),
        el("td", {}, owner ? pre(owner.object) : el("span", { text: group.objectId }),
          el("small", { text: `${owner?.path || "?"} · sha256 ${owner?.sha256 || "?"}` })),
        el("td", { text: explanation(group, owner) }),
        el("td", { text: outcome }));
    });
    const what = el("section", { class: "inspector-what", id: "inspector-what" }, el("h4", { text: "What - evidence and outcome" }),
      groups.length ? el("div", { class: "table-wrap" }, el("table", {},
        el("caption", { text: "Current-window rows first, bordered. Raw data is the literal STIX evidence object. Success/failure comes only from Attack Path DNA outcomes." }),
        el("thead", {}, el("tr", {}, ["Date / time UTC", "Raw data", "Explanation", "Success / failure"].map((h) => el("th", { scope: "col", text: h })))),
        el("tbody", {}, rows))) : el("p", { class: "empty-note", text: value.undated ? "Undated: no supporting event group." : "No supporting evidence visible through this cutoff." }),
      el("div", { class: "controls pager" },
        el("button", { type: "button", text: "Previous", disabled: S.page.evidence === 0, on: { click: () => { S.page.evidence -= 1; renderInspector(); } } }),
        el("span", { class: "muted", text: groups.length ? `Rows ${S.page.evidence * PAGE_SIZE + 1}–${S.page.evidence * PAGE_SIZE + pageRows.length} of ${groups.length}` : "0 rows" }),
        el("button", { type: "button", text: "Next", disabled: S.page.evidence >= pages - 1, on: { click: () => { S.page.evidence += 1; renderInspector(); } } })));
    const when = el("section", {}, el("h4", { text: "When - UTC" }), groups.length ?
      list(groups.map((group) => `${M.formatUtc(group.time)} (original ${group.original}; ${group.kind}${group.time > S.since ? "; current" : ""})`)) :
      el("p", { class: "empty-note", text: value.undated ? "Undated context: no supported event time." : "No supported time through this cutoff." }));
    const provenance = el("details", { class: "provenance" }, el("summary", { text: "Provenance, qualifications and impact calculation" }),
      item ? el("dl", { class: "detail-grid" },
        ...[["Path", item.path], ["sha256 (exporter-reported)", item.sha256], ["Role", item.role], ["Instance", item.instance_id || "none"],
          ["Curated", item.curated ? "yes (canonical graph)" : `no: contribution ${item.contribution_id}`], ["Handling", handlingText(item.handling)]]
          .map(([term, text]) => el("div", {}, el("dt", { text: term }), el("dd", { text })))) :
        el("p", { class: "muted", text: "Embedded reference: no separate STIX object." }),
      node ? qualificationsBlock(node.qualifications) : null,
      impactBlock(value.impactVector),
      item ? el("h4", { text: "Full STIX object" }) : null, item ? pre(item.object) : null);
    body.replaceChildren(...heading,
      el("p", { class: "muted", text: manual ? "Manual selection: held until the cutoff or filters change." : "Automatic following: heaviest current node." }),
      when,
      el("section", {}, el("h4", { text: "Who - observed source" }), participantList(who, "Not recorded: no source participant in the supporting evidence."),
        el("p", { class: "muted", text: "Recorded participants only; a source is not automatically adversary-owned." })),
      el("section", {}, el("h4", { text: "Where - observed target" }), participantList(where, "Not recorded: no target participant in the supporting evidence.")),
      what, provenance);
    if (fresh && byId("inspector").open) {
      body.scrollTop += what.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    }
  }
  function qualificationsBlock(qualifications) {
    return el("div", {}, el("h4", { text: "Qualifications (all revisions)" }), qualifications.length ?
      el("ul", { class: "plain-list" }, qualifications.map((q) => el("li", {}, verdictTag(q.record.verdict),
        ` ${q.record.decided_at} · ${q.record.decision_kind} · confidence ${q.record.confidence} · revision ${q.record.revision}`,
        el("p", { text: q.record.summary || "" }),
        el("small", { text: `Impact ${q.record.impact?.local_vector || "none"} (${q.record.impact?.status || "unknown"})` }),
        doc(q.record.rationale_ref)))) : el("p", { class: "empty-note", text: "No qualification recorded for this object." }));
  }
  function impactBlock(vector) {
    const parsed = M.parseImpact(vector);
    if (!parsed) return el("div", {}, el("h4", { text: "Impact calculation" }), el("p", { class: "empty-note", text: "No assessed impact vector applies: N/A (unknown), not zero." }));
    return el("div", {}, el("h4", { text: "Impact calculation" }), el("p", { text: parsed.vector }),
      table(null, ["Dimension", "Code", "Weight"], Object.keys(parsed.dims).map((dim) =>
        [dim, parsed.dims[dim], parsed.weights[dim] === null ? "unscored" : String(parsed.weights[dim])]), ""),
      el("p", { text: `Score = maximum numeric weight = ${parsed.score === null ? "N/A" : parsed.score}. Local ordinal model, not CVSS or a probability. Impact comes from qualification records and is not gated by their decision time.` }));
  }

  // ------------------------------------------------------------------ supporting tabs
  const RENDER = {
    findings() {
      const qualifications = records("qualification").sort((a, b) =>
        (M.parseTime(a.record.decided_at).ms ?? 0) - (M.parseTime(b.record.decided_at).ms ?? 0));
      const reviews = records("evidence-review");
      const documents = S.model.snapshot.documents.filter((item) => item.role === "investigation");
      byId("panel-findings").replaceChildren(el("h2", { text: "Investigation findings" }),
        el("p", { class: "muted", text: "Recorded qualifications and reviews. A verdict is a scoped decision with confidence, not proof." }),
        section("Qualifications", table(null, ["Decided (UTC)", "Verdict", "Kind", "Subjects", "Impact", "Confidence", "Summary", "Rationale"],
          qualifications.map((q) => {
            const parsed = M.parseImpact(q.record.impact?.local_vector);
            return [utc(q.record.decided_at), verdictTag(q.record.verdict), q.record.decision_kind,
              el("div", {}, (q.record.subject_refs || []).map(refChip)),
              el("div", {}, impactBadge(parsed?.score ?? null, parsed?.vector), el("small", { text: `${q.record.impact?.local_vector || "no vector"} · ${q.record.impact?.status || "unknown"}` })),
              q.record.confidence, q.record.summary, doc(q.record.rationale_ref)];
          }), "No qualification records.")),
        section("Evidence reviews", table(null, ["Manifest", "State", "Reason", "Produced elements"],
          reviews.map((r) => [r.record.manifest_ref, r.record.state, r.record.reason,
            el("div", {}, (r.record.produced_element_refs || []).map(refChip))]), "No evidence-review records.")),
        section("Investigation documents", documents.length ? documents.map((item) => doc(item.path)) :
          el("p", { class: "empty-note", text: "No investigation documents." })));
    },
    times() {
      const groups = [...S.model.groups.values()].sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
      byId("panel-times").replaceChildren(el("h2", { text: "Original-time timeline" }),
        el("p", { class: "muted", text: "Supported evidence times normalized to UTC; original strings and offsets kept. Only explicit Z/±hh:mm offsets are supported; other forms are excluded and listed below." }),
        table(null, ["UTC", "Original", "Object", "Kind", "Count", "Impact", "At cutoff"], groups.map((group) => {
          const state = group.time > cutoff() ? "future (hidden)" : group.time > S.since ? "current" : "past";
          return el("tr", { class: state === "current" ? "current-row steady" : null },
            [M.formatUtc(group.time), group.original + (group.firstOriginal && group.firstOriginal !== group.original ? ` (first ${group.firstOriginal})` : ""),
              el("span", {}, refChip(group.objectId), el("small", { text: group.type + (group.curated ? "" : " · uncurated") })),
              group.kind, group.n === null ? "n: 1*" : `n: ${group.n}`,
              impactBadge(group.impact?.score ?? null, group.impact?.vector), state].map((cell) => el("td", {}, cell)));
        }), "No supported event time in this export."),
        section("Time issues", list(S.model.issues.map((issue) => `${issue.id}: ${issue.original ?? "missing"} — ${issue.issue}`), "No excluded or invalid times.")));
    },
    mapping() {
      const patterns = [...S.model.nodes.values()].filter((node) => node.type === "attack-pattern");
      const dna = records("dna");
      const qualifications = S.model.qualifications;
      byId("panel-mapping").replaceChildren(el("h2", { text: "ATT&CK mapping evidence" }),
        el("p", { class: "muted", text: "Technique identifiers as recorded (ATT&CK release not pinned in this export). Labels cannot establish attribution or coverage." }),
        patterns.length ? patterns.map((node) => {
          const value = S.view.nodes.get(node.id);
          const attack = M.externalIds(node.object, "mitre-attack");
          const groups = [...node.support].map((gid) => S.model.groups.get(gid)).filter(Boolean).sort((a, b) => a.time - b.time);
          const users = S.model.edges.filter((edge) => edge.kind === "relationship" && edge.target === node.id).map((edge) => `${label(edge.source)} ${edge.label}`);
          const dnaNodes = dna.flatMap((item) => (item.record.nodes || []).filter((n) => (n.attack_refs || []).some((ref) => attack.includes(ref)))
            .map((n) => `${item.record.dna_key} / ${n.node_id}: ${n.semantic_action} (${(n.outcomes || []).join(", ") || "outcome unknown"})`));
          const related = qualifications.filter((q) => (q.record.attacker_element_refs || []).includes(node.id) || (q.record.subject_refs || []).includes(node.id));
          return el("article", { class: "mapping-card" },
            el("h3", { text: node.label }),
            el("p", { text: `ATT&CK ${attack.join(", ") || "none"} · CAPEC ${M.externalIds(node.object, "capec").join(", ") || "none"} · tactics ${(node.object.kill_chain_phases || []).map((p) => p.phase_name).join(", ") || "none"}` }),
            el("p", {}, el("span", { class: "badge", text: `at cutoff ${value.label}` }), " ", impactBadge(value.impact, value.impactVector)),
            el("h4", { text: "Referenced by" }), list(users),
            el("h4", { text: "Supporting evidence (all times)" }), list(groups.map((g) => `${M.formatUtc(g.time)} · ${label(g.objectId)} · ${g.n === null ? "n: 1*" : `n: ${g.n}`}`), "No supporting evidence group."),
            el("h4", { text: "Attack Path DNA nodes" }), list(dnaNodes),
            el("h4", { text: "Qualifications citing it" }), list(related.map((q) => el("span", {}, verdictTag(q.record.verdict), ` ${q.record.decided_at} · ${q.record.summary || q.record.decision_kind}`))));
        }) : el("p", { class: "empty-note", text: "No attack-pattern objects in this export." }));
    },
    objects() {
      const items = [...S.model.objects.values()].filter((item) => allowed(item.handling))
        .sort((a, b) => a.object.type.localeCompare(b.object.type) || a.object.id.localeCompare(b.object.id));
      const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
      S.page.objects = Math.min(S.page.objects, pages - 1);
      const page = items.slice(S.page.objects * PAGE_SIZE, (S.page.objects + 1) * PAGE_SIZE);
      const selected = S.objectJson && S.model.objects.get(S.objectJson);
      byId("panel-objects").replaceChildren(el("h2", { text: "All STIX objects" }),
        el("p", { class: "muted", text: `${items.length} objects (TLP/PAP filters applied; curated graph wins over a contribution repeating an id). Opening JSON does not change the graph selection.` }),
        table(null, ["Type", "Label", "Id", "Status", "Role", "Handling", "JSON"], page.map((item) => [item.object.type,
          M.shortLabel(item.object, S.model.objects), item.object.id,
          item.common ? "OASIS common object" : item.curated ? "curated" : "uncurated contribution", item.role, handlingText(item.handling),
          el("button", { type: "button", text: "Open JSON", on: { click: () => { S.objectJson = item.object.id; RENDER.objects(); byId("object-json")?.scrollIntoView({ block: "nearest" }); } } })]), "No objects."),
        el("div", { class: "controls pager" },
          el("button", { type: "button", text: "Previous", disabled: S.page.objects === 0, on: { click: () => { S.page.objects -= 1; RENDER.objects(); } } }),
          el("span", { class: "muted", text: `Page ${S.page.objects + 1} / ${pages}` }),
          el("button", { type: "button", text: "Next", disabled: S.page.objects >= pages - 1, on: { click: () => { S.page.objects += 1; RENDER.objects(); } } })),
        selected ? el("section", { id: "object-json", class: "sub-section" }, el("h3", { text: selected.object.id }),
          el("p", { class: "muted", text: `${selected.path} · sha256 ${selected.sha256} (exporter-reported)` }), pre(selected.object)) : null);
    },
    provenance() {
      const s = S.model.snapshot;
      const curations = records("curation");
      byId("panel-provenance").replaceChildren(el("h2", { text: "Provenance" }),
        el("p", { class: "notice", text: "Digests are exporter-reported; browser verification is unavailable (no crypto.subtle check). Treat them as references, not a verified badge." }),
        el("dl", { class: "detail-grid two-columns" }, ...[["Schema", s.schema_version], ["Producer", s.producer], ["Generated (UTC)", s.generated_at],
          ["Environment", `${s.environment_kind}; authority verified: ${s.authority_verified}`], ["Tree sha256", s.source.tree_sha256],
          ["Files", `${s.source.file_count} read, ${s.source.unprojected_file_count} not projected`]]
          .map(([term, text]) => el("div", {}, el("dt", { text: term }), el("dd", { text })))),
        section("Dangling references", list(s.integrity.dangling_refs.map((ref) => `${ref.from} → ${ref.ref}`), "None reported by the exporter.")),
        section("STIX curation decisions", table(null, ["Decided (UTC)", "Outcome", "Contribution", "Reason"],
          curations.map((c) => [utc(c.record.decided_at), c.record.outcome, c.record.contribution_ref, c.record.reason]), "No curation records.")),
        section("Deviations from the reference viewer", list(DEVIATIONS)),
        el("details", { class: "sub-section" }, el("summary", { text: `Source files (${s.source.files.length})` }),
          table(null, ["Path", "Bytes", "sha256 (exporter-reported)"], s.source.files.map((file) => [file.path, String(file.bytes), file.sha256]), "No files.")));
    },
    activity() {
      const items = records("activity").sort((a, b) => (M.parseTime(a.record.occurred_at).ms ?? 0) - (M.parseTime(b.record.occurred_at).ms ?? 0));
      byId("panel-activity").replaceChildren(el("h2", { text: "Agent activity" }),
        el("p", { class: "muted", text: "Recorded activity events per role (record time, not evidence time). A record is not proof that an action had an effect." }),
        table(null, ["Occurred (UTC)", "Role", "Action", "Goal", "Summary", "Inputs", "Outputs", "Blocker"], items.map((item) => [
          utc(item.record.occurred_at), item.role, item.record.action, item.record.goal || "—", item.record.summary,
          list(item.record.input_refs, "none"), list(item.record.output_refs, "none"), item.record.blocker || "—"]), "No activity records."));
    },
    detection() {
      const detections = records("lifecycle").filter((r) => r.record.item_kind === "detection");
      const tracking = records("qualification").filter((r) => r.record.decision_kind === "tracking-decision");
      byId("panel-detection").replaceChildren(el("h2", { text: "Detection & tracking" }),
        section("Detections", table(null, ["Name", "Status", "Mitigates", "Expected attacker behavior", "Test outcome", "Updated (UTC)"],
          detections.map((d) => [d.record.name, d.record.status, mitigates(d.record.mitigates), d.record.test?.expected_attacker_behavior || "—",
            d.record.test?.outcome || "unknown", utc(d.record.updated_at)]), "No detection lifecycle items.")),
        section("Alerts", table(null, ["Received (UTC)", "Source alert", "Detection", "Triage", "Observed elements", "Sighting"],
          records("alert").map((a) => [utc(a.record.received_at), a.record.source_alert_id, a.record.detection_ref, a.record.triage_state,
            el("div", {}, (a.record.observed_element_refs || []).map(refChip)), a.record.stix_sighting_ref ? refChip(a.record.stix_sighting_ref) : "—"]), "No alerts.")),
        section("Tracking correlations", table(null, ["Correlated (UTC)", "Track", "Strength", "Reason", "Linked"],
          records("correlation").map((c) => [utc(c.record.correlated_at), c.record.track_ref, c.record.link_strength, c.record.link_reason,
            list(c.record.linked_refs.map((ref) => (S.model.objects.has(ref) ? label(ref) : ref)))]), "No correlations.")),
        section("Tracking decisions", table(null, ["Decided (UTC)", "Verdict", "Subjects", "Impact", "Summary"],
          tracking.map((q) => [utc(q.record.decided_at), verdictTag(q.record.verdict), el("div", {}, q.record.subject_refs.map(refChip)),
            q.record.impact?.local_vector || "—", q.record.summary]), "No tracking decisions.")),
        section("Hunts", table(null, ["Hunt", "Status", "Hypothesis", "Period", "Platforms"],
          records("hunt").map((h) => [h.record.hunt_key, h.record.status, h.record.hypothesis, `${h.record.period?.start || "?"} → ${h.record.period?.end || "?"}`,
            (h.record.platform_keys || []).join(", ")]), "No hunts.")),
        section("Hunt results", table(null, ["Hunt", "Result", "Matched", "Partial", "Contradicted", "Coverage limits", "Queries"],
          records("hunt-result").map((r) => [r.record.hunt_ref, r.record.result, (r.record.matched_nodes || []).join(", ") || "—",
            (r.record.partial_nodes || []).join(", ") || "—", (r.record.contradicted_nodes || []).join(", ") || "—",
            list(r.record.coverage_limits, "none"), list((r.record.executed_queries || []).map((q) => `${q.platform_key}: ${q.query_ref} (${q.record_count} records, ${q.data_window})`), "none")]), "No hunt results.")),
        section("Detection documents", docs("detection")));
    },
    dna() {
      const items = records("dna");
      byId("panel-dna").replaceChildren(el("h2", { text: "Attack Path DNA" }),
        el("p", { class: "muted", text: "Evidence-linked behavioral graphs owned by investigation. Similarity cannot prove actor identity or universal coverage." }),
        items.length ? items.map((item) => {
          const r = item.record;
          return el("article", { class: "sub-section dna" },
            el("h3", { text: `${r.dna_key} (revision ${r.revision_id})` }), el("p", { text: r.behavioral_objective }),
            el("ol", { class: "dna-chain" }, (r.nodes || []).map((n) => el("li", {},
              el("strong", { text: n.node_id }), ` ${n.semantic_action}`,
              el("small", { text: `ATT&CK ${(n.attack_refs || []).join(", ") || "none"} · CAPEC ${(n.capec_refs || []).join(", ") || "none"} · outcomes ${(n.outcomes || []).join(", ") || "unknown"} · prerequisites ${(n.prerequisites || []).join(", ") || "none"}` }),
              el("div", {}, (n.observed_instances || []).flatMap((o) => (o.element_refs || []).map((ref) => el("span", {}, refChip(ref), el("small", { text: `${o.infra_key} / ${o.platform_key}` })))))))),
            table("Typed edges", ["From", "To", "Type", "Status", "Required"], (r.typed_edges || []).map((e) => [e.from, e.to, e.type, e.status, e.required ? "yes" : "no"]), "No typed edges."),
            section("Invariants", list(r.invariants)),
            section("Cross-platform coverage", table(null, ["Infrastructure", "Platform", "Observed", "Unobserved", "Reason"],
              (r.cross_platform_coverage || []).map((c) => [c.infra_key, c.platform_key, (c.node_refs_observed || []).join(", ") || "—", (c.node_refs_unobserved || []).join(", ") || "—", c.reason]), "No coverage records.")),
            section("Unknowns", list(r.unknowns)), section("Refutation conditions", list(r.refutation_conditions)),
            section("Variants", list(r.variants)), section("Alternative explanations", list(r.alternative_explanations)),
            section("Variable infrastructure", el("div", {}, (r.variable_infrastructure_refs || []).map(refChip))));
        }) : el("p", { class: "empty-note", text: "No Attack Path DNA records." }), section("Investigation DNA documents", docs("investigation", "/dna/")));
    },
    posture() {
      const items = records("lifecycle");
      const designs = records("antigen-design");
      byId("panel-posture").replaceChildren(el("h2", { text: "Defense posture" }),
        el("p", { class: "muted", text: "Recorded lifecycle states. Deployed or tested is not proof of interruption, immunity or eviction." }),
        el("ol", { class: "stepper", "aria-label": "Lifecycle todo to tested" }, STATUSES.map((status) => {
          const here = items.filter((item) => item.record.status === status);
          return el("li", { class: "step" }, el("h3", { text: `${status} (${here.length})` }), here.length ? here.map((item) =>
            el("article", { class: "posture-card" }, el("p", { class: "eyebrow", text: item.record.item_kind }), el("h4", { text: item.record.name }),
              el("p", {}, mitigates(item.record.mitigates)),
              el("small", { text: `Expected attacker behavior: ${item.record.test?.expected_attacker_behavior || "not recorded"}` }),
              el("small", { text: `Test outcome: ${item.record.test?.outcome || "unknown"} · updated ${item.record.updated_at}` }))) :
            el("p", { class: "empty-note", text: "None." }));
        })),
        section("Kill-chain antigens (D3FEND)", table(null, ["Antigen", "D3FEND techniques", "Interrupted nodes", "Required effect", "Business constraints"],
          designs.map((d) => [d.record.antigen_key, list((d.record.d3fend_techniques || []).map((t) => `${t.d3fend_id} ${t.name} (node ${t.node_ref})`)),
            (d.record.interrupted_nodes || []).join(", "), d.record.required_effect, list(d.record.business_constraints, "none")]), "No antigen designs.")),
        section("Security kits", table(null, ["Kit", "Status", "Antigens", "Targets"], items.filter((i) => i.record.item_kind === "security-kit").map((k) =>
          [k.record.name, k.record.status, (k.record.antigen_refs || []).join(", ") || "—",
            list((k.record.targets || []).map((t) => `${label(t.target_ref)}: ${t.status}, test ${t.test_outcome}`), "none")]), "No security kits.")),
        section("Transitions", table(null, ["At (UTC)", "Item", "From → to", "Reason", "Evidence"], records("transition").map((t) =>
          [utc(t.record.transitioned_at), t.record.item_ref, `${t.record.from_status} → ${t.record.to_status}`, t.record.reason, list(t.record.evidence_refs, "none")]), "No transitions.")),
        section("Defense tests", table(null, ["Tested (UTC)", "Item", "Outcome", "Expected", "Observed", "Legitimate check", "Limitations"], records("defense-test").map((t) =>
          [utc(t.record.tested_at), t.record.item_ref, t.record.outcome, t.record.expected_attacker_behavior, t.record.observed,
            t.record.legitimate_activity_check, list(t.record.limitations, "none")]), "No defense tests.")),
        section("Response documents", docs("response")));
    },
    victim() {
      byId("panel-victim").replaceChildren(el("h2", { text: "Victim profile" }),
        el("p", { class: "muted", text: "Declared by the victim-profiler role. Declared values are not observed facts." }),
        section("Infrastructures", table(null, ["Key", "Name", "Type", "Hosting", "Platforms", "STIX"], records("victim-infrastructure").map((r) =>
          [r.record.infrastructure_key, r.record.name, r.record.infrastructure_type, r.record.hosting || "unknown", (r.record.platform_keys || []).join(", "),
            r.record.stix_infrastructure_ref ? refChip(r.record.stix_infrastructure_ref) : "—"]), "No victim infrastructures.")),
        section("Platforms", table(null, ["Key", "Type", "Infrastructure", "Controls", "Telemetry", "Identities", "Unknowns"], records("victim-platform").map((r) =>
          [r.record.platform_key, r.record.platform_type, r.record.infrastructure_key, list(r.record.existing_controls, "none"),
            list(r.record.telemetry_sources, "none"), list(r.record.identities_and_roles, "none"), list(r.record.unknowns, "none")]), "No platforms.")),
        section("Business activities", table(null, ["Activity", "Criticality", "Owner role", "Processes", "Critical periods", "Tolerated disruption"], records("business-activity").map((r) =>
          [r.record.activity_key, r.record.criticality, r.record.owner_role, list(r.record.processes, "none"), list(r.record.critical_periods, "none"), r.record.tolerated_disruption || "—"]), "No business activities.")),
        section("Legitimate activity baselines", table(null, ["Baseline", "Window", "Patterns", "Exceptions", "Limitations"], records("legitimate-activity-baseline").map((r) =>
          [r.record.baseline_key, `${r.record.observation_window?.start || "?"} → ${r.record.observation_window?.end || "?"}`,
            list((r.record.patterns || []).map((p) => `${p.who_role}: ${p.action}, ${p.when}, from ${p.from_where} through ${p.through} (${p.frequency})`)),
            list(r.record.known_exceptions, "none"), list(r.record.limitations, "none")]), "No baselines.")),
        section("Organization and profile documents", docs("victim-profiler")));
    },
  };
  function mitigates(value) {
    const nodes = (value?.dna_node_refs || []).map((ref) => el("span", { class: "chip", text: `DNA ${ref}` }));
    const stix = (value?.stix_refs || []).map(refChip);
    return el("span", { class: "mitigates" }, nodes.length || stix.length ? [...nodes, ...stix] : "not recorded");
  }
  function docs(role, contains = "") {
    const items = S.model.snapshot.documents.filter((item) => item.role === role && item.path.includes(contains));
    return items.length ? el("div", {}, items.map((item) => doc(item.path))) : el("p", { class: "empty-note", text: "No documents." });
  }

  // ------------------------------------------------------------------ wiring
  function init() {
    const supported = window.isSecureContext && typeof window.showDirectoryPicker === "function";
    byId("open-folder").disabled = !supported;
    byId("browser-support").textContent = supported ?
      "Folder polling available: choose the export folder to follow new generations (read-only)." :
      "Folder polling unavailable in this browser or context. Open the snapshot file instead; manual imports are historical.";
    byId("open-folder").addEventListener("click", async () => {
      reader.clear();
      const epoch = reader.epoch;
      try {
        const handle = await window.showDirectoryPicker({ mode: "read" });
        if (epoch === reader.epoch) await reader.useFolder(handle);
      } catch {
        if (epoch === reader.epoch) reader.fail("picker-denied");
      }
    });
    byId("snapshot-file").addEventListener("change", async (event) => {
      if (event.target.files[0]) await reader.useFile(event.target.files[0]);
      event.target.value = "";
    });
    byId("poll-interval").addEventListener("change", (event) => {
      try {
        reader.setInterval(event.target.value);
        byId("control-feedback").textContent = "";
      } catch (error) {
        byId("control-feedback").textContent = `Rejected poll interval (${error.message}): use 1 to 300 whole seconds.`;
      }
    });
    byId("pause-reads").addEventListener("click", () => reader.setPaused(!reader.paused));
    byId("clear").addEventListener("click", () => reader.clear());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopPlayback();
      reader.setVisible(!document.hidden);
    });
    window.addEventListener("pagehide", () => reader.setVisible(false));
    window.addEventListener("pageshow", () => reader.setVisible(!document.hidden));

    byId("play").addEventListener("click", togglePlay);
    byId("cutoff").addEventListener("input", (event) => {
      stopPlayback(false);
      S.paused = false;
      const index = Number(event.target.value);
      moveTo(index, { rewind: index <= S.index });
    });
    byId("dwell").addEventListener("input", (event) => {
      stopPlayback(false);
      try {
        S.dwell = M.stepValue(event.target.value);
        S.dwellValid = true;
        event.target.removeAttribute("aria-invalid");
      } catch {
        S.dwellValid = false;
        event.target.setAttribute("aria-invalid", "true");
      }
      renderTimeline();
    });

    // The TLP and PAP ceilings are global, chosen in the application bar (decision 0023).
    applyCeilings();
    if (window.ArdexShell) window.ArdexShell.onSettings(() => { applyCeilings(); filtersChanged(); });
    byId("filter-search").addEventListener("input", (event) => { S.filters.search = event.target.value; filtersChanged(); });
    byId("filter-evidence").addEventListener("change", (event) => { S.filters.evidenceOnly = event.target.checked; filtersChanged(); });
    byId("filter-uncurated").addEventListener("change", (event) => { S.filters.uncurated = event.target.checked; filtersChanged(); });
    byId("filter-undated").addEventListener("change", (event) => { S.filters.undated = event.target.checked; filtersChanged(); });
    byId("filter-reset").addEventListener("click", () => {
      S.filters = M.defaultFilters();
      applyCeilings(); // Global ceilings are not page filters: they stay until changed in the bar.
      syncFilterInputs();
      stopPlayback(false);
      S.paused = false;
      S.selection = null;
      if (S.ticks.length) {
        S.index = S.ticks.length - 1;
        S.previous = null;
        S.since = M.windowSince(null, cutoff());
      }
      renderAll();
    });

    const tabs = [...document.querySelectorAll('[role="tab"]')];
    tabs.forEach((tab) => tab.addEventListener("click", () => selectTab(tab.dataset.tab)));
    byId("tablist").addEventListener("keydown", (event) => {
      const index = TAB_IDS.indexOf(S.tab);
      const moves = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: TAB_IDS.length - 1 };
      if (!(event.key in moves)) return;
      event.preventDefault();
      selectTab(TAB_IDS[(moves[event.key] + TAB_IDS.length) % TAB_IDS.length], true);
    });
    byId("inspector").addEventListener("toggle", () => {
      if (!S.model) return;
      if (byId("inspector").open) S.lastSelectionKey = null;
      renderAll();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && document.body.classList.contains("mission-focus")) setFocus(false);
    });
    renderAll();
  }
  init();
})();
