// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";

  const SVG = "http://www.w3.org/2000/svg";
  const PALETTE = {
    purple: "#4D1D82", magenta: "#8B1D82", red: "#CF022B", orange: "#EF7D00", ink: "#2A1449",
    grey: "#7F7F7F", greyDark: "#595959", soft1: "#C9B4DE", soft2: "#D8C8E8", soft3: "#E6DCF1", soft4: "#F3EEF8",
  };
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
      this.svg = el("svg", { class: "force-graph", role: "img", "aria-label": options.label || "Graph" });
      const defs = el("defs", {}, this.svg);
      [["arrow", PALETTE.grey], ["arrow-strong", PALETTE.magenta], ["arrow-active", PALETTE.red]].forEach(([id, color]) => {
        const marker = el("marker", { id: `${options.idPrefix || "g"}-${id}`, viewBox: "0 -5 10 10", refX: 10, refY: 0,
          markerWidth: 7, markerHeight: 7, orient: "auto" }, defs);
        el("path", { d: "M0,-4L10,0L0,4", fill: color }, marker);
      });
      this.viewport = el("g", { class: "viewport" }, this.svg);
      this.linkLayer = el("g", { class: "links" }, this.viewport);
      this.nodeLayer = el("g", { class: "nodes" }, this.viewport);
      container.replaceChildren(this.svg);
      this.bindPanZoom();
    }

    bindPanZoom() {
      let drag = null;
      this.svg.addEventListener("wheel", (event) => {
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

    set(nodes, links, { pulse = new Set(), reheat = false } = {}) {
      const known = new Set(nodes.map((node) => node.id));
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
      this.byId = new Map(this.nodes.map((node) => [node.id, node]));
      this.links = links.filter((entry) => known.has(entry.source) && known.has(entry.target))
        .map((entry) => ({ ...entry, s: this.byId.get(entry.source), t: this.byId.get(entry.target) }));
      this.degree = new Map();
      this.links.forEach((entry) => {
        this.degree.set(entry.source, (this.degree.get(entry.source) || 0) + 1);
        this.degree.set(entry.target, (this.degree.get(entry.target) || 0) + 1);
      });
      this.render(pulse);
      const freshCount = this.nodes.filter((node) => node.fresh).length;
      if (reheat || freshCount) this.simulate(freshCount === this.nodes.length || reheat ? 1 : 0.35, freshCount === this.nodes.length);
      else this.updatePositions();
    }

    radius(node) {
      const degree = this.degree.get(node.id) || 0;
      return Math.min(22, 8 + Math.sqrt(degree) * 2.4 + (node.weight ? Math.log2(1 + node.weight) * 1.6 : 0));
    }

    render(pulse) {
      this.linkLayer.replaceChildren();
      this.nodeLayer.replaceChildren();
      const prefix = this.options.idPrefix || "g";
      this.links.forEach((entry) => {
        const strong = entry.explicit || entry.dnaEdge;
        const line = el("line", {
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
          "fill-opacity": node.dim ? 0.35 : 0.92, stroke: "#2A1449", "stroke-width": 1.2,
          "stroke-dasharray": node.dashed ? "3 2" : null }, group);
        if (node.badge) {
          const badge = el("text", { class: "node-badge", "text-anchor": "middle", dy: "0.35em" }, group);
          badge.textContent = node.badge;
        }
        const label = el("text", { class: "node-label", "text-anchor": "middle", y: r + 13 }, group);
        label.textContent = node.label;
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
        node.r = r;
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
        this.positions.set(node.id, { x: node.x, y: node.y });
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
          node.vx -= node.x * 0.005 * heat;
          node.vy -= node.y * 0.005 * heat;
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
        // Full layouts settle synchronously so the first view is stable and fitted.
        for (let i = 0; i < 420 && heat > 0.01; i += 1) tick();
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
      this.links.forEach((entry) => {
        const dx = entry.t.x - entry.s.x;
        const dy = entry.t.y - entry.s.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const sr = (entry.s.r || 8) + 1;
        const tr = (entry.t.r || 8) + 4;
        entry.element.setAttribute("x1", (entry.s.x + (dx / d) * sr).toFixed(1));
        entry.element.setAttribute("y1", (entry.s.y + (dy / d) * sr).toFixed(1));
        entry.element.setAttribute("x2", (entry.t.x - (dx / d) * tr).toFixed(1));
        entry.element.setAttribute("y2", (entry.t.y - (dy / d) * tr).toFixed(1));
      });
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
    const svg = el("svg", { class: "dna-flow", viewBox: `0 0 ${width} ${height}`, width, height, role: "img",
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
  class Swimlanes {
    constructor(container, options) {
      this.container = container;
      this.options = options;
      this.domain = null;
      this.window = null;
      this.svg = el("svg", { class: "swimlanes", role: "img", "aria-label": "Campaign swimlane timeline" });
      container.replaceChildren(this.svg);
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
      this.lanes.forEach((lane, index) => {
        const y = top + index * laneH;
        el("rect", { x: 0, y, width, height: laneH, class: index % 2 ? "lane-bg odd" : "lane-bg" }, this.svg);
        const label = el("text", { x: 8, y: y + laneH / 2 + 4, class: "lane-label" }, this.svg);
        label.textContent = `${lane.label} (${lane.events.length})`;
        lane.events.forEach((event) => {
          if (!Number.isFinite(event.t) || event.t < w0 || event.t > w1) return;
          const future = Number.isFinite(this.cursor) && event.t > this.cursor;
          const dot = el("circle", { cx: x(event.t), cy: y + laneH / 2, r: event.r || 5,
            class: `lane-dot${future ? " future" : ""}${event.id === this.selected ? " selected" : ""}${event.pulse ? " pulse" : ""}`,
            fill: event.color || lane.color, tabindex: -1 }, this.svg);
          const title = el("title", {}, dot);
          title.textContent = event.title;
          dot.addEventListener("click", (evt) => { evt.stopPropagation(); this.options.onSelect(event.id); });
        });
      });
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

  const api = { ForceGraph, Swimlanes, dnaFlow, sparkline, donut, PALETTE, STIX_COLORS, KIND_STYLE, VERDICT, styleOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexCampaignGraph = api;
})(globalThis);
