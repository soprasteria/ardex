// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // Campaign console panel: defense posture. Antigen confidence, the countermeasure chain, recorded authority,
  // and the lifecycle board. Shows recorded claims and their gaps only: no percentages, approvals or effects
  // are inferred. Installed by campaign-view.js with the shared console context.
  (root.ArdexCampaignPanels = root.ArdexCampaignPanels || []).push(function install(app) {
    const {
      state, C, byId, h, put, more, truncate, chip, kindLabel, handlingChips, cursor, visibleItems, isFresh, select,
    } = app;

    // Freshness is judged at the time cursor when replaying, otherwise against the reader's clock.
    const reference = () => (state.following ? Date.now() : cursor());
    const STATUS_TEXT = {
      pending: "assessment pending", current: "current", stale: "review deadline passed", unverifiable: "freshness unverifiable",
    };

    function antigens() {
      const model = state.model;
      const cut = cursor();
      return model.lifecycle.filter((item) => item.kind === "kill-chain-antigen" &&
        C.matches(item, { ...state.filters, kinds: [] }, null) && C.existsAt(model, item, cut));
    }
    function confidences() {
      const cut = cursor();
      return antigens().map((antigen) => C.antigenConfidence(state.model, antigen, cut, reference()));
    }

    function reason(entry) {
      if (entry.status === "pending") return "No confidence assessment is recorded for this antigen yet.";
      if (entry.status === "stale") {
        return `Review deadline ${C.formatUtc(entry.deadline)} has passed${state.following ? "" : " at the cursor"}: reassessment is pending.`;
      }
      if (entry.status === "unverifiable") return "The review deadline is not a readable time, so freshness cannot be verified.";
      return `Current until the review deadline ${C.formatUtc(entry.deadline)}.`;
    }

    function list(title, values) {
      if (!values.length) return null;
      return h("details", { class: "list-block" }, h("summary", { text: `${title} (${values.length})` }),
        h("ul", {}, values.map((value) => h("li", { text: value }))));
    }

    function confidenceCard(entry) {
      const model = state.model;
      const stage = C.statusAt(model, entry.antigen, cursor());
      const historical = entry.record && entry.status !== "current";
      return h("article", { class: `confidence-card level-${entry.level} status-${entry.status}${isFresh(entry.antigen.id) ? " fresh" : ""}` },
        h("div", { class: "card-top" }, chip(kindLabel(entry.antigen.kind), `kind kind-${entry.antigen.kind}`), chip(`stage: ${stage}`, `status stage-${stage}`),
          handlingChips(entry.antigen.handling)),
        h("h3", { text: entry.antigen.body.name || entry.antigen.title }),
        h("div", { class: "confidence-level" },
          h("span", { class: "eyebrow", text: "Current confidence" }),
          h("strong", { text: entry.level.toUpperCase() }),
          h("span", { class: "confidence-status", text: STATUS_TEXT[entry.status] })),
        h("p", { class: entry.status === "current" ? "muted small" : "warn-note", text: reason(entry) }),
        entry.record ? h("dl", { class: "confidence-facts" },
          h("div", {}, h("dt", { text: "Claim scope" }), h("dd", { text: entry.scope || "not stated" })),
          h("div", {}, h("dt", { text: historical ? "Last assessed level (historical)" : "Assessed level" }), h("dd", { text: entry.recorded })),
          h("div", {}, h("dt", { text: "As of" }), h("dd", { text: Number.isFinite(entry.asOf) ? C.formatUtc(entry.asOf) : "unknown" })),
          h("div", {}, h("dt", { text: "Review deadline" }), h("dd", { text: entry.reviewText || "not stated" })),
          entry.history.length ? h("div", {}, h("dt", { text: "Earlier assessments" }), h("dd", { text: String(entry.history.length) })) : null) : null,
        list("Basis", entry.basis || []), list("Not claimed", entry.notClaimed || []), list("Reassessment triggers", entry.triggers || []),
        h("div", { class: "insp-actions" },
          entry.record ? h("button", { type: "button", text: "Inspect assessment", onclick: () => select(entry.record.id) }) : null,
          h("button", { type: "button", text: "Inspect antigen", onclick: () => select(entry.antigen.id) })));
    }

    function renderConfidence() {
      const entries = confidences();
      const combined = C.combinedConfidence(entries.map((entry) => entry.level));
      byId("cc-confidence-count").textContent = entries.length ? `${entries.length} antigen${entries.length > 1 ? "s" : ""} · combined ${combined}` : "no antigen";
      put(byId("cc-confidence"), entries.length ? entries.map(confidenceCard)
        : h("p", { class: "empty-row", text: "No kill-chain antigen is registered at the cursor with these filters. Nothing is assessed, so nothing is claimed." }));
    }

    function stepNode(step) {
      return h("li", { class: `cm-step ${step.done ? "done" : "missing"} step-${step.key}` },
        h("span", { class: "cm-step-label", text: step.label }),
        h("strong", { class: "cm-step-status", text: step.status }),
        Number.isFinite(step.time) ? h("small", { text: C.formatUtc(step.time, false) }) : null,
        ...(step.gaps || []).map((gap) => h("p", { class: "warn-note", text: `Gap: ${truncate(gap, 220)}` })),
        step.note ? h("small", { class: "muted", text: step.note }) : null,
        ...step.records.map((record) => h("button", { type: "button", class: "link-button", text: `Inspect ${kindLabel(record.kind).toLowerCase()}`,
          onclick: () => select(record.id) })));
    }

    function renderCountermeasures(chains) {
      byId("cc-countermeasures-count").textContent = `${chains.length} proposal${chains.length === 1 ? "" : "s"} at the cursor`;
      more(byId("cc-countermeasures"), chains, { key: "countermeasures", page: 20, noun: "proposals",
        render: (chain) => h("li", { class: `cm-card${chain.proposal.id === state.selected ? " selected" : ""}${isFresh(chain.proposal.id) ? " fresh" : ""}` },
          h("div", { class: "cm-head" },
            h("button", { type: "button", class: "link-button", onclick: () => select(chain.proposal.id) },
              h("strong", { text: chain.key || "proposal" }), " ", truncate(chain.proposal.body.title || chain.proposal.title, 140)),
            handlingChips(chain.proposal.handling)),
          h("ol", { class: "cm-steps" }, chain.steps.map(stepNode))),
        empty: () => h("li", { class: "empty-row", text: "No defense proposal at the cursor with these filters." }) });
    }

    function renderAuthority(chains) {
      const rows = chains.map((chain) => {
        const policies = chain.releases.flatMap((release) => (Array.isArray(release.body.policy_revision_refs) ? release.body.policy_revision_refs : []));
        const validity = [chain.decision && chain.decision.body.validity, ...chain.releases.map((release) => release.body.validity_ref)].filter(Boolean);
        return h("tr", {},
          h("th", { scope: "row" }, h("button", { type: "button", class: "link-button", text: chain.key || "proposal", onclick: () => select(chain.proposal.id) })),
          h("td", { text: chain.proposal.body.requested_authority || "not stated" }),
          h("td", { class: "small", text: policies.join(", ") || "none recorded" }),
          h("td", { class: "small", text: validity.map((value) => truncate(value, 160)).join(" · ") || "none recorded" }));
      });
      put(byId("cc-authority"),
        h("p", { class: "warn-note", text: "No interaction-ceiling (L1–L5) or relative-privilege assessment record is in this projection. The current ceiling per target, ARDEX's technical permissions and the evidenced adversary access are therefore unknown here, not assumed." }),
        h("p", { class: "muted small", text: "Authority as recorded on each proposal and release. These are written statements, not a verified policy, ceiling or approval." }),
        rows.length ? h("div", { class: "table-wrap" }, h("table", {},
          h("thead", {}, h("tr", {}, h("th", { text: "Proposal" }), h("th", { text: "Requested authority" }), h("th", { text: "Release policy references" }), h("th", { text: "Validity" }))),
          h("tbody", {}, rows))) : h("p", { class: "muted", text: "No proposal at the cursor." }));
    }

    const REVIEW_TEXT = { hold: "HOLD", "eligible-for-independent-review": "eligible for independent review" };
    const PATH_TEXT = { "not-preventive": "not preventive (count rule)", "passed-within-scope": "interrupted within the window",
      failed: "path continued", inconclusive: "inconclusive" };

    function reviewsAt(item) {
      const cut = cursor();
      return (state.model.windowReviewsByItem.get(item.id) || []).filter((review) => (!Number.isFinite(cut) || review.t <= cut) &&
        C.matches(review, { ...state.filters, kinds: [] }, null));
    }
    function reviewChip(review) {
      const result = review.body.result || {};
      const reasons = Array.isArray(result.hold_reasons) ? result.hold_reasons.length : 0;
      return chip(`Window review: ${REVIEW_TEXT[result.review] || result.review || "unknown"}${result.review === "hold" ? ` · ${reasons} reason${reasons === 1 ? "" : "s"}` : ""}`,
        result.review === "hold" ? "warn" : "ok");
    }

    function renderWindowReviews() {
      const cut = cursor();
      const reviews = visibleItems().filter((item) => item.kind === "window-review" && (!Number.isFinite(cut) || item.t <= cut))
        .sort((a, b) => (b.t || 0) - (a.t || 0));
      byId("cc-window-reviews-count").textContent = `${reviews.length} review${reviews.length === 1 ? "" : "s"} at the cursor`;
      if (!reviews.length) {
        put(byId("cc-window-reviews"), h("p", { class: "muted", text: "No window review is recorded on this campaign branch. Count and block rules are then unreviewed here, not validated." }));
        return;
      }
      put(byId("cc-window-reviews"), h("div", { class: "table-wrap" }, h("table", {},
        h("thead", {}, h("tr", {}, ...["Reviewed (UTC)", "Item", "Rule", "Business function", "Variants (independent)", "Path", "Review", "Hold reasons"].map((label) => h("th", { text: label })))),
        h("tbody", {}, reviews.map((review) => {
          const window = review.body.window || {};
          const result = review.body.result || {};
          const item = state.model.resolve(review.body.item_ref);
          return h("tr", { class: review.id === state.selected ? "selected" : "" },
            h("td", { class: "nowrap" }, h("button", { type: "button", class: "link-button", text: C.formatUtc(review.t, false), onclick: () => select(review.id) })),
            h("td", {}, item ? h("button", { type: "button", class: "link-button", text: truncate(item.body.name || item.title, 60), onclick: () => select(item.id) })
              : h("span", { class: "muted", text: review.body.item_ref || "unknown item" })),
            h("td", { class: "small", text: `${window.mode || "?"} · ${truncate(window.control_revision_ref || "", 40)} · window ${truncate(window.window_ref || "", 30)}` }),
            h("td", {}, chip(result.business_function || "unknown", result.business_function === "preserved-within-window" ? "ok" : "warn")),
            h("td", { class: "small", text: `${result.independently_matched ?? "?"} matched · ${result.independently_interrupted ?? "?"} interrupted / ${result.planned_variants ?? "?"} planned` }),
            h("td", { class: "small", text: PATH_TEXT[result.path_interruption] || result.path_interruption || "unknown" }),
            h("td", {}, reviewChip(review)),
            h("td", { class: "small", text: (result.hold_reasons || []).join(", ") || "—" }));
        })))));
    }

    function renderBoard() {
      const model = state.model;
      const cut = cursor();
      const lifecycle = model.lifecycle.filter((item) => C.matches(item, { ...state.filters, kinds: [] }, null) && C.existsAt(model, item, cut));
      put(byId("cc-kanban"), ...C.STAGES.map((stage) => {
        const cards = lifecycle.filter((item) => C.statusAt(model, item, cut) === stage);
        return h("section", { class: `kanban-col stage-${stage}`, "aria-label": `${stage} column` },
          h("h3", {}, stage, h("span", { class: "count", text: String(cards.length) })),
          ...cards.map((item) => {
            const transitions = (model.transitionsByItem.get(item.id) || []).filter((t) => !Number.isFinite(cut) || t.t <= cut);
            const last = transitions[transitions.length - 1];
            return h("button", { type: "button", class: `kanban-card kind-${item.kind}${item.id === state.selected ? " selected" : ""}${isFresh(item.id) || (last && isFresh(last.id)) ? " fresh" : ""}`, onclick: () => select(item.id) },
              h("span", { class: "card-top" }, chip(kindLabel(item.kind), `kind kind-${item.kind}`), handlingChips(item.handling)),
              h("strong", { text: item.body.name || item.title }),
              h("small", { text: `Platforms: ${(item.body.platform_keys || []).join(", ") || "—"}` }),
              h("small", { text: `Test outcome: ${(item.body.test && item.body.test.outcome) || "unknown"}${(item.body.deployment && (item.body.deployment.proposal_refs || []).length) ? ` · ${(item.body.deployment.proposal_refs || []).length} proposal(s)` : ""}` }),
              last ? h("small", { class: "muted", text: `${last.body.from_status} → ${last.body.to_status} · ${C.formatUtc(last.t, false)}` }) : null,
              (() => { const reviews = reviewsAt(item); return reviews.length ? reviewChip(reviews[reviews.length - 1]) : null; })());
          }));
      }));
    }

    function renderDefense() {
      const chains = C.countermeasures(state.model, visibleItems());
      renderConfidence();
      renderCountermeasures(chains);
      renderAuthority(chains);
      renderWindowReviews();
      renderBoard();
    }

    // Always-visible summary for the context strip (antigen confidence must never be out of sight).
    function confidenceSummary() {
      if (!state.model) return null;
      const entries = confidences();
      if (!entries.length) return { value: "no antigen", title: "No kill-chain antigen is registered at the cursor." };
      const combined = C.combinedConfidence(entries.map((entry) => entry.level));
      const states = [...new Set(entries.map((entry) => STATUS_TEXT[entry.status]))].join(", ");
      return { value: `${combined} · ${entries.length} antigen${entries.length > 1 ? "s" : ""}`,
        title: `Combined current confidence (weakest required level; unknown if any is unknown). Status: ${states}. Never a percentage.` };
    }

    return { renderDefense, confidenceSummary };
  });
})(globalThis);
