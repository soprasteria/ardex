// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  "use strict";

  const core = window.ArdexDashboard;
  const paperwork = window.ArdexPaperwork;
  const isPaperwork = window.ArdexGraph.isPaperwork;
  const byId = (id) => document.getElementById(id);
  let rendered = null;
  const errors = {
    "invalid-snapshot": "Snapshot schema is invalid or unsupported.",
    "unsupported-handling-profile": "Only declared public synthetic feeds are supported; legacy formats require CLEAR markings.",
    "unsupported-data-marking": "A data item has an unsupported TLP or PAP value. No marking was guessed.",
    "data-markings-required": "A data item is missing its required markings. No CLEAR default was assigned.",
    "inconsistent-handling-summary": "The dataset label summary does not match its records.",
    "unsupported-context": "The snapshot does not match the selected feed's supported context.",
    "missing-evidence": "The snapshot has missing or invalid evidence references.",
    "invalid-claim-reference": "A claim does not belong to a latest finding revision.",
    "unexpected-filename": "Choose a declared projection file: ardex-paperwork.json or ardex-dashboard.json.",
    "snapshot-size-limit": "The snapshot is empty, changed during reading, or exceeds 2 MiB.",
    "invalid-json": "The snapshot is incomplete, malformed, or not UTF-8 JSON.",
    "folder-permission-denied": "Read permission was lost or denied. Explicitly reselect the projection folder.",
    "context-changed": "Context changed in the selected folder. Clear the view and explicitly select the new source.",
    "older-generation": "An older export was rejected. No previous view is being presented as current.",
    "conflicting-generation": "Conflicting generation or rewritten retained history. This generation was rejected.",
    "snapshot-unreadable": "The declared snapshot is missing or unreadable.",
    "read-timeout": "Snapshot read timed out. Waiting for that read to finish; no overlapping reads will start.",
    "folder-denied": "This folder is not permitted. Choose an ARDEX-owned synthetic projection folder.",
    "picker-denied": "Folder selection was denied or cancelled. Use manual history or continue in the terminal.",
    "publication-unavailable": "No local campaign publication is connected. Use paperwork publish --connect-dashboard for an existing session, or choose its display folder.",
  };
  const freshnessLabels = {
    "clock-mismatch": "CLOCK MISMATCH",
    "source-expired": "SOURCE EXPIRED",
    "export-stale": "EXPORT STALE",
    "within-synthetic-window": "WITHIN SYNTHETIC WINDOW",
  };

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function definitionList(target, entries) {
    target.replaceChildren();
    entries.forEach(([label, value]) => {
      const group = element("div");
      group.append(element("dt", label), element("dd", String(value)));
      target.append(group);
    });
  }

  function refs(values) {
    return values.length ? values.join(", ") : "None recorded";
  }

  function setText(id, text) {
    if (byId(id).textContent !== text) byId(id).textContent = text;
  }

  function showRecord(id) {
    if (!reader.snapshot) return;
    const native = isPaperwork(reader.snapshot);
    const data = core.dataView(reader.snapshot, workspace.timeline.filters);
    const record = native ? data.events.find((item) => item.id === id) :
      data.records.find((item) => item.record_id === id);
    if (!record) {
      byId("control-feedback").textContent = "That record is no longer available under the selected data filters.";
      return;
    }
    definitionList(byId("record-details"), native ? paperwork.eventEntries(record, reader.snapshot) : [
      ["Data TLP", record.handling.tlp], ["Data PAP", record.handling.pap],
      ["Record ID", record.record_id],
      ["Object / revision", `${record.object_id} / ${record.revision}`],
      ["Record type", record.record_type],
      ["Producer label (not authenticated)", record.producer],
      ["Created / source valid until (UTC)", `${record.created_at} / ${record.valid_until}`],
      ["SHA-256 of source record (not a signature)", record.digest],
      ["Original source references", refs(record.source_refs)],
      ["Evidence references", refs(record.evidence_refs)],
      ["Derived from", refs(record.derived_from)],
      ["Source use restrictions", refs(record.restrictions)],
      ["Marking boundary", "Data-supplied values; public synthetic processing only. Filters grant no authority."],
    ]);
    if (!byId("record-dialog").open) byId("record-dialog").showModal();
  }

  function recordButton(id, label, available = true) {
    const button = element("button", label);
    button.type = "button";
    button.disabled = !available;
    if (!available) button.title = "This reference does not match the selected data filters.";
    button.addEventListener("click", () => showRecord(id));
    return button;
  }

  function renderSnapshot(snapshot) {
    const native = isPaperwork(snapshot);
    const data = core.dataView(snapshot, workspace.timeline.filters);
    const labels = {
      "claim-label": ["Pending prompts", "Reported claims"],
      "claim-note": ["Not dispatched to an agent", "Latest finding revisions in this snapshot"],
      "unresolved-label": ["Model turn", "Unresolved event times"],
      "unresolved-note": ["Scenario order, not seconds or effects", "Not placed on a guessed timeline"],
      "record-label": ["Written records", "Record revisions"],
      "record-note": ["Complete retained native history", "Includes retained historical revisions"],
      "context-note": ["Operator-authored written records; no autonomous agent execution or independent evaluation.",
        "Standalone fixture; collaboration, continuity readiness and conflict tracking are not implemented."],
      "activity-title": ["Written activity & receipts", "Claims & source times"],
      "activity-note": ["Acceptance order, not an attack sequence. Responses and reviews do not prove defensive effects.",
        "Input order, not inferred chronology. Accepted access is not proof of compromise; denied access is not proof of protection."],
      "activity-caption": [`${data.events.length} / ${snapshot.events.length} written records match the data filters; private message bodies are not exported.`,
        `${data.events.length} / ${snapshot.events.length} reported claims match the data filters.`],
      "activity-time": ["Source / accepted time", "Source time / UTC"],
      "activity-claim": ["Written record", "Reported claim"],
      "activity-outcome": ["Model clock", "Outcome"],
      "evidence-title": ["Retained written records", "Pinned record revisions"],
      "record-caption": ["Matching written records, including retained original records and corrections.",
        "Record revisions matching the data filters."],
      "record-type": ["Kind / sequence", "Type / revision"],
      "record-time": ["Source / accepted time", "Created / valid until (UTC)"],
    };
    Object.entries(labels).forEach(([id, values]) => setText(id, values[native ? 0 : 1]));
    const markings = [...data.records, ...data.events].map((item) => item.handling);
    const values = [...new Set(markings.flatMap((value) => [value.tlp, value.pap]))].sort();
    byId("data-markings").replaceChildren(...(values.length ?
      values.map((value) => element("span", value, "badge")) : [element("span", "No matching data markings")]));
    if (native) {
      renderPaperwork(snapshot, data);
      return;
    }
    const context = snapshot.context;
    definitionList(byId("context"), [
      ["Campaign fixture", context.campaign_id],
      ["Customer fixture", context.customer_id],
      ["Case fixture", context.case_id],
      ["Mode / reference zone", `${context.mode} (not activated) / ${context.reference_timezone}`],
    ]);
    byId("claim-count").textContent = data.events.length;
    byId("claim-note").textContent = `${data.events.length} / ${snapshot.events.length} claims match data filters`;
    byId("unresolved-count").textContent = data.events.filter(
      (event) => event.time.status !== "resolved").length;
    byId("record-count").textContent = data.records.length;
    byId("record-note").textContent = `${data.records.length} / ${snapshot.records.length} revisions match data filters`;

    const activity = document.createDocumentFragment();
    const visibleRecords = new Set(data.records.map((record) => record.record_id));
    data.events.forEach((event) => {
      const row = element("tr");
      const time = element("td");
      time.append(element("span", event.time.original === null ? "No source timestamp" : event.time.original));
      time.append(element("small", `Source zone: ${event.time.source_zone ?? "unknown"}`));
      time.append(element("small", event.time.utc ? `UTC: ${event.time.utc}` :
        `UTC unresolved: ${event.time.status}`));
      time.append(element("small", event.time.reason));
      const claim = element("td");
      claim.append(element("span", event.statement), element("small", event.claim_id),
        element("small", core.handlingText([event.handling])));
      const details = element("details");
      details.append(element("summary", "Claim limits & alternatives"),
        element("p", `Confidence: ${event.confidence}. ${event.confidence_basis}`),
        element("p", `Coverage: ${event.coverage_limits}`),
        element("p", `Alternatives: ${event.alternatives.join(" ")}`),
        element("p", `Contradicting evidence: ${refs(event.contradicting_refs)}`));
      claim.append(details);
      const outcome = element("td");
      outcome.append(element("span", event.outcome, "outcome"), element("small", "Reported, not independently verified"));
      const evidence = element("td");
      evidence.append(recordButton(event.record_id, "Open finding"));
      event.supporting_refs.forEach((ref) => {
        evidence.append(element("br"), recordButton(ref, "Open supporting evidence", visibleRecords.has(ref)));
      });
      row.append(time, claim, outcome, evidence);
      activity.append(row);
    });
    if (!data.events.length) {
      const cell = element("td", "No reported claims match the data filters. This is not a negative finding.");
      cell.colSpan = 4;
      const row = element("tr");
      row.append(cell);
      activity.append(row);
    }
    byId("activity-rows").replaceChildren(activity);
    const records = document.createDocumentFragment();
    data.records.forEach((record) => {
      const row = element("tr");
      const identity = element("td", record.record_id);
      identity.append(element("small", `Object: ${record.object_id}`),
        element("small", core.handlingText([record.handling])));
      const type = element("td", `${record.record_type} / r${record.revision}`);
      type.append(element("small", record.producer));
      const time = element("td", record.created_at);
      time.append(element("small", `Valid until: ${record.valid_until}`));
      const detail = element("td");
      detail.append(recordButton(record.record_id, "View provenance"));
      row.append(identity, type, time, detail);
      records.append(row);
    });
    byId("record-rows").replaceChildren(records);
    definitionList(byId("snapshot-details"), [
      ["Snapshot format", snapshot.schema_version],
      ["Export time (UTC, not evidence time)", snapshot.generated_at],
      ["Consistency watermark (unauthenticated)", snapshot.watermark],
      ["Audience / producer label", `${snapshot.audience} / ${snapshot.producer}`],
      ["Authority verification", "Not implemented; this is not an authorization receipt"],
      ...Object.entries(context).map(([key, value]) => [key.replaceAll("_", " "), value]),
    ]);
  }

  function renderPaperwork(snapshot, data) {
    definitionList(byId("context"), [
      ["Campaign", snapshot.context.campaign_id], ["Session", snapshot.context.session_id],
      ["Native work", snapshot.context.run_id],
      ["Latest feed state / phase", `${snapshot.state.status} / ${snapshot.state.phase}`],
      ["Origin / reference zone", `${snapshot.mode} / ${snapshot.context.reference_timezone}`],
    ]);
    const visibleEvents = new Set(data.events.map((event) => event.id));
    byId("claim-count").textContent = snapshot.pending_prompts.filter((id) => visibleEvents.has(id)).length;
    byId("claim-note").textContent = "Matching pending prompts; not dispatched to an agent";
    byId("unresolved-count").textContent = snapshot.state.turn;
    byId("record-count").textContent = data.events.length;
    byId("record-note").textContent = `${data.events.length} / ${snapshot.events.length} written records match data filters`;
    byId("activity-rows").replaceChildren(...data.events.map((event) => {
      const row = element("tr");
      const time = element("td", event.at);
      time.append(element("small", `Accepted: ${event.accepted_at}`));
      const record = element("td", event.summary);
      record.append(element("small", `${event.sequence}. ${event.kind} / ${event.id}`),
        element("small", core.handlingText([event.handling])));
      const evidence = element("td");
      evidence.append(recordButton(event.id, "View written record"),
        element("small", `References: ${refs(event.evidence)}`));
      row.append(time, record, element("td", `MODELED turn ${event.turn}`), evidence);
      return row;
    }));
    byId("record-rows").replaceChildren(...data.events.map((event) => {
      const row = element("tr");
      const time = element("td", event.at);
      time.append(element("small", `Accepted: ${event.accepted_at}`));
      const details = element("td");
      details.append(recordButton(event.id, "View provenance"));
      const identity = element("td", event.id);
      identity.append(element("small", core.handlingText([event.handling])));
      row.append(identity, element("td", `${event.kind} / ${event.sequence}`), time, details);
      return row;
    }));
    definitionList(byId("snapshot-details"), paperwork.sessionEntries(snapshot));
  }

  function render(state) {
    const snapshot = state.snapshot;
    workspace.update(state);
    byId("projection").hidden = !snapshot;
    byId("empty-state").hidden = Boolean(snapshot);
    byId("pause").disabled = !state.automatic;
    byId("pause").textContent = state.paused ? "Resume reads" : "Pause reads";
    byId("clear").disabled = !state.source && !state.error && !state.busy;
    byId("last-read").textContent = state.lastRead === null ? "Not read" : new Date(state.lastRead).toISOString();
    if (snapshot !== rendered) {
      byId("record-dialog").close();
      byId("record-details").replaceChildren();
      if (snapshot) {
        renderSnapshot(snapshot);
        byId("render-at").textContent = new Date().toISOString();
      } else {
        ["context", "activity-rows", "record-rows", "snapshot-details", "data-markings"].forEach(
          (id) => byId(id).replaceChildren());
        ["claim-count", "unresolved-count", "record-count"].forEach((id) => { byId(id).textContent = "-"; });
        byId("render-at").textContent = "Not rendered";
      }
      rendered = snapshot;
    }
    if (!snapshot) {
      byId("export-age").textContent = "Unknown";
      byId("source-validity").textContent = "Unknown";
      byId("source-health").textContent = "Unknown / not implemented";
      setText("feed-fidelity", "Public synthetic data only.");
      setText("feed-summary", "No live collection, protection, terminal or agent execution. ARDEX never accesses ARTEX directly.");
      byId("connection-badge").textContent = state.error ? "UNAVAILABLE" : "NOT CONNECTED";
      const message = state.error ?
        `${errors[state.error] || "Snapshot unavailable."} Displayed data has been cleared.` :
        state.mode === "published" ? "Loading the operator-selected local paperwork publication..." :
          "Waiting for an explicitly selected snapshot. No data loaded.";
      setText("read-status", message);
      setText("empty-status", message);
      return;
    }
    const now = Date.now();
    const native = isPaperwork(snapshot);
    const fresh = native ? paperwork.freshness(snapshot, now) : core.freshness(snapshot, now);
    const freshLabel = native ? fresh : freshnessLabels[fresh];
    const current = native ? fresh === "CURRENT PAPERWORK" : fresh === "within-synthetic-window";
    const age = Math.floor((now - Date.parse(snapshot.generated_at)) / 1000);
    byId("export-age").textContent = age < 0 ? "Export clock is ahead of this browser" : `${age} seconds`;
    byId("source-validity").textContent = native ?
      `${snapshot.updated_at} / MODELED turn ${snapshot.state.turn}` : snapshot.source_valid_until;
    byId("source-health").textContent = native ?
      `${fresh}; source age ${Math.floor((now - Date.parse(snapshot.updated_at)) / 1000)}s; heartbeat age ${Math.floor((now - Date.parse(snapshot.heartbeat_at)) / 1000)}s` :
      "Unknown / not implemented";
    byId("freshness").textContent = freshLabel;
    const historical = !state.automatic || state.paused || !state.visible || !current;
    if (native) {
      setText("feed-fidelity", `${snapshot.mode === "example" ? "EXAMPLE PAPERWORK" :
        historical ? "HISTORICAL PAPERWORK" : "LIVE PAPERWORK"} / MODELED`);
      setText("feed-summary", `${snapshot.context.campaign_id} / ${snapshot.context.session_id} / ${snapshot.context.run_id}. Latest feed: ${snapshot.state.status}, turn ${snapshot.state.turn}; ${fresh}. NOT DISPATCHED; no verified defensive effect.`);
    } else {
      setText("feed-fidelity", "Public synthetic data only.");
      setText("feed-summary", "Offline learning fixture. No live collection, protection, terminal or agent execution.");
    }
    let status;
    if (state.mode === "manual") status = "HISTORICAL / MANUAL";
    else if (state.paused) status = "PAUSED / HISTORICAL";
    else if (!state.visible) status = "SUSPENDED / HISTORICAL";
    else if (!current) status = `${state.mode === "published" ? "LOCAL FEED" : "POLLING"} / ${freshLabel}`;
    else status = native ? `${state.mode === "published" ? "LOCAL FEED" : "POLLING"} / ${snapshot.mode.toUpperCase()} PAPERWORK` : "POLLING / SYNTHETIC ONLY";
    byId("connection-badge").textContent = status;
    const sourceState = native ? "Written records only; source time, model turn and publisher heartbeat are distinct. No prompts dispatched." :
      current ?
      "Within fixture validity; source health and real-world effect remain unknown." :
      "Historical or uncertain data only; polling does not renew source validity.";
    setText("read-status", state.mode === "manual" ?
      `Manual historical snapshot. No automatic updates. ${sourceState}` :
      `${state.paused || !state.visible ? "Automatic reads paused." :
        `Read-only polling every ${state.interval} seconds (best effort).`} ${sourceState}`);
  }

  const workspace = new window.ArdexWorkspace();
  const reader = new core.Reader(render);
  workspace.onFiltersChange = () => {
    if (reader.snapshot) renderSnapshot(reader.snapshot);
  };
  function selectProfile(profile, automatic = true) {
    const native = profile === "paperwork";
    reader.setFormat(native ? paperwork.options() : {});
    reader.interval = native ? 2 : 5;
    reader.visible = !document.hidden;
    byId("feed-profile").value = profile;
    byId("poll-interval").value = reader.interval;
    byId("poll-interval").removeAttribute("aria-invalid");
    byId("control-feedback").textContent = "";
    byId("projection-filename").textContent = reader.filename;
    byId("source-label").textContent = native ? "Source time / model turn" : "Source validity (UTC)";
    byId("open-publication").hidden = !native;
    render(reader);
    if (native && automatic) reader.usePublication(window.ArdexPaperworkSource.source());
  }
  const folderSupported = window.isSecureContext && typeof window.showDirectoryPicker === "function";
  byId("open-folder").disabled = !folderSupported;
  byId("browser-support").textContent = folderSupported ?
    "Folder API detected. Local-file origins and browser policy can still deny access; manual history remains available." :
    "Automatic folder polling is unavailable in this browser/context. Use a manual historical snapshot; no server is required.";

  byId("open-folder").addEventListener("click", async () => {
    reader.clear();
    const epoch = reader.epoch;
    try {
      const handle = await window.showDirectoryPicker({ mode: "read" });
      if (epoch === reader.epoch) await reader.useFolder(handle);
    } catch {
      if (epoch === reader.epoch) reader.fail("picker-denied");
    }
  });
  byId("feed-profile").addEventListener("change", (event) => selectProfile(event.target.value));
  byId("open-publication").addEventListener("click", () => selectProfile("paperwork"));
  byId("open-file").addEventListener("click", () => {
    reader.clear();
    byId("snapshot-file").value = "";
    byId("snapshot-file").click();
  });
  byId("snapshot-file").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (file) {
      const profile = file.name === paperwork.FILE_NAME ? "paperwork" :
        file.name === core.FILE_NAME ? "offline" : null;
      if (profile && profile !== byId("feed-profile").value) selectProfile(profile, false);
      await reader.useFile(file);
    }
    event.target.value = "";
  });
  byId("poll-interval").addEventListener("change", (event) => {
    try {
      reader.setInterval(event.target.value);
      event.target.removeAttribute("aria-invalid");
      byId("control-feedback").textContent = "";
    } catch {
      event.target.setAttribute("aria-invalid", "true");
      byId("control-feedback").textContent =
        `Interval must be a whole number from 1 to 300 seconds. Existing interval remains ${reader.interval} seconds.`;
    }
  });
  byId("pause").addEventListener("click", () => reader.setPaused(!reader.paused));
  byId("clear").addEventListener("click", () => reader.clear());
  byId("close-dialog").addEventListener("click", () => byId("record-dialog").close());
  document.addEventListener("visibilitychange", () => reader.setVisible(!document.hidden));
  window.addEventListener("focus", () => {
    reader.notify();
    if (reader.automatic) reader.refresh();
  });
  window.addEventListener("pagehide", () => reader.setVisible(false));
  window.addEventListener("pageshow", () => reader.setVisible(!document.hidden));
  setInterval(() => reader.notify(), 1000);
  selectProfile(new URLSearchParams(window.location.search).get("profile") === "offline" ? "offline" : "paperwork");
})();
