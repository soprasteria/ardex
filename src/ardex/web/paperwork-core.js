// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  const core = typeof module !== "undefined" && module.exports ?
    require("./dashboard-core.js") : root.ArdexDashboard;
  const { requireValue: check, shape, text, utc } = core;
  const FILE_NAME = "ardex-paperwork.json";
  const CONTEXT = ["campaign_id", "session_id", "run_id", "profile_revision",
    "project_revision", "reference_timezone", "instance_id"];
  const TERMINAL = ["completed", "stopped", "failed"];
  const identifier = (value) => check(typeof value === "string" && /^[A-Za-z0-9_.:-]{1,128}$/.test(value));
  const count = (value) => check(Number.isSafeInteger(value) && value >= 0 && value <= 1000000000);
  const list = (value, maximum) => check(Array.isArray(value) && value.length <= maximum);

  function stamp(value) {
    check(typeof value === "string" &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(value));
    const time = Date.parse(value);
    check(Number.isFinite(time));
    const zone = value.match(/([+-])(\d\d):(\d\d)$/);
    let offset = 0;
    if (zone) {
      check(Number(zone[2]) < 24 && Number(zone[3]) < 60);
      offset = (Number(zone[2]) * 60 + Number(zone[3])) * (zone[1] === "+" ? 1 : -1);
    }
    check(new Date(time + offset * 60000).toISOString().slice(0, 19) === value.slice(0, 19));
    return time;
  }

  function validate(value) {
    shape(value, ["schema_version", "project", "profile", "mode", "classification", "audience",
      "authority_verified", "prompt_delivery", "handling", "context", "state", "events", "updated_at",
      "pending_prompts", "generated_at", "heartbeat_at", "last_progress_at", "generation",
      "source_stale_seconds", "heartbeat_stale_seconds", "watermark", "publication"]);
    check(core.isPaperwork(value) && value.project === "ardex" &&
      value.profile === "paperwork" && ["example", "live"].includes(value.mode));
    const marked = value.schema_version === "ardex.paperwork/2";
    check(value.classification === "public-synthetic" && value.audience === "ardex-operator" &&
      value.authority_verified === false && value.prompt_delivery === "not-dispatched");
    core.validateHandling(value.handling);
    check(marked || value.handling.tlp === "TLP:CLEAR" && value.handling.pap === "PAP:CLEAR");
    shape(value.context, CONTEXT);
    CONTEXT.forEach((key) => text(value.context[key]));
    ["campaign_id", "session_id", "run_id", "instance_id"].forEach((key) => identifier(value.context[key]));
    shape(value.state, ["status", "phase", "turn"]);
    check(["preparing", "ready", "running", "waiting", "paused", "blocked", ...TERMINAL].includes(value.state.status));
    text(value.state.phase);
    count(value.state.turn);
    count(value.generation);
    check(value.generation > 0);
    const generated = utc(value.generated_at);
    const heartbeat = utc(value.heartbeat_at);
    const progress = utc(value.last_progress_at);
    const source = stamp(value.updated_at);
    check(source <= progress && progress <= heartbeat && heartbeat <= generated);
    for (const key of ["source_stale_seconds", "heartbeat_stale_seconds"]) {
      count(value[key]);
      check(value[key] > 0 && value[key] <= 86400);
    }
    check(typeof value.watermark === "string" && /^[a-f0-9]{64}$/.test(value.watermark));
    const budget = value.publication;
    shape(budget, ["state", "reason", "attempts", "payload_bytes", "max_attempts", "max_payload_bytes", "deadline_at"]);
    for (const key of ["attempts", "payload_bytes", "max_attempts", "max_payload_bytes"]) count(budget[key]);
    check(budget.attempts === value.generation && budget.attempts <= budget.max_attempts &&
      budget.max_attempts <= 1200 && budget.payload_bytes > 0 &&
      budget.payload_bytes <= budget.max_payload_bytes && budget.max_payload_bytes <= 134217728);
    const deadline = utc(budget.deadline_at);
    check(["available", "exhausted"].includes(budget.state));
    if (budget.state === "exhausted") text(budget.reason);
    else check(budget.reason === null && generated < deadline);
    list(value.events, 500);
    check(value.events.length > 0);
    const seen = new Set();
    const pending = new Set();
    let previousAcceptance = -Infinity;
    let previousTurn = 0;
    value.events.forEach((event, index) => {
      shape(event, ["id", "sequence", "kind", "at", "accepted_at", "turn", "summary", "evidence", "reply_to", "corrects",
        ...(marked ? ["handling"] : [])]);
      if (marked) core.validateHandling(event.handling);
      identifier(event.id);
      check(!seen.has(event.id) && event.sequence === index + 1);
      check(["activity", "turn", "prompt", "response", "proposal", "observation", "review", "correction"].includes(event.kind));
      text(event.summary);
      count(event.turn);
      check(event.turn <= value.state.turn && event.turn === previousTurn + (event.kind === "turn" ? 1 : 0));
      if (index === 0) check(event.id === "initialized" && event.kind === "activity");
      previousTurn = event.turn;
      const accepted = utc(event.accepted_at);
      check(stamp(event.at) <= source && stamp(event.at) <= accepted &&
        previousAcceptance <= accepted && accepted <= progress);
      previousAcceptance = accepted;
      list(event.evidence, 20);
      event.evidence.forEach((reference) => text(reference));
      if (event.kind === "prompt") pending.add(event.id);
      if (event.kind === "response") {
        check(pending.has(event.reply_to));
        pending.delete(event.reply_to);
      } else check(event.reply_to === null);
      if (event.kind === "correction") check(seen.has(event.corrects));
      else check(event.corrects === null);
      seen.add(event.id);
    });
    check(previousTurn === value.state.turn && previousAcceptance === progress);
    if (marked) core.validateHandlingSummary(value.handling, value.events.map((event) => event.handling));
    list(value.pending_prompts, 500);
    value.pending_prompts.forEach(identifier);
    check(value.pending_prompts.length === pending.size &&
      new Set(value.pending_prompts).size === pending.size &&
      value.pending_prompts.every((id) => pending.has(id)));
    return value;
  }

  function freshness(snapshot, now) {
    if (utc(snapshot.generated_at) > now || utc(snapshot.heartbeat_at) > now) return "CLOCK MISMATCH";
    if (snapshot.publication.state === "exhausted" || now >= utc(snapshot.publication.deadline_at)) {
      return "PUBLICATION EXHAUSTED";
    }
    if (TERMINAL.includes(snapshot.state.status)) return "SESSION CLOSED";
    if (now - utc(snapshot.heartbeat_at) > snapshot.heartbeat_stale_seconds * 1000) return "PUBLISHER STALE";
    if (now - stamp(snapshot.updated_at) > snapshot.source_stale_seconds * 1000) return "SOURCE STALE";
    return "CURRENT PAPERWORK";
  }

  function verifyNext(next, previous) {
    check(next.generation >= previous.generation && next.events.length >= previous.events.length, "older-generation");
    check(next.generation !== previous.generation || JSON.stringify(next) === JSON.stringify(previous),
      "conflicting-generation");
    const identity = (snapshot, event) => JSON.stringify([
      ...["id", "sequence", "kind", "at", "accepted_at", "turn", "summary", "evidence", "reply_to", "corrects"]
        .map((key) => event[key]),
      core.handlingFor(snapshot, event).tlp, core.handlingFor(snapshot, event).pap,
    ]);
    check(previous.events.every((event, index) =>
      identity(previous, event) === identity(next, next.events[index])),
      "conflicting-generation");
  }

  function options() {
    return {
      filename: FILE_NAME, readSnapshot: (file) => core.readSnapshot(file, FILE_NAME, validate),
      contextKey: (context, snapshot) => JSON.stringify([snapshot.mode, ...CONTEXT.map((key) => context[key])]),
      verifyNext,
    };
  }

  function sessionEntries(data) {
    return [
      ["snapshot format", data.schema_version], ["origin / fidelity", `${data.mode} / MODELED`],
      ["data label summary (not authority)", core.handlingText([data.handling])],
      ...Object.entries(data.context).map(([key, value]) => [key.replaceAll("_", " "), value]),
      ["status", data.state.status], ["phase", data.state.phase],
      ["model turn (not seconds)", data.state.turn], ["generation", data.generation],
      ["source time", data.updated_at], ["last accepted record", data.last_progress_at],
      ["heartbeat", data.heartbeat_at], ["published", data.generated_at],
      ["pending prompts", data.pending_prompts.join(", ") || "None"],
      ["prompt delivery", data.prompt_delivery], ["source watermark (not authentication)", data.watermark],
      ["publication", `${data.publication.state}: ${data.publication.attempts}/${data.publication.max_attempts} attempts; ${data.publication.payload_bytes}/${data.publication.max_payload_bytes} bytes`],
      ["deadline", data.publication.deadline_at], ["stop reason", data.publication.reason || "None reported"],
    ];
  }

  function eventEntries(event, snapshot) {
    const handling = core.handlingFor(snapshot, event);
    return [
      ["Data TLP", handling.tlp], ["Data PAP", handling.pap],
      ["Event ID", event.id], ["Kind / sequence", `${event.kind} / ${event.sequence}`],
      ["Summary", event.summary], ["Original source time", event.at],
      ["Accepted at (UTC)", event.accepted_at], ["Model turn (not seconds)", event.turn],
      ["Evidence references (not verified)", event.evidence.join("\n") || "None"],
      ["Reply to", event.reply_to || "None"], ["Corrects", event.corrects || "None"],
      ["Authorship", "Operator-authored record; not authenticated agent output"],
      ["Prompt delivery", "not-dispatched; no commands or controls executed"],
    ];
  }

  const api = { FILE_NAME, validate, freshness, verifyNext, options, sessionEntries, eventEntries };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexPaperwork = api;
})(globalThis);
