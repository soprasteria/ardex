// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // Campaign console panels: relationship graph (column and force layouts, legend, text table) and Attack Path DNA.
  // Installed by campaign-view.js with the shared console context; renders inert text only, never HTML.
  (root.ArdexCampaignPanels = root.ArdexCampaignPanels || []).push(function install(app) {
    const {
      state, C, G, byId, h, put, truncate, chip, kindLabel, handlingChips, cursor, isFresh,
      latestQualifications, listBlock, select, clearSelection, GRAPH_LAYERS, GRAPH_COLUMNS, graphColumnOf
    } = app;

    // ---------- Graph ----------
    function graphData() {
      const model = state.model;
      const cut = cursor();
      const allowed = new Set();
      state.layers.forEach((layer) => GRAPH_LAYERS[layer].kinds.forEach((kind) => allowed.add(kind)));
      const filtersNoKind = { ...state.filters, kinds: [] };
      const nodes = [];
      const map = new Map();
      const latest = latestQualifications(model.items.filter((item) => C.matches(item, filtersNoKind, cut)));
      const verdictBySubject = new Map();
      latest.forEach((item, subject) => verdictBySubject.set(subject, item.body.verdict));
      const add = (node) => { if (!map.has(node.id)) { map.set(node.id, node); nodes.push(node); } };
      model.items.forEach((item) => {
        if (!allowed.has(item.kind) || (item.kind === "stix" && item.body.type === "relationship")) return;
        if (!C.matches(item, filtersNoKind, cut)) return;
        const verdict = item.kind === "qualification" ? item.body.verdict : verdictBySubject.get(item.id);
        add({ id: item.id, kind: item.kind, stixType: item.body.type, label: C.shortTitle(item), fullLabel: C.itemLabel(item),
          kindLabel: item.kind === "stix" ? `STIX ${item.body.type}` : kindLabel(item.kind),
          ring: verdict ? G.VERDICT[verdict] : null, dashed: item.kind === "dna-node" && item.hypothesis,
          dim: item.kind === "qualification" && latest.get((item.body.subject_refs || [])[0]) !== item });
      });
      const groupOf = new Map();
      if (state.layers.has("alerts")) {
        model.alerts.forEach((item) => {
          if (!C.matches(item, filtersNoKind, cut)) return;
          const key = `alerts:${item.body.detection_key}`;
          groupOf.set(item.id, key);
          if (!map.has(key)) add({ id: key, kind: "alert-group", label: `${item.body.detection_key}`, fullLabel: `Alerts fired by ${item.body.detection_key}`, kindLabel: "Alert group", weight: 0, badge: "0", detection: item.body.detection_key });
          const node = map.get(key);
          node.weight += 1;
          node.badge = String(node.weight);
          node.label = `${node.weight} alerts`;
        });
      }
      if (state.layers.has("evidence")) {
        model.evidence.forEach((list, source) => {
          list.forEach((item) => {
            if (!C.matches(item, filtersNoKind, cut)) return;
            const key = `evidence:${source}`;
            groupOf.set(item.id, key);
            if (!map.has(key)) add({ id: key, kind: "evidence-group", label: source, fullLabel: `Evidence manifests from ${source}`, kindLabel: "Evidence source", weight: 0 });
            map.get(key).weight += 1;
            map.get(key).badge = String(map.get(key).weight);
          });
        });
      }
      const links = [];
      const seen = new Set();
      model.links.forEach((entry) => {
        const source = map.has(entry.source) ? entry.source : groupOf.get(entry.source);
        const target = map.has(entry.target) ? entry.target : groupOf.get(entry.target);
        if (!source || !target || source === target || !map.has(source) || !map.has(target)) return;
        const key = `${source}|${target}`;
        if (seen.has(key)) return;
        seen.add(key);
        links.push({ ...entry, id: key, source, target });
      });
      return { nodes, links };
    }

    function renderGraph() {
      const layers = byId("cc-graph-layers");
      if (!layers.children.length) {
        put(layers, ...Object.entries(GRAPH_LAYERS).map(([key, layer]) => h("label", { class: "layer" },
          h("input", { type: "checkbox", checked: state.layers.has(key), onchange: (event) => {
            if (event.target.checked) state.layers.add(key); else state.layers.delete(key);
            renderGraph();
          } }), ` ${layer.label}`)));
      }
      if (!state.graph) {
        state.graph = new G.ForceGraph(byId("cc-graph-canvas"), { idPrefix: "ccg", label: "Campaign relationship graph",
          layout: state.graphLayout, columnOf: graphColumnOf, columns: GRAPH_COLUMNS,
          onSelect: (id) => (id ? select(id, { fromGraph: true }) : clearSelection()) });
      }
      sizeGraphStage();
      const { nodes, links } = graphData();
      renderLegend(nodes);
      byId("cc-graph-gestures").textContent = state.graphLayout === "columns"
        ? "The page scrolls as usual; Ctrl + scroll zooms, dragging the background pans. Every element shows its type under its label."
        : "Scroll to zoom, drag the background to pan, drag nodes to move them.";
      const pulse = new Set(nodes.filter((node) => isFresh(node.id)).map((node) => node.id));
      state.graph.set(nodes, links, { pulse });
      state.graph.highlight(state.selected);
      byId("cc-graph-count").textContent = `${nodes.length} nodes · ${links.length} links at the cursor`;
      renderGraphTable(nodes, links);
    }

    // Text equivalent of the graph; rendered only while open so large graphs cost nothing when it is closed.
    function renderGraphTable(nodes, links) {
      const details = byId("cc-graph-table-details");
      if (!details || !details.open) return;
      const labels = new Map(nodes.map((node) => [node.id, node.fullLabel || node.label]));
      const markings = (id, fallback) => {
        const item = state.model.byId.get(id);
        return item ? handlingChips(item.handling, item.marking_basis) : fallback;
      };
      const inspect = (id, label) => h("button", { type: "button", class: "link-button", text: "Inspect",
        "aria-label": `Inspect ${label}`, onclick: () => select(id, { fromGraph: true }) });
      byId("cc-graph-table-caption").textContent = `${nodes.length} elements and ${links.length} links at the cursor, with the current layers and filters. Links are references, not proven attack paths.`;
      put(byId("cc-graph-table"),
        ...nodes.map((node) => h("tr", { class: node.id === state.selected ? "selected" : "" },
          h("th", { scope: "row", text: truncate(node.fullLabel || node.label, 160) }),
          h("td", { text: node.kindLabel || kindLabel(node.kind) }),
          h("td", {}, markings(node.id, node.weight ? `Group of ${node.weight} records (markings per record)` : "Unknown")),
          h("td", {}, state.model.byId.has(node.id) ? inspect(node.id, node.fullLabel || node.label) : "Group"))),
        ...links.map((entry) => {
          const source = labels.get(entry.source) || entry.source;
          const target = labels.get(entry.target) || entry.target;
          return h("tr", {}, h("th", { scope: "row", text: `${truncate(source, 70)} → ${truncate(target, 70)}` }),
            h("td", { text: `${entry.type || "reference"}${entry.explicit || entry.dnaEdge ? "" : " (recorded reference)"}` }),
            h("td", { text: "Markings of both endpoints apply" }), h("td", { text: "" }));
        }));
    }

    // The stage fills the screen between the sticky marking/tab bars and the fixed time bar, so once the panel
    // is scrolled to the top the whole graph is visible without page scrolling.
    function stickyTop() {
      const marking = byId("cc-marking");
      const tabbar = document.querySelector(".cc-tabbar");
      const markingHeight = marking && getComputedStyle(marking).position === "sticky" ? marking.offsetHeight : 0;
      return markingHeight + (tabbar ? tabbar.offsetHeight : 0);
    }
    function sizeGraphStage() {
      const stage = byId("cc-graph-canvas");
      const panel = byId("cc-panel-graph");
      if (!stage || !panel || panel.hidden) return;
      const timebar = document.querySelector(".cc-timebar");
      const head = stage.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      const bottom = timebar && getComputedStyle(timebar).position === "fixed" ? timebar.offsetHeight : 0;
      const available = window.innerHeight - stickyTop() - bottom - head - 20;
      stage.style.height = `${Math.round(Math.max(420, Math.min(1600, available)))}px`;
      panel.style.scrollMarginTop = `${stickyTop() + 6}px`;
    }

    function renderLegend(nodes) {
      const counts = new Map();
      nodes.forEach((node) => {
        const key = node.kind === "stix" ? `stix:${node.stixType}` : node.kind;
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      const legend = byId("cc-graph-legend");
      put(legend, ...Array.from(counts.entries()).sort().map(([key, count]) => {
        const [kind, stixType] = key.split(":");
        const style = G.styleOf({ kind, stixType });
        const swatch = h("span", { class: `swatch shape-${style.shape}`, "aria-hidden": "true" });
        swatch.style.setProperty("--swatch", style.color);
        return h("span", { class: "legend-entry" }, swatch, `${stixType ? `STIX ${stixType}` : kindLabel(kind)} (${count})`);
      }), h("span", { class: "legend-entry" }, h("span", { class: "swatch ring-suspicious", "aria-hidden": "true" }), "Ring: suspicious"),
      h("span", { class: "legend-entry" }, h("span", { class: "swatch ring-compromised", "aria-hidden": "true" }), "Ring: compromised"),
      h("span", { class: "legend-entry" }, h("span", { class: "swatch ring-legitimate", "aria-hidden": "true" }), "Ring: legitimate"));
    }

    // ---------- DNA ----------
    function renderDna() {
      const root = byId("cc-dna");
      const cut = cursor();
      const list = state.model.dna.filter((item) => C.matches(item, { ...state.filters, kinds: [] }, cut));
      if (!list.length) { put(root, h("p", { class: "empty-row", text: "No Attack Path DNA revision at the cursor." })); return; }
      put(root, ...list.map((dna) => {
        const flow = h("div", { class: "dna-canvas" });
        G.dnaFlow(flow, dna, {
          key: C.nodeKey,
          coverage: (node) => {
            const id = `${dna.path}#${C.nodeKey(node.node_id)}`;
            const items = (state.model.incoming.get(id) || []).filter((entry) => entry.type === "mitigates")
              .map((entry) => state.model.byId.get(entry.source)).filter((item) => item && (!Number.isFinite(cut) || !Number.isFinite(item.t) || item.t <= cut));
            return { count: items.length, label: Array.from(new Set(items.map((item) => kindLabel(item.kind)))).join(", ") };
          },
          onSelect: (node) => select(`${dna.path}#${C.nodeKey(node.node_id)}`),
        });
        const coverage = Array.isArray(dna.body.cross_platform_coverage) ? dna.body.cross_platform_coverage : [];
        const nodeIds = (dna.body.nodes || []).map((node) => C.nodeKey(node.node_id));
        const short = (value) => C.nodeKey(value).split("-")[0];
        return h("article", { class: "panel dna-card" },
          h("div", { class: "section-heading" }, h("h2", { text: `DNA · ${dna.body.dna_key || dna.title}` }),
            h("span", { class: "chips" }, handlingChips(dna.handling), chip(`revision ${String(dna.body.revision_id || "").slice(0, 8)}`),
              h("button", { type: "button", class: "link-button", text: "Inspect record", onclick: () => select(dna.id) }))),
          h("p", { class: "lead", text: dna.body.behavioral_objective || "" }),
          flow,
          h("p", { class: "muted small", text: "Solid boxes: observed behavior. Dashed boxes: hypotheses (unobserved). Edges keep their recorded type and status (observed / inferred); none is a proven causal chain. Coverage counts defensive items that reference the node, not verified protection." }),
          coverage.length ? h("div", { class: "table-wrap" }, h("table", { class: "matrix" },
            h("caption", { text: "Cross-platform coverage — observed vs unobservable per platform" }),
            h("thead", {}, h("tr", {}, h("th", { text: "Platform" }), ...nodeIds.map((id) => h("th", { title: id, text: short(id) })), h("th", { text: "Reason" }))),
            h("tbody", {}, ...coverage.map((row) => h("tr", {}, h("th", { scope: "row", text: row.platform_key || "?" }),
              ...nodeIds.map((id) => {
                const observed = (row.node_refs_observed || []).some((ref) => C.nodeKey(ref) === id || ref === short(id));
                const unobserved = (row.node_refs_unobserved || []).some((ref) => C.nodeKey(ref) === id || ref === short(id));
                return h("td", { class: observed ? "cell-observed" : unobserved ? "cell-unobserved" : "cell-none", text: observed ? "observed" : unobserved ? "blind" : "–" });
              }), h("td", { class: "small", text: row.reason || "" })))))) : null,
          h("div", { class: "dna-lists" },
            listBlock("Invariants", dna.body.invariants), listBlock("Alternative explanations", dna.body.alternative_explanations),
            listBlock("Refutation conditions", dna.body.refutation_conditions), listBlock("Coverage limits", dna.body.coverage_limits),
            listBlock("Unknowns", (dna.body.unknowns || []).map((entry) => (typeof entry === "object" ? `${entry.subject || ""}: ${entry.mapping_status || ""} — ${entry.reason || ""}` : entry)))));
      }));
    }

    return { graphData, renderGraph, renderGraphTable, stickyTop, sizeGraphStage, renderDna };
  });
})(globalThis);
