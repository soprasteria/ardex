// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // Campaign console panel: analysis coverage on the Findings tab. Taxonomy mapping coverage (ATT&CK, CAPEC,
  // D3FEND) with the recorded reasons, profiles, and validation/defense-test records. Labels never establish
  // attribution, coverage or defensive success. Installed by campaign-view.js with the shared console context.
  (root.ArdexCampaignPanels = root.ArdexCampaignPanels || []).push(function install(app) {
    const { state, C, byId, h, put, more, truncate, chip, kindLabel, handlingChips, visibleItems, select } = app;

    const TAXONOMIES = [["attack", "ATT&CK", "attacker activity"], ["capec", "CAPEC", "attack patterns"], ["d3fend", "D3FEND", "ARDEX defensive actions"]];

    function coverageRows(items) {
      return TAXONOMIES.map(([key, label, about]) => {
        const entries = items.map((item) => item.taxonomy && item.taxonomy[key]).filter(Boolean);
        const statuses = new Map();
        const reasons = new Map();
        const ids = new Set();
        entries.forEach((entry) => {
          statuses.set(entry.status, (statuses.get(entry.status) || 0) + 1);
          (entry.ids || []).forEach((id) => ids.add(id));
          if (entry.status !== "mapped" && entry.reason) reasons.set(entry.reason, (reasons.get(entry.reason) || 0) + 1);
        });
        return { key, label, about, total: entries.length, statuses, reasons, ids };
      });
    }

    function renderTaxonomy(items) {
      const rows = coverageRows(items);
      put(byId("cc-taxonomy"),
        h("div", { class: "table-wrap" }, h("table", {},
          h("caption", { text: `Mapping status of the ${items.length} records at the cursor with these filters. A missing pinned catalog leaves the mapping unknown; it is never guessed.` }),
          h("thead", {}, h("tr", {}, h("th", { text: "Taxonomy" }), h("th", { text: "Records with a mapping block" }), h("th", { text: "By status" }),
            h("th", { text: "Distinct identifiers" }))),
          h("tbody", {}, rows.map((row) => h("tr", {},
            h("th", { scope: "row" }, row.label, h("small", { text: row.about })),
            h("td", { text: String(row.total) }),
            h("td", {}, row.total ? [...row.statuses.entries()].sort((a, b) => b[1] - a[1]).map(([status, count]) =>
              chip(`${status}: ${count}`, status === "unknown" ? "warn" : status === "mapped" ? "ok" : "")) : h("span", { class: "muted", text: "none recorded" })),
            h("td", { text: row.ids.size ? [...row.ids].slice(0, 12).join(", ") + (row.ids.size > 12 ? ` … (${row.ids.size})` : "") : "none" })))))),
        ...rows.filter((row) => row.reasons.size).map((row) => h("details", { class: "list-block" },
          h("summary", { text: `${row.label}: recorded reasons for unmapped records (${row.reasons.size})` }),
          h("ul", {}, [...row.reasons.entries()].sort((a, b) => b[1] - a[1]).map(([reason, count]) =>
            h("li", {}, h("strong", { text: `${count} × ` }), truncate(reason, 260)))))));
    }

    function recordList(id, items, empty) {
      more(byId(id), items, { key: id, page: 20, noun: "records",
        render: (item) => h("li", { class: item.id === state.selected ? "selected" : "" }, chip(kindLabel(item.kind), `kind kind-${item.kind}`), " ",
          h("button", { type: "button", class: "link-button", text: truncate(C.itemLabel(item), 120), onclick: () => select(item.id) }), " ",
          item.status ? chip(item.status, "status") : null, " ", handlingChips(item.handling),
          Number.isFinite(item.t) ? h("small", { text: ` ${C.formatUtc(item.t, false)}` }) : null),
        empty: () => h("li", { class: "muted", text: empty }) });
    }

    function renderCoverage() {
      const items = visibleItems().filter((item) => !item.derived);
      renderTaxonomy(items);
      recordList("cc-profiles", items.filter((item) => item.kind === "victim-profile" || item.kind === "threat-profile"),
        "No victim-profile or threat-profile record at the cursor. The defended context and the adversary profile are unknown here, not assumed.");
      recordList("cc-validations", items.filter((item) => item.kind === "validation" || item.kind === "defense-test"),
        "No validation or defense-test record at the cursor. No defense is shown as tested or effective.");
    }

    return { renderCoverage };
  });
})(globalThis);
