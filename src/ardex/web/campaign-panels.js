// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // Campaign console panels: overview, timeline, detection, defense, findings, evidence, report and provenance.
  // Installed by campaign-view.js with the shared console context; renders inert text only, never HTML.
  (root.ArdexCampaignPanels = root.ArdexCampaignPanels || []).push(function install(app) {
    const {
      state, C, G, byId, reduced, h, put, slug, truncate, more, chip, kindLabel, roleLabel, handlingChips,
      cursor, visibleItems, isFresh, latestQualifications, listBlock, select, selectTab, setCursorTime, toggleRole,
      FEED_GROUPS, FEED_LABELS, SEVERITY_ORDER
    } = app;

    // ---------- Overview ----------
    function renderOverview() {
      const items = visibleItems();
      const cut = cursor();
      renderRoster(items, cut);
      renderFeed(items, cut);
      renderPipeline(cut);
      renderQuestions(items, cut);
      renderCycles(items);
    }

    function renderRoster(items, cut) {
      const model = state.model;
      const list = byId("cc-roster");
      put(list, ...C.ROLES.map((role) => {
        const activity = items.filter((item) => item.role === role && item.kind === "activity");
        const produced = items.filter((item) => item.role === role && item.kind !== "activity" && !item.derived);
        const last = activity[activity.length - 1] || null;
        const spark = G.sparkline(C.histogram(model.roles.get(role).activity.filter((item) => !Number.isFinite(cut) || item.t <= cut).map((item) => item.t),
          model.start, model.end, 36), { width: 108, height: 22, label: `${roleLabel(role)} activity over the campaign` });
        const active = state.filters.roles.includes(role);
        const fresh = last && isFresh(last.id);
        return h("li", { class: `agent${last ? "" : " silent"}${active ? " active" : ""}${fresh ? " fresh" : ""}` },
          h("button", { type: "button", class: "agent-button", "aria-pressed": String(active),
            title: active ? "Remove role filter" : "Filter every view to this role",
            onclick: () => { toggleRole(role); } },
          h("span", { class: `agent-mark role-${role}`, text: roleLabel(role).slice(0, 2).toUpperCase(), "aria-hidden": "true" }),
          h("span", { class: "agent-text" },
            h("strong", { text: roleLabel(role) }),
            h("small", { text: last ? `${activity.length} actions · ${produced.length} records` : produced.length ? `${produced.length} records · no activity events` : "No recorded output" }),
            last ? h("span", { class: `agent-last action-${last.body.action}` }, chip(String(last.body.action || "action"), `status action-${last.body.action}`), " ", truncate(last.summary || last.title, 90)) : null,
            h("span", { class: "agent-spark" }, spark, last ? h("small", { text: `last ${C.formatClock(last.t)}Z` }) : null))),
          last ? h("button", { type: "button", class: "link-button agent-inspect", text: "Inspect latest", onclick: () => select(last.id) }) : null);
      }));
    }

    function feedEntries(items) {
      const group = FEED_GROUPS[state.feedGroup];
      const cut = cursor();
      let entries = items.filter((item) => Number.isFinite(item.t) && !item.derived && (!group || group.includes(item.kind)) &&
        item.kind !== "evidence-manifest" && item.kind !== "stix" && item.kind !== "timeline");
      if (!group || group.includes("commit")) {
        const commits = state.model.commits.filter((commit) => Number.isFinite(commit.t) && (!Number.isFinite(cut) || commit.t <= cut) &&
          (!state.filters.search || commit.subject.toLowerCase().includes(state.filters.search.toLowerCase())))
          .map((commit) => ({ id: `commit:${commit.sha}`, kind: "commit", t: commit.t, title: truncate(commit.subject, 160),
            summary: commit.sha.slice(0, 10), role: null, commit }));
        if (!state.filters.roles.length && !state.filters.kinds.length) entries = entries.concat(commits);
      }
      return entries.sort((a, b) => b.t - a.t);
    }

    function renderFeed(items) {
      const chips = byId("cc-feed-groups");
      if (!chips.children.length) {
        put(chips, ...Object.keys(FEED_GROUPS).map((key) => h("button", { type: "button", class: "chip-button",
          dataset: { group: key }, text: FEED_LABELS[key], onclick: () => { state.feedGroup = key; renderOverview(); } })));
      }
      chips.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.group === state.feedGroup)));
      const entries = feedEntries(items);
      byId("cc-feed-count").textContent = `${entries.length} entries`;
      const list = byId("cc-feed");
      more(list, entries, { key: `feed:${state.feedGroup}`, page: 80, noun: "older entries", render: (entry) => h("li", {
        class: `feed-item kind-${entry.kind}${isFresh(entry.id) ? " fresh" : ""}${entry.id === state.selected ? " selected" : ""}${entry.kind === "alert" ? ` sev-${slug(entry.body.severity)}` : ""}`,
      }, h("button", { type: "button", class: "feed-button", onclick: () => select(entry.id) },
        h("span", { class: "feed-time" }, h("strong", { text: C.formatClock(entry.t) }), h("small", { text: C.formatDate(entry.t) })),
        h("span", { class: `feed-dot kind-${entry.kind}`, "aria-hidden": "true" }),
        h("span", { class: "feed-body" },
          h("span", { class: "feed-meta" }, chip(kindLabel(entry.kind), `kind kind-${entry.kind}`), entry.role ? chip(roleLabel(entry.role), "role") : null,
            entry.status && entry.kind !== "activity" ? chip(entry.status, `status status-${slug(entry.status)}`) : null,
            entry.kind === "activity" && entry.body.action ? chip(entry.body.action, `status action-${entry.body.action}`) : null),
          h("strong", { class: "feed-title", text: entry.kind === "alert" || entry.kind === "transition" ? C.itemLabel(entry) : truncate(entry.title, entry.kind === "commit" ? 130 : 160) }),
          entry.summary && entry.kind !== "commit" ? h("span", { class: "feed-summary", text: truncate(entry.summary, 240) }) : null))),
        empty: () => h("li", { class: "empty-row", text: "Nothing at the cursor with the current filters. Empty is not evidence of no activity." }) });
    }

    function renderPipeline(cut) {
      const root = byId("cc-pipeline");
      put(root, ...C.LIFECYCLE.map((kind) => {
        const list = state.model.lifecycle.filter((item) => item.kind === kind && C.matches(item, { ...state.filters, search: "" }, null));
        const counts = Object.fromEntries(C.STAGES.map((stage) => [stage, 0]));
        list.forEach((item) => {
          const status = C.statusAt(state.model, item, cut);
          if (C.existsAt(state.model, item, cut)) counts[status] = (counts[status] || 0) + 1;
        });
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        return h("div", { class: "pipe-row" }, h("span", { class: "pipe-label", text: `${kindLabel(kind)} (${total})` }),
          h("span", { class: "pipe-track" }, ...C.STAGES.map((stage) => {
            const value = counts[stage] || 0;
            const seg = h("span", { class: `pipe-seg stage-${stage}${value ? "" : " zero"}`, title: `${stage}: ${value}`, text: value ? `${stage} ${value}` : "" });
            seg.style.setProperty("flex-grow", String(value || 0.0001));
            return seg;
          })));
      }));
    }


    function renderQuestions(items, cut) {
      const root = byId("cc-questions");
      const questions = [];
      latestQualifications(items).forEach((item) => {
        (item.body.open_questions || []).forEach((question) => questions.push({ item, question }));
      });
      more(root, questions, { key: "questions", page: 12, noun: "questions", render: ({ item, question }) => {
        const due = C.parseTime(question.due_at);
        const overdue = Number.isFinite(due) && Number.isFinite(cut) && due < cut;
        return h("li", { class: overdue ? "overdue" : "" }, h("button", { type: "button", class: "link-button", text: truncate(question.question, 140), onclick: () => select(item.id) }),
          h("small", { text: `${question.owner_role ? `${roleLabel(question.owner_role)} · ` : ""}due ${Number.isFinite(due) ? C.formatUtc(due, false) : "unspecified"}${overdue ? " · past due at cursor" : ""}` }));
      }, empty: () => h("li", { class: "muted", text: "No open questions recorded at the cursor." }) });
    }

    function renderCycles(items) {
      const root = byId("cc-cycles");
      const alerts = items.filter((item) => item.kind === "alert");
      const cycles = state.model.cycles.filter((cycle) => alerts.some((item) => String(item.body.cycle) === cycle));
      if (!cycles.length) { put(root, h("p", { class: "muted", text: "No watcher cycle has fired alerts at the cursor." })); return; }
      const max = Math.max(1, ...cycles.map((cycle) => alerts.filter((item) => String(item.body.cycle) === cycle).length));
      put(root, h("div", { class: "cycle-bars" }, ...cycles.map((cycle) => {
        const list = alerts.filter((item) => String(item.body.cycle) === cycle);
        const bar = h("button", { type: "button", class: "cycle-bar", title: `Cycle ${cycle}: ${list.length} alerts at ${C.formatUtc(state.model.cycleTimes.get(cycle))}`,
          onclick: () => { state.alertFilter = { severity: "", detection: "", cycle }; selectTab("detection"); } });
        SEVERITY_ORDER.forEach((severity) => {
          const count = list.filter((item) => item.body.severity === severity).length;
          if (!count) return;
          const seg = h("span", { class: `cycle-seg sev-${severity}` });
          seg.style.setProperty("height", `${(count / max) * 100}%`);
          bar.append(seg);
        });
        bar.append(h("span", { class: "cycle-label", text: cycle }));
        return bar;
      })), h("p", { class: "muted small", text: "Alerts per watcher cycle, stacked by severity (high · medium · standing). Select a bar to open those alerts." }));
    }

    // ---------- Timeline ----------
    function renderTimeline() {
      const model = state.model;
      const items = visibleItems();
      const cut = cursor();
      const pick = (predicate) => model.items.filter((item) => predicate(item) && C.matches(item, { ...state.filters }, null));
      const sevColor = { high: G.PALETTE.red, medium: G.PALETTE.orange, standing: G.PALETTE.grey, critical: G.PALETTE.red, low: G.PALETTE.soft1 };
      const lane = (label, list, color, extra = () => ({})) => ({ label, color, events: list.map((item) => ({ id: item.id, t: item.t, title: `${C.formatUtc(item.t)} · ${C.itemLabel(item)}`, pulse: isFresh(item.id), ...extra(item) })) });
      const lanes = [
        lane("Attack-side timeline", pick((item) => item.kind === "timeline-event"), G.PALETTE.red,
          (item) => ({ color: item.body.attribution === "observed" ? G.PALETTE.red : item.body.attribution === "declared" ? G.PALETTE.greyDark : G.PALETTE.soft1 })),
        ...C.ROLES.filter((role) => model.roles.get(role).activity.length).map((role) => lane(roleLabel(role), pick((item) => item.kind === "activity" && item.role === role), G.PALETTE.purple,
          (item) => ({ color: ["blocked", "failed"].includes(item.body.action) ? G.PALETTE.red : G.PALETTE.purple }))),
        lane("Alerts", pick((item) => item.kind === "alert"), G.PALETTE.red, (item) => ({ color: sevColor[item.body.severity] || G.PALETTE.grey, r: 4 })),
        lane("Lifecycle transitions", pick((item) => item.kind === "transition"), G.PALETTE.magenta),
        lane("Qualifications", pick((item) => item.kind === "qualification"), G.PALETTE.orange,
          (item) => ({ color: G.VERDICT[item.body.verdict] || G.PALETTE.orange })),
        lane("Decisions & actions", pick((item) => ["c2-decision", "proposal", "release", "execution"].includes(item.kind)), G.PALETTE.ink),
        lane("Evidence collection", pick((item) => item.kind === "evidence-manifest"), G.PALETTE.grey, () => ({ r: 3 })),
        { label: "Data commits", color: G.PALETTE.soft1, events: model.commits.filter((commit) => Number.isFinite(commit.t)).map((commit) => ({ id: `commit:${commit.sha}`, t: commit.t, title: `${C.formatUtc(commit.t)} · ${truncate(commit.subject, 140)}`, r: 4 })) },
      ].filter((entry) => entry.events.length);
      if (!state.lanes) state.lanes = new G.Swimlanes(byId("cc-lanes"), { onSelect: (id) => select(id), onCursor: (ms) => setCursorTime(ms) });
      if (Number.isFinite(model.start)) state.lanes.set(lanes, [model.start, model.end], cut, state.selected);
      else put(byId("cc-lanes"), h("p", { class: "empty-row", text: "No timed records." }));
      const events = items.filter((item) => item.kind === "timeline-event").sort((a, b) => b.t - a.t);
      put(byId("cc-attack-rows"), ...events.map((item) => h("tr", { class: `${isFresh(item.id) ? "fresh" : ""}${item.id === state.selected ? " selected" : ""}` },
        h("td", { class: "nowrap", text: C.formatUtc(item.t) }), h("td", {}, chip(item.title, "kind")), h("td", { text: item.body.actor || "" }),
        h("td", {}, chip(item.body.attribution || "unknown", `attr-${slug(item.body.attribution)}`)),
        h("td", {}, h("button", { type: "button", class: "link-button", text: truncate(item.summary, 220), onclick: () => select(item.id) })))));
      byId("cc-attack-caption").textContent = `${events.length} attack-side timeline events at the cursor (original source times preserved in the inspector). Attribution labels are recorded qualifiers, not ARDEX determinations.`;
      renderUnplaced();
    }

    function renderUnplaced() {
      const unplaced = state.model.items.filter((item) => !Number.isFinite(item.t) && !item.derived && C.matches(item, state.filters, null));
      byId("cc-unplaced-summary").textContent = `Unplaced source times · ${unplaced.length}`;
      more(byId("cc-unplaced-rows"), unplaced, { key: "unplaced", page: 100, colspan: 4, noun: "records", render: (item) => h("tr", { class: item.id === state.selected ? "selected" : "" },
        h("td", { text: truncate(C.itemLabel(item), 140) }), h("td", { text: item.kind === "stix" ? `STIX ${item.body.type}` : kindLabel(item.kind) }),
        h("td", { class: "mono small", text: item.time_original ? `${item.time_original}${item.time_field ? ` (${item.time_field})` : ""}` : "none recorded" }),
        h("td", {}, h("button", { type: "button", class: "link-button", text: "Inspect", "aria-label": `Inspect ${C.itemLabel(item)}`, onclick: () => select(item.id) }))),
        empty: () => h("tr", {}, h("td", { colspan: "4", class: "muted", text: "Every record matching the filters has a resolved source time." })) });
    }

    // ---------- Detection ----------
    function renderDetection() {
      const model = state.model;
      const items = visibleItems();
      const cut = cursor();
      const alerts = items.filter((item) => item.kind === "alert");
      const detections = model.lifecycle.filter((item) => item.kind === "detection" && C.matches(item, { ...state.filters, kinds: [] }, null));
      put(byId("cc-detections"), ...detections.map((item) => {
        const key = item.body.item_key;
        const fired = alerts.filter((alert) => alert.body.detection_key === key);
        const status = C.statusAt(model, item, cut);
        const last = fired[fired.length - 1];
        return h("article", { class: `det-card${item.id === state.selected ? " selected" : ""}${isFresh(item.id) ? " fresh" : ""}` },
          h("button", { type: "button", class: "card-button", onclick: () => select(item.id) },
            h("span", { class: "card-top" }, chip(status, `status stage-${status}`), handlingChips(item.handling)),
            h("strong", { text: item.body.name || key }),
            stepper(status),
            h("span", { class: "det-stats" }, h("span", { class: "big", text: String(fired.length) }), " alerts",
              last ? h("small", { text: ` · last ${C.formatUtc(last.t, false)}` }) : h("small", { text: " · none at cursor" })),
            h("span", { class: "sev-bar" }, ...SEVERITY_ORDER.map((severity) => {
              const count = fired.filter((alert) => alert.body.severity === severity).length;
              if (!count) return null;
              const seg = h("span", { class: `sev-seg sev-${severity}`, title: `${severity}: ${count}` });
              seg.style.setProperty("flex-grow", String(count));
              return seg;
            })),
            h("small", { class: "muted", text: `Platforms: ${(item.body.platform_keys || []).join(", ") || "none"} · test: ${(item.body.test && item.body.test.outcome) || "unknown"}` })));
      }));
      // Heatmap
      const cycles = model.cycles;
      const keys = model.alertKeys;
      const max = Math.max(1, ...keys.flatMap((key) => cycles.map((cycle) => alerts.filter((a) => a.body.detection_key === key && String(a.body.cycle) === cycle).length)));
      put(byId("cc-heatmap"), 
        h("caption", { text: "Alerts per detection and watcher cycle at the cursor (darker = more alerts). Select a cell to filter the alert table." }),
        h("thead", {}, h("tr", {}, h("th", { text: "Detection \\ cycle" }), ...cycles.map((cycle) => h("th", { title: C.formatUtc(model.cycleTimes.get(cycle)), text: cycle })))),
        h("tbody", {}, ...keys.map((key) => h("tr", {}, h("th", { scope: "row", text: key }), ...cycles.map((cycle) => {
          const count = alerts.filter((a) => a.body.detection_key === key && String(a.body.cycle) === cycle).length;
          const level = count ? Math.min(4, Math.ceil((count / max) * 4)) : 0;
          const active = state.alertFilter.detection === key && state.alertFilter.cycle === cycle;
          return h("td", { class: `heat h${level}${active ? " active" : ""}` }, h("button", { type: "button", text: count ? String(count) : "·",
            "aria-label": `${key}, cycle ${cycle}: ${count} alerts`, onclick: () => { state.alertFilter = { severity: "", detection: key, cycle }; renderDetection(); } }));
        })))));
      // Alert filters and table
      const fill = (id, values, current, label) => {
        const select = byId(id);
        const signature = values.join("|");
        if (select.dataset.signature !== signature) {
          select.dataset.signature = signature;
          put(select, h("option", { value: "", text: label }), ...values.map((value) => h("option", { value, text: value })));
        }
        select.value = current;
      };
      fill("cc-alert-severity", Array.from(new Set(model.alerts.map((a) => String(a.body.severity)))).sort(), state.alertFilter.severity, "All severities");
      fill("cc-alert-detection", keys, state.alertFilter.detection, "All detections");
      fill("cc-alert-cycle", cycles, state.alertFilter.cycle, "All cycles");
      const filtered = alerts.filter((a) => (!state.alertFilter.severity || a.body.severity === state.alertFilter.severity) &&
        (!state.alertFilter.detection || a.body.detection_key === state.alertFilter.detection) &&
        (!state.alertFilter.cycle || String(a.body.cycle) === state.alertFilter.cycle)).sort((a, b) => b.t - a.t);
      byId("cc-alert-count").textContent = `${filtered.length} of ${alerts.length} alerts at the cursor`;
      more(byId("cc-alert-rows"), filtered, { key: "alerts", page: 100, colspan: 6, noun: "alerts", render: (a) => h("tr", { class: `sev-row sev-${slug(a.body.severity)}${isFresh(a.id) ? " fresh" : ""}${a.id === state.selected ? " selected" : ""}` },
        h("td", { class: "nowrap", text: C.formatUtc(a.t) }), h("td", { text: String(a.body.cycle) }), h("td", {}, chip(a.body.severity, `sev sev-${slug(a.body.severity)}`)),
        h("td", { text: a.body.detection_key }), h("td", { class: "mono small", text: a.body.dedup_key || "" }),
        h("td", {}, h("button", { type: "button", class: "link-button", text: truncate(subjectText(a.body.subject) || a.body.triage_note, 160), onclick: () => select(a.id) }))),
        empty: () => h("tr", {}, h("td", { colspan: "6", class: "muted", text: "No alert matches these filters at the cursor." })) });
    }
    function subjectText(subject) {
      if (!subject || typeof subject !== "object") return "";
      return Object.entries(subject).slice(0, 4).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.slice(0, 4).join(", ") : typeof value === "object" ? "…" : value}`).join(" · ");
    }
    function stepper(status) {
      const index = C.STAGES.indexOf(status);
      return h("span", { class: "stepper", "aria-label": `Lifecycle stage ${status}` }, ...C.STAGES.map((stage, i) => h("span", {
        class: `step${i <= index ? " done" : ""}${i === index ? " current" : ""}`, title: stage })));
    }

    // ---------- Findings ----------
    // Impact keeps "not assessed" and its recorded unknowns distinct from an assessed "no impact".
    function impactText(impact) {
      if (!impact || typeof impact !== "object") return "impact not recorded";
      const unknowns = Array.isArray(impact.unknowns) ? impact.unknowns.length : 0;
      return `impact ${impact.status || "unknown"}${impact.local_vector ? ` · vector ${impact.local_vector}` : " · no vector"}` +
        `${impact.scale_ref ? ` (${impact.scale_ref})` : ""}${unknowns ? ` · ${unknowns} recorded unknown${unknowns > 1 ? "s" : ""}` : ""}`;
    }
    function renderFindings() {
      const model = state.model;
      const items = visibleItems();
      const latest = latestQualifications(items);
      const all = items.filter((item) => item.kind === "qualification");
      put(byId("cc-quals"), ...Array.from(latest.entries()).sort((a, b) => {
        const rank = { compromised: 0, suspicious: 1, legitimate: 2 };
        return (rank[a[1].body.verdict] ?? 3) - (rank[b[1].body.verdict] ?? 3);
      }).map(([subject, item]) => {
        const subjectItem = model.byId.get(subject);
        const revisions = all.filter((q) => (q.body.subject_refs || [])[0] === subject).length;
        return h("article", { class: `qual-card verdict-${slug(item.body.verdict)}${item.id === state.selected ? " selected" : ""}${isFresh(item.id) ? " fresh" : ""}` },
          h("div", { class: "card-top" }, chip(String(item.body.verdict).toUpperCase(), `verdict verdict-${slug(item.body.verdict)}`),
            chip(`confidence ${item.body.confidence || "unknown"}`), chip(`rev ${item.body.revision || 1}${revisions > 1 ? ` of ${revisions}` : ""}`), handlingChips(item.handling)),
          h("h3", {}, h("button", { type: "button", class: "link-button", text: subjectItem ? subjectItem.title : subject, onclick: () => select(subjectItem ? subjectItem.id : item.id) })),
          h("p", { text: item.summary || "" }),
          h("small", { class: "muted", text: `Decided ${C.formatUtc(item.t)} · ${impactText(item.body.impact)}` }),
          listBlock("Open questions", (item.body.open_questions || []).map((q) => `${q.question} — deciding observation: ${q.deciding_observation || "?"}`)),
          listBlock("Alternative explanations", item.body.alternative_explanations),
          h("button", { type: "button", class: "link-button", text: "Inspect qualification", onclick: () => select(item.id) }));
      }));
      if (!latest.size) put(byId("cc-quals"), h("p", { class: "empty-row", text: "No qualification at the cursor. Unqualified elements are not legitimate by default." }));
      const reviews = items.filter((item) => item.kind === "evidence-review");
      const states = new Map();
      reviews.forEach((item) => states.set(item.body.state || "unknown", (states.get(item.body.state || "unknown") || 0) + 1));
      const colors = [G.PALETTE.purple, G.PALETTE.orange, G.PALETTE.red, G.PALETTE.grey, G.PALETTE.magenta];
      const parts = Array.from(states.entries()).map(([label, value], index) => ({ label, value, color: colors[index % colors.length] }));
      put(byId("cc-reviews"), G.donut(parts, { label: "Evidence review states" }),
        h("ul", { class: "donut-legend" }, ...parts.map((part) => {
          const swatch = h("span", { class: "swatch", "aria-hidden": "true" });
          swatch.style.setProperty("--swatch", part.color);
          return h("li", {}, swatch, `${part.label}: ${part.value}`);
        })));
      const assessments = items.filter((item) => ["assessment", "processed-record", "hunt-result", "stix-curation"].includes(item.kind));
      put(byId("cc-assessments"), ...assessments.map((item) => h("article", { class: "mini-card" },
        h("span", { class: "card-top" }, chip(kindLabel(item.kind), "kind"), item.status ? chip(item.status, "status") : null,
          item.body.confidence && item.body.confidence.level ? chip(`confidence ${item.body.confidence.level}`) : null),
        h("button", { type: "button", class: "link-button", text: truncate(item.title, 120), onclick: () => select(item.id) }),
        item.summary ? h("small", { text: truncate(item.summary, 220) }) : null)));
    }

    // ---------- Evidence ----------
    function renderEvidence() {
      const model = state.model;
      const items = visibleItems().filter((item) => item.kind === "evidence-manifest");
      const sources = Array.from(model.evidence.keys()).sort();
      put(byId("cc-evidence-sources"), ...sources.map((source) => {
        const list = items.filter((item) => item.source_group === source);
        const times = list.map((item) => item.t).filter(Number.isFinite);
        const outcomes = new Map();
        list.forEach((item) => {
          const outcome = (item.body.collection && item.body.collection.outcome) || "unrecorded";
          outcomes.set(outcome, (outcomes.get(outcome) || 0) + 1);
        });
        const bytes = list.reduce((sum, item) => sum + (Number(item.body.original_byte_length) || 0), 0);
        const custody = list.filter((item) => item.custody_present).length;
        const active = state.evidenceSource === source;
        return h("button", { type: "button", class: `source-card${active ? " active" : ""}`, "aria-pressed": String(active),
          onclick: () => { state.evidenceSource = active ? "" : source; renderEvidence(); } },
          h("strong", { text: source }), h("span", { class: "big", text: String(list.length) }),
          G.sparkline(C.histogram(times, model.start, model.end, 40), { width: 150, height: 26, color: G.PALETTE.purple, label: `${source} collection times` }),
          h("small", { text: times.length ? `${C.formatUtc(Math.min(...times), false)} → ${C.formatUtc(Math.max(...times), false)}` : "No collection at cursor" }),
          h("small", { text: Array.from(outcomes.entries()).map(([outcome, value]) => `${value} ${outcome}`).join(" · ") || "no outcome" }),
          h("small", { text: `${(bytes / 1024).toFixed(0)} KiB recorded · custody receipts ${custody}/${list.length}` }));
      }));
      const raw = model.projection.inventory.raw_evidence_by_source;
      byId("cc-raw-inventory").textContent = `Raw evidence objects listed (never read): ${Object.entries(raw).map(([key, value]) => `${key} ${value}`).join(" · ") || "none"}.`;
      const rows = items.filter((item) => !state.evidenceSource || item.source_group === state.evidenceSource).sort((a, b) => b.t - a.t);
      byId("cc-evidence-count").textContent = `${rows.length} manifests${state.evidenceSource ? ` from ${state.evidenceSource}` : ""} at the cursor`;
      more(byId("cc-evidence-rows"), rows, { key: `evidence:${state.evidenceSource}`, page: 100, colspan: 8, noun: "manifests", render: (item) => {
        const collection = item.body.collection || {};
        return h("tr", { class: `${isFresh(item.id) ? "fresh" : ""}${item.id === state.selected ? " selected" : ""}` },
          h("td", { class: "nowrap", text: C.formatUtc(item.t) }), h("td", { text: item.source_group }),
          h("td", {}, h("button", { type: "button", class: "link-button", text: truncate(item.body.original_name || item.title, 110), onclick: () => select(item.id) })),
          h("td", {}, chip(`${collection.outcome || "unrecorded"}${collection.http_status ? ` ${collection.http_status}` : ""}`, /success/.test(collection.outcome || "") ? "ok" : "warn")),
          h("td", { class: "nowrap", text: item.body.original_byte_length !== undefined ? `${item.body.original_byte_length} B` : "?" }),
          h("td", { class: "mono small", text: String(item.body.original_sha256 || "").slice(0, 16) }),
          h("td", { text: item.custody_present ? "receipt" : "missing" }), h("td", {}, handlingChips(item.handling)));
      }, empty: () => h("tr", {}, h("td", { colspan: "8", class: "muted", text: "No evidence manifest at the cursor with these filters." })) });
    }

    // ---------- Report ----------
    function reportDocuments() {
      const model = state.model;
      const docs = [];
      const mission = model.documents.get("MISSION-REPORT.md");
      if (mission) docs.push({ path: mission.path, label: "Mission report", doc: mission });
      model.records.filter((item) => item.kind === "processed-record" && typeof item.body.body_md === "string").forEach((item) => {
        docs.push({ path: item.id, label: item.title, doc: { path: item.path, text: item.body.body_md, handling: item.handling, marking_basis: item.marking_basis } });
      });
      Array.from(model.documents.values()).filter((doc) => doc.path !== "MISSION-REPORT.md" && !/tests\/README\.md$/.test(doc.path))
        .sort((a, b) => a.path.localeCompare(b.path)).forEach((doc) => docs.push({ path: doc.path, label: doc.path.replace(/^agents\//, ""), doc }));
      return docs;
    }

    function renderReport() {
      const docs = reportDocuments();
      if (!docs.length) {
        put(byId("cc-doc-list"), );
        put(byId("cc-doc"), h("p", { class: "empty-row", text: "No report or narrative document on this branch yet." }));
        return;
      }
      if (!state.docPath || !docs.some((doc) => doc.path === state.docPath)) state.docPath = docs[0].path;
      put(byId("cc-doc-list"), ...docs.map((doc) => h("li", {}, h("button", { type: "button", class: `doc-link${doc.path === state.docPath ? " active" : ""}`,
        "aria-current": doc.path === state.docPath ? "true" : null, text: doc.label, onclick: () => { state.docPath = doc.path; renderReport(); byId("cc-doc").scrollTop = 0; } }))));
      const current = docs.find((doc) => doc.path === state.docPath);
      const blocks = C.markdown(current.doc.text);
      const toc = [];
      const article = h("article", { class: "md" });
      blocks.forEach((block, index) => {
        if (block.type === "heading") {
          const id = `md-${index}`;
          if (block.level <= 3) toc.push({ id, level: block.level, text: block.text });
          article.append(h(`h${Math.min(6, block.level + 1)}`, { id }, ...inlineNodes(block.text)));
        } else if (block.type === "paragraph") article.append(h("p", {}, ...inlineNodes(block.text)));
        else if (block.type === "code") article.append(h("pre", {}, h("code", { text: block.text })));
        else if (block.type === "rule") article.append(h("hr"));
        else if (block.type === "quote") article.append(h("blockquote", {}, ...inlineNodes(block.text)));
        else if (block.type === "list") {
          article.append(h(block.ordered ? "ol" : "ul", {}, ...block.entries.map((entry) => {
            const li = h("li", {}, ...inlineNodes(entry.text));
            if (entry.depth) li.classList.add(`depth-${Math.min(3, entry.depth)}`);
            return li;
          })));
        } else if (block.type === "table") {
          article.append(h("div", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ...block.header.map((cell) => h("th", {}, ...inlineNodes(cell))))),
            h("tbody", {}, ...block.rows.map((row) => h("tr", {}, ...row.map((cell) => h("td", {}, ...inlineNodes(cell)))))))));
        }
      });
      put(byId("cc-doc"), 
        h("div", { class: "doc-head" }, h("span", { class: "chips" }, handlingChips(current.doc.handling, current.doc.marking_basis),
          current.doc.truncated ? chip("truncated", "warn") : null), h("code", { text: current.doc.path })),
        toc.length > 3 ? h("details", { class: "toc", open: true }, h("summary", { text: `Contents (${toc.length})` }),
          h("ol", {}, ...toc.map((entry) => h("li", { class: `toc-${entry.level}` }, h("button", { type: "button", class: "link-button", text: entry.text,
            onclick: () => { const target = document.getElementById(entry.id); if (target) target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); } }))))) : null,
        article);
    }
    function inlineNodes(text) {
      return C.inline(text).map((span) => {
        if (span.type === "code") return h("code", { text: span.text });
        if (span.type === "strong") return h("strong", { text: span.text });
        if (span.type === "em") return h("em", { text: span.text });
        return document.createTextNode(span.text);
      });
    }

    // ---------- Provenance ----------
    function renderProvenance() {
      const p = state.model.projection;
      const dl = (entries) => h("dl", { class: "prov-grid" }, ...entries.map(([label, value]) => h("div", {}, h("dt", { text: label }), h("dd", { text: value === null || value === undefined ? "unknown" : String(value) }))));
      const table = (caption, head, rows) => h("div", { class: "table-wrap" }, h("table", {}, h("caption", { text: caption }),
        h("thead", {}, h("tr", {}, ...head.map((cell) => h("th", { text: cell })))), h("tbody", {}, ...rows.map((row) => h("tr", {}, ...row.map((cell) => h("td", { text: String(cell) })))))));
      put(byId("cc-provenance"), 
        h("section", { class: "panel" }, h("h3", { text: "Source binding" }), dl([
          ["Branch", p.campaign.branch], ["Resolved ref", p.campaign.ref], ["Pinned commit", p.campaign.commit.sha],
          ["Commit time (UTC)", p.campaign.commit.committed_at], ["Commit subject", truncate(p.campaign.commit.subject, 220)],
          ["Branched from policy commit", p.campaign.base_commit], ["Policy", `${p.policy.schema_version} (${p.policy.status}) @ ${p.policy.ref} ${String(p.policy.commit || "").slice(0, 10)}`],
          ["Branch copy of policy files", p.policy.branch_copy], ["Display ceiling", p.policy.max_tlp], ["Generated (UTC)", p.generated_at],
          ["Campaign scopes", p.campaign.scopes.join(", ")], ["Customers", p.campaign.customers.join(", ")],
        ]), h("p", { class: "muted small", text: "Read through Git objects at the pinned commit; nothing is fetched, checked out, merged or written. Digests are Git blob IDs, not signatures. authority_verified is false: the data grants no approval or action authority." })),
        h("section", { class: "panel" }, h("h3", { text: "Projection counts" }),
          table("Records projected by kind", ["Kind", "Count"], Object.entries(p.counts.projected).map(([kind, count]) => [kindLabel(kind), count])),
          table("Withheld (not displayed) by reason", ["Reason", "Count"], Object.entries(p.counts.withheld).map(([reason, count]) => [reason, count])),
          table("Unreadable files", ["Reason", "Count"], Object.entries(p.counts.unreadable).map(([reason, count]) => [reason, count]))),
        h("section", { class: "panel" }, h("h3", { text: "Withheld and unreadable files" }),
          table(`${p.withheld.length} withheld paths (markings missing/unknown, out of scope, or above the display ceiling)`, ["Path", "Reason"], p.withheld.map((entry) => [entry.path, entry.reason])),
          table(`${p.unreadable.length} unreadable paths`, ["Path", "Reason"], p.unreadable.map((entry) => [entry.path, entry.reason]))),
        h("section", { class: "panel" }, h("h3", { text: "Repository inventory (listed, not read)" }),
          table("Files per top-level area", ["Area", "Files"], Object.entries(p.inventory.areas)),
          table("Raw evidence objects by source/date — bytes never read", ["Source", "Objects"], Object.entries(p.inventory.raw_evidence_by_source)),
          table("Work files by area — scripts and run records are not projected", ["Area", "Files"], Object.entries(p.inventory.work_files_by_area))),
        h("section", { class: "panel" }, h("h3", { text: `Data commits on the campaign branch (${p.commits.length})` }),
          h("ol", { class: "commit-list" }, ...state.model.commits.slice().reverse().map((commit) => h("li", {},
            h("span", { class: "mono", text: commit.sha.slice(0, 10) }), " ", h("span", { class: "nowrap", text: C.formatUtc(commit.t) }),
            h("details", {}, h("summary", { text: truncate(commit.subject, 140) }), h("p", { text: commit.subject })))))));
    }

    return { renderOverview, renderTimeline, renderDetection, renderFindings, renderEvidence, renderReport, renderProvenance };
  });
})(globalThis);
