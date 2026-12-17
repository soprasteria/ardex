// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // Pure model for ardex-mission.json (ardex.mission/1). No DOM access: the same code runs in
  // the browser and in node tests. Rules follow docs/live-situation-tracking.md and docs/dashboard.md.
  const FILE_NAME = "ardex-mission.json";
  const SCHEMA_VERSION = "ardex.mission/1";
  const MAX_ITEMS = 2000;
  const U = typeof module !== "undefined" && module.exports ? require("./ardex-ui-core.js") : root.ArdexUI;
  const TLP_LABELS = U.TLP_LABELS;
  const PAP_LABELS = U.PAP_LABELS;
  const ROLES = U.ROLES; // canonical order, shared with the console
  const CONTEXT_KEYS = ["namespace_id", "threat_actor_key", "campaign_key", "attack_key", "campaign_id", "mode"];
  const RECORD_KINDS = new Set(["activity", "qualification", "evidence-review", "dna", "lifecycle", "alert",
    "correlation", "hunt", "hunt-result", "antigen-design", "transition", "defense-test", "curation",
    "victim-infrastructure", "victim-platform", "business-activity", "legitimate-activity-baseline"]);
  const STIX_ID = /^([a-z0-9][a-z0-9-]*[a-z0-9])--[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const SHA256 = /^[0-9a-f]{64}$/;
  const COMMON_TYPES = new Set(["marking-definition", "extension-definition", "language-content"]);
  const SCO_TYPES = new Set(["artifact", "autonomous-system", "directory", "domain-name", "email-addr",
    "email-message", "file", "ipv4-addr", "ipv6-addr", "mac-addr", "mutex", "network-traffic", "process",
    "software", "url", "user-account", "windows-registry-key", "x509-certificate"]);
  const ADDRESS_TYPES = new Set(["ipv4-addr", "ipv6-addr", "domain-name", "url", "mac-addr", "email-addr"]);
  const CONTAINER_TYPES = new Set(["grouping", "note", "opinion", "report", "incident"]);
  const EVIDENCE_SOURCES = new Set(["observed-data", "sighting", "event", "indicator", "impact"]);
  const EVIDENCE_TYPES = new Set(["observed-data", "sighting", "indicator", "attack-pattern", "event", "impact",
    "infrastructure", "malware", "tool", "vulnerability", ...SCO_TYPES]);
  const NOT_DRAWN_REFS = new Set(["created_by_ref", "object_marking_refs"]);
  const VERDICTS = new Set(["legitimate", "suspicious", "compromised"]);

  // Sopra Steria palette only (docs/visual-style.md). Types share colours; shape, legend and label carry the type.
  const BRAND = Object.freeze({ purple: "#4D1D82", magenta: "#8B1D82", red: "#CF022B", orange: "#EF7D00",
    ink: "#2A1449", greyText: "#595959", greyMuted: "#7F7F7F", soft1: "#C9B4DE" });
  const TYPE_COLORS = Object.freeze({
    incident: BRAND.red, campaign: BRAND.magenta, note: BRAND.greyText, "attack-pattern": BRAND.orange,
    "observed-data": BRAND.purple, "ipv4-addr": BRAND.ink, "ipv6-addr": BRAND.ink, "domain-name": BRAND.magenta,
    tool: BRAND.orange, "threat-actor": BRAND.red, "intrusion-set": BRAND.red, identity: BRAND.greyText,
    indicator: BRAND.orange, sighting: BRAND.purple, event: BRAND.purple, impact: BRAND.red, task: BRAND.greyText,
    infrastructure: BRAND.ink, "course-of-action": BRAND.purple, grouping: BRAND.greyMuted, "user-account": BRAND.magenta,
    "network-traffic": BRAND.ink, malware: BRAND.red, report: BRAND.greyText, url: BRAND.magenta, "email-addr": BRAND.magenta,
  });
  const DEFAULT_TYPE_COLOR = BRAND.greyText;
  const RECT_TYPES = new Set(["incident", "campaign", "grouping", "report", "infrastructure"]);

  const IMPACT_WEIGHTS = Object.freeze({
    AV: { NS: null, NI: 0, NIS: 5, FNC: 15, FC: 30, SDNC: 50, LDNC: 65, SDC: 75, LDC: 90, CNR: 100, "-": null },
    TR: { AL: 100, PA: 50, VA: 0, UA: null, "-": null },
    IN: { PDR: 25, PMD: 25, PDS: 50, PMS: 50, FDS: 100, FMS: 100, N: 0, U: null, "-": null },
    CF: { CL: 75, CT: 50, EL: 100, N: 0, SL: 25, U: null, "-": null },
  });
  // Impact steps from the palette, low to high. A score takes the next step up, so impact is never understated.
  const IMPACT_STOPS = Object.freeze([[0, BRAND.soft1], [25, BRAND.purple], [50, BRAND.magenta], [75, BRAND.orange], [100, BRAND.red]]);
  const IMPACT_UNKNOWN = BRAND.greyMuted;

  function fail(code = "invalid-snapshot") {
    throw new Error(code);
  }
  function requireValue(condition, code = "invalid-snapshot") {
    if (!condition) fail(code);
  }
  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function keys(value, expected) {
    requireValue(isObject(value));
    const actual = Object.keys(value).sort();
    requireValue(actual.length === expected.length && [...expected].sort().every((key, i) => key === actual[i]));
  }
  function str(value, max = 4096) {
    requireValue(typeof value === "string" && value.length > 0 && value.length <= max);
    return value;
  }

  // ------------------------------------------------------------------ time (UTC, ms resolution)
  const RFC3339 = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/;
  function parseTime(value) {
    if (typeof value !== "string") return { ms: null, issue: "missing" };
    const match = RFC3339.exec(value);
    if (!match) return { ms: null, issue: "unsupported-syntax" };
    const [, y, mo, d, h, mi, s, fraction = "", zone] = match;
    if (fraction.length > 3 && /[1-9]/.test(fraction.slice(3))) return { ms: null, issue: "sub-millisecond" };
    const millis = Number((fraction + "000").slice(0, 3));
    const base = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s, millis);
    const check = new Date(base);
    if (check.getUTCFullYear() !== +y || check.getUTCMonth() !== +mo - 1 || check.getUTCDate() !== +d ||
      check.getUTCHours() !== +h || check.getUTCMinutes() !== +mi || check.getUTCSeconds() !== +s) {
      return { ms: null, issue: "invalid-date" };
    }
    let offset = 0;
    if (zone !== "Z") {
      const sign = zone[0] === "-" ? -1 : 1;
      const [oh, om] = zone.slice(1).split(":").map(Number);
      if (oh > 23 || om > 59) return { ms: null, issue: "invalid-offset" };
      offset = sign * (oh * 60 + om) * 60000;
    }
    return { ms: base - offset, issue: null, zone };
  }
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
    "October", "November", "December"];
  function pad(value, size = 2) {
    return String(value).padStart(size, "0");
  }
  function formatClock(ms) {
    const d = new Date(ms);
    return {
      time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`,
      day: String(d.getUTCDate()), weekday: WEEKDAYS[d.getUTCDay()], month: MONTHS[d.getUTCMonth()],
      year: String(d.getUTCFullYear()),
    };
  }
  function formatUtc(ms) {
    if (ms === null || ms === undefined) return "undated";
    const d = new Date(ms);
    const millis = d.getUTCMilliseconds() ? `.${pad(d.getUTCMilliseconds(), 3)}` : "";
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
      `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${millis} UTC`;
  }

  // ------------------------------------------------------------------ validation
  function handling(value) {
    keys(value, ["tlp", "pap"]);
    requireValue(value.tlp !== null && value.pap !== null, "data-markings-required");
    requireValue(TLP_LABELS.includes(value.tlp) && PAP_LABELS.includes(value.pap), "unsupported-data-marking");
    return value;
  }
  function relativePath(value) {
    str(value, 400);
    requireValue(value.startsWith("agents/") && !value.split("/").some((part) => part === ".." || part === "."));
    return value;
  }
  function validate(value) {
    keys(value, ["schema_version", "environment_kind", "authority_verified", "producer", "generated_at",
      "context", "handling", "source", "stix", "records", "documents", "integrity"]);
    requireValue(value.schema_version === SCHEMA_VERSION);
    requireValue(value.environment_kind === "synthetic" && value.authority_verified === false, "unsupported-context");
    str(value.producer, 200);
    requireValue(parseTime(value.generated_at).ms !== null && value.generated_at.endsWith("Z"));
    keys(value.context, CONTEXT_KEYS);
    CONTEXT_KEYS.forEach((key) => str(value.context[key], 200));
    requireValue(["learning", "training"].includes(value.context.mode), "unsupported-context");
    handling(value.handling);
    keys(value.source, ["file_count", "unprojected_file_count", "tree_sha256", "files"]);
    requireValue(Number.isSafeInteger(value.source.file_count) && value.source.file_count >= 0);
    requireValue(Number.isSafeInteger(value.source.unprojected_file_count) && value.source.unprojected_file_count >= 0);
    requireValue(SHA256.test(value.source.tree_sha256));
    requireValue(Array.isArray(value.source.files) && value.source.files.length === value.source.file_count);
    value.source.files.forEach((file) => {
      keys(file, ["path", "sha256", "bytes"]);
      relativePath(file.path);
      requireValue(SHA256.test(file.sha256) && Number.isSafeInteger(file.bytes) && file.bytes >= 0);
    });
    requireValue(Array.isArray(value.stix) && value.stix.length <= MAX_ITEMS);
    const ids = new Set();
    value.stix.forEach((item) => {
      keys(item, ["object", "curated", "common", "path", "sha256", "handling", "instance_id", "role", "contribution_id"]);
      requireValue(isObject(item.object));
      const match = typeof item.object.id === "string" && STIX_ID.exec(item.object.id);
      requireValue(match && match[1] === item.object.type && item.object.spec_version === "2.1");
      requireValue(typeof item.curated === "boolean" && typeof item.common === "boolean");
      requireValue(!item.common || (item.curated && COMMON_TYPES.has(item.object.type)));
      relativePath(item.path);
      requireValue(SHA256.test(item.sha256));
      handling(item.handling);
      requireValue(ROLES.includes(item.role));
      requireValue(item.instance_id === null || typeof item.instance_id === "string");
      requireValue(item.curated ? item.contribution_id === null : typeof item.contribution_id === "string");
      // A curated object wins over contributions that repeat its id.
      if (item.curated) {
        requireValue(!ids.has(item.object.id), "invalid-snapshot");
        ids.add(item.object.id);
      }
    });
    requireValue(Array.isArray(value.records) && value.records.length <= MAX_ITEMS * 4);
    value.records.forEach((item) => {
      keys(item, ["kind", "role", "path", "sha256", "handling", "instance_id", "record"]);
      requireValue(RECORD_KINDS.has(item.kind) && ROLES.includes(item.role) && isObject(item.record));
      relativePath(item.path);
      requireValue(SHA256.test(item.sha256));
      handling(item.handling);
    });
    requireValue(Array.isArray(value.documents) && value.documents.length <= MAX_ITEMS);
    value.documents.forEach((item) => {
      keys(item, ["path", "role", "sha256", "truncated", "text"]);
      relativePath(item.path);
      requireValue(ROLES.includes(item.role) && SHA256.test(item.sha256) && typeof item.truncated === "boolean");
      requireValue(typeof item.text === "string");
    });
    keys(value.integrity, ["dangling_refs"]);
    requireValue(Array.isArray(value.integrity.dangling_refs));
    return value;
  }
  function contextKey(context) {
    return CONTEXT_KEYS.map((key) => context[key]).join("|");
  }
  // The Reader pins the context; a later generation must not loosen a marking already shown.
  function verifyNext(next, previous) {
    const before = new Map(previous.stix.map((item) => [item.object.id, item.handling]));
    next.stix.forEach((item) => {
      const old = before.get(item.object.id);
      if (!old) return;
      requireValue(TLP_LABELS.indexOf(item.handling.tlp) >= TLP_LABELS.indexOf(old.tlp) &&
        PAP_LABELS.indexOf(item.handling.pap) >= PAP_LABELS.indexOf(old.pap), "unsupported-data-marking");
    });
  }

  // ------------------------------------------------------------------ impact (local ordinal model)
  const VECTOR = /^SSG-STIX-IMPACT\/2\.1\/AV:([A-Z-]+)\/TR:([A-Z-]+)\/IN:([A-Z-]+)\/CF:([A-Z-]+)$/;
  function parseImpact(vector) {
    if (typeof vector !== "string") return null;
    const match = VECTOR.exec(vector);
    if (!match) return null;
    const dims = { AV: match[1], TR: match[2], IN: match[3], CF: match[4] };
    const weights = {};
    for (const [dim, code] of Object.entries(dims)) {
      if (!(code in IMPACT_WEIGHTS[dim])) return null;
      weights[dim] = IMPACT_WEIGHTS[dim][code];
    }
    const scored = Object.values(weights).filter((weight) => weight !== null);
    return { vector, dims, weights, score: scored.length ? Math.max(...scored) : null };
  }
  function impactColor(score) {
    if (score === null || score === undefined || !Number.isFinite(score)) return IMPACT_UNKNOWN;
    const clamped = Math.max(0, Math.min(100, score));
    return (IMPACT_STOPS.find(([limit]) => clamped <= limit) || IMPACT_STOPS[IMPACT_STOPS.length - 1])[1];
  }
  // Past support fades with transparency of the same palette colour instead of inventing a darker one.
  function dim(color, opacity = 0.5) {
    const value = String(color).replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(value)) return color;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }
  function typeColor(type) {
    return TYPE_COLORS[type] || DEFAULT_TYPE_COLOR;
  }

  // ------------------------------------------------------------------ weights
  function ratio(n, population) {
    if (!(population > 0)) return 0;
    return Math.log(1 + Math.max(0, n)) / Math.log(1 + population);
  }
  function geometry(n, population) {
    const r = ratio(n, population);
    return { r, radius: 9 + 29 * r, box: 100 + 120 * r, edge: 1 + 9 * r, card: 220 + 120 * r };
  }

  // ------------------------------------------------------------------ labels
  function shortLabel(object, objects) {
    const value = (id) => {
      const target = objects.get(id);
      return target ? shortLabel(target.object, objects) : id;
    };
    switch (object.type) {
      case "observed-data": {
        const parts = (object.object_refs || []).map((ref) => objects.get(ref)?.object)
          .filter((ref) => ref && ref.type !== "network-traffic").map((ref) => shortLabel(ref, objects));
        return `Observed: ${parts.slice(0, 3).join(", ") || "objects"}`;
      }
      case "sighting":
        return `Sighting of ${value(object.sighting_of_ref)}`;
      case "network-traffic":
        return `${object.src_ref ? value(object.src_ref) : "?"} → ${object.dst_ref ? value(object.dst_ref) : "?"}` +
          (object.dst_port ? `:${object.dst_port}` : "");
      case "user-account":
        return object.account_login || object.display_name || object.user_id || "user account";
      case "note":
        return object.abstract || "note";
      case "impact":
        return `Impact: ${object.impact_category || "unspecified"}`;
      case "relationship":
        return object.relationship_type;
      case "marking-definition":
        return object.name || object.definition_type || "marking";
      default: {
        const attack = (object.external_references || []).find((ref) => ref.source_name === "mitre-attack");
        const name = object.name || object.value || object.id;
        return attack?.external_id ? `${attack.external_id} ${name}` : name;
      }
    }
  }
  function externalIds(object, source) {
    return (object.external_references || []).filter((ref) => ref.source_name === source && ref.external_id)
      .map((ref) => ref.external_id);
  }

  // ------------------------------------------------------------------ embedded references
  function embeddedRefs(object) {
    const found = [];
    const walk = (value, key, path) => {
      if (Array.isArray(value)) value.forEach((item) => walk(item, key, path));
      else if (isObject(value)) Object.entries(value).forEach(([name, item]) => walk(item, name, path ? `${path}.${name}` : name));
      else if (typeof value === "string" && (key.endsWith("_ref") || key.endsWith("_refs")) && STIX_ID.test(value)) {
        found.push({ property: path, ref: value });
      }
    };
    for (const [name, item] of Object.entries(object)) {
      if (NOT_DRAWN_REFS.has(name) || name === "granular_markings") continue;
      if (object.type === "relationship" && (name === "source_ref" || name === "target_ref")) continue;
      walk(item, name, name);
    }
    return found;
  }

  // ------------------------------------------------------------------ model
  function own(object) {
    switch (object.type) {
      case "observed-data":
        return { kind: "measured", last: object.last_observed, first: object.first_observed,
          n: Number.isSafeInteger(object.number_observed) ? object.number_observed : null };
      case "sighting":
        if ((object.observed_data_refs || []).length) return null;
        return { kind: Number.isSafeInteger(object.count) ? "measured" : "unquantified",
          last: object.last_seen || object.first_seen, first: object.first_seen,
          n: Number.isSafeInteger(object.count) ? object.count : null };
      case "event":
        if ((object.sighting_refs || []).length) return null;
        return { kind: "unquantified", last: object.end_time || object.start_time, first: object.start_time, n: null };
      case "impact":
      case "task":
        return { kind: "unquantified", last: object.end_time || object.start_time, first: object.start_time, n: null };
      case "campaign":
      case "threat-actor":
      case "intrusion-set":
      case "infrastructure":
      case "malware":
      case "tool":
        if (!object.last_seen && !object.first_seen) return null;
        return { kind: "boundary", last: object.last_seen || object.first_seen, first: object.first_seen, n: null };
      default:
        return null;
    }
  }

  function build(snapshot) {
    const objects = new Map();
    const nodes = new Map();
    const edges = [];
    const groups = new Map();
    const issues = [];
    snapshot.stix.forEach((item) => {
      const existing = objects.get(item.object.id);
      if (existing && existing.curated) return;
      objects.set(item.object.id, item);
    });
    for (const item of objects.values()) {
      const object = item.object;
      if (item.common || object.type === "relationship") continue;
      nodes.set(object.id, {
        id: object.id, type: object.type, item, object, curated: item.curated, sco: SCO_TYPES.has(object.type),
        label: shortLabel(object, objects), support: new Set(), qualifications: [], verdict: null, victim: false,
      });
      const timing = own(object);
      if (!timing) continue;
      const last = parseTime(timing.last);
      const first = timing.first ? parseTime(timing.first) : { ms: null };
      if (last.ms === null) {
        issues.push({ id: object.id, property: timing.last ? "time" : "missing", original: timing.last ?? null,
          issue: last.issue });
        continue;
      }
      const group = { id: `g:${object.id}`, objectId: object.id, type: object.type, kind: timing.kind,
        time: last.ms, original: timing.last, first: first.ms, firstOriginal: timing.first || null,
        n: timing.n, curated: item.curated, impact: null, impactSource: null };
      groups.set(group.id, group);
      nodes.get(object.id).support.add(group.id);
    }
    const add = (target, ids) => ids.forEach((id) => target.support.add(id));
    const support = (id) => nodes.get(id)?.support || new Set();
    // Sightings that reference observed-data reuse those groups (no double counting).
    for (const node of nodes.values()) {
      if (node.type === "sighting") (node.object.observed_data_refs || []).forEach((ref) => add(node, support(ref)));
    }
    // SCOs inherit from observed-data that contains them, then from SCOs that reference them.
    for (const node of nodes.values()) {
      if (node.type !== "observed-data") continue;
      (node.object.object_refs || []).forEach((ref) => nodes.has(ref) && add(nodes.get(ref), node.support));
    }
    for (let pass = 0; pass < 3; pass += 1) {
      for (const node of nodes.values()) {
        if (!node.sco) continue;
        embeddedRefs(node.object).forEach(({ ref }) => nodes.get(ref)?.sco && add(nodes.get(ref), node.support));
      }
    }
    for (const node of nodes.values()) {
      if (node.type === "indicator") {
        for (const other of nodes.values()) {
          if (other.type === "sighting" && other.object.sighting_of_ref === node.id) add(node, other.support);
        }
      }
    }
    for (const node of nodes.values()) {
      if (node.type === "event") (node.object.sighting_refs || []).forEach((ref) => add(node, support(ref)));
    }
    // Relationships: explicit edges (solid). Embedded references: dashed edges.
    for (const item of objects.values()) {
      const object = item.object;
      if (object.type !== "relationship") continue;
      edges.push({ id: object.id, kind: "relationship", source: object.source_ref, target: object.target_ref,
        label: object.relationship_type, item, curated: item.curated });
    }
    for (const node of nodes.values()) {
      for (const { property, ref } of embeddedRefs(node.object)) {
        if (!nodes.has(ref)) continue;
        edges.push({ id: `${node.id}|${property}|${ref}`, kind: "embedded", source: node.id, target: ref,
          label: property, item: null, curated: node.curated && nodes.get(ref).curated });
      }
    }
    const linked = (node) => edges.filter((edge) => edge.source === node.id || edge.target === node.id)
      .map((edge) => (edge.source === node.id ? edge.target : edge.source)).filter((id) => nodes.has(id));
    // Untimed SDOs: one hop from directly evidence-bearing neighbours.
    const before = new Map([...nodes.values()].map((node) => [node.id, new Set(node.support)]));
    for (const node of nodes.values()) {
      if (node.sco || before.get(node.id).size || CONTAINER_TYPES.has(node.type)) continue;
      linked(node).forEach((id) => {
        if (EVIDENCE_SOURCES.has(nodes.get(id).type)) add(node, before.get(id));
      });
    }
    // Containers and infrastructure without own timing take the support of their members.
    for (const node of nodes.values()) {
      if (node.support.size) continue;
      let members = [];
      if (CONTAINER_TYPES.has(node.type)) members = embeddedRefs(node.object).map(({ ref }) => ref);
      else if (node.type === "infrastructure") {
        members = edges.filter((edge) => edge.kind === "relationship" && edge.label === "consists-of" &&
          edge.source === node.id).map((edge) => edge.target);
      }
      members.forEach((id) => add(node, support(id)));
    }
    for (const edge of edges) {
      const a = support(edge.source);
      const b = support(edge.target);
      const both = [...a].filter((id) => b.has(id));
      edge.support = new Set(both.length ? both : [...a, ...b]);
    }
    // Qualifications: verdicts per subject (latest decision wins; all kept for the inspector).
    const qualifications = snapshot.records.filter((r) => r.kind === "qualification").map((r) => ({
      ...r, decided: parseTime(r.record.decided_at).ms, impact: parseImpact(r.record.impact?.local_vector) }));
    qualifications.sort((a, b) => (a.decided ?? 0) - (b.decided ?? 0) || (a.record.revision || 0) - (b.record.revision || 0));
    for (const q of qualifications) {
      for (const subject of q.record.subject_refs || []) {
        const node = nodes.get(subject);
        if (!node) continue;
        node.qualifications.push(q);
        if (VERDICTS.has(q.record.verdict)) node.verdict = q.record.verdict;
      }
    }
    // Impact on support groups: a qualification of the group's own object takes precedence; otherwise
    // the highest assessed impact of qualified subjects whose support contains the group.
    const direct = new Map();
    const inherited = new Map();
    for (const q of qualifications) {
      if (!q.impact) continue;
      for (const subject of q.record.subject_refs || []) {
        const ownGroup = groups.get(`g:${subject}`);
        if (ownGroup) direct.set(ownGroup.id, q);
        else {
          support(subject).forEach((gid) => {
            const prev = inherited.get(gid);
            if (!prev || (q.impact.score ?? -1) > (prev.impact.score ?? -1)) inherited.set(gid, q);
          });
        }
      }
    }
    for (const group of groups.values()) {
      const source = direct.get(group.id) || inherited.get(group.id) || null;
      group.impact = source ? source.impact : null;
      group.impactSource = source;
    }
    // Victim assets: members of infrastructure declared by the victim profile.
    const victimInfra = new Set(snapshot.records.filter((r) => r.kind === "victim-infrastructure")
      .map((r) => r.record.stix_infrastructure_ref).filter(Boolean));
    for (const edge of edges) {
      if (edge.kind === "relationship" && edge.label === "consists-of" && victimInfra.has(edge.source) && nodes.has(edge.target)) {
        nodes.get(edge.target).victim = true;
      }
    }
    victimInfra.forEach((id) => nodes.has(id) && (nodes.get(id).victim = true));
    const ticks = [...new Set([...groups.values()].map((g) => g.time))].sort((a, b) => a - b);
    const population = [...groups.values()].reduce((sum, g) => sum + (g.n || 0), 0);
    return { snapshot, objects, nodes, edges, groups, ticks, population, issues, qualifications, victimInfra };
  }

  // ------------------------------------------------------------------ state at a cutoff
  function measure(supportIds, model, cutoff, since) {
    let count = 0;
    let quantified = false;
    let visible = false;
    let current = false;
    let impact = null;
    let impactVector = null;
    const groups = [];
    for (const gid of supportIds) {
      const group = model.groups.get(gid);
      if (!group || group.time > cutoff) continue;
      visible = true;
      groups.push(group);
      if (group.n !== null) {
        count += group.n;
        quantified = true;
      }
      if (group.time > since) current = true;
      const score = group.impact?.score;
      if (score !== null && score !== undefined && (impact === null || score > impact)) {
        impact = score;
        impactVector = group.impact.vector;
      }
    }
    return { visible, count, quantified, current, impact, impactVector, groups };
  }

  function handlingAllowed(handlingValue, filters) {
    if (filters.tlp && TLP_LABELS.indexOf(handlingValue.tlp) > TLP_LABELS.indexOf(filters.tlp)) return false;
    if (filters.pap && PAP_LABELS.indexOf(handlingValue.pap) > PAP_LABELS.indexOf(filters.pap)) return false;
    return true;
  }

  function defaultFilters() {
    return { search: "", hiddenTypes: new Set(), evidenceOnly: false, uncurated: true, undated: false, tlp: "", pap: "" };
  }

  function state(model, cutoff, since, filters = defaultFilters()) {
    const search = filters.search.trim().toLowerCase();
    const nodes = new Map();
    for (const node of model.nodes.values()) {
      const m = measure(node.support, model, cutoff, since);
      const undated = node.support.size === 0;
      let shown = m.visible || (undated && filters.undated);
      if (!filters.uncurated && !node.curated) shown = false;
      if (filters.hiddenTypes.has(node.type)) shown = false;
      if (filters.evidenceOnly && !EVIDENCE_TYPES.has(node.type)) shown = false;
      if (!handlingAllowed(node.item.handling, filters)) shown = false;
      const quantifiedCount = m.quantified ? m.count : null;
      const weight = m.quantified ? m.count : 1;
      nodes.set(node.id, { ...m, undated, shown, current: m.current && !undated, count: quantifiedCount,
        label: m.quantified ? `n: ${m.count}` : (m.visible ? "n: 1*" : "undated"),
        geometry: geometry(weight, model.population),
        match: !search || node.label.toLowerCase().includes(search) || node.id.includes(search) });
    }
    if (search) {
      for (const [id, value] of nodes) if (!value.match) value.shown = false;
    }
    const edges = new Map();
    for (const edge of model.edges) {
      const a = nodes.get(edge.source);
      const b = nodes.get(edge.target);
      const m = measure(edge.support, model, cutoff, since);
      const undated = edge.support.size === 0;
      let shown = Boolean(a?.shown && b?.shown) && (m.visible || (undated && filters.undated));
      if (!filters.uncurated && !edge.curated) shown = false;
      if (edge.item && !handlingAllowed(edge.item.handling, filters)) shown = false;
      edges.set(edge.id, { ...m, undated, shown, current: m.current && !undated,
        count: m.quantified ? m.count : null,
        geometry: geometry(m.quantified ? m.count : 0, model.population) });
    }
    return { cutoff, since, nodes, edges };
  }

  // Window for "current": forward move keeps (a, b]; initial display or rewind uses (b - 1 ms, b].
  function windowSince(previousCutoff, cutoff) {
    if (previousCutoff === null || previousCutoff === undefined || cutoff <= previousCutoff) return cutoff - 1;
    return previousCutoff;
  }

  function autoFollow(model, view, eligible = () => true, preferred = null) {
    let best = null;
    for (const [id, value] of view.nodes) {
      if (!value.shown || !value.current || !eligible(model.nodes.get(id))) continue;
      const weight = value.count ?? 1;
      if (!best || weight > best.weight || (weight === best.weight && (id === preferred ||
        (best.id !== preferred && id < best.id)))) best = { id, weight };
    }
    return best ? best.id : null;
  }

  // ------------------------------------------------------------------ flows
  function attackFlow(model) {
    const sets = [...model.nodes.values()].filter((node) => ["campaign", "intrusion-set"].includes(node.type));
    return sets.map((set) => {
      const actions = model.edges.filter((edge) => edge.kind === "relationship" && edge.label === "uses" &&
        edge.source === set.id && model.nodes.get(edge.target)?.type === "attack-pattern").map((edge) => {
        const technique = model.nodes.get(edge.target);
        const targets = new Set(model.edges.filter((e) => e.kind === "relationship" && e.label === "targets" &&
          e.source === technique.id).map((e) => e.target));
        for (const gid of technique.support) {
          const owner = model.nodes.get(model.groups.get(gid)?.objectId);
          (owner?.object.object_refs || []).forEach((ref) => {
            const asset = model.nodes.get(ref);
            if (asset && (asset.victim || asset.type === "user-account")) targets.add(ref);
          });
        }
        return { id: `${set.id}|${technique.id}`, relationship: edge, technique,
          attack: externalIds(technique.object, "mitre-attack"), capec: externalIds(technique.object, "capec"),
          tactics: (technique.object.kill_chain_phases || []).filter((p) => p.kill_chain_name === "mitre-attack")
            .map((p) => p.phase_name),
          assets: [...targets].filter((id) => model.nodes.has(id)) };
      });
      return { set, actions };
    });
  }

  function infrastructureFlow(model) {
    const enclosures = [];
    const member = new Map();
    for (const node of model.nodes.values()) {
      if (node.type !== "infrastructure") continue;
      const members = model.edges.filter((edge) => edge.kind === "relationship" && edge.label === "consists-of" &&
        edge.source === node.id && model.nodes.has(edge.target)).map((edge) => edge.target);
      if (!members.length) continue;
      enclosures.push({ id: node.id, node, victim: model.victimInfra.has(node.id), members });
      members.forEach((id) => member.set(id, node.id));
    }
    const assets = new Set();
    const links = [];
    for (const node of model.nodes.values()) {
      if (node.type !== "network-traffic") continue;
      const { src_ref: src, dst_ref: dst } = node.object;
      if (!model.nodes.has(src) || !model.nodes.has(dst)) continue;
      assets.add(src);
      assets.add(dst);
      links.push({ id: node.id, source: src, target: dst, kind: "measured", label: node.label, support: node.support,
        traffic: node });
    }
    for (const edge of model.edges) {
      if (edge.kind !== "relationship" || edge.label !== "communicates-with") continue;
      if (!model.nodes.get(edge.source)?.sco || !model.nodes.get(edge.target)?.sco) continue;
      assets.add(edge.source);
      assets.add(edge.target);
      links.push({ id: edge.id, source: edge.source, target: edge.target, kind: "reported", label: edge.label,
        support: edge.support, relationship: edge });
    }
    for (const id of member.keys()) assets.add(id);
    for (const node of model.nodes.values()) if (node.type === "user-account") assets.add(node.id);
    const items = [...assets].map((id) => ({ id, node: model.nodes.get(id), enclosure: member.get(id) || null,
      victim: model.nodes.get(id).victim }));
    return { enclosures, items, links };
  }

  // ------------------------------------------------------------------ deterministic force layout
  function forceLayout(ids, links, width = 1600, height = 900, iterations = 260) {
    const n = ids.length;
    const pos = new Map();
    const golden = Math.PI * (3 - Math.sqrt(5));
    ids.forEach((id, i) => {
      const radius = Math.sqrt((i + 0.5) / Math.max(n, 1)) * Math.min(width, height) * 0.45;
      pos.set(id, { x: width / 2 + radius * Math.cos(i * golden), y: height / 2 + radius * Math.sin(i * golden) });
    });
    if (n < 2) return pos;
    const k = Math.sqrt((width * height) / n) * 0.75;
    const valid = links.filter(([a, b]) => pos.has(a) && pos.has(b) && a !== b);
    let temperature = width / 8;
    for (let step = 0; step < iterations; step += 1) {
      const disp = new Map(ids.map((id) => [id, { x: 0, y: 0 }]));
      for (let i = 0; i < n; i += 1) {
        const a = pos.get(ids[i]);
        for (let j = i + 1; j < n; j += 1) {
          const b = pos.get(ids[j]);
          let dx = a.x - b.x;
          let dy = (a.y - b.y) * (width / height);
          let dist = Math.hypot(dx, dy);
          if (dist < 0.01) {
            dx = 0.01 * (i - j);
            dy = 0.01;
            dist = Math.hypot(dx, dy);
          }
          const force = (k * k) / dist;
          const da = disp.get(ids[i]);
          const db = disp.get(ids[j]);
          da.x += (dx / dist) * force;
          da.y += (dy / dist) * force;
          db.x -= (dx / dist) * force;
          db.y -= (dy / dist) * force;
        }
      }
      for (const [s, t] of valid) {
        const a = pos.get(s);
        const b = pos.get(t);
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.max(Math.hypot(dx, dy), 0.01);
        const force = (dist * dist) / k;
        const da = disp.get(s);
        const db = disp.get(t);
        da.x -= (dx / dist) * force;
        da.y -= (dy / dist) * force;
        db.x += (dx / dist) * force;
        db.y += (dy / dist) * force;
      }
      for (const id of ids) {
        const d = disp.get(id);
        const p = pos.get(id);
        const length = Math.max(Math.hypot(d.x, d.y), 0.01);
        p.x += (d.x / length) * Math.min(length, temperature);
        p.y += (d.y / length) * Math.min(length, temperature);
        p.x = Math.min(width - 40, Math.max(40, p.x));
        p.y = Math.min(height - 40, Math.max(40, p.y));
      }
      temperature = Math.max(temperature * 0.97, 1);
    }
    return pos;
  }

  function stepValue(value) {
    const number = Number(value);
    requireValue(String(value).trim() !== "" && Number.isFinite(number) && number >= 0.001 && number <= 2147483,
      "invalid-step");
    return number;
  }

  const api = {
    FILE_NAME, SCHEMA_VERSION, TLP_LABELS, PAP_LABELS, ROLES, SCO_TYPES, EVIDENCE_TYPES, RECT_TYPES,
    IMPACT_UNKNOWN, IMPACT_STOPS, validate, contextKey, verifyNext, parseTime, formatClock, formatUtc, parseImpact,
    impactColor, dim, typeColor, ratio, geometry, shortLabel, externalIds, embeddedRefs, build, state,
    windowSince, autoFollow, attackFlow, infrastructureFlow, forceLayout, stepValue, defaultFilters,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexMission = api;
})(globalThis);
