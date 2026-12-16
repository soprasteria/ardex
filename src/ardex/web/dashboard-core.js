// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";

  const FILE_NAME = "ardex-dashboard.json";
  const MAX_BYTES = 2 * 1024 * 1024;
  const MAX_ITEMS = 1000;
  const EXPORT_MAX_AGE_MS = 60000;
  const TLP_LABELS = Object.freeze(["TLP:CLEAR", "TLP:GREEN", "TLP:AMBER", "TLP:AMBER+STRICT", "TLP:RED"]);
  const PAP_LABELS = Object.freeze(["PAP:CLEAR", "PAP:WHITE", "PAP:GREEN", "PAP:AMBER", "PAP:RED"]);
  const isPaperwork = (snapshot) => ["ardex.paperwork/1", "ardex.paperwork/2"].includes(snapshot?.schema_version);
  const CONTEXT_KEYS = [
    "campaign_id", "time_policy_ref", "customer_id", "case_id", "mode",
    "scope_ref", "interaction_policy_ref", "handling_policy_ref",
    "coordination_context_ref", "producer_instance_id", "coordination_mode",
    "reference_timezone",
  ];

  function requireValue(condition, code = "invalid-snapshot") {
    if (!condition) throw new Error(code);
  }

  function shape(value, keys) {
    requireValue(value !== null && typeof value === "object" && !Array.isArray(value));
    requireValue(Object.keys(value).length === keys.length);
    requireValue(keys.every((key) => Object.hasOwn(value, key)));
  }

  function text(value, max = 2000) {
    requireValue(typeof value === "string" && value.length > 0 && value.length <= max);
  }

  function identifier(value) {
    requireValue(typeof value === "string" && /^synthetic-[a-z0-9:-]{1,100}$/.test(value));
  }

  function digest(value) {
    requireValue(typeof value === "string" && /^[a-f0-9]{64}$/.test(value));
  }

  function array(value, check, minimum = 0) {
    requireValue(Array.isArray(value) && value.length >= minimum && value.length <= MAX_ITEMS);
    value.forEach((item) => check(item));
  }

  function utc(value) {
    requireValue(typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(value));
    const instant = Date.parse(value);
    requireValue(Number.isFinite(instant));
    requireValue(new Date(instant).toISOString().slice(0, 19) === value.slice(0, 19));
    return instant;
  }

  function contextKey(context) {
    return JSON.stringify(CONTEXT_KEYS.map((key) => context[key]));
  }

  function validateHandling(value) {
    requireValue(value !== undefined && value !== null, "data-markings-required");
    shape(value, ["tlp", "pap"]);
    requireValue(TLP_LABELS.includes(value.tlp) && PAP_LABELS.includes(value.pap),
      "unsupported-data-marking");
    return value;
  }

  function labelSummary(markings) {
    requireValue(markings.length > 0, "data-markings-required");
    markings.forEach(validateHandling);
    const result = {};
    for (const [protocol, labels, ranks] of [
      ["tlp", TLP_LABELS, [0, 1, 2, 3, 4]], ["pap", PAP_LABELS, [0, 0, 1, 2, 3]],
    ]) {
      const received = [...new Set(markings.map((value) => value[protocol]))];
      received.sort((a, b) => ranks[labels.indexOf(b)] - ranks[labels.indexOf(a)] || a.localeCompare(b));
      result[protocol] = received[0];
    }
    return result;
  }

  function validateHandlingSummary(summary, markings) {
    const expected = labelSummary(markings);
    requireValue(summary.tlp === expected.tlp && summary.pap === expected.pap,
      "inconsistent-handling-summary");
  }

  function handlingFor(snapshot, item) {
    if (Object.hasOwn(item, "handling")) return validateHandling(item.handling);
    if (["ardex.dashboard/1", "ardex.dashboard/2", "ardex.paperwork/1"].includes(snapshot.schema_version)) {
      return validateHandling(snapshot.handling);
    }
    const record = snapshot.records?.find((value) => value.record_id === item.record_id);
    return validateHandling(record?.handling);
  }

  function validateFilters(filters) {
    shape(filters, ["tlp", "pap"]);
    requireValue((filters.tlp === "" || TLP_LABELS.includes(filters.tlp)) &&
      (filters.pap === "" || PAP_LABELS.includes(filters.pap)), "invalid-handling-filter");
    return { ...filters };
  }

  function matchesHandling(handling, filters = {}) {
    return (!filters.tlp || handling.tlp === filters.tlp) && (!filters.pap || handling.pap === filters.pap);
  }

  function dataView(snapshot, filters = {}) {
    const records = (snapshot.records || []).map((record) => ({
      ...record, handling: handlingFor(snapshot, record),
    }));
    const byId = new Map(records.map((record) => [record.record_id, record]));
    const events = snapshot.events.map((event) => ({
      ...event, handling: isPaperwork(snapshot) ? handlingFor(snapshot, event) :
        validateHandling(byId.get(event.record_id)?.handling),
    }));
    return {
      records: records.filter((record) => matchesHandling(record.handling, filters)),
      events: events.filter((event) => matchesHandling(event.handling, filters)),
    };
  }

  function handlingText(markings) {
    if (!markings.length) return "No data markings";
    markings.forEach(validateHandling);
    return ["tlp", "pap"].map((key) =>
      [...new Set(markings.map((value) => value[key]))].sort().join(", ")).join(" / ");
  }

  function verifyRecordMarkings(next, previous) {
    const before = new Map(previous.records.map((record) =>
      [record.record_id, handlingFor(previous, record)]));
    next.records.forEach((record) => {
      const original = before.get(record.record_id);
      const current = handlingFor(next, record);
      requireValue(!original || (original.tlp === current.tlp && original.pap === current.pap),
        "conflicting-generation");
    });
  }

  function validateSnapshot(value) {
    shape(value, [
      "schema_version", "environment_kind", "classification", "audience",
      "authority_verified", "producer", "context", "handling", "generated_at",
      "source_valid_until", "watermark", "records", "events",
    ]);
    requireValue(["ardex.dashboard/1", "ardex.dashboard/2", "ardex.dashboard/3"].includes(value.schema_version));
    const marked = value.schema_version === "ardex.dashboard/3";
    requireValue(value.environment_kind === "synthetic" && value.classification === "public" &&
      value.audience === "public-synthetic" && value.authority_verified === false &&
      value.producer === "synthetic-offline-core", "unsupported-handling-profile");
    shape(value.context, CONTEXT_KEYS);
    CONTEXT_KEYS.filter((key) => !["mode", "coordination_mode", "reference_timezone"].includes(key))
      .forEach((key) => identifier(value.context[key]));
    requireValue(value.context.mode === "learning" && value.context.coordination_mode === "standalone" &&
      value.context.reference_timezone === "UTC", "unsupported-context");
    validateHandling(value.handling);
    requireValue(marked || value.handling.tlp === "TLP:CLEAR" && value.handling.pap === "PAP:CLEAR",
      "unsupported-handling-profile");
    utc(value.generated_at);
    const expiry = utc(value.source_valid_until);
    digest(value.watermark);
    const records = new Map();
    const revisions = new Set();
    const latest = new Map();
    array(value.records, (record) => {
      shape(record, [
        "record_id", "object_id", "revision", "record_type", "producer", "created_at",
        "valid_until", "digest", "source_refs", "evidence_refs", "derived_from", "restrictions",
        ...(marked ? ["handling"] : []),
      ]);
      if (marked) validateHandling(record.handling);
      identifier(record.record_id);
      identifier(record.object_id);
      requireValue(Number.isSafeInteger(record.revision) && record.revision >= 1);
      requireValue(["finding", "evidence-manifest"].includes(record.record_type));
      requireValue(record.producer === (record.record_type === "finding" ?
        "synthetic-investigation" : "synthetic-evidence-service"));
      requireValue(utc(record.valid_until) > utc(record.created_at));
      digest(record.digest);
      array(record.source_refs, identifier, 1);
      array(record.evidence_refs, identifier);
      array(record.derived_from, identifier);
      array(record.restrictions, text);
      requireValue(!records.has(record.record_id) && !revisions.has(`${record.object_id}/${record.revision}`));
      records.set(record.record_id, record);
      revisions.add(`${record.object_id}/${record.revision}`);
      const previous = latest.get(record.object_id);
      requireValue(!previous || previous.record_type === record.record_type);
      if (!previous || previous.revision < record.revision) latest.set(record.object_id, record);
    }, 1);
    requireValue(expiry === Math.min(...value.records.map((record) => utc(record.valid_until))));
    if (marked) validateHandlingSummary(value.handling, value.records.map((record) => record.handling));
    value.records.forEach((record) => {
      requireValue(record.derived_from.every((ref) => records.has(ref)), "missing-evidence");
      requireValue(record.evidence_refs.every((ref) =>
        records.get(ref)?.record_type === "evidence-manifest"), "missing-evidence");
    });
    const claims = new Set();
    array(value.events, (event) => {
      shape(event, [
        "claim_id", "record_id", "statement", "status", "outcome", "confidence",
        "confidence_basis", "alternatives", "coverage_limits", "supporting_refs",
        "contradicting_refs", "time",
        ...(value.schema_version !== "ardex.dashboard/1" ? ["access"] : []),
      ]);
      if (value.schema_version !== "ardex.dashboard/1" && event.access !== null) {
        shape(event.access, ["principal_id", "resource_id"]);
        identifier(event.access.principal_id);
        identifier(event.access.resource_id);
      }
      identifier(event.claim_id);
      identifier(event.record_id);
      const record = records.get(event.record_id);
      requireValue(record?.record_type === "finding" &&
        latest.get(record.object_id).record_id === event.record_id, "invalid-claim-reference");
      const claimKey = `${event.record_id}/${event.claim_id}`;
      requireValue(!claims.has(claimKey));
      claims.add(claimKey);
      text(event.statement);
      requireValue(event.status === "reported" && event.confidence === "unknown");
      requireValue(["accepted", "denied", "unknown"].includes(event.outcome));
      text(event.confidence_basis);
      text(event.coverage_limits);
      array(event.alternatives, text, 1);
      array(event.supporting_refs, identifier, 1);
      array(event.contradicting_refs, identifier);
      requireValue([...event.supporting_refs, ...event.contradicting_refs].every(
        (ref) => record.evidence_refs.includes(ref)), "missing-evidence");
      shape(event.time, ["original", "source_zone", "status", "reason", "utc"]);
      if (event.time.original !== null) {
        requireValue(typeof event.time.original === "string" && event.time.original.length <= 2000);
      }
      if (event.time.source_zone !== null) text(event.time.source_zone, 10);
      text(event.time.reason);
      requireValue(["resolved", "missing", "ambiguous", "invalid", "partial", "unsupported"]
        .includes(event.time.status));
      if (event.time.status === "resolved") {
        utc(event.time.utc);
        requireValue(event.time.original !== null && event.time.source_zone !== null);
      } else {
        requireValue(event.time.utc === null);
      }
      requireValue((event.time.status === "missing") === (event.time.original === null));
    });
    return value;
  }

  async function readSnapshot(file, filename = FILE_NAME, validator = validateSnapshot) {
    requireValue(file.name === filename, "unexpected-filename");
    requireValue(Number.isSafeInteger(file.size) && file.size > 0 && file.size <= MAX_BYTES,
      "snapshot-size-limit");
    const buffer = await file.arrayBuffer();
    requireValue(buffer.byteLength === file.size && buffer.byteLength <= MAX_BYTES, "snapshot-size-limit");
    let value;
    try {
      value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer));
    } catch {
      throw new Error("invalid-json");
    }
    return validator(value);
  }

  function intervalValue(value) {
    const number = Number(value);
    requireValue(String(value).trim() !== "" && Number.isInteger(number) &&
      number >= 1 && number <= 300, "invalid-poll-interval");
    return number;
  }

  function freshness(snapshot, now) {
    if (utc(snapshot.generated_at) > now + 5000) return "clock-mismatch";
    if (utc(snapshot.source_valid_until) <= now) return "source-expired";
    if (now - utc(snapshot.generated_at) >= EXPORT_MAX_AGE_MS) return "export-stale";
    return "within-synthetic-window";
  }

  function formatOptions(options) {
    return {
      readSnapshot: options.readSnapshot || readSnapshot,
      contextKey: options.contextKey || contextKey,
      verifyNext: options.verifyNext || verifyRecordMarkings,
      filename: options.filename || FILE_NAME,
    };
  }

  class Reader {
    constructor(onChange, options = {}) {
      this.onChange = onChange;
      this.now = options.now || Date.now;
      this.schedule = options.schedule || ((callback, delay) => setTimeout(callback, delay));
      this.unschedule = options.unschedule || ((timer) => clearTimeout(timer));
      Object.assign(this, formatOptions(options));
      this.interval = 5;
      this.visible = true;
      this.busy = false;
      this.epoch = 0;
      this.timer = null;
      this.source = null;
      this.snapshot = null;
      this.pinnedContext = null;
      this.previousGeneration = null;
      this.lastRead = null;
      this.error = null;
      this.paused = false;
      this.mode = null;
    }

    notify() {
      this.onChange(this);
    }

    cancelTimer() {
      if (this.timer !== null) this.unschedule(this.timer);
      this.timer = null;
    }

    clear() {
      this.epoch += 1;
      this.cancelTimer();
      this.source = null;
      this.snapshot = null;
      this.pinnedContext = null;
      this.previousGeneration = null;
      this.lastRead = null;
      this.error = null;
      this.paused = false;
      this.mode = null;
      this.notify();
    }

    setFormat(options = {}) {
      this.clear();
      Object.assign(this, formatOptions(options));
      this.notify();
    }

    fail(code) {
      this.snapshot = null;
      this.error = code;
      this.notify();
    }

    async useFolder(handle) {
      this.clear();
      if (handle.kind !== "directory" || /(^|[\\/])(artex|supervisor)[ .]*($|[\\/])/i.test(handle.name)) {
        this.fail("folder-denied");
        return;
      }
      this.mode = "folder";
      this.source = async () => {
        requireValue(await handle.queryPermission({ mode: "read" }) === "granted",
          "folder-permission-denied");
        const entry = await handle.getFileHandle(this.filename, { create: false });
        return entry.getFile();
      };
      await this.refresh();
    }

    async useFile(file) {
      this.clear();
      this.mode = "manual";
      this.source = async () => file;
      await this.refresh();
    }

    async usePublication(source) {
      this.clear();
      this.mode = "published";
      this.source = source;
      await this.refresh();
    }

    get automatic() {
      return this.mode === "folder" || this.mode === "published";
    }

    setInterval(value) {
      this.interval = intervalValue(value);
      this.queue();
      this.notify();
    }

    setPaused(paused) {
      this.paused = paused;
      this.epoch += 1;
      this.cancelTimer();
      this.notify();
      if (!paused) return this.refresh();
      return Promise.resolve();
    }

    setVisible(visible) {
      this.visible = visible;
      this.epoch += 1;
      this.cancelTimer();
      this.notify();
      if (visible) return this.refresh();
      return Promise.resolve();
    }

    queue() {
      this.cancelTimer();
      if (this.source && this.automatic && !this.paused && this.visible) {
        this.timer = this.schedule(() => this.refresh(), this.interval * 1000);
      }
    }

    async refresh() {
      if (this.busy || !this.source || this.paused || !this.visible) return;
      this.cancelTimer();
      this.busy = true;
      const epoch = this.epoch;
      let timedOut = false;
      const deadline = this.schedule(() => {
        if (epoch === this.epoch) {
          timedOut = true;
          this.fail("read-timeout");
        }
      }, 10000);
      try {
        const snapshot = await this.readSnapshot(await this.source());
        if (epoch !== this.epoch || timedOut) return;
        const key = this.contextKey(snapshot.context, snapshot);
        requireValue(this.pinnedContext === null || this.pinnedContext === key, "context-changed");
        let unchanged = false;
        if (this.previousGeneration) {
          const previous = this.previousGeneration;
          this.verifyNext(snapshot, previous);
          requireValue(utc(snapshot.generated_at) >= utc(previous.generated_at), "older-generation");
          unchanged = JSON.stringify(snapshot) === JSON.stringify(previous);
          requireValue(snapshot.generated_at !== previous.generated_at ||
            unchanged, "conflicting-generation");
        }
        this.pinnedContext = key;
        if (!unchanged) this.previousGeneration = snapshot;
        this.snapshot = this.previousGeneration;
        this.lastRead = this.now();
        this.error = null;
      } catch (error) {
        if (epoch === this.epoch) {
          const known = new Set([
            "invalid-snapshot", "unsupported-handling-profile", "unsupported-context",
            "missing-evidence", "invalid-claim-reference", "unexpected-filename",
            "snapshot-size-limit", "invalid-json", "folder-permission-denied",
            "context-changed", "older-generation", "conflicting-generation",
            "publication-unavailable",
            "data-markings-required", "unsupported-data-marking", "inconsistent-handling-summary",
          ]);
          this.fail(known.has(error.message) ? error.message : "snapshot-unreadable");
        }
      } finally {
        this.unschedule(deadline);
        this.busy = false;
        if (epoch === this.epoch) {
          this.notify();
          this.queue();
        } else if (this.source && !this.paused && this.visible) {
          await this.refresh();
        }
      }
    }
  }

  const api = { FILE_NAME, MAX_BYTES, EXPORT_MAX_AGE_MS, validateSnapshot, readSnapshot,
    intervalValue, freshness, contextKey, Reader, requireValue, shape, text, utc,
    TLP_LABELS, PAP_LABELS, isPaperwork, validateHandling, labelSummary, validateHandlingSummary,
    handlingFor, validateFilters, matchesHandling, dataView, handlingText };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexDashboard = api;
})(globalThis);
