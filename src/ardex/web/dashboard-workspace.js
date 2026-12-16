// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  "use strict";

  const model = window.ArdexGraph;
  const core = window.ArdexDashboard;
  const byId = (id) => document.getElementById(id);
  const views = {
    relationship: ["Relationship Graph",
      "Evidence lineage and reported claims. Links are references, not proof of causality."],
    attack: ["Attack Flow",
      "Reported principal -> action -> resource. No causal sequence, attack attribution or DNA is inferred."],
    infrastructure: ["Infrastructure Flow",
      "Reported access between explicit principals and resources. This is not network topology, a packet route or proof of compromise."],
  };

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function svgElement(tag, attributes = {}, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, action) {
    const node = element("button", text);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function definitions(entries) {
    byId("inspector-details").replaceChildren(...entries.map(([label, value]) => {
      const group = element("div");
      group.append(element("dt", label), element("dd", String(value)));
      return group;
    }));
  }

  function short(value, length = 28) {
    return value.length > length ? `${value.slice(0, length - 3)}...` : value;
  }

  class Workspace {
    constructor() {
      this.view = "relationship";
      this.page = 0;
      this.selection = null;
      this.reader = null;
      this.source = null;
      this.current = null;
      this.diagram = null;
      this.signatures = new Map();
      this.previousMode = "live";
      this.previousTime = null;
      this.previousSnapshot = null;
      this.onFiltersChange = () => {};
      this.timeline = new model.Timeline(() => this.render());
      this.bind();
      this.render();
    }

    bind() {
      const tabs = [...document.querySelectorAll(".graph-tabs [role=tab]")];
      tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => this.setView(tab.dataset.view));
        tab.addEventListener("keydown", (event) => {
          let next;
          if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
          else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
          else if (event.key === "Home") next = 0;
          else if (event.key === "End") next = tabs.length - 1;
          else return;
          event.preventDefault();
          tabs[next].focus();
          this.setView(tabs[next].dataset.view);
        });
      });
      byId("timeline-play").addEventListener("click", () => {
        if (this.timeline.mode === "paused") this.timeline.live();
        else this.timeline.pause();
      });
      byId("timeline-replay").addEventListener("click", () => this.timeline.replay());
      byId("timeline-slider").addEventListener("input", (event) => {
        this.timeline.seek(Number(event.target.value));
      });
      byId("replay-speed").addEventListener("change", (event) => {
        try {
          this.timeline.setSpeed(event.target.value);
          event.target.removeAttribute("aria-invalid");
          byId("replay-feedback").textContent = "";
        } catch {
          event.target.setAttribute("aria-invalid", "true");
          byId("replay-feedback").textContent =
            `Seconds per step must be from 0.1 to 60. Existing value remains ${this.timeline.seconds}.`;
        }
      });
      byId("graph-previous").addEventListener("click", () => {
        this.page -= 1;
        this.renderGraph(false);
        this.renderInspector();
      });
      byId("graph-next").addEventListener("click", () => {
        this.page += 1;
        this.renderGraph(false);
        this.renderInspector();
      });
      byId("graph-motion").addEventListener("change", () => this.renderGraph(false));
      byId("inspector-clear").addEventListener("click", () => this.select(null));
      ["filter-tlp", "filter-pap"].forEach((id) => {
        byId(id).addEventListener("change", () => this.setFilters({
          tlp: byId("filter-tlp").value, pap: byId("filter-pap").value,
        }));
      });
      byId("reset-handling-filters").addEventListener("click", () => this.setFilters({ tlp: "", pap: "" }));
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && this.timeline.mode === "replay") this.timeline.pause();
      });
      window.addEventListener("pagehide", () => this.timeline.pause());
    }

    setFilters(filters) {
      try {
        const next = core.validateFilters(filters);
        this.page = 0;
        this.timeline.setFilters(next);
        this.onFiltersChange();
      } catch (error) {
        if (error.message !== "invalid-handling-filter") throw error;
        this.renderHandlingFilters();
        byId("handling-filter-status").textContent = "Unsupported filter. The previous data filters remain selected.";
      }
    }

    update(reader) {
      this.reader = reader;
      if (reader.snapshot !== this.source) {
        this.source = reader.snapshot;
        this.timeline.update(reader.snapshot);
      }
      this.renderTransport();
    }

    setView(view) {
      this.view = view;
      this.page = 0;
      document.querySelectorAll(".graph-tabs [role=tab]").forEach((tab) => {
        const selected = tab.dataset.view === view;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      byId("graph-panel").setAttribute("aria-labelledby", `tab-${view}`);
      this.renderGraph(false);
      this.renderInspector();
    }

    render() {
      this.current = this.timeline.current();
      const changed = this.previousTime !== this.current?.at ||
        this.previousSnapshot !== this.timeline.snapshot;
      const animate = changed && (this.timeline.mode !== "paused" || this.previousMode === "replay");
      this.previousTime = this.current?.at;
      this.previousSnapshot = this.timeline.snapshot;
      this.previousMode = this.timeline.mode;
      byId("record-dialog").close();
      byId("record-details").replaceChildren();
      if (!this.current) {
        this.selection = null;
        this.page = 0;
        this.signatures.clear();
      }
      this.renderAgents();
      this.renderHandlingFilters();
      this.renderGraph(animate);
      this.renderInspector();
      this.renderTransport();
      const unplaced = this.current?.unplaced || [];
      byId("unplaced-details").hidden = Boolean(this.current?.paperwork);
      byId("timeline-help").textContent = this.current?.paperwork ?
        "Play follows the latest validated paperwork; pause or scrub to replay retained records in acceptance order. Original source times and model turns remain distinct. This is written history, not execution or prior knowledge of real events." :
        "Play returns to the latest available snapshot; click again to pause. Scrub to the past, then Replay to advance to the end. This is source-time reconstruction of exported claims, not prior knowledge or a live feed.";
      byId("unplaced-summary").textContent = `Unplaced source times / ${unplaced.length}`;
      byId("unplaced-events").replaceChildren(...unplaced.map((event) => {
        const item = element("li");
        item.append(button(`${event.claim_id} / ${event.time.status}`, () => {
          this.select(model.eventKey(event));
        }));
        item.append(element("small", core.handlingText([event.handling])));
        return item;
      }));
    }

    renderHandlingFilters() {
      const snapshot = this.timeline.snapshot;
      const data = snapshot ? core.dataView(snapshot) : { records: [], events: [] };
      const items = [...data.records, ...data.events];
      const filters = this.timeline.filters;
      for (const [protocol, labels] of [["tlp", core.TLP_LABELS], ["pap", core.PAP_LABELS]]) {
        const select = byId(`filter-${protocol}`);
        const other = protocol === "tlp" ? "pap" : "tlp";
        const candidates = items.filter((item) => core.matchesHandling(item.handling, { [other]: filters[other] }));
        const options = [
          ["", `All ${protocol.toUpperCase()} (${candidates.length})`],
          ...labels.map((label) => [
            label, `${label} (${candidates.filter((item) => item.handling[protocol] === label).length})`,
          ]),
        ];
        const signature = JSON.stringify(options);
        if (select.dataset.options !== signature) {
          select.replaceChildren(...options.map(([value, label]) => {
            const option = element("option", label);
            option.value = value;
            return option;
          }));
          select.dataset.options = signature;
        }
        select.value = filters[protocol];
        select.disabled = !snapshot;
      }
      byId("reset-handling-filters").disabled = !filters.tlp && !filters.pap;
      const matching = items.filter((item) => core.matchesHandling(item.handling, filters)).length;
      byId("handling-filter-status").textContent = snapshot ?
        `${matching} / ${items.length} data items match both filters. Filtering changes visibility, not permissions.` :
        "No data loaded. Markings belong to the data, not this viewer.";
      const current = this.current;
      byId("timeline-filter-status").textContent = !current ? "No data at the cursor." :
        `At cursor: ${current.paperwork ? `${current.written.length} matching written records` :
          `${current.events.length} matching claims / ${current.records.length} records`}. Original timeline steps and clocks are retained.`;
    }

    renderTransport() {
      const timeline = this.timeline;
      const loaded = Boolean(timeline.snapshot);
      const playing = loaded && timeline.mode !== "paused";
      byId("timeline-play").disabled = !loaded;
      byId("timeline-play").textContent = playing ? "Pause" : "Play / now";
      byId("timeline-play").setAttribute("aria-pressed", String(playing));
      byId("timeline-replay").disabled = !loaded || timeline.index >= timeline.points.length - 1 ||
        timeline.mode === "replay";
      const slider = byId("timeline-slider");
      slider.disabled = !loaded;
      slider.max = Math.max(0, timeline.points.length - 1);
      slider.value = timeline.index;
      const position = loaded ?
        `${new Date(timeline.points[timeline.index]).toISOString()} / step ${timeline.index + 1} of ${timeline.points.length}` :
        "No cursor";
      byId("timeline-position").textContent = position;
      slider.setAttribute("aria-valuetext", position);
      if (!loaded) {
        byId("timeline-mode").textContent = "NO DATA";
        return;
      }
      const mode = { live: "LATEST AVAILABLE", paused: "PAUSED", replay: "REPLAY" }[timeline.mode];
      const native = model.isPaperwork(timeline.snapshot);
      const fresh = native ? window.ArdexPaperwork.freshness(timeline.snapshot, Date.now()) :
        window.ArdexDashboard.freshness(timeline.snapshot, Date.now());
      const source = this.reader?.mode === "manual" ? "MANUAL HISTORY" :
        this.reader?.paused ? "READS PAUSED" :
          !this.reader?.visible ? "READS SUSPENDED" :
            native ? `${timeline.snapshot.mode.toUpperCase()} ORIGIN / ${fresh}` :
              fresh === "within-synthetic-window" ? "SYNTHETIC ONLY" : "HISTORICAL / STALE";
      const waiting = timeline.latest !== timeline.snapshot ? " / NEW SNAPSHOT WAITING" : "";
      byId("timeline-mode").textContent = `${mode} / ${source}${native ? " / MODELED" : ""}${waiting}`;
    }

    renderAgents() {
      const agents = (this.current?.agents ||
        model.ROLES.map(([id, label, chip]) => ({ id, label, chip, latest: null }))).slice();
      const native = this.current?.paperwork;
      if (native) agents.unshift({ id: "paperwork-operator", label: "Paperwork operator", chip: "PW",
        written: this.current.written.at(-1), latest: null });
      byId("agents-title").textContent = native ? "Recorded contributors" : "Our agents";
      byId("agents-help").textContent = native ?
        "Written records are operator-authored. No specialist attribution or autonomous execution is exported." :
        "Latest recorded output at the cursor. Empty means no recorded action, not an idle or healthy agent.";
      byId("agent-list").replaceChildren(...agents.map((agent) => {
        const item = element("li", undefined, "agent-card");
        item.dataset.agent = agent.id;
        const heading = element("div", undefined, "agent-heading");
        heading.append(element("span", agent.chip, "agent-chip"), element("h3", agent.label));
        item.append(heading);
        if (agent.written) {
          const latest = agent.written;
          const action = button(`Latest written: ${latest.sequence}. ${latest.kind}`,
            () => this.select(model.paperworkKey(latest)));
          action.className = "agent-action";
          action.append(element("small", latest.accepted_at));
          item.append(action);
        } else if (agent.latest) {
          const latest = agent.latest;
          const action = button(`Latest: produced ${latest.record_type} r${latest.revision}`,
            () => this.select(model.recordKey(latest)));
          action.className = "agent-action";
          action.append(element("small", latest.created_at));
          item.append(action);
        } else {
          const empty = element("span", "", "agent-action");
          empty.setAttribute("aria-label", "No recorded action at this cursor");
          item.append(empty);
        }
        return item;
      }));
    }

    renderGraph(animate) {
      const canvas = byId("graph-canvas");
      const scroll = { left: canvas.scrollLeft, top: canvas.scrollTop };
      const focusedKey = canvas.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      const [title, description] = views[this.view];
      byId("graph-title").textContent = title;
      byId("graph-description").textContent = this.current?.paperwork && this.view === "relationship" ?
        "Operator-authored written records with explicit reply/correction links. No attack causality or verified effects are inferred." :
        description;
      canvas.replaceChildren();
      byId("graph-table").replaceChildren();
      this.diagram = this.current ? model.graph(this.current, this.view, this.page) :
        { nodes: [], edges: [], page: 0, pages: 1, totalNodes: 0, totalEdges: 0 };
      const graph = this.diagram;
      this.page = graph.page;
      byId("graph-page").textContent = `Page ${graph.page + 1} / ${graph.pages}`;
      byId("graph-previous").disabled = graph.page === 0;
      byId("graph-next").disabled = graph.page + 1 >= graph.pages;
      byId("graph-count").textContent = this.current ?
        `${graph.nodes.length} / ${graph.totalNodes} nodes; ${graph.edges.length} / ${graph.totalEdges} links` : "NO DATA";
      const missing = this.current?.events.filter((event) => !event.access).length || 0;
      const gap = !graph.nodes.length && this.current ? "No graph elements match the data filters at this cursor. " : "";
      byId("graph-gap").textContent = gap +
        (this.current?.paperwork && this.view !== "relationship" ?
          "This paperwork projection has no structured attack or infrastructure observations. No flow is inferred. " : "") +
        (this.view !== "relationship" && missing ?
          `${missing} timed claims have no structured endpoint binding; infrastructure links cannot be inferred. ` : "") +
        (graph.nodes.length < graph.totalNodes || graph.edges.length < graph.totalEdges ?
          "This page omits elements or cross-page links. Use other pages and the snapshot audit for matching references." : "");
      byId("graph-gap").hidden = !byId("graph-gap").textContent;
      if (!graph.nodes.length) {
        this.signatures.clear();
        if (focusedKey) canvas.focus({ preventScroll: true });
        return;
      }

      const rows = [0, 0, 0];
      const positions = new Map(graph.nodes.map((node) => {
        const position = { x: 30 + node.column * 300, y: 90 + rows[node.column]++ * 120 };
        return [node.id, position];
      }));
      const height = Math.max(355, Math.max(...rows) * 120 + 95);
      const svg = svgElement("svg", {
        viewBox: `0 0 900 ${height}`, role: "group", "aria-label": title,
        class: `graph-svg${byId("graph-motion").checked ? " motion-enabled" : ""}`,
      });
      const defs = svgElement("defs");
      const marker = svgElement("marker", { id: "graph-arrow", markerWidth: 8, markerHeight: 8,
        refX: 7, refY: 4, orient: "auto", markerUnits: "userSpaceOnUse" });
      marker.append(svgElement("path", { d: "M0,0 L8,4 L0,8 Z", class: "edge-arrow" }));
      defs.append(marker);
      svg.append(defs);
      const signatures = new Map();
      const selectable = (item, kind, signature) => {
        signatures.set(item.id, signature);
        const recent = animate && this.signatures.get(item.id) !== signature;
        const group = svgElement("g", {
          class: `graph-${kind}${recent ? " recent" : ""}`, tabindex: 0, role: "button",
          "aria-label": kind === "edge" ? `Link: ${item.label}, ${item.from} to ${item.to}` :
            `node: ${item.label}`, "aria-pressed": String(this.selection === item.id),
          "data-key": item.id, "aria-controls": "inspector-details",
          "aria-description": core.handlingText(item.markings),
        });
        group.append(svgElement("title", {}, `${item.label}\n${core.handlingText(item.markings)}`));
        group.addEventListener("click", () => this.select(item.id));
        group.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            this.select(item.id);
          }
        });
        return group;
      };
      graph.edges.forEach((edge, index) => {
        const from = positions.get(edge.from);
        const to = positions.get(edge.to);
        const direction = from.x < to.x ? 1 : -1;
        const start = from.x + (direction === 1 ? 240 : 0);
        const end = to.x + (direction === 1 ? 0 : 240);
        const sy = from.y + 42;
        const ty = to.y + 42;
        const lift = Math.abs(from.x - to.x) > 300 ?
          80 + Math.abs(ty - sy) * .6 + (index % 3) * 28 : 18 + (index % 3) * 12;
        const bend = Math.min(100, Math.abs(end - start) / 2);
        const path = `M${start},${sy} C${start + bend * direction},${sy - lift} ${end - bend * direction},${ty - lift} ${end},${ty}`;
        const label = edge.label === "reported principal" ? "principal" :
          edge.label === "evidence / derived from" ? "lineage" : edge.label;
        const group = selectable(edge, "edge", JSON.stringify(edge));
        group.append(svgElement("path", { d: path, class: "edge-hit" }),
          svgElement("path", { d: path, class: "edge-line", "marker-end": "url(#graph-arrow)" }),
          svgElement("text", { x: (start + end) / 2, y: (sy + ty) / 2 - lift * .75 - 7,
            "text-anchor": "middle", class: "edge-label" }, label));
        svg.append(group);
      });
      graph.nodes.forEach((node) => {
        const { x, y } = positions.get(node.id);
        const group = selectable(node, "node", JSON.stringify(node));
        group.setAttribute("transform", `translate(${x},${y})`);
        const meta = node.kind === "paperwork" ? `MODELED turn ${node.data.turn} / written` :
          node.kind === "event" ? `${node.data.outcome} / reported` :
          node.kind === "record" ? short(node.data.record_id) : "Explicit source binding";
        group.append(svgElement("rect", { width: 240, height: 84, rx: 12, class: "node-outline" }),
          svgElement("text", { x: 14, y: 21, class: "node-kind" }, node.kind.toUpperCase()),
          svgElement("text", { x: 14, y: 44, class: "node-label" }, short(node.label)),
          svgElement("text", { x: 14, y: 66, class: "node-meta" }, meta));
        svg.append(group);
      });
      canvas.append(svg);
      canvas.scrollLeft = scroll.left;
      canvas.scrollTop = scroll.top;
      if (focusedKey) {
        const nextFocus = [...svg.querySelectorAll("[data-key]")].find(
          (node) => node.dataset.key === focusedKey);
        (nextFocus || canvas).focus({ preventScroll: true });
      }
      this.signatures = signatures;
      const entries = [
        ...graph.nodes.map((node) => [node.id, node.label, node.kind, node.markings]),
        ...graph.edges.map((edge) => [edge.id, `${edge.from} -> ${edge.to}`, edge.label, edge.markings]),
      ];
      byId("graph-table").replaceChildren(...entries.map(([id, label, kind, markings]) => {
        const row = element("tr");
        const action = element("td");
        action.append(button("Inspect", () => this.select(id)));
        row.append(element("td", label), element("td", kind), element("td", core.handlingText(markings)), action);
        return row;
      }));
    }

    select(key) {
      this.selection = key;
      this.renderInspector();
      document.querySelectorAll("#graph-canvas [data-key]").forEach((node) => {
        node.setAttribute("aria-pressed", String(node.dataset.key === this.selection));
      });
    }

    renderInspector() {
      const current = this.current;
      const selection = this.selection;
      const entries = [];
      const links = [];
      const visible = new Set(current ? [
        ...current.records.map(model.recordKey), ...current.events.map(model.eventKey),
        ...current.unplaced.map(model.eventKey), ...(current.written || []).map(model.paperworkKey),
      ] : []);
      const reference = (label, key) => {
        const link = button(label, () => this.select(key));
        link.disabled = !visible.has(key);
        if (link.disabled) link.title = "This reference is outside the current data filters or timeline cursor.";
        links.push(link);
      };
      const markingsEntries = (markings, prefix = "Data") => {
        for (const protocol of ["tlp", "pap"]) {
          entries.push([`${prefix} ${protocol.toUpperCase()}`,
            [...new Set(markings.map((value) => value[protocol]))].sort().join(", ")]);
        }
      };
      byId("inspector-time").textContent = current ?
        `Cursor: ${new Date(current.at).toISOString()}. ${current.paperwork ?
          "Accepted-record time; source times and model turns are distinct." :
          "Source-time reconstruction, not prior knowledge."}` :
        "No timeline loaded.";
      const recordEntries = (record) => {
        markingsEntries([record.handling]);
        entries.push(["Record ID", record.record_id],
          ["Type / revision", `${record.record_type} / ${record.revision}`],
          ["Producer label (not authenticated)", record.producer],
          ["Recorded at / valid until (UTC)", `${record.created_at} / ${record.valid_until}`],
          ["Temporal qualification", Date.parse(record.created_at) > current.at ?
            "Recorded after cursor; shown only as provenance of a visible source-time claim." :
            "Record creation is at or before the cursor; validity is not renewed by replay."],
          ["SHA-256 (not a signature)", record.digest],
          ["Source references", record.source_refs.join("\n")],
          ["Use restrictions", record.restrictions.join("\n") || "None recorded"]);
        [...new Set([...record.evidence_refs, ...record.derived_from])].forEach((ref) => {
          reference(`Inspect reference: ${ref}`, `record:${ref}`);
        });
      };
      const eventEntries = (event) => {
        markingsEntries([event.handling]);
        entries.push(["Claim", event.claim_id], ["Statement", event.statement],
          ["Outcome / status", `${event.outcome} / ${event.status}; not independently verified`],
          ["Source time / zone", `${event.time.original ?? "Missing"} / ${event.time.source_zone ?? "Unknown"}`],
          ["UTC / placement", event.time.utc || `Unplaced / ${event.time.status}; not on the timeline`],
          ["Time qualification", event.time.reason],
          ["Principal / resource", event.access ?
            `${event.access.principal_id} / ${event.access.resource_id}` : "Unknown; no structured binding"],
          ["Confidence", `${event.confidence}: ${event.confidence_basis}`],
          ["Alternatives", event.alternatives.join("\n")],
          ["Coverage limits", event.coverage_limits],
          ["Contradicting evidence", event.contradicting_refs.join("\n") || "None recorded"]);
        reference("Inspect finding", `record:${event.record_id}`);
        event.supporting_refs.forEach((ref) => {
          reference(`Supporting evidence: ${ref}`, `record:${ref}`);
        });
      };
      if (current && selection) {
        const written = current.written?.find((item) => model.paperworkKey(item) === selection);
        const event = [...current.events, ...current.unplaced].find(
          (item) => model.eventKey(item) === selection);
        const record = current.records.find((item) => model.recordKey(item) === selection);
        const edge = this.diagram.edges.find((item) => item.id === selection);
        const entityEvents = current.events.filter((item) => item.access &&
          [model.entityKey("principal", item.access.principal_id),
            model.entityKey("resource", item.access.resource_id)].includes(selection));
        if (written) {
          entries.push(...window.ArdexPaperwork.eventEntries(written, this.timeline.snapshot));
          [written.reply_to, written.corrects].filter(Boolean).forEach((id) => {
            reference(`Inspect written reference: ${id}`, `paperwork:${id}`);
          });
        } else if (event) eventEntries(event);
        else if (record) recordEntries(record);
        else if (edge) {
          markingsEntries(edge.markings, "Contributing data");
          entries.push(["Relationship", edge.label], ["From", edge.from], ["To", edge.to]);
          if (edge.data.record) recordEntries(edge.data.record);
          (edge.data.events || []).forEach((item) => {
            links.push(button(`${item.claim_id} / ${item.outcome}`, () => this.select(model.eventKey(item))));
          });
          (edge.data.written || []).forEach((item) => {
            links.push(button(`${item.sequence}. ${item.kind}`, () => this.select(model.paperworkKey(item))));
          });
        } else if (entityEvents.length) {
          markingsEntries(entityEvents.map((item) => item.handling), "Contributing data");
          entries.push(["Entity / role", selection],
            ["Reported claims through cursor", entityEvents.length],
            ["Qualification", "Explicit fixture references only; role does not establish adversary identity or network topology."]);
          entityEvents.forEach((item) => {
            links.push(button(`${item.claim_id} / ${item.outcome}`, () => this.select(model.eventKey(item))));
          });
        }
      }
      if (!entries.length) this.selection = null;
      else entries.push(["Marking boundary",
        "Values come from data (legacy feeds inherit their snapshot markings). Public synthetic material only; filtering grants no disclosure or action authority."]);
      definitions(entries);
      byId("inspector-links").replaceChildren(...links);
      byId("inspector-empty").hidden = entries.length > 0;
      byId("inspector-clear").disabled = entries.length === 0;
    }
  }

  window.ArdexWorkspace = Workspace;
})();
