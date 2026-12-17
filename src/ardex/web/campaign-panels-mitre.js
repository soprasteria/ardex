// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // Campaign console panel: MITRE view. ATT&CK, CAPEC, CWE and D3FEND identifiers that the displayed records
  // reference, never a full matrix. Built from projection.taxonomy (src/ardex/taxonomy.py): names and tactics come
  // only from the hash-verified pinned catalogs; candidates stay candidates; CWE appears only through the pinned
  // CAPEC catalog's links from observed CAPEC patterns. The time cursor and the TLP/PAP/role filters apply through
  // the referencing records.
  (root.ArdexCampaignPanels = root.ArdexCampaignPanels || []).push(function install(app) {
    const { state, byId, h, put, truncate, chip, kindLabel, visibleItems, select } = app;
    const SVG = "http://www.w3.org/2000/svg";
    const FRAMEWORK = { attack: "ATT&CK", capec: "CAPEC", cwe: "CWE", d3fend: "D3FEND" };
    const BASIS = {
      "stix-external-reference": "STIX external reference", "record-enrichment": "record taxonomy enrichment",
      "dna-node:attack_refs": "Attack Path DNA node", "dna-node:capec_refs": "Attack Path DNA node",
      "stix-relationship": "STIX mitigates relationship", "same-record": "same record", "lifecycle-mitigates": "lifecycle item mitigates",
    };
    const CATALOG_TEXT = {
      found: null, "not-in-pinned-catalog": "Not in the pinned catalog: identifier and name as recorded, unverified.",
      unavailable: "Pinned catalog not available here: name and tactic unknown.", "not-pinned": "No CWE catalog is pinned: weakness names are unknown.",
    };
    const ui = () => (state.mitre = state.mitre || { candidates: true, cwe: true, selected: null });

    function urlOf(entry) {
      if (entry.framework === "attack") return `https://attack.mitre.org/techniques/${entry.id.replace(".", "/")}/`;
      if (entry.framework === "capec") return `https://capec.mitre.org/data/definitions/${entry.id.slice(6)}.html`;
      if (entry.framework === "cwe") return `https://cwe.mitre.org/data/definitions/${entry.id.slice(4)}.html`;
      return "https://d3fend.mitre.org/";
    }
    const nameOf = (entry) => entry.name || entry.data_names[0] || "(name unknown)";

    // Entries and links visible at the cursor with the current filters, through their referencing records.
    function visible() {
      const taxonomy = state.model.projection.taxonomy;
      if (!taxonomy || !Array.isArray(taxonomy.entries)) return null;
      const options = ui();
      const shown = new Set(visibleItems().map((item) => item.id));
      const entries = new Map();
      taxonomy.entries.forEach((entry) => {
        const refs = (entry.refs || []).filter((ref) => shown.has(ref.item) && (options.candidates || ref.status !== "candidate"));
        if (refs.length) entries.set(entry.id, { ...entry, visibleRefs: refs, candidate: refs.every((ref) => ref.status === "candidate") });
      });
      if (options.cwe) {
        taxonomy.entries.filter((entry) => entry.framework === "cwe" && !entries.has(entry.id)).forEach((entry) => {
          const via = (entry.via_capec || []).filter((capec) => entries.has(capec));
          if (via.length) entries.set(entry.id, { ...entry, visibleRefs: [], via, derived: true });
        });
      }
      const sequence = (taxonomy.sequence || []).filter((pair) => shown.has(pair.via) && entries.has(pair.from) && entries.has(pair.to));
      const counters = (taxonomy.counters || []).filter((pair) => shown.has(pair.via) && entries.has(pair.d3fend) && entries.has(pair.attack));
      return { taxonomy, entries, sequence, counters };
    }

    // CAPEC patterns tied to a technique: recorded together (same record or DNA node) or linked by the CAPEC catalog.
    function capecFor(view, technique) {
      const precise = (ref) => ref.basis === "stix-external-reference" || ref.basis.startsWith("dna-node:");
      const keys = new Set(technique.visibleRefs.filter(precise).map((ref) => `${ref.item}#${ref.node || ""}`));
      const found = new Map();
      view.entries.forEach((entry) => {
        if (entry.framework !== "capec") return;
        const together = entry.visibleRefs.some((ref) => precise(ref) && keys.has(`${ref.item}#${ref.node || ""}`));
        const catalog = (entry.related_attack || []).some((id) => id === technique.id || id === technique.parent);
        if (together || catalog) found.set(entry.id, { entry, basis: together ? "recorded together on one object or DNA node" : "CAPEC catalog link" });
      });
      return [...found.values()];
    }

    function selectEntry(id) {
      ui().selected = ui().selected === id ? null : id;
      render();
      const card = byId("cc-mitre").querySelector(`[data-mitre-id="${CSS.escape(id)}"]`);
      if (card) card.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    }

    function idButton(entry, cls = "") {
      return h("button", { type: "button", class: `mitre-id fw-${entry.framework} ${cls}${entry.candidate ? " candidate" : ""}${entry.derived ? " derived" : ""}`,
        dataset: { mitreRef: entry.id }, title: `${FRAMEWORK[entry.framework]} ${entry.id}: ${nameOf(entry)}`, text: entry.id,
        onclick: (event) => { event.stopPropagation(); selectEntry(entry.id); } });
    }

    function statusChips(entry) {
      return [
        entry.candidate ? chip("CANDIDATE · not a mapping", "warn") : null,
        entry.catalog === "not-in-pinned-catalog" ? chip("not in pinned catalog", "warn") : null,
        entry.deprecated ? chip("deprecated in catalog", "warn") : null,
      ];
    }

    function techniqueCard(view, entry, tacticName) {
      const options = ui();
      const capecs = capecFor(view, entry);
      const d3 = [...new Set(view.counters.filter((pair) => pair.attack === entry.id).map((pair) => pair.d3fend))].map((id) => view.entries.get(id)).filter(Boolean);
      const others = (entry.tactics || []).filter((tactic) => tactic !== tacticName)
        .map((tactic) => (view.taxonomy.attack_tactics.find((value) => value.shortname === tactic) || { name: tactic }).name);
      return h("article", { class: `mitre-card technique${entry.candidate ? " candidate" : ""}${options.selected === entry.id ? " selected" : ""}`,
        dataset: { mitreId: entry.id }, tabindex: 0, role: "button", "aria-label": `${entry.id} ${nameOf(entry)}`,
        onclick: () => selectEntry(entry.id), onkeydown: (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectEntry(entry.id); } },
        onpointerenter: () => focusLinks(entry.id, true), onpointerleave: () => focusLinks(entry.id, false) },
      h("div", { class: "mitre-card-head" }, h("span", { class: "mitre-code", text: entry.id }),
        h("span", { class: "mitre-count", title: "Displayed records that reference it", text: `${entry.visibleRefs.length} rec.` })),
      h("strong", { class: "mitre-name", text: nameOf(entry) }),
      entry.parent ? h("small", { class: "muted", text: `Sub-technique of ${entry.parent} ${view.taxonomy.parents[entry.parent] || ""}` }) : null,
      others.length ? h("small", { class: "muted", text: `Also: ${others.join(", ")}` }) : null,
      h("div", { class: "chips" }, ...statusChips(entry)),
      capecs.length ? h("div", { class: "mitre-chain" }, h("span", { class: "mitre-chain-label", text: "CAPEC" }),
        ...capecs.map(({ entry: capec, basis }) => h("div", { class: "mitre-chain-row", title: basis },
          idButton(capec), h("span", { class: "mitre-chain-name", text: truncate(nameOf(capec), 40) }),
          options.cwe && (capec.related_cwe || []).length ? h("div", { class: "mitre-cwe" }, h("span", { class: "mitre-arrow", text: "→ CWE" }),
            ...(capec.related_cwe || []).slice(0, 6).map((id) => view.entries.get(id)).filter(Boolean).map((cwe) => idButton(cwe, "small")),
            capec.related_cwe.length > 6 ? h("span", { class: "muted small", text: `+${capec.related_cwe.length - 6}` }) : null) : null))) : null,
      d3.length ? h("div", { class: "mitre-chain defense" }, h("span", { class: "mitre-chain-label", text: "Countered by D3FEND" }),
        h("div", { class: "chips" }, ...d3.map((counter) => idButton(counter)))) : null);
    }

    function column(title, subtitle, cards, cls = "", step = null) {
      return h("section", { class: `mitre-column ${cls}` }, h("header", { class: "mitre-column-head" },
        h("strong", {}, step ? h("span", { class: "mitre-step", text: `${step}.` }) : null, title), subtitle ? h("span", { class: "muted small", text: subtitle }) : null,
        h("span", { class: "mitre-column-count", text: String(cards.length) })), ...cards);
    }

    function attackFlow(view) {
      const techniques = [...view.entries.values()].filter((entry) => entry.framework === "attack");
      const placed = new Set();
      const columns = view.taxonomy.attack_tactics.map((tactic) => {
        const cards = techniques.filter((entry) => !placed.has(entry.id) && (entry.tactics || []).includes(tactic.shortname));
        cards.forEach((entry) => placed.add(entry.id));
        return cards.length ? { tactic, cards } : null;
      }).filter(Boolean).map(({ tactic, cards }, index) =>
        column(tactic.name, tactic.id, cards.map((entry) => techniqueCard(view, entry, tactic.shortname)), "", index + 1));
      const rest = techniques.filter((entry) => !placed.has(entry.id));
      if (rest.length) columns.push(column("No tactic", "not in the pinned catalog", rest.map((entry) => techniqueCard(view, entry, null)), "unplaced"));
      const linkedCapec = new Set(techniques.flatMap((entry) => capecFor(view, entry).map((value) => value.entry.id)));
      const loose = [...view.entries.values()].filter((entry) => entry.framework === "capec" && !linkedCapec.has(entry.id));
      if (loose.length) {
        columns.push(column("CAPEC without technique", "recorded, not tied to a technique", loose.map((entry) =>
          h("article", { class: `mitre-card capec${ui().selected === entry.id ? " selected" : ""}`, dataset: { mitreId: entry.id }, onclick: () => selectEntry(entry.id) },
            h("div", { class: "mitre-card-head" }, h("span", { class: "mitre-code", text: entry.id }), h("span", { class: "mitre-count", text: `${entry.visibleRefs.length} rec.` })),
            h("strong", { class: "mitre-name", text: nameOf(entry) }),
            (entry.related_cwe || []).length && ui().cwe ? h("div", { class: "mitre-cwe" }, h("span", { class: "mitre-arrow", text: "→ CWE" }),
              ...entry.related_cwe.slice(0, 6).map((id) => view.entries.get(id)).filter(Boolean).map((cwe) => idButton(cwe, "small"))) : null)), "loose"));
      }
      const stage = h("div", { class: "mitre-flow", id: "cc-mitre-flow" }, ...columns);
      return h("section", { class: "panel mitre-section" },
        h("div", { class: "section-heading" }, h("h2", { text: "Attack flow · ATT&CK kill chain" }),
          h("span", { class: "badge", text: `${techniques.length} technique${techniques.length === 1 ? "" : "s"} · ${view.sequence.length} sequence link${view.sequence.length === 1 ? "" : "s"}` })),
        h("p", { class: "muted small", text: "Tactics in ATT&CK kill-chain order, holding only techniques the records reference. Arrows follow the recorded Attack Path DNA edges (dashed: inferred). Each card shows the CAPEC patterns recorded with it or linked by the CAPEC catalog, their CWE weaknesses (catalog links, not observations) and the D3FEND techniques records apply against it. A mapping is a recorded claim, not proof of attribution or of the attack's success." }),
        h("div", { class: "mitre-stage" }, stage));
    }

    function defenseFlow(view) {
      const defenses = [...view.entries.values()].filter((entry) => entry.framework === "d3fend");
      const tactics = view.taxonomy.d3fend_tactics || [];
      const columns = tactics.map((tactic) => {
        const cards = defenses.filter((entry) => entry.tactic === tactic);
        return cards.length ? column(tactic, "D3FEND tactic", cards.map((entry) => defenseCard(view, entry))) : null;
      }).filter(Boolean);
      const rest = defenses.filter((entry) => !tactics.includes(entry.tactic));
      if (rest.length) columns.push(column("No tactic", "not in the pinned catalog", rest.map((entry) => defenseCard(view, entry)), "unplaced"));
      return h("section", { class: "panel mitre-section" },
        h("div", { class: "section-heading" }, h("h2", { text: "Defense flow · D3FEND" }), h("span", { class: "badge", text: `${defenses.length} technique${defenses.length === 1 ? "" : "s"}` })),
        h("p", { class: "muted small", text: "D3FEND tactics in catalog order (Model → Harden → Detect → Isolate → Deceive → Evict → Restore), holding only techniques the records apply. Each card lists the ARDEX records that carry it and the ATT&CK techniques records say it counters. Recorded intent, not verified effect." }),
        columns.length ? h("div", { class: "mitre-flow defense" }, ...columns) : h("p", { class: "empty-row", text: "No D3FEND technique is referenced by the displayed records." }));
    }

    function defenseCard(view, entry) {
      const countered = [...new Set(view.counters.filter((pair) => pair.d3fend === entry.id).map((pair) => pair.attack))].map((id) => view.entries.get(id)).filter(Boolean);
      const records = new Map();
      entry.visibleRefs.forEach((ref) => { if (!records.has(ref.item)) records.set(ref.item, ref); });
      const recordList = [...records.values()].map((ref) => state.model.byId.get(ref.item)).filter(Boolean);
      return h("article", { class: `mitre-card defense${entry.candidate ? " candidate" : ""}${ui().selected === entry.id ? " selected" : ""}`, dataset: { mitreId: entry.id },
        tabindex: 0, role: "button", "aria-label": `${entry.id} ${nameOf(entry)}`, onclick: () => selectEntry(entry.id),
        onkeydown: (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectEntry(entry.id); } },
        onpointerenter: () => focusLinks(entry.id, true), onpointerleave: () => focusLinks(entry.id, false) },
      h("div", { class: "mitre-card-head" }, h("span", { class: "mitre-code", text: entry.id }), h("span", { class: "mitre-count", text: `${recordList.length} rec.` })),
      h("strong", { class: "mitre-name", text: nameOf(entry) }),
      entry.definition ? h("small", { class: "muted", text: truncate(entry.definition, 140) }) : null,
      h("div", { class: "chips" }, ...statusChips(entry)),
      countered.length ? h("div", { class: "mitre-chain" }, h("span", { class: "mitre-chain-label", text: "Counters ATT&CK" }), h("div", { class: "chips" }, ...countered.map((attack) => idButton(attack)))) : null,
      h("div", { class: "mitre-records" }, ...recordList.slice(0, 4).map((item) => h("button", { type: "button", class: "link-button small", text: `${kindLabel(item.kind)}: ${truncate(item.title, 46)}`,
        onclick: (event) => { event.stopPropagation(); select(item.id); } })),
      recordList.length > 4 ? h("span", { class: "muted small", text: `+${recordList.length - 4} more (open the card)` }) : null));
    }

    function detail(view) {
      const id = ui().selected;
      const entry = id && view.entries.get(id);
      if (!entry) return null;
      const byStatus = new Map();
      entry.visibleRefs.forEach((ref) => {
        const key = `${ref.status} · ${BASIS[ref.basis] || ref.basis.replace("record-field:", "field ")}`;
        if (!byStatus.has(key)) byStatus.set(key, []);
        byStatus.get(key).push(ref);
      });
      const catalog = view.taxonomy.catalogs[entry.framework] || {};
      return h("section", { class: "panel mitre-detail", "aria-live": "polite" },
        h("div", { class: "section-heading" }, h("h2", {}, h("span", { class: `mitre-code fw-${entry.framework}`, text: `${FRAMEWORK[entry.framework]} ${entry.id}` }), " ", nameOf(entry)),
          h("button", { type: "button", text: "Close", onclick: () => selectEntry(entry.id) })),
        h("div", { class: "chips" }, ...statusChips(entry),
          chip(catalog.version ? `${FRAMEWORK[entry.framework]} ${catalog.version} · ${catalog.status}` : `catalog ${catalog.status || "unknown"}`)),
        CATALOG_TEXT[entry.catalog] ? h("p", { class: "muted small", text: CATALOG_TEXT[entry.catalog] }) : null,
        entry.data_names.length && entry.data_names[0] !== entry.name ? h("p", { class: "small", text: `Name in the records: ${entry.data_names.join(" · ")}` }) : null,
        entry.definition ? h("p", { class: "small", text: entry.definition }) : null,
        entry.derived ? h("p", { class: "small", text: `Weakness linked by the pinned CAPEC catalog from ${entry.via.join(", ")}. No record references it directly.` }) : null,
        h("p", { class: "muted small" }, "Reference: ", h("code", { text: urlOf(entry) }), " (shown as text, not opened)"),
        ...[...byStatus.entries()].map(([key, refs]) => h("details", { open: true }, h("summary", { text: `${key} (${refs.length})` }),
          h("ul", { class: "insp-links" }, ...refs.map((ref) => {
            const item = state.model.byId.get(ref.item);
            return h("li", {}, h("button", { type: "button", class: "link-button", text: item ? `${kindLabel(item.kind)}: ${truncate(item.title, 90)}` : ref.item,
              onclick: () => select(ref.item) }), ref.node ? h("span", { class: "muted small", text: ` · node ${ref.node}` }) : null);
          })))));
    }

    function coverage(view) {
      const options = ui();
      const counts = { attack: 0, capec: 0, cwe: 0, d3fend: 0 };
      view.entries.forEach((entry) => { counts[entry.framework] += 1; });
      const candidates = [...view.entries.values()].filter((entry) => entry.candidate).length;
      const unknown = new Map();
      visibleItems().forEach((item) => Object.entries(item.taxonomy || {}).forEach(([framework, value]) => {
        if (value && value.status === "unknown") {
          const key = `${FRAMEWORK[framework] || framework}: ${truncate(value.reason || "no reason recorded", 80)}`;
          unknown.set(key, (unknown.get(key) || 0) + 1);
        }
      }));
      const catalogs = view.taxonomy.catalogs || {};
      return h("section", { class: "panel mitre-head" },
        h("div", { class: "section-heading" }, h("h2", { text: "MITRE view" }),
          h("div", { class: "mitre-toggles" },
            h("label", {}, h("input", { type: "checkbox", checked: options.candidates, onchange: (event) => { options.candidates = event.target.checked; render(); } }), " Show candidates (unasserted)"),
            h("label", {}, h("input", { type: "checkbox", checked: options.cwe, onchange: (event) => { options.cwe = event.target.checked; render(); } }), " Show CWE linked via CAPEC"))),
        h("div", { class: "mitre-kpis" }, ...["attack", "capec", "cwe", "d3fend"].map((framework) => h("div", { class: `mitre-kpi fw-${framework}` },
          h("span", { class: "kpi-label", text: FRAMEWORK[framework] }), h("strong", { text: String(counts[framework]) }),
          h("small", { text: catalogs[framework] ? `${catalogs[framework].version ? `${catalogs[framework].version} · ` : ""}${catalogs[framework].status}` : "catalog unknown" })))),
        h("p", { class: "muted small", text: `Only identifiers referenced by the records shown at the time cursor, with the current filters; no full matrix. Names and tactics come from catalogs pinned in ardex-data and checked by SHA-256.${candidates ? ` ${candidates} identifier(s) are candidates the data itself marks as unasserted.` : ""}` }),
        unknown.size ? h("details", {}, h("summary", { text: `Mapping recorded as unknown in ${[...unknown.values()].reduce((a, b) => a + b, 0)} record assessment(s)` }),
          h("ul", { class: "small" }, ...[...unknown.entries()].map(([key, count]) => h("li", { text: `${key} — ${count}` })))) : null);
    }

    // Draw the DNA sequence between technique cards once the flow has its layout.
    function drawArrows(view) {
      const flow = byId("cc-mitre-flow");
      if (!flow) return;
      const old = flow.querySelector("svg.mitre-arrows");
      if (old) old.remove();
      if (!view.sequence.length) return;
      const box = flow.getBoundingClientRect();
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("class", "mitre-arrows");
      svg.setAttribute("width", String(flow.scrollWidth));
      svg.setAttribute("height", String(flow.scrollHeight));
      const defs = document.createElementNS(SVG, "defs");
      const marker = document.createElementNS(SVG, "marker");
      Object.entries({ id: "mitre-arrowhead", viewBox: "0 -5 10 10", refX: "9", refY: "0", markerWidth: "7", markerHeight: "7", orient: "auto" }).forEach(([key, value]) => marker.setAttribute(key, value));
      const head = document.createElementNS(SVG, "path");
      head.setAttribute("d", "M0,-4L10,0L0,4");
      head.setAttribute("class", "mitre-arrowhead");
      marker.append(head);
      defs.append(marker);
      svg.append(defs);
      const seen = new Set();
      view.sequence.forEach((pair) => {
        const key = `${pair.from}>${pair.to}`;
        if (seen.has(key)) return;
        seen.add(key);
        const from = flow.querySelector(`.mitre-card.technique[data-mitre-id="${CSS.escape(pair.from)}"]`);
        const to = flow.querySelector(`.mitre-card.technique[data-mitre-id="${CSS.escape(pair.to)}"]`);
        if (!from || !to) return;
        const a = from.getBoundingClientRect();
        const b = to.getBoundingClientRect();
        const x1 = a.right - box.left + flow.scrollLeft;
        const y1 = a.top - box.top + flow.scrollTop + Math.min(28, a.height / 2);
        const x2 = b.left - box.left + flow.scrollLeft;
        const y2 = b.top - box.top + flow.scrollTop + Math.min(28, b.height / 2);
        const path = document.createElementNS(SVG, "path");
        const forward = x2 > x1 + 8;
        const d = forward ? `M${x1},${y1} C${x1 + 40},${y1} ${x2 - 40},${y2} ${x2 - 2},${y2}`
          : `M${a.left - box.left + flow.scrollLeft + 10},${a.bottom - box.top + flow.scrollTop} C${x1 + 60},${Math.max(y1, y2) + 80} ${x2 - 60},${Math.max(y1, y2) + 80} ${b.left - box.left + flow.scrollLeft + 14},${b.bottom - box.top + flow.scrollTop + 2}`;
        path.setAttribute("d", d);
        path.setAttribute("class", `mitre-arrow-path${pair.status === "inferred" ? " inferred" : ""}`);
        path.setAttribute("marker-end", "url(#mitre-arrowhead)");
        path.dataset.from = pair.from;
        path.dataset.to = pair.to;
        const title = document.createElementNS(SVG, "title");
        title.textContent = `${pair.from} ${pair.type || "precedes"} ${pair.to} (${pair.status || "status unknown"}, Attack Path DNA)`;
        path.append(title);
        svg.append(path);
      });
      flow.prepend(svg);
    }

    function focusLinks(id, on) {
      const container = byId("cc-mitre");
      if (!container) return;
      container.classList.toggle("mitre-focused", on);
      container.querySelectorAll(".mitre-related").forEach((node) => node.classList.remove("mitre-related"));
      if (!on) return;
      const view = state.mitreView;
      const related = new Set([id]);
      (view ? view.counters : []).forEach((pair) => {
        if (pair.attack === id) related.add(pair.d3fend);
        if (pair.d3fend === id) related.add(pair.attack);
      });
      (view ? view.sequence : []).forEach((pair) => {
        if (pair.from === id) related.add(pair.to);
        if (pair.to === id) related.add(pair.from);
      });
      container.querySelectorAll("[data-mitre-id],[data-mitre-ref]").forEach((node) => {
        if (related.has(node.dataset.mitreId || node.dataset.mitreRef)) node.classList.add("mitre-related");
      });
      container.querySelectorAll(".mitre-arrow-path").forEach((path) => {
        if (path.dataset.from === id || path.dataset.to === id) path.classList.add("mitre-related");
      });
    }

    function render() {
      const target = byId("cc-mitre");
      if (!target || !state.model) return;
      const view = visible();
      state.mitreView = view;
      if (!view) {
        put(target, h("p", { class: "empty-row", text: state.model.projection.taxonomy && state.model.projection.taxonomy.error
          ? `MITRE data could not be built (${state.model.projection.taxonomy.error}).` : "This projection carries no MITRE data. Republish it with the current ARDEX." }));
        return;
      }
      if (!view.entries.size) {
        put(target, coverage(view), h("p", { class: "empty-row", text: "No ATT&CK, CAPEC, CWE or D3FEND identifier is referenced by the records shown at the cursor. Empty is not evidence that no technique was used." }));
        return;
      }
      put(target, coverage(view), detail(view), attackFlow(view), defenseFlow(view));
      requestAnimationFrame(() => drawArrows(view));
    }

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (state.tab === "mitre" && state.mitreView) drawArrows(state.mitreView); }, 150);
    });
    return { renderMitre: render };
  });
})(globalThis);
