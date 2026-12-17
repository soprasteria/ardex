// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";

  const SVG = "http://www.w3.org/2000/svg";
  // The palette comes from brand.css custom properties; the fallbacks (identical values) only serve non-browser tests.
  const TOKENS = {
    purple: ["--brand-purple", "#4D1D82"], magenta: ["--brand-magenta", "#8B1D82"], red: ["--brand-red", "#CF022B"],
    orange: ["--brand-orange", "#EF7D00"], ink: ["--brand-ink", "#2A1449"], grey: ["--brand-grey-muted", "#7F7F7F"],
    greyDark: ["--brand-grey-text", "#595959"], soft1: ["--brand-soft-1", "#C9B4DE"], soft2: ["--brand-soft-2", "#D8C8E8"],
    soft3: ["--brand-soft-3", "#E6DCF1"], soft4: ["--brand-soft-4", "#F3EEF8"],
  };
  function token(name, fallback) {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") return fallback;
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }
  const PALETTE = Object.freeze(Object.fromEntries(Object.entries(TOKENS).map(([key, [name, fallback]]) => [key, token(name, fallback)])));
  const STIX_COLORS = {
    incident: PALETTE.red, "attack-pattern": PALETTE.magenta, indicator: PALETTE.orange,
    infrastructure: PALETTE.purple, identity: PALETTE.greyDark, note: PALETTE.soft1, grouping: PALETTE.soft2,
    "course-of-action": PALETTE.ink, relationship: PALETTE.grey, "threat-actor": PALETTE.red,
    malware: PALETTE.red, tool: PALETTE.orange, vulnerability: PALETTE.red, "observed-data": PALETTE.soft1,
  };
  const KIND_STYLE = {
    stix: { shape: "circle", color: PALETTE.purple },
    "dna-node": { shape: "hexagon", color: PALETTE.magenta },
    dna: { shape: "hexagon", color: PALETTE.ink },
    qualification: { shape: "circle", color: PALETTE.orange },
    detection: { shape: "square", color: PALETTE.purple },
    "posture-item": { shape: "square", color: PALETTE.magenta },
    "kill-chain-antigen": { shape: "square", color: PALETTE.red },
    "security-kit": { shape: "square", color: PALETTE.orange },
    "c2-decision": { shape: "diamond", color: PALETTE.ink },
    proposal: { shape: "diamond", color: PALETTE.orange },
    release: { shape: "diamond", color: PALETTE.purple },
    execution: { shape: "diamond", color: PALETTE.magenta },
    hunt: { shape: "triangle", color: PALETTE.purple },
    "hunt-result": { shape: "triangle", color: PALETTE.magenta },
    "alert-group": { shape: "triangle", color: PALETTE.red },
    alert: { shape: "triangle", color: PALETTE.red },
    "evidence-group": { shape: "circle", color: PALETTE.grey },
    "evidence-manifest": { shape: "circle", color: PALETTE.grey },
    "evidence-review": { shape: "circle", color: PALETTE.soft1 },
    activity: { shape: "circle", color: PALETTE.soft1 },
    assessment: { shape: "diamond", color: PALETTE.red },
    "processed-record": { shape: "diamond", color: PALETTE.greyDark },
    "antigen-design": { shape: "square", color: PALETTE.red },
    "stix-curation": { shape: "circle", color: PALETTE.soft2 },
    "timeline-event": { shape: "circle", color: PALETTE.soft2 },
    transition: { shape: "circle", color: PALETTE.soft2 },
  };
  const VERDICT = { suspicious: PALETTE.orange, compromised: PALETTE.red, legitimate: PALETTE.greyDark };

  function el(tag, attrs = {}, parent) {
    const node = document.createElementNS(SVG, tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (value !== undefined && value !== null) node.setAttribute(key, String(value));
    });
    if (parent) parent.append(node);
    return node;
  }

  function styleOf(node) {
    if (node.kind === "stix") return { shape: "circle", color: STIX_COLORS[node.stixType] || PALETTE.purple };
    return KIND_STYLE[node.kind] || { shape: "circle", color: PALETTE.grey };
  }

  function shapePath(shape, r) {
    switch (shape) {
      case "square": return `M${-r},${-r * 0.8}h${2 * r}v${1.6 * r}h${-2 * r}z`;
      case "diamond": return `M0,${-r * 1.15}L${r * 1.15},0L0,${r * 1.15}L${-r * 1.15},0z`;
      case "triangle": return `M0,${-r * 1.15}L${r * 1.1},${r * 0.85}L${-r * 1.1},${r * 0.85}z`;
      case "hexagon": {
        const points = [];
        for (let i = 0; i < 6; i += 1) {
          const angle = Math.PI / 3 * i;
          points.push(`${(r * 1.1 * Math.cos(angle)).toFixed(2)},${(r * 1.1 * Math.sin(angle)).toFixed(2)}`);
        }
        return `M${points.join("L")}z`;
      }
      default: return `M${-r},0a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
    }
  }

  function reducedMotion() {
    return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // Column layout: one column per defense stage, read left to right, spread over the whole stage.
  // Rows keep a minimum height so labels never overlap; crowded columns split into sub-columns.
  // Node order inside a column follows the average position of linked nodes (barycenter sweeps),
  // which keeps related elements level and reduces crossing links. Pure function, no DOM.
  function columnLayout(nodes, links, { columnOf, columns, width, height, top = 46, bottom = 22, padX = 30, rowMin = 40, rowMax = 110, minUnit = 190 }) {
    const groups = columns.map(() => []);
    nodes.forEach((node) => {
      const index = Math.max(0, Math.min(columns.length - 1, columnOf(node)));
      groups[index].push(node);
    });
    const used = groups.map((list, index) => ({ list, index })).filter((entry) => entry.list.length);
    const usableHeight = Math.max(rowMin, height - top - bottom);
    const fitRows = Math.max(1, Math.floor(usableHeight / rowMin));
    // Split crowded columns only while the width allows readable sub-columns; beyond that columns grow taller.
    const maxUnits = Math.max(used.length, Math.floor((width - padX * 2) / minUnit));
    used.forEach((entry) => { entry.sub = 1; });
    let units = used.length;
    while (units < maxUnits) {
      const tallest = used.reduce((best, entry) => (!best || Math.ceil(entry.list.length / entry.sub) > Math.ceil(best.list.length / best.sub) ? entry : best), null);
      if (!tallest || Math.ceil(tallest.list.length / tallest.sub) <= fitRows) break;
      tallest.sub += 1;
      units += 1;
    }
    units = units || 1;
    const unit = Math.max(minUnit * 0.85, (width - padX * 2) / units);
    const neighbors = new Map(nodes.map((node) => [node.id, []]));
    links.forEach((entry) => {
      if (neighbors.has(entry.source) && neighbors.has(entry.target) && entry.source !== entry.target) {
        neighbors.get(entry.source).push(entry.target);
        neighbors.get(entry.target).push(entry.source);
      }
    });
    used.forEach((entry) => entry.list.sort((a, b) => String(a.kind).localeCompare(String(b.kind)) ||
      String(a.label).localeCompare(String(b.label)) || String(a.id).localeCompare(String(b.id))));
    const rank = new Map();
    const setRanks = () => used.forEach((entry) => entry.list.forEach((node, position) => {
      rank.set(node.id, entry.list.length > 1 ? position / (entry.list.length - 1) : 0.5);
    }));
    setRanks();
    for (let sweep = 0; sweep < 8; sweep += 1) {
      const order = sweep % 2 ? used.slice().reverse() : used;
      order.forEach((entry) => {
        const score = new Map(entry.list.map((node) => {
          const others = neighbors.get(node.id).filter((id) => rank.has(id));
          return [node.id, others.length ? others.reduce((sum, id) => sum + rank.get(id), 0) / others.length : rank.get(node.id)];
        }));
        entry.list.sort((a, b) => score.get(a.id) - score.get(b.id) || String(a.id).localeCompare(String(b.id)));
        entry.list.forEach((node, position) => rank.set(node.id, entry.list.length > 1 ? position / (entry.list.length - 1) : 0.5));
      });
    }
    const positions = new Map();
    const placed = [];
    let x = padX;
    let contentHeight = height;
    used.forEach((entry) => {
      const rows = Math.ceil(entry.list.length / entry.sub);
      const spacing = Math.min(rowMax, Math.max(rowMin, usableHeight / rows));
      const block = spacing * (rows - 1);
      const start = top + Math.max(0, (usableHeight - block) / 2);
      contentHeight = Math.max(contentHeight, start + block + bottom + 24);
      entry.list.forEach((node, position) => {
        // Row-major fill keeps the vertical order when a column splits into sub-columns.
        const row = Math.floor(position / entry.sub);
        const sub = position % entry.sub;
        positions.set(node.id, { x: x + sub * unit + 16, y: start + row * spacing, labelWidth: unit - 40 });
      });
      placed.push({ index: entry.index, label: columns[entry.index].label, count: entry.list.length, x, width: entry.sub * unit });
      x += entry.sub * unit;
    });
    return { positions, columns: placed, width: Math.max(width, x + padX), height: contentHeight };
  }

  function fitText(text, width, charWidth) {
    const value = String(text || "");
    const max = Math.max(4, Math.floor(width / charWidth));
    return value.length > max ? `${value.slice(0, max - 1)}…` : value;
  }

  // Force-directed graph with persistent positions, so live updates do not reshuffle the view.
  class ForceGraph {
    constructor(container, options = {}) {
      this.container = container;
      this.options = options;
      this.positions = new Map();
      this.nodes = [];
      this.links = [];
      this.view = { x: 0, y: 0, k: 1 };
      this.selected = null;
      this.frame = null;
      this.svg = el("svg", { class: "force-graph", role: "group", "aria-label": options.label || "Graph" });
      const defs = el("defs", {}, this.svg);
      [["arrow", PALETTE.grey], ["arrow-strong", PALETTE.magenta], ["arrow-active", PALETTE.red]].forEach(([id, color]) => {
        const marker = el("marker", { id: `${options.idPrefix || "g"}-${id}`, viewBox: "0 -5 10 10", refX: 10, refY: 0,
          markerWidth: 7, markerHeight: 7, orient: "auto" }, defs);
        el("path", { d: "M0,-4L10,0L0,4", fill: color }, marker);
      });
      this.viewport = el("g", { class: "viewport" }, this.svg);
      this.columnLayer = el("g", { class: "column-layer", "aria-hidden": "true" }, this.viewport);
      this.linkLayer = el("g", { class: "links" }, this.viewport);
      this.nodeLayer = el("g", { class: "nodes" }, this.viewport);
      container.replaceChildren(this.svg);
      this.bindPanZoom();
      this.setLayout(options.layout || "force");
    }

    setLayout(mode) {
      this.layout = mode === "columns" && typeof this.options.columnOf === "function" ? "columns" : "force";
      this.svg.classList.toggle("columns", this.layout === "columns");
      this.viewKey = null;
      if (this.layout === "force") this.columnLayer.replaceChildren();
    }

    stageSize() {
      const rect = this.svg.getBoundingClientRect();
      return { width: rect.width || this.container.clientWidth || 1200, height: rect.height || this.container.clientHeight || 700 };
    }

    bindPanZoom() {
      let drag = null;
      this.svg.addEventListener("wheel", (event) => {
        // In columns the page scrolls as usual; Ctrl/Cmd + wheel zooms. The force layout zooms with the plain wheel.
        if (this.layout === "columns" && !event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        const rect = this.svg.getBoundingClientRect();
        const factor = Math.exp(-event.deltaY * 0.0015);
        this.zoomAt(event.clientX - rect.left, event.clientY - rect.top, factor);
      }, { passive: false });
      this.svg.addEventListener("pointerdown", (event) => {
        if (event.target.closest && event.target.closest(".node")) return;
        drag = { x: event.clientX, y: event.clientY, vx: this.view.x, vy: this.view.y, moved: false };
        this.svg.setPointerCapture(event.pointerId);
        this.svg.classList.add("panning");
      });
      this.svg.addEventListener("pointermove", (event) => {
        if (!drag) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        this.view.x = drag.vx + dx;
        this.view.y = drag.vy + dy;
        this.applyView();
      });
      const end = (event) => {
        if (!drag) return;
        if (!drag.moved && this.options.onSelect) this.options.onSelect(null);
        drag = null;
        this.svg.classList.remove("panning");
        if (this.svg.hasPointerCapture(event.pointerId)) this.svg.releasePointerCapture(event.pointerId);
      };
      this.svg.addEventListener("pointerup", end);
      this.svg.addEventListener("pointercancel", end);
    }

    zoomAt(x, y, factor) {
      const k = Math.min(4, Math.max(0.15, this.view.k * factor));
      const ratio = k / this.view.k;
      this.view.x = x - (x - this.view.x) * ratio;
      this.view.y = y - (y - this.view.y) * ratio;
      this.view.k = k;
      this.applyView();
    }

    zoom(factor) {
      const rect = this.svg.getBoundingClientRect();
      this.zoomAt(rect.width / 2, rect.height / 2, factor);
    }

    applyView() {
      this.viewport.setAttribute("transform", `translate(${this.view.x.toFixed(1)},${this.view.y.toFixed(1)}) scale(${this.view.k.toFixed(3)})`);
      this.svg.classList.toggle("zoomed-out", this.view.k < 1.1);
      this.svg.classList.toggle("far-out", this.view.k < 0.45);
    }

    fit(padding = 40) {
      if (!this.nodes.length) return;
      if (this.layout === "columns") { this.fitColumns(); return; }
      const rect = this.svg.getBoundingClientRect();
      const width = rect.width || 800;
      const height = rect.height || 500;
      const xs = this.nodes.map((node) => node.x);
      const ys = this.nodes.map((node) => node.y);
      const minX = Math.min(...xs) - 30;
      const maxX = Math.max(...xs) + 30;
      const minY = Math.min(...ys) - 30;
      const maxY = Math.max(...ys) + 40;
      const k = Math.min(2, Math.max(0.15, Math.min((width - padding * 2) / (maxX - minX || 1), (height - padding * 2) / (maxY - minY || 1))));
      this.view = { k, x: (width - (minX + maxX) * k) / 2, y: (height - (minY + maxY) * k) / 2 };
      this.applyView();
    }

    // Columns are laid out in stage pixels, so the natural view is 1:1; shrink only when the content is larger.
    fitColumns() {
      const result = this.columnResult;
      if (!result) return;
      const size = this.stageSize();
      const k = Math.max(0.5, Math.min(1, size.width / result.width, size.height / result.height));
      this.view = { k, x: Math.max(0, (size.width - result.width * k) / 2), y: 0 };
      this.applyView();
    }

    set(nodes, links, { pulse = new Set(), reheat = false } = {}) {
      if (this.layout === "columns") { this.setColumns(nodes, links, pulse); return; }
      const centerX = 0;
      const centerY = 0;
      this.nodes = nodes.map((node, index) => {
        const previous = this.positions.get(node.id);
        if (previous) return Object.assign(node, { x: previous.x, y: previous.y, vx: 0, vy: 0, fresh: false });
        const neighbor = links.find((entry) => (entry.source === node.id && this.positions.has(entry.target)) ||
          (entry.target === node.id && this.positions.has(entry.source)));
        const anchor = neighbor ? this.positions.get(neighbor.source === node.id ? neighbor.target : neighbor.source) : null;
        const angle = index * 2.399963;
        const radius = anchor ? 40 : 30 * Math.sqrt(index + 1);
        return Object.assign(node, {
          x: (anchor ? anchor.x : centerX) + radius * Math.cos(angle),
          y: (anchor ? anchor.y : centerY) + radius * Math.sin(angle), vx: 0, vy: 0, fresh: true,
        });
      });
      this.index(nodes, links);
      this.render(pulse);
      const freshCount = this.nodes.filter((node) => node.fresh).length;
      if (reheat || freshCount) this.simulate(freshCount === this.nodes.length || reheat ? 1 : 0.35, freshCount === this.nodes.length);
      else this.updatePositions();
    }

    radius(node) {
      const degree = this.degree.get(node.id) || 0;
      return Math.min(22, 8 + Math.sqrt(degree) * 2.4 + (node.weight ? Math.log2(1 + node.weight) * 1.6 : 0));
    }

    index(nodes, links) {
      this.byId = new Map(this.nodes.map((node) => [node.id, node]));
      const known = new Set(nodes.map((node) => node.id));
      this.links = links.filter((entry) => known.has(entry.source) && known.has(entry.target))
        .map((entry) => ({ ...entry, s: this.byId.get(entry.source), t: this.byId.get(entry.target) }));
      this.degree = new Map();
      this.links.forEach((entry) => {
        this.degree.set(entry.source, (this.degree.get(entry.source) || 0) + 1);
        this.degree.set(entry.target, (this.degree.get(entry.target) || 0) + 1);
      });
    }

    setColumns(nodes, links, pulse) {
      let size = this.stageSize();
      const layout = () => columnLayout(nodes, links, { columnOf: this.options.columnOf, columns: this.options.columns, width: size.width, height: size.height });
      let result = layout();
      if (result.height > size.height + 4) {
        // Taller than the screen allows: grow the stage (the page scrolls) instead of shrinking the text.
        this.container.style.height = `${Math.ceil(Math.min(result.height, 4000))}px`;
        size = this.stageSize();
        result = layout();
      }
      this.nodes = nodes.map((node) => {
        const position = result.positions.get(node.id);
        return Object.assign(node, { x: position.x, y: position.y, labelWidth: position.labelWidth, vx: 0, vy: 0, fresh: false });
      });
      this.index(nodes, links);
      this.columnResult = result;
      this.render(pulse);
      this.renderColumns(result);
      this.updatePositions();
      // Keep the operator's zoom and pan across live updates; refit only when the stage size changes.
      const key = `${Math.round(size.width)}x${Math.round(size.height)}`;
      if (this.viewKey !== key) { this.viewKey = key; this.fitColumns(); }
    }

    renderColumns(result) {
      this.columnLayer.replaceChildren();
      result.columns.forEach((column, position) => {
        if (position % 2) el("rect", { x: column.x, y: 0, width: column.width, height: result.height, class: "column-band" }, this.columnLayer);
        const title = el("text", { x: column.x + 12, y: 24, class: "column-title" }, this.columnLayer);
        const suffix = ` · ${column.count}`;
        title.textContent = `${fitText(column.label.toUpperCase(), column.width - 24 - suffix.length * 7.6, 7.6)}${suffix}`;
      });
    }

    render(pulse) {
      this.linkLayer.replaceChildren();
      this.nodeLayer.replaceChildren();
      const prefix = this.options.idPrefix || "g";
      this.links.forEach((entry) => {
        const strong = entry.explicit || entry.dnaEdge;
        const line = el("path", {
          class: `link ${strong ? "link-strong" : ""} ${entry.type === "references" || entry.type === "embedded-ref" ? "link-ref" : ""}`,
          "marker-end": `url(#${prefix}-${strong ? "arrow-strong" : "arrow"})`,
        }, this.linkLayer);
        const title = el("title", {}, line);
        title.textContent = `${entry.s.label} → ${entry.type} → ${entry.t.label}`;
        entry.element = line;
      });
      this.nodes.forEach((node) => {
        const style = styleOf(node);
        const r = this.radius(node);
        const major = (this.degree.get(node.id) || 0) >= 4 || ["dna-node", "dna", "detection", "kill-chain-antigen", "alert-group", "evidence-group"].includes(node.kind) ||
          (node.kind === "stix" && ["incident", "attack-pattern"].includes(node.stixType));
        const group = el("g", { class: `node kind-${node.kind}${major ? " major" : ""}${pulse.has(node.id) ? " pulse" : ""}`, tabindex: 0,
          role: "button", "aria-label": `${node.kindLabel || node.kind}: ${node.fullLabel || node.label}` }, this.nodeLayer);
        if (node.ring) el("path", { d: shapePath(style.shape, r + 4), class: "node-ring", fill: "none", stroke: node.ring, "stroke-width": 3 }, group);
        el("path", { d: shapePath(style.shape, r), class: "node-shape", fill: style.color,
          "fill-opacity": node.dim ? 0.35 : 0.92, stroke: PALETTE.ink, "stroke-width": 1.2,
          "stroke-dasharray": node.dashed ? "3 2" : null }, group);
        if (node.badge) {
          const badge = el("text", { class: "node-badge", "text-anchor": "middle", dy: "0.35em" }, group);
          badge.textContent = node.badge;
        }
        node.r = r;
        if (this.layout === "columns") {
          // Label to the right of the shape, fitted to the column; the element type sits underneath.
          const room = Math.max(40, (node.labelWidth || 160) - r);
          const label = el("text", { class: "node-label", x: r + 7, y: 0 }, group);
          label.textContent = fitText(node.fullLabel || node.label, room, 6.4);
          const kind = el("text", { class: "node-kind", x: r + 7, y: 13 }, group);
          kind.textContent = fitText(node.kindLabel || node.kind, room, 5.6);
          let used = Math.min(room, Math.max(label.textContent.length * 6.4, kind.textContent.length * 5.6));
          try {
            const measured = Math.max(label.getComputedTextLength(), kind.getComputedTextLength());
            if (measured > 0) used = measured; // zero while the panel is hidden: keep the estimate
          } catch (error) { /* not rendered: keep the estimate */ }
          node.labelEnd = r + 10 + used;
        } else {
          const label = el("text", { class: "node-label", "text-anchor": "middle", y: r + 13 }, group);
          label.textContent = node.label;
          node.labelEnd = r;
        }
        const title = el("title", {}, group);
        title.textContent = `${node.kindLabel || node.kind}\n${node.fullLabel || node.label}`;
        group.addEventListener("click", (event) => { event.stopPropagation(); if (this.options.onSelect) this.options.onSelect(node.id); });
        group.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (this.options.onSelect) this.options.onSelect(node.id); }
        });
        group.addEventListener("pointerenter", () => this.hover(node.id));
        group.addEventListener("pointerleave", () => this.hover(null));
        this.bindDrag(group, node);
        node.element = group;
      });
      this.highlight(this.selected);
    }

    bindDrag(group, node) {
      let drag = null;
      group.addEventListener("pointerdown", (event) => {
        event.stopPropagation();
        drag = { x: event.clientX, y: event.clientY, nx: node.x, ny: node.y };
        group.setPointerCapture(event.pointerId);
      });
      group.addEventListener("pointermove", (event) => {
        if (!drag) return;
        node.x = drag.nx + (event.clientX - drag.x) / this.view.k;
        node.y = drag.ny + (event.clientY - drag.y) / this.view.k;
        node.pinned = true;
        if (this.layout !== "columns") this.positions.set(node.id, { x: node.x, y: node.y });
        this.updatePositions();
      });
      const end = (event) => {
        drag = null;
        if (group.hasPointerCapture(event.pointerId)) group.releasePointerCapture(event.pointerId);
      };
      group.addEventListener("pointerup", end);
      group.addEventListener("pointercancel", end);
    }

    hover(id) {
      if (this.selected) return;
      this.applyFocus(id);
    }

    highlight(id) {
      this.selected = id && this.byId && this.byId.has(id) ? id : null;
      this.applyFocus(this.selected);
    }

    applyFocus(id) {
      const neighbors = new Set();
      if (id) {
        neighbors.add(id);
        this.links.forEach((entry) => {
          if (entry.source === id) neighbors.add(entry.target);
          if (entry.target === id) neighbors.add(entry.source);
        });
      }
      this.svg.classList.toggle("focused", Boolean(id));
      this.nodes.forEach((node) => {
        node.element.classList.toggle("neighbor", neighbors.has(node.id));
        node.element.classList.toggle("selected", node.id === this.selected);
      });
      this.links.forEach((entry) => {
        entry.element.classList.toggle("neighbor", Boolean(id) && (entry.source === id || entry.target === id));
      });
    }

    center(id) {
      const node = this.byId && this.byId.get(id);
      if (!node) return;
      const rect = this.svg.getBoundingClientRect();
      this.view.x = rect.width / 2 - node.x * this.view.k;
      this.view.y = rect.height / 2 - node.y * this.view.k;
      this.applyView();
    }

    simulate(alpha = 1, fitAfter = true) {
      if (this.frame) cancelAnimationFrame(this.frame);
      const nodes = this.nodes;
      const links = this.links;
      const animate = !reducedMotion();
      // Weaker horizontal gravity on wide stages, so the layout fills the screen instead of a central disc.
      const stage = this.stageSize();
      const aspect = Math.max(0.6, Math.min(3, stage.width / Math.max(1, stage.height)));
      let heat = alpha;
      const tick = () => {
        const count = nodes.length;
        for (let i = 0; i < count; i += 1) {
          const a = nodes[i];
          for (let j = i + 1; j < count; j += 1) {
            const b = nodes[j];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let d2 = dx * dx + dy * dy;
            if (d2 < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 0.5; }
            if (d2 > 1440000) continue;
            const force = (16000 * heat) / d2;
            const d = Math.sqrt(d2);
            const fx = (dx / d) * force;
            const fy = (dy / d) * force;
            a.vx -= fx; a.vy -= fy; b.vx += fx; b.vy += fy;
          }
        }
        links.forEach((entry) => {
          const dx = entry.t.x - entry.s.x;
          const dy = entry.t.y - entry.s.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const target = entry.explicit || entry.dnaEdge ? 110 : 85;
          const strength = (entry.explicit || entry.dnaEdge ? 0.07 : entry.type === "fired-by" ? 0.02 : 0.035) * heat;
          const pull = (d - target) * strength;
          const fx = (dx / d) * pull;
          const fy = (dy / d) * pull;
          entry.s.vx += fx; entry.s.vy += fy; entry.t.vx -= fx; entry.t.vy -= fy;
        });
        nodes.forEach((node) => {
          node.vx -= node.x * 0.005 * heat / aspect;
          node.vy -= node.y * 0.005 * heat * aspect;
          if (node.pinned) { node.vx = 0; node.vy = 0; return; }
          node.vx *= 0.6; node.vy *= 0.6;
          node.x += Math.max(-30, Math.min(30, node.vx));
          node.y += Math.max(-30, Math.min(30, node.vy));
        });
        heat *= 0.965;
      };
      const finish = () => {
        nodes.forEach((node) => this.positions.set(node.id, { x: node.x, y: node.y }));
        this.updatePositions();
        if (fitAfter) this.fit();
        if (this.options.onSettled) this.options.onSettled();
      };
      if (!animate || fitAfter) {
        // Full layouts settle synchronously so the first view is stable and fitted. Each tick is O(n²), so a time
        // budget bounds the worst case on very large graphs (the column layout is the default for those).
        const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
        const deadline = clock() + 300;
        for (let i = 0; i < 420 && heat > 0.01 && (i < 40 || clock() < deadline); i += 1) tick();
        finish();
        return;
      }
      let frames = 0;
      const step = () => {
        const budget = nodes.length > 250 ? 1 : 3;
        for (let i = 0; i < budget; i += 1) tick();
        frames += 1;
        this.updatePositions();
        if (heat > 0.02 && frames < 360) this.frame = requestAnimationFrame(step);
        else { this.frame = null; finish(); }
      };
      this.frame = requestAnimationFrame(step);
    }

    updatePositions() {
      this.nodes.forEach((node) => {
        node.element.setAttribute("transform", `translate(${node.x.toFixed(1)},${node.y.toFixed(1)})`);
      });
      this.links.forEach((entry) => entry.element.setAttribute("d", this.linkPath(entry)));
    }

    linkPath(entry) {
      const s = entry.s;
      const t = entry.t;
      const sr = (s.r || 8) + 1;
      const tr = (t.r || 8) + 4;
      const f = (value) => value.toFixed(1);
      if (this.layout !== "columns") {
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        return `M${f(s.x + (dx / d) * sr)},${f(s.y + (dy / d) * sr)}L${f(t.x - (dx / d) * tr)},${f(t.y - (dy / d) * tr)}`;
      }
      if (Math.abs(t.x - s.x) < 1) {
        // Same column: bow out to the left, away from the labels.
        const bend = Math.min(26 + Math.min(110, Math.abs(t.y - s.y) * 0.22), Math.max(10, Math.min(s.x, t.x) - sr - 4));
        return `M${f(s.x - sr)},${f(s.y)}C${f(s.x - sr - bend)},${f(s.y)} ${f(t.x - tr - bend)},${f(t.y)} ${f(t.x - tr)},${f(t.y)}`;
      }
      // Across columns: leave after the source label, arrive on the target's near side.
      const forward = t.x > s.x;
      const x1 = forward ? s.x + (s.labelEnd || sr) : s.x - sr;
      const x2 = forward ? t.x - tr : t.x + (t.labelEnd || tr) + 4;
      const mid = (x1 + x2) / 2;
      return `M${f(x1)},${f(s.y)}C${f(mid)},${f(s.y)} ${f(mid)},${f(t.y)} ${f(x2)},${f(t.y)}`;
    }

    destroy() { if (this.frame) cancelAnimationFrame(this.frame); }
  }

  // Layered left-to-right flow for Attack Path DNA nodes and their typed edges.
  function dnaFlow(container, dna, options) {
    const nodes = Array.isArray(dna.body.nodes) ? dna.body.nodes.filter((node) => node && typeof node.node_id === "string") : [];
    const key = options.key;
    const edges = (Array.isArray(dna.body.typed_edges) ? dna.body.typed_edges : []).map((edge) => ({
      from: nodes.find((node) => key(node.node_id) === key(edge.from)),
      to: nodes.find((node) => key(node.node_id) === key(edge.to)), edge,
    })).filter((entry) => entry.from && entry.to);
    const depth = new Map(nodes.map((node) => [node.node_id, 0]));
    for (let pass = 0; pass < nodes.length; pass += 1) {
      edges.forEach(({ from, to }) => {
        if (depth.get(to.node_id) <= depth.get(from.node_id)) depth.set(to.node_id, depth.get(from.node_id) + 1);
      });
    }
    const columns = new Map();
    nodes.forEach((node) => {
      const column = depth.get(node.node_id);
      if (!columns.has(column)) columns.set(column, []);
      columns.get(column).push(node);
    });
    const boxW = 330;
    const boxH = 104;
    const gapX = 130;
    const gapY = 34;
    const maxRows = Math.max(1, ...Array.from(columns.values()).map((list) => list.length));
    const width = columns.size * (boxW + gapX) + 40;
    const height = maxRows * (boxH + gapY) + 40;
    const svg = el("svg", { class: "dna-flow", viewBox: `0 0 ${width} ${height}`, width, height, role: "group",
      "aria-label": "Attack Path DNA flow" });
    const defs = el("defs", {}, svg);
    const marker = el("marker", { id: "dna-arrow", viewBox: "0 -5 10 10", refX: 10, refY: 0, markerWidth: 8, markerHeight: 8, orient: "auto" }, defs);
    el("path", { d: "M0,-4L10,0L0,4", fill: PALETTE.magenta }, marker);
    const pos = new Map();
    Array.from(columns.keys()).sort((a, b) => a - b).forEach((column, columnIndex) => {
      const list = columns.get(column);
      const offset = (height - list.length * (boxH + gapY)) / 2;
      list.forEach((node, row) => pos.set(node.node_id, { x: 20 + columnIndex * (boxW + gapX), y: offset + row * (boxH + gapY) + gapY / 2 }));
    });
    const edgeLayer = el("g", {}, svg);
    edges.forEach(({ from, to, edge }) => {
      const a = pos.get(from.node_id);
      const b = pos.get(to.node_id);
      const x1 = a.x + boxW;
      const y1 = a.y + boxH / 2;
      const x2 = b.x;
      const y2 = b.y + boxH / 2;
      const mid = (x1 + x2) / 2;
      el("path", { d: `M${x1},${y1}C${mid},${y1} ${mid},${y2} ${x2 - 2},${y2}`, class: `dna-edge status-${edge.status || "unknown"}`,
        "marker-end": "url(#dna-arrow)" }, edgeLayer);
      const label = el("text", { x: mid, y: (y1 + y2) / 2 - 6, class: "dna-edge-label", "text-anchor": "middle" }, edgeLayer);
      label.textContent = `${edge.type || "link"} · ${edge.status || "unknown"}`;
    });
    nodes.forEach((node) => {
      const p = pos.get(node.node_id);
      const hypothesis = /HYPOTHESIS/i.test(node.node_id) || /^h\d/.test(node.node_id);
      const group = el("g", { class: `dna-node${hypothesis ? " hypothesis" : ""}`, transform: `translate(${p.x},${p.y})`, tabindex: 0, role: "button",
        "aria-label": `DNA node ${key(node.node_id)}` }, svg);
      el("rect", { width: boxW, height: boxH, rx: 12, class: "dna-box" }, group);
      el("rect", { width: 6, height: boxH, rx: 3, class: "dna-band" }, group);
      const kind = el("text", { x: 16, y: 17, class: "dna-kind" }, group);
      kind.textContent = hypothesis ? "HYPOTHESIS · UNOBSERVED" : "OBSERVED";
      const title = el("text", { x: 16, y: 34, class: "dna-title" }, group);
      const name = key(node.node_id);
      title.textContent = name.length > 40 ? `${name.slice(0, 39)}…` : name;
      const words = String(node.semantic_action || "").split(/\s+/);
      let line = "";
      let lineNo = 0;
      words.forEach((word) => {
        if (lineNo > 2) return;
        if ((line + " " + word).trim().length > 52) {
          const t = el("text", { x: 16, y: 52 + lineNo * 14, class: "dna-text" }, group);
          t.textContent = lineNo === 2 ? `${line.trim()}…` : line.trim();
          lineNo += 1;
          line = word;
        } else line = `${line} ${word}`;
      });
      if (lineNo <= 2 && line.trim()) {
        const t = el("text", { x: 16, y: 52 + lineNo * 14, class: "dna-text" }, group);
        t.textContent = line.trim();
      }
      const coverage = options.coverage(node);
      const chip = el("text", { x: 16, y: boxH - 8, class: `dna-coverage ${coverage.count ? "covered" : "uncovered"}` }, group);
      const coverText = coverage.count ? `${coverage.count} defensive item(s): ${coverage.label}` : "No defensive item references this node";
      chip.textContent = coverText.length > 50 ? `${coverText.slice(0, 49)}…` : coverText;
      group.addEventListener("click", () => options.onSelect(node));
      group.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); options.onSelect(node); } });
    });
    container.replaceChildren(svg);
  }

  // Swimlane timeline: one lane per source; dots per event; wheel zoom, drag pan, click to set cursor.
  // Keyboard: one tab stop; arrow keys move between events (left/right in a lane, up/down across lanes), Enter inspects.
  class Swimlanes {
    constructor(container, options) {
      this.container = container;
      this.options = options;
      this.domain = null;
      this.window = null;
      this.grid = [];
      this.active = null;
      this.svg = el("svg", { class: "swimlanes", role: "group",
        "aria-label": "Campaign swimlane timeline. Arrow keys move between events; Enter or Space inspects the focused event." });
      container.replaceChildren(this.svg);
      this.svg.addEventListener("keydown", (event) => this.onKey(event));
      let drag = null;
      this.svg.addEventListener("wheel", (event) => {
        if (!this.window) return;
        event.preventDefault();
        const rect = this.svg.getBoundingClientRect();
        const x = (event.clientX - rect.left - this.left) / (rect.width - this.left - 12);
        const span = this.window[1] - this.window[0];
        const factor = Math.exp(event.deltaY * 0.0018);
        const next = Math.min(this.domain[1] - this.domain[0], Math.max(60000, span * factor));
        const anchor = this.window[0] + span * Math.min(1, Math.max(0, x));
        this.setWindow(anchor - (anchor - this.window[0]) * (next / span), next);
      }, { passive: false });
      this.svg.addEventListener("pointerdown", (event) => {
        if (event.target.closest && event.target.closest(".lane-dot")) return;
        drag = { x: event.clientX, start: this.window ? this.window[0] : 0, moved: false };
        this.svg.setPointerCapture(event.pointerId);
      });
      this.svg.addEventListener("pointermove", (event) => {
        if (!drag || !this.window) return;
        const rect = this.svg.getBoundingClientRect();
        const dx = event.clientX - drag.x;
        if (Math.abs(dx) > 3) drag.moved = true;
        const span = this.window[1] - this.window[0];
        this.setWindow(drag.start - (dx / (rect.width - this.left - 12)) * span, span);
      });
      this.svg.addEventListener("pointerup", (event) => {
        if (drag && !drag.moved && this.window && this.options.onCursor) {
          const rect = this.svg.getBoundingClientRect();
          const ratio = (event.clientX - rect.left - this.left) / (rect.width - this.left - 12);
          if (ratio >= 0 && ratio <= 1) this.options.onCursor(this.window[0] + ratio * (this.window[1] - this.window[0]));
        }
        drag = null;
      });
    }

    setWindow(start, span) {
      const min = this.domain[0];
      const max = this.domain[1];
      const clampedSpan = Math.min(max - min, span);
      const clampedStart = Math.min(max - clampedSpan, Math.max(min, start));
      this.window = [clampedStart, clampedStart + clampedSpan];
      this.draw();
    }

    reset() { if (this.domain) { this.window = this.domain.slice(); this.draw(); } }

    onKey(event) {
      const dot = event.target.closest ? event.target.closest(".lane-dot") : null;
      if (!dot) return;
      const lane = Number(dot.getAttribute("data-lane"));
      const index = Number(dot.getAttribute("data-index"));
      const row = this.grid[lane] || [];
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (row[index]) this.options.onSelect(row[index].event.id);
        return;
      }
      let next = null;
      if (event.key === "ArrowRight") next = [lane, Math.min(row.length - 1, index + 1)];
      else if (event.key === "ArrowLeft") next = [lane, Math.max(0, index - 1)];
      else if (event.key === "Home") next = [lane, 0];
      else if (event.key === "End") next = [lane, row.length - 1];
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const step = event.key === "ArrowDown" ? 1 : -1;
        const t = row[index] ? row[index].event.t : 0;
        for (let other = lane + step; other >= 0 && other < this.grid.length; other += step) {
          const candidates = this.grid[other];
          if (!candidates.length) continue;
          let best = 0;
          candidates.forEach((entry, position) => {
            if (Math.abs(entry.event.t - t) < Math.abs(candidates[best].event.t - t)) best = position;
          });
          next = [other, best];
          break;
        }
      } else return;
      event.preventDefault();
      if (next) this.focusDot(next[0], next[1]);
    }

    focusDot(lane, index) {
      const entry = this.grid[lane] && this.grid[lane][index];
      if (!entry) return;
      this.svg.querySelectorAll(".lane-dot[tabindex='0']").forEach((node) => node.setAttribute("tabindex", "-1"));
      entry.dot.setAttribute("tabindex", "0");
      this.active = entry.event.id;
      entry.dot.focus();
    }

    set(lanes, domain, cursor, selected) {
      this.lanes = lanes;
      const pad = Math.max(60000, (domain[1] - domain[0]) * 0.02);
      const next = [domain[0] - pad, domain[1] + pad];
      if (!this.domain || !this.window || this.domain[0] !== next[0] || this.domain[1] !== next[1]) {
        const keep = this.window && this.domain ? this.window.slice() : null;
        this.domain = next;
        this.window = keep && keep[0] >= next[0] && keep[1] <= next[1] ? keep : next.slice();
      }
      this.cursor = cursor;
      this.selected = selected;
      this.draw();
    }

    draw() {
      if (!this.lanes || !this.window) return;
      // Captured before the redraw replaces the focused dot, so keyboard focus survives live updates.
      const focusedId = typeof document !== "undefined" && this.svg.contains(document.activeElement) &&
        document.activeElement.classList.contains("lane-dot") ? this.active : null;
      const width = Math.max(480, this.container.clientWidth || 900);
      const laneH = 30;
      const top = 26;
      this.left = 170;
      const height = top + this.lanes.length * laneH + 10;
      this.svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      this.svg.setAttribute("height", height);
      this.svg.replaceChildren();
      const inner = width - this.left - 12;
      const [w0, w1] = this.window;
      const x = (t) => this.left + ((t - w0) / (w1 - w0)) * inner;
      const span = w1 - w0;
      const steps = [60e3, 300e3, 900e3, 1800e3, 3600e3, 7200e3, 21600e3, 43200e3, 86400e3];
      const step = steps.find((value) => span / value <= 10) || 86400e3;
      const axis = el("g", { class: "lane-axis" }, this.svg);
      for (let t = Math.ceil(w0 / step) * step; t <= w1; t += step) {
        const px = x(t);
        el("line", { x1: px, x2: px, y1: top - 6, y2: height - 6, class: "lane-grid" }, axis);
        const label = el("text", { x: px + 3, y: 14, class: "lane-tick" }, axis);
        const d = new Date(t);
        label.textContent = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}Z`;
      }
      this.grid = [];
      this.lanes.forEach((lane, index) => {
        const y = top + index * laneH;
        el("rect", { x: 0, y, width, height: laneH, class: index % 2 ? "lane-bg odd" : "lane-bg" }, this.svg);
        const label = el("text", { x: 8, y: y + laneH / 2 + 4, class: "lane-label" }, this.svg);
        label.textContent = `${lane.label} (${lane.events.length})`;
        const row = [];
        lane.events.filter((event) => Number.isFinite(event.t) && event.t >= w0 && event.t <= w1)
          .sort((a, b) => a.t - b.t).forEach((event) => {
            const future = Number.isFinite(this.cursor) && event.t > this.cursor;
            const dot = el("circle", { cx: x(event.t), cy: y + laneH / 2, r: event.r || 5,
              class: `lane-dot${future ? " future" : ""}${event.id === this.selected ? " selected" : ""}${event.pulse ? " pulse" : ""}`,
              fill: event.color || lane.color, tabindex: -1, role: "button", "data-lane": index, "data-index": row.length,
              "aria-label": `${lane.label}: ${event.title}${future ? " (after the time cursor)" : ""}` }, this.svg);
            const title = el("title", {}, dot);
            title.textContent = event.title;
            dot.addEventListener("click", (evt) => { evt.stopPropagation(); this.options.onSelect(event.id); });
            row.push({ event, dot });
          });
        this.grid.push(row);
      });
      // Roving tab stop: the previously active event, else the selection, else the first visible event.
      const all = this.grid.flat();
      const stop = all.find((entry) => entry.event.id === this.active) || all.find((entry) => entry.event.id === this.selected) || all[0];
      if (stop) {
        stop.dot.setAttribute("tabindex", "0");
        this.active = stop.event.id;
        if (focusedId && stop.event.id === focusedId) stop.dot.focus();
      }
      if (Number.isFinite(this.cursor) && this.cursor >= w0 && this.cursor <= w1) {
        const px = x(this.cursor);
        el("line", { x1: px, x2: px, y1: 18, y2: height, class: "lane-cursor" }, this.svg);
      }
    }
  }

  function sparkline(values, { width = 120, height = 28, color = PALETTE.magenta, label = "Activity" } = {}) {
    const svg = el("svg", { class: "sparkline", viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": label });
    const max = Math.max(1, ...values);
    const barW = width / Math.max(1, values.length);
    values.forEach((value, index) => {
      if (!value) return;
      const h = Math.max(2, (value / max) * (height - 2));
      el("rect", { x: index * barW + 0.5, y: height - h, width: Math.max(1, barW - 1), height: h, fill: color, rx: 1 }, svg);
    });
    return svg;
  }

  function donut(parts, { size = 92, label = "Distribution" } = {}) {
    const total = parts.reduce((sum, part) => sum + part.value, 0);
    const svg = el("svg", { class: "donut", viewBox: "-50 -50 100 100", width: size, height: size, role: "img", "aria-label": label });
    el("circle", { r: 38, fill: "none", stroke: PALETTE.soft4, "stroke-width": 14 }, svg);
    let angle = -Math.PI / 2;
    parts.forEach((part) => {
      if (!part.value || !total) return;
      const sweep = (part.value / total) * Math.PI * 2;
      const end = angle + sweep;
      const large = sweep > Math.PI ? 1 : 0;
      const d = sweep >= Math.PI * 2 - 1e-6 ? "M0,-38a38,38 0 1,1 0,76a38,38 0 1,1 0,-76" :
        `M${(38 * Math.cos(angle)).toFixed(2)},${(38 * Math.sin(angle)).toFixed(2)}A38,38 0 ${large},1 ${(38 * Math.cos(end)).toFixed(2)},${(38 * Math.sin(end)).toFixed(2)}`;
      el("path", { d, fill: "none", stroke: part.color, "stroke-width": 14 }, svg);
      angle = end;
    });
    const center = el("text", { "text-anchor": "middle", dy: "0.35em", class: "donut-total" }, svg);
    center.textContent = String(total);
    return svg;
  }

  const api = { ForceGraph, Swimlanes, dnaFlow, sparkline, donut, columnLayout, fitText, PALETTE, STIX_COLORS, KIND_STYLE, VERDICT, styleOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexCampaignGraph = api;
})(globalThis);
