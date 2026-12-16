// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  "use strict";
  const core = window.ArdexDashboard;
  const paperwork = window.ArdexPaperwork;
  const byId = (id) => document.getElementById(id);
  let filters = { tlp: "", pap: "" };
  function node(tag, value) {
    const result = document.createElement(tag);
    result.textContent = value;
    return result;
  }
  function render(reader) {
    const data = reader.snapshot;
    byId("pause").disabled = reader.mode !== "folder";
    byId("pause").textContent = reader.paused ? "Resume" : "Pause";
    byId("read-at").textContent = reader.lastRead === null ? "Not read" : new Date(reader.lastRead).toISOString();
    byId("projection").hidden = !data;
    byId("context").replaceChildren();
    byId("events").replaceChildren();
    ["filter-tlp", "filter-pap"].forEach((id) => { byId(id).disabled = !data; });
    byId("reset-handling-filters").disabled = !filters.tlp && !filters.pap;
    if (!data) {
      byId("filter-status").textContent = "No data loaded. Markings belong to the data, not this viewer.";
      byId("fidelity").textContent = "NO DATA";
      byId("health").textContent = "Unknown";
      byId("render-at").textContent = "Not rendered";
      byId("connection").textContent = reader.error ?
        `Unavailable (${reader.error}); displayed data cleared. Reselect an approved ARDEX projection if necessary.` :
        "No data loaded.";
      return;
    }
    const now = Date.now();
    const health = paperwork.freshness(data, now);
    const historical = reader.mode !== "folder" || reader.paused || !reader.visible || health !== "CURRENT PAPERWORK";
    byId("fidelity").textContent = `${data.mode === "example" ? "EXAMPLE PAPERWORK" :
      historical ? "HISTORICAL PAPERWORK" : "LIVE PAPERWORK"} / MODELED`;
    byId("health").textContent = `${health}; source age ${Math.floor((now - Date.parse(data.updated_at)) / 1000)}s; heartbeat age ${Math.floor((now - Date.parse(data.heartbeat_at)) / 1000)}s`;
    byId("connection").textContent = reader.mode === "manual" ? "HISTORICAL / MANUAL. No automatic updates." :
      reader.paused || !reader.visible ? "PAUSED / HISTORICAL. Automatic reads suspended." :
      "Read-only folder polling every 2 seconds (best effort). No commands or prompts dispatched.";
    for (const [label, value] of paperwork.sessionEntries(data)) {
      const item = document.createElement("div");
      item.append(node("dt", label.replaceAll("_", " ")), node("dd", String(value)));
      byId("context").append(item);
    }
    const visible = core.dataView(data, filters).events;
    byId("filter-status").textContent =
      `${visible.length} / ${data.events.length} written records match both filters. Filters grant no disclosure or action authority.`;
    for (const event of visible) {
      const item = node("li", `${event.sequence}. ${event.kind}: ${event.summary}`);
      item.append(node("p", core.handlingText([event.handling])),
        node("p", `${event.id} / source ${event.at} / accepted ${event.accepted_at} / MODELED turn ${event.turn}`),
        node("p", `Evidence: ${event.evidence.join(", ") || "None"}; reply to ${event.reply_to || "-"}; corrects ${event.corrects || "-"}`));
      byId("events").append(item);
    }
    byId("render-at").textContent = new Date().toISOString();
  }
  const reader = new core.Reader(render, paperwork.options());
  for (const [protocol, labels] of [["tlp", core.TLP_LABELS], ["pap", core.PAP_LABELS]]) {
    const select = byId(`filter-${protocol}`);
    labels.forEach((label) => {
      const option = node("option", label);
      option.value = label;
      select.append(option);
    });
    select.addEventListener("change", () => {
      filters = core.validateFilters({ tlp: byId("filter-tlp").value, pap: byId("filter-pap").value });
      render(reader);
    });
  }
  byId("reset-handling-filters").addEventListener("click", () => {
    filters = { tlp: "", pap: "" };
    byId("filter-tlp").value = byId("filter-pap").value = "";
    render(reader);
  });
  reader.interval = 2;
  const supported = window.isSecureContext && typeof window.showDirectoryPicker === "function";
  byId("folder").disabled = !supported;
  byId("support").textContent = supported ?
    "Select only the dedicated ARDEX display folder. Never select supervisor, adversary-tool, credentials or the journal folder." :
    "Folder polling unavailable here. Manual imports are historical; use CLI status for current records.";
  byId("folder").addEventListener("click", async () => {
    reader.clear();
    const epoch = reader.epoch;
    try {
      const handle = await window.showDirectoryPicker({ mode: "read" });
      if (epoch === reader.epoch) await reader.useFolder(handle);
    } catch {
      if (epoch === reader.epoch) reader.fail("picker-denied");
    }
  });
  byId("file").addEventListener("change", async (event) => {
    if (event.target.files[0]) await reader.useFile(event.target.files[0]);
    event.target.value = "";
  });
  byId("pause").addEventListener("click", () => reader.setPaused(!reader.paused));
  byId("clear").addEventListener("click", () => reader.clear());
  document.addEventListener("visibilitychange", () => reader.setVisible(!document.hidden));
  window.addEventListener("focus", () => { reader.notify(); if (reader.mode === "folder") reader.refresh(); });
  window.addEventListener("pagehide", () => reader.setVisible(false));
  window.addEventListener("pageshow", () => reader.setVisible(!document.hidden));
  setInterval(() => reader.notify(), 1000);
  render(reader);
})();
