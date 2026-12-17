// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // Campaign console panel: the nine defensive roles (agents/README.md). Recorded output per role at the cursor,
  // its expected primary outputs, blockers and latest records. Silence is not idleness or health, and a role card
  // is not an installed agent or a permission. Installed by campaign-view.js with the shared console context.
  (root.ArdexCampaignPanels = root.ArdexCampaignPanels || []).push(function install(app) {
    const { state, C, byId, h, put, truncate, chip, kindLabel, roleLabel, cursor, isFresh, select, toggleRole } = app;

    // Responsibilities and primary outputs come from the shared role catalog (ardex-ui-core.js).
    const CATALOG = window.ArdexUI.ROLE_CATALOG;

    function roleCard(role, items) {
      const own = items.filter((item) => item.role === role && !item.derived);
      const activity = own.filter((item) => item.kind === "activity").sort((a, b) => (a.t || 0) - (b.t || 0));
      const records = own.filter((item) => item.kind !== "activity").sort((a, b) => (b.t || 0) - (a.t || 0));
      const last = activity[activity.length - 1] || null;
      const blocked = activity.filter((item) => ["blocked", "failed"].includes(item.body.action));
      const blocker = [...activity].reverse().find((item) => typeof item.body.blocker === "string" && item.body.blocker.trim());
      const catalog = CATALOG[role];
      const active = state.filters.roles.includes(role);
      return h("article", { class: `role-card${own.length ? "" : " silent"}${active ? " active" : ""}${last && isFresh(last.id) ? " fresh" : ""}` },
        h("div", { class: "section-heading" },
          h("h3", {}, h("span", { class: "role-code", text: window.ArdexUI.ROLE_CODES[role] }), " ", roleLabel(role)),
          h("button", { type: "button", "aria-pressed": String(active), text: active ? "Remove role filter" : "Filter every view",
            onclick: () => toggleRole(role) })),
        h("p", { class: "muted small", text: catalog.duty }),
        h("dl", { class: "role-facts" },
          h("div", {}, h("dt", { text: "Activity events" }), h("dd", { text: String(activity.length) })),
          h("div", {}, h("dt", { text: "Records produced" }), h("dd", { text: String(records.length) })),
          h("div", {}, h("dt", { text: "Blocked / failed" }), h("dd", { text: String(blocked.length) })),
          h("div", {}, h("dt", { text: "Latest activity" }), h("dd", { text: last ? `${last.body.action || "action"} · ${C.formatUtc(last.t, false)}` : "none recorded" }))),
        blocker ? h("p", { class: "warn-note", text: `Latest recorded blocker: ${truncate(blocker.body.blocker, 220)}` }) : null,
        h("h4", { text: "Primary outputs (agent catalog)" }),
        h("ul", { class: "role-outputs" }, catalog.outputs.map(([label, kinds]) => {
          const count = kinds.length ? own.filter((item) => kinds.includes(item.kind)).length : null;
          return h("li", { class: count ? "present" : "absent" }, h("span", { text: label }),
            h("strong", { text: count === null ? "not projected yet" : count ? String(count) : "none recorded" }));
        })),
        records.length ? h("details", { class: "list-block" }, h("summary", { text: `Latest records (${Math.min(5, records.length)} of ${records.length})` }),
          h("ul", { class: "insp-links" }, records.slice(0, 5).map((item) => h("li", {}, chip(kindLabel(item.kind), `kind kind-${item.kind}`), " ",
            h("button", { type: "button", class: "link-button", text: truncate(C.itemLabel(item), 90), onclick: () => select(item.id) }))))) : null,
        own.length ? null : h("p", { class: "muted small", text: "No recorded output at the cursor. Silence is not idleness, health or absence of work." }));
    }

    function renderRoles() {
      // Every role stays visible when a role filter is set, so the filter can be changed from here.
      const items = state.model.items.filter((item) => C.matches(item, { ...state.filters, roles: [] }, cursor()));
      put(byId("cc-roles"), C.ROLES.map((role) => roleCard(role, items)));
    }

    return { renderRoles };
  });
})(globalThis);
