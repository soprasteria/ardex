// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  "use strict";

  const C = window.ArdexCampaign;
  const G = window.ArdexCampaignGraph;
  const Shell = window.ArdexShell || null; // Global TLP/PAP ceilings and running mode (decision 0023).
  const byId = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  // Served by `ardex ui` (loopback HTTP): read the live JSON API. Opened as a file: read published envelopes.
  const SERVED = /^https?:$/.test(window.location.protocol);
  const POLL_SECONDS = SERVED ? 2 : 3;
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const TABS = [
    ["overview", "Overview"], ["roles", "Roles"], ["graph", "Relationship graph"], ["dna", "Attack Path DNA"], ["mitre", "MITRE"],
    ["timeline", "Timeline"], ["detection", "Detection"], ["defense", "Defense"], ["findings", "Findings"],
    ["evidence", "Evidence"], ["report", "Report"], ["provenance", "Provenance"],
  ];
  const FEED_GROUPS = {
    all: null,
    agents: ["activity"],
    alerts: ["alert"],
    decisions: ["c2-decision", "proposal", "release", "execution"],
    lifecycle: ["transition", "detection", "posture-item", "kill-chain-antigen", "security-kit"],
    findings: ["qualification", "evidence-review", "assessment", "processed-record", "hunt-result", "dna"],
    attack: ["timeline-event"],
    commits: ["commit"],
  };
  const FEED_LABELS = { all: "All", agents: "Agents", alerts: "Alerts", decisions: "Decisions", lifecycle: "Lifecycle",
    findings: "Findings", attack: "Attack timeline", commits: "Data commits" };
  const GRAPH_LAYERS = {
    analysis: { label: "STIX, DNA & qualifications", kinds: ["stix", "dna", "dna-node", "qualification", "stix-curation"], on: true },
    defense: { label: "Detections, posture, antigens, kits, hunts", kinds: ["detection", "posture-item", "kill-chain-antigen", "security-kit", "antigen-design", "hunt", "hunt-result"], on: true },
    decisions: { label: "Proposals, C2 decisions, releases, executions", kinds: ["proposal", "c2-decision", "release", "execution", "assessment", "processed-record"], on: true },
    alerts: { label: "Alerts (grouped by detection)", kinds: ["alert-group"], on: true },
    evidence: { label: "Evidence (grouped by source)", kinds: ["evidence-group"], on: false },
    reviews: { label: "Evidence reviews", kinds: ["evidence-review"], on: false },
    activity: { label: "Agent activity events", kinds: ["activity"], on: false },
  };
  const SEVERITY_ORDER = ["critical", "high", "medium", "low", "standing", "info"];
  // Relationship-graph columns, read left to right: what was observed, how we understood it, what we built,
  // what was decided and executed, and the signals that fired. Placement is presentation, not causality.
  const GRAPH_COLUMNS = [
    { key: "stix", label: "STIX knowledge" },
    { key: "dna", label: "Attack Path DNA" },
    { key: "findings", label: "Findings & hunts" },
    { key: "defense", label: "Defenses" },
    { key: "decisions", label: "Decisions & execution" },
    { key: "signals", label: "Signals & evidence" },
  ];
  const COLUMN_OF_KIND = {
    stix: 0, "stix-curation": 2, dna: 1, "dna-node": 1, qualification: 2, "evidence-review": 2, hunt: 2, "hunt-result": 2,
    assessment: 2, "processed-record": 2, detection: 3, "posture-item": 3, "kill-chain-antigen": 3, "security-kit": 3,
    "antigen-design": 3, proposal: 4, "c2-decision": 4, release: 4, execution: 4, "alert-group": 5, "evidence-group": 5, activity: 5,
  };
  const graphColumnOf = (node) => (node.kind === "stix" && node.stixType === "course-of-action" ? 3 : COLUMN_OF_KIND[node.kind] ?? 2);
  const GRAPH_LAYOUTS = ["columns", "force"];

  const state = {
    index: null, entries: [], branch: null, model: null, projection: null, sha: null, source: null,
    tab: TABS.some(([id]) => id === params.get("tab")) ? params.get("tab") : "overview",
    stepIndex: null, following: true, playing: false, playTimer: null, filters: C.defaultFilters(),
    selected: null, pulse: new Set(), freshUntil: new Map(), feedGroup: "all",
    layers: new Set(Object.entries(GRAPH_LAYERS).filter(([, layer]) => layer.on).map(([key]) => key)),
    alertFilter: { severity: "", detection: "", cycle: "" }, evidenceSource: "", docPath: null,
    graph: null, lanes: null, lastIndexError: null, history: [], kpiValues: new Map(), pollTimer: null,
    inspectorOpen: true, projectionError: null, loadToken: 0,
    graphLayout: GRAPH_LAYOUTS.includes(params.get("layout")) ? params.get("layout") : "columns",
    pendingItem: params.get("item") || null, // decision 0019: display state only, never authority
    // The operator's explicit view choice; polling never overrides "situation".
    userView: params.get("view") === "situation" || params.get("profile") === "offline" ? "situation" : params.get("view"),
  };

  // ---------- DOM helpers (shared: ardex-ui-core.js) ----------
  const { h, put, slug, truncate, shortPath, more } = window.ArdexUI;
  const chip = (label, cls = "") => h("span", { class: `chip ${cls}`.trim(), text: label });
  const kindLabel = (kind) => C.KIND_LABELS[kind] || kind;
  const roleLabel = (role) => C.ROLE_LABELS[role] || role || "unattributed";
  const tlpClass = (tlp) => `tlp-${slug(tlp.replace("TLP:", ""))}`;
  function moreList(cls, items, options) {
    const list = h("ul", { class: cls });
    more(list, items, options);
    return list;
  }
  function handlingChips(handling, basis) {
    return h("span", { class: "handling" },
      chip(handling.tlp, `tlp ${tlpClass(handling.tlp)}`), chip(handling.pap, "pap"),
      basis && basis !== "record-metadata" ? chip(basis.startsWith("inherited") ? "inherited marking" : basis, "basis") : null);
  }
  function timeText(item) {
    if (!Number.isFinite(item.t)) return item.time_original ? `Unresolved: ${item.time_original}` : "No time";
    return C.formatUtc(item.t);
  }
  function relTime(ms, cls = "rel") {
    return h("time", { class: cls, datetime: Number.isFinite(ms) ? new Date(ms).toISOString() : null,
      dataset: Number.isFinite(ms) ? { rel: String(ms) } : {}, text: C.relative(ms, Date.now()) });
  }
  // View state in the address (decision 0019). The standalone report never writes to its address.
  function setParam(key, value) {
    if (state.source === "report") return;
    try {
      const url = new URL(window.location.href);
      if (value === null || value === undefined || value === "") url.searchParams.delete(key); else url.searchParams.set(key, value);
      if (url.href !== window.location.href) window.history.replaceState(null, "", url);
    } catch (error) { /* opaque file origin: keep the state in the page only */ }
  }

  // ---------- Loading ----------
  // Published envelopes next to the page (file mode); shared reader in ardex-ui-core.js.
  const readScript = (name) => window.ArdexUI.readPublication(name);

  const READ_TIMEOUT_MS = 10000;
  async function readJson(path, controller = new AbortController()) {
    const timer = setTimeout(() => controller.abort("timeout"), READ_TIMEOUT_MS);
    try {
      const response = await fetch(path, { cache: "no-store", credentials: "same-origin", headers: { Accept: "application/json" }, signal: controller.signal });
      if (response.status === 404) throw new Error("publication-unavailable");
      if (!response.ok) throw new Error(`server-http-${response.status}`);
      return await response.json();
    } catch (error) {
      if (controller.signal.aborted) throw new Error(controller.signal.reason === "timeout" ? "server-timeout" : "read-cancelled");
      if (error instanceof SyntaxError) throw new Error("invalid-json");
      if (/^(publication-unavailable|server-http-\d{3})$/.test(error.message)) throw error;
      throw new Error("server-unreachable");
    } finally {
      clearTimeout(timer);
    }
  }
  const readIndex = () => (SERVED ? readJson("api/campaigns") : readScript("campaigns.js"));
  const readProjection = (entry, controller) => (SERVED
    ? readJson(`api/campaign?branch=${encodeURIComponent(entry.branch)}`, controller) : readScript(entry.file));

  function clearModel() {
    state.model = null;
    state.projection = null;
    state.sha = null;
    state.selected = null;
  }

  // A fetch that never reached the server is a lost connection; any other failure is a read error from a live server.
  const unreachable = (code) => code === "server-unreachable" || code === "server-timeout";
  const currentEntry = () => state.entries.find((entry) => entry.branch === state.branch) || null;

  // At most one read/render cycle is active. A poll requested meanwhile (timer, tab resume, branch switch) runs once afterwards.
  let polling = false;
  let pollQueued = false;
  async function poll() {
    if (state.source === "file" || state.source === "report") return;
    if (polling) { pollQueued = true; return; }
    polling = true;
    try {
      await pollOnce();
    } finally {
      polling = false;
      if (pollQueued) { pollQueued = false; poll(); }
    }
  }

  async function pollOnce() {
    let index;
    try {
      index = C.validateIndex(await readIndex());
    } catch (error) {
      state.lastIndexError = error.message;
      if (!state.model) {
        if (SERVED) { if (state.userView !== "situation") showConsole(true); showEmpty(unreachable(error.message) ? "disconnected" : "read-error"); }
        else if (state.userView === "campaign") { showConsole(true); showEmpty("unpublished"); }
        else showConsole(false);
      }
      renderLive();
      return;
    }
    state.index = index;
    state.lastIndexError = null;
    if (Shell && index.server) Shell.limitTlp(index.server.max_tlp);
    state.entries = index.campaigns;
    renderCampaignPicker();
    if (!state.branch || !state.entries.some((entry) => entry.branch === state.branch)) {
      const preferred = params.get("campaign");
      const pick = state.entries.find((entry) => entry.branch === preferred) ||
        state.entries.find((entry) => entry.status === "data") || state.entries[0];
      state.branch = pick ? pick.branch : null;
      if (pick) byId("cc-campaign").value = pick.branch;
    }
    const entry = currentEntry();
    if (entry && entry.sha256 && entry.sha256 !== state.sha) await loadCampaign(entry);
    else if (entry && !entry.sha256) { clearModel(); state.projectionError = null; showEmpty(entry.status === "pending" ? "pending" : "error", entry); }
    else if (!entry) { clearModel(); state.projectionError = null; showEmpty("waiting"); }
    if (state.userView !== "situation") showConsole(true);
    renderLive();
  }

  async function loadCampaign(entry) {
    const token = ++state.loadToken;
    const branch = entry.branch;
    // A response is dropped when another branch was selected or a newer read started while it was in flight.
    const superseded = () => token !== state.loadToken || state.branch !== branch;
    const controller = new AbortController();
    state.abortLoad = () => controller.abort("superseded");
    let projection;
    try {
      projection = C.validate(await readProjection(entry, controller));
      requireBranch(projection, branch);
    } catch (error) {
      if (superseded()) return;
      state.projectionError = { branch, code: error.message };
      if (!state.model || state.model.campaign.branch !== branch) {
        clearModel();
        showEmpty(unreachable(error.message) ? "disconnected" : "read-error", { branch, error: error.message });
      }
      return;
    }
    if (superseded()) return;
    state.projectionError = null;
    state.sha = entry.sha256;
    state.source = "publication";
    apply(projection);
  }

  function requireBranch(projection, branch) {
    if (projection.campaign.branch !== branch) throw new Error("campaign-branch-mismatch");
  }

  function apply(projection) {
    const previous = state.model && state.model.campaign.branch === projection.campaign.branch ? state.model : null;
    const model = C.build(projection);
    const change = C.diff(previous, model);
    state.model = model;
    state.projection = projection;
    const now = Date.now();
    change.added.concat(change.changed).forEach((id) => state.freshUntil.set(id, now + 12000));
    if (previous && (change.added.length || change.changed.length)) toast(change, model);
    if (!previous) {
      state.stepIndex = null;
      state.following = true;
      state.selected = null;
      state.history = [];
      if (state.graph) state.graph.positions.clear();
    }
    if (state.following) state.stepIndex = null;
    renderAll();
    if (!previous) openPendingItem();
  }

  // An `item` from the address opens only if this projection holds it and the filters show it; otherwise it is reported.
  function openPendingItem() {
    const id = state.pendingItem;
    state.pendingItem = null;
    if (!id || !state.model) return;
    const item = state.model.byId.get(id);
    if (item && C.matches(item, state.filters, null)) { select(id); return; }
    setParam("item", null);
    notice(`The record in the address (${truncate(id, 120)}) is ${item ? "hidden by the current filters" : "not in this projection"}; nothing is inspected.`);
  }
  function notice(text) {
    const box = h("div", { class: "toast", role: "status" }, h("span", { text }),
      h("button", { type: "button", text: "Dismiss", onclick: () => box.remove() }));
    byId("cc-toasts").append(box);
    setTimeout(() => box.remove(), 12000);
  }

  function showConsole(campaign) {
    byId("campaign-console").hidden = !campaign;
    if (byId("situation-root")) byId("situation-root").hidden = campaign;
    document.body.classList.toggle("campaign-active", campaign);
    if (state.source !== "report") document.title = campaign ? "ARDEX | Campaign view" : "ARDEX | Read-only situation dashboard";
    document.querySelectorAll("[data-view-link]").forEach((link) => {
      if ((link.dataset.viewLink === "campaign") === campaign) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  const ERROR_HINTS = C.ERROR_HINTS;

  function emptyContent(title, text, command, note) {
    byId("cc-empty").hidden = false;
    byId("cc-body").hidden = true;
    byId("cc-empty-title").textContent = title;
    byId("cc-empty-text").textContent = text;
    byId("cc-command").hidden = !command;
    if (command) byId("cc-command-text").textContent = command;
    if (note !== undefined) byId("cc-empty-note").textContent = note;
  }

  function showEmpty(kind, entry) {
    const server = state.index && state.index.server ? state.index.server : null;
    const repository = server && server.data_repository ? server.data_repository : null;
    const every = `${POLL_SECONDS}s`;
    const auto = `This page is ready and checks again every ${every}; no reload is needed.`;
    if (kind === "unpublished") {
      emptyContent("No campaign publication yet",
        "Start the ARDEX web interface from the ardex checkout. It opens this console in your browser, is ready before any campaign data exists and follows ardex-data campaign branches live.",
        "uv run ardex ui          # or: python -m ardex ui");
    } else if (kind === "disconnected") {
      emptyContent("Reconnecting to the ARDEX web interface",
        `The local server is not answering (${state.lastIndexError || "unknown"}). If it was stopped, start it again; this page reconnects by itself.`,
        "uv run ardex ui          # or: python -m ardex ui", "");
    } else if (kind === "pending") {
      emptyContent(`Loading campaign ${entry.branch}…`,
        "Reading the pinned commit through Git objects. The console opens automatically when the projection is ready.", null, "");
    } else if (kind === "error") {
      emptyContent(`Campaign ${entry.branch} could not be projected`,
        `Exporter error: ${entry.error || "unknown"}. ${ERROR_HINTS[entry.error] || "No previous data is presented as current."} ${SERVED ? auto : ""}`.trim(), null);
    } else if (kind === "read-error") {
      const code = entry ? entry.error : state.lastIndexError;
      emptyContent(entry ? `Campaign ${entry.branch} could not be read` : "The campaign feed could not be read",
        `${SERVED ? "The local ARDEX web interface answered, but its" : "The published"} ${entry ? "projection" : "index"} was rejected (${code || "unknown"}). ${ERROR_HINTS[code] || "Nothing is displayed from an unvalidated response."} ${SERVED ? auto : ""}`.trim(), null, "");
    } else if (kind === "waiting") {
      const status = repository ? repository.status : null;
      const variable = (server && server.environment_variable) || "ARDEX_DATA_REPO";
      if (status === "missing") {
        emptyContent("Waiting for an ardex-data repository",
          `No ardex-data checkout was found (looked for: ${(repository.candidates || []).map(shortPath).join(", ") || "ardex-data"}). Clone or create it next to the ardex checkout, or point the interface at it. ${auto}`,
          `uv run ardex ui --data-repo <path-to-ardex-data>      # or set ${variable}`, "");
      } else if (status === "error") {
        emptyContent("The ardex-data repository could not be read",
          `${repository.name ? `${repository.name}: ` : ""}${repository.error || "unknown error"}. ${ERROR_HINTS[repository.error] || ""} ${auto}`.trim(), null, "");
      } else if (status === "starting" || !state.index) {
        emptyContent("Starting the campaign feed…", "Looking for the ardex-data repository and its campaign branches.", null, "");
      } else if (followsCheckout()) {
        const checkout = server.checkout || {};
        const repo = repository && repository.name ? repository.name : "ardex-data";
        if (checkout.state === "detached") {
          emptyContent("ardex-data is not on a branch",
            `${repo} has a detached HEAD, so there is no campaign branch to show. Check out a campaign branch there; it appears here automatically. ${auto}`,
            "git -C <path-to-ardex-data> switch <campaign>-<increment>", "");
        } else {
          emptyContent("Waiting for the ardex-data checkout",
            `${repo}: the checked-out branch has no commit yet. It appears here as soon as it has one. ${auto}`, null, "");
        }
      } else if (state.index.watch_interval_seconds || SERVED) {
        emptyContent("Waiting for campaign data",
          `Watching ${repository && repository.name ? repository.name : "the data repository"}: no campaign branch yet (cNNN-NN or taNNN-campaignNNN-attackNNN-main). A new branch and every new commit appear here automatically. ${auto}`,
          null, "Empty is not evidence of no attack activity. Records without known TLP/PAP markings are withheld; raw evidence bytes are never read.");
      } else {
        emptyContent("No campaign publication yet", "The publication index lists no campaign branch.",
          "uv run ardex ui          # or: python -m ardex ui");
      }
    }
  }

  // ---------- Time cursor ----------
  function cursor() {
    const model = state.model;
    if (!model || !model.steps.length) return null;
    if (state.stepIndex === null) return model.steps[model.steps.length - 1];
    return model.steps[Math.min(state.stepIndex, model.steps.length - 1)];
  }
  function atEnd() { return state.stepIndex === null || state.stepIndex >= state.model.steps.length - 1; }

  function setStep(index, { follow = false } = {}) {
    const model = state.model;
    if (!model || !model.steps.length) return;
    const clamped = Math.max(0, Math.min(model.steps.length - 1, index));
    state.stepIndex = clamped >= model.steps.length - 1 && follow ? null : clamped;
    state.following = state.stepIndex === null;
    renderAll();
  }

  function setCursorTime(ms) {
    const model = state.model;
    if (!model || !model.steps.length) return;
    let index = 0;
    model.steps.forEach((value, position) => { if (value <= ms) index = position; });
    stopPlay();
    setStep(index);
  }

  function play() {
    const model = state.model;
    if (!model || model.steps.length < 2) return;
    if (atEnd()) state.stepIndex = 0;
    state.playing = true;
    state.following = false;
    const speed = Math.max(0.05, Math.min(60, Number(byId("cc-speed").value) || 0.4));
    const tick = () => {
      if (!state.playing) return;
      const next = (state.stepIndex === null ? model.steps.length - 1 : state.stepIndex) + 1;
      if (next >= state.model.steps.length) { stopPlay(); setStep(state.model.steps.length - 1, { follow: true }); return; }
      state.stepIndex = next;
      state.pulse = new Set(state.model.items.filter((item) => item.t === state.model.steps[next]).map((item) => item.id));
      renderAll();
      state.playTimer = setTimeout(tick, speed * 1000);
    };
    renderTimebar();
    tick();
  }
  function stopPlay() {
    state.playing = false;
    if (state.playTimer) clearTimeout(state.playTimer);
    state.playTimer = null;
    renderTimebar();
  }

  // ---------- Filtering ----------
  function visibleItems() {
    const cut = cursor();
    return state.model.items.filter((item) => C.matches(item, state.filters, cut));
  }
  function isFresh(id) {
    const until = state.freshUntil.get(id);
    return state.pulse.has(id) || (until && until > Date.now());
  }

  // ---------- Rendering ----------
  function renderAll() {
    if (!state.model) return;
    byId("cc-empty").hidden = true;
    byId("cc-body").hidden = false;
    const model = state.model;
    if (model.projection.status === "empty") renderEmptyCampaign();
    else byId("cc-empty-campaign").hidden = true;
    renderHeader();
    renderKpis();
    renderTimebar();
    renderTab();
    renderInspector();
    renderLive();
    state.pulse = new Set();
  }

  function followsCheckout() {
    return Boolean(state.index && state.index.server && state.index.server.discovery === "checkout");
  }

  function renderCampaignPicker() {
    const select = byId("cc-campaign");
    const current = select.value;
    // Following the data repository's checkout: exactly one branch, changed with `git checkout`, not here.
    select.disabled = followsCheckout();
    select.title = followsCheckout() ? "The branch checked out in ardex-data. Check out another branch there to switch." : "";
    const signature = state.entries.map((entry) => `${entry.branch}:${entry.status}:${entry.items}`).join("|");
    if (select.dataset.signature === signature) return;
    select.dataset.signature = signature;
    put(select, ...state.entries.map((entry) => h("option", { value: entry.branch,
      text: `${entry.branch} · ${entry.status === "data" ? `${entry.items} records`
        : entry.status === "empty" ? "no records yet" : entry.status === "pending" ? "loading…" : entry.status}` +
        (followsCheckout() ? " (checked out)" : "") })));
    if (current && state.entries.some((entry) => entry.branch === current)) select.value = current;
    else if (state.branch) select.value = state.branch;
  }

  function renderHeader() {
    const model = state.model;
    const projection = model.projection;
    const handling = projection.handling;
    const bar = byId("cc-marking");
    bar.className = `cc-marking ${handling ? tlpClass(handling.tlp) : "tlp-none"}`;
    put(bar, 
      h("strong", { text: handling ? `${handling.tlp} · ${handling.pap}` : "NO MARKED DATA" }),
      h("span", { text: handling ? " — most restrictive marking among displayed records. Markings belong to the data, not to this viewer." :
        " — this campaign branch carries no marked records yet." }),
      h("span", { class: "cc-marking-mode", text: ` ${(projection.campaign.modes.join(", ") || "mode unknown").toUpperCase()} · SYNTHETIC ENVIRONMENT · READ-ONLY` }));
    const report = state.source === "report";
    byId("cc-eyebrow").textContent = `ARDEX ${report ? "report" : ""} / campaign ${projection.campaign.key} / ${projection.campaign.modes.join(", ") || "no records"}`.replace("  ", " ");
    byId("cc-title").textContent = report ? `ARDEX report · Campaign ${projection.campaign.key}` : `Campaign ${projection.campaign.key}`;
    if (report) document.title = `ARDEX report | ${projection.campaign.key}`;
    const commit = projection.campaign.commit;
    const context = byId("cc-context");
    const span = Number.isFinite(model.start) && Number.isFinite(model.end) ? C.duration(model.end - model.start) : "unknown";
    put(context, 
      ctx("Branch", `${projection.campaign.branch}`, projection.campaign.ref),
      ctx("Pinned commit", commit.sha.slice(0, 10), commit.subject),
      ctx("Committed", commit.committed_at ? C.formatUtc(C.parseTime(commit.committed_at)) : "unknown", null,
        commit.committed_at ? relTime(C.parseTime(commit.committed_at)) : null),
      ctx("Sessions", projection.campaign.sessions.join(", ") || "none recorded"),
      ctx("Observed span", span, Number.isFinite(model.start) ? `${C.formatUtc(model.start)} → ${C.formatUtc(model.end)}` : null),
      ctx("Policy", `${projection.policy.schema_version || "missing"} @ ${projection.policy.ref ? projection.policy.ref.replace("refs/heads/", "") : "?"}`,
        `Branch policy copy: ${projection.policy.branch_copy}`),
      (() => { const summary = confidenceSummary(); return summary ? ctx("Antigen confidence", summary.value, summary.title) : null; })(),
      ctx("Reference timezone", "not recorded", "No campaign reference timezone is recorded in this projection. Times are shown in UTC; original source times stay in the inspector."),
      ctx("Time policy", "not recorded", "No time-policy revision is recorded in this projection."),
      ctx("Coordination", "standalone", "Shared/disconnected status, continuity readiness and conflicts are not implemented."),
      ctx("Records shown", String(projection.items.length),
        `${Object.values(projection.counts.withheld).reduce((a, b) => a + b, 0)} withheld · ${Object.values(projection.counts.unreadable).reduce((a, b) => a + b, 0)} unreadable`));
  }
  function ctx(label, value, title, extra) {
    return h("div", { class: "ctx", title: title || null }, h("span", { class: "ctx-label", text: label }), h("strong", { text: value }), extra || null);
  }

  function renderLive() {
    const pill = byId("cc-live");
    const detail = byId("cc-live-detail");
    let label = "CONNECTING";
    let cls = "pending";
    let text = "Waiting for the local campaign publication.";
    if (state.source === "report") {
      const commit = state.model ? state.model.campaign.commit : null;
      label = "FINAL REPORT"; cls = "historical";
      text = `Standalone report generated ${C.formatUtc(C.parseTime(state.report.generated_at))} by ${state.report.generator} from commit ${commit ? commit.sha.slice(0, 10) : "?"}` +
        `${commit && commit.committed_at ? ` (committed ${C.formatUtc(C.parseTime(commit.committed_at))})` : ""}. All data is embedded and frozen: nothing is read after generation; this is not a live feed.`;
    } else if (state.source === "file") {
      label = "HISTORICAL FILE"; cls = "historical"; text = "Manually opened export. Never refreshed; not current.";
    } else if (state.index) {
      const age = (Date.now() - C.parseTime(state.index.checked_at)) / 1000;
      const interval = state.index.watch_interval_seconds;
      if (interval) {
        const alive = age <= Math.max(15, interval * 3);
        label = alive ? "LIVE" : SERVED ? "FEED STALE" : "PUBLISHER STALE";
        cls = alive ? "live" : "stale";
        text = `Publisher checked the branch ${C.relative(C.parseTime(state.index.checked_at), Date.now())} (every ${interval}s). Live means new commits are published here, not that sensors or agents are healthy.`;
      } else {
        label = "SNAPSHOT"; cls = "snapshot";
        text = `One-shot publication ${C.relative(C.parseTime(state.index.checked_at), Date.now())}. Run with --watch to follow new commits.`;
      }
      if (SERVED && state.index.producer === "ardex-ui" && interval && !state.lastIndexError && label === "LIVE") {
        const checkout = followsCheckout() && state.index.server.checkout ? state.index.server.checkout.branch : null;
        text = `${checkout ? `Showing branch ${checkout}, checked out in ardex-data, and following checkouts and commits live` : "Following ardex-data live"}: last checked ${C.relative(C.parseTime(state.index.checked_at), Date.now())} (every ${interval}s). Live means new commits appear here, not that sensors or agents are healthy.`;
      }
      // A failed rebuild or read keeps the last valid generation on screen; it must never be labelled current.
      const entry = currentEntry();
      const shown = state.model && state.model.campaign.branch === state.branch ? state.model.campaign.commit.sha.slice(0, 10) : null;
      if (shown && entry && entry.error && entry.sha256) {
        label = "REBUILD ERROR"; cls = "stale";
        text = `The latest state of ${entry.branch} could not be projected (${entry.error}). ${ERROR_HINTS[entry.error] || ""} ` +
          `Showing the last valid generation, commit ${shown}; it is not current. It is rebuilt when the branch or the policy branch gets a new commit.`.trim();
      } else if (shown && state.projectionError && state.projectionError.branch === state.branch) {
        label = "READ ERROR"; cls = "stale";
        text = `The newest projection of ${state.branch} could not be read or validated (${state.projectionError.code}). ` +
          `Showing the last valid generation, commit ${shown}; it is not current. Retrying automatically.`;
      }
      if (state.lastIndexError) {
        const lost = unreachable(state.lastIndexError);
        label = SERVED && lost ? "DISCONNECTED" : "READ ERROR"; cls = "stale";
        text = SERVED && lost ? `The local ARDEX web interface is not answering (${state.lastIndexError}); showing the last valid generation and reconnecting automatically.`
          : `Last read failed (${state.lastIndexError}); showing the last valid generation.`;
      }
    } else if (state.lastIndexError) {
      if (SERVED && unreachable(state.lastIndexError)) { label = "DISCONNECTED"; cls = "stale"; text = `The local ARDEX web interface is not answering (${state.lastIndexError}). Reconnecting automatically.`; }
      else if (SERVED) { label = "READ ERROR"; cls = "stale"; text = `The local ARDEX web interface answered with an unusable index (${state.lastIndexError}). Retrying automatically.`; }
      else { label = "NOT PUBLISHED"; cls = "stale"; text = "No campaign publication found next to this page. Start `ardex ui` for the live interface."; }
    }
    if (state.model && !state.following && state.source !== "report") { label += " · PAUSED"; }
    pill.textContent = label;
    pill.className = `live-pill ${cls}${state.following ? "" : " paused"}`;
    detail.textContent = text;
    // The detail line is redrawn every second (relative times), so screen readers hear only connection-state changes.
    if (label !== state.announcedLabel) {
      state.announcedLabel = label;
      byId("cc-announcer").textContent = `Feed status ${label}. ${text}`;
    }
    byId("cc-follow").textContent = state.following ? "Pause at cursor" : "Follow live";
    byId("cc-follow").setAttribute("aria-pressed", String(!state.following));
  }

  function renderEmptyCampaign() {
    const model = state.model;
    const box = byId("cc-empty-campaign");
    box.hidden = false;
    const inventory = model.projection.inventory.areas;
    put(box, 
      h("h2", { text: `Campaign ${model.campaign.key} is initialized — no campaign records yet` }),
      h("p", { text: `Branch ${model.campaign.branch} is at commit ${model.campaign.commit.sha.slice(0, 10)}` +
        (model.projection.campaign.base_commit === model.campaign.commit.sha ? ", identical to the policy branch (scaffold only)." : ".") }),
      h("p", { class: "muted", text: "The console updates automatically when ARDEX instances commit activity, evidence manifests, alerts or analysis to this branch. Empty is not evidence of no attack activity." }),
      h("div", { class: "chips" }, ...Object.entries(inventory).map(([area, count]) => chip(`${area}: ${count} files`))));
  }

  function countUp(node, value) {
    const previous = state.kpiValues.get(node.id);
    state.kpiValues.set(node.id, value);
    if (previous === undefined || previous === value || reduced) { node.textContent = String(value); return; }
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / 650);
      node.textContent = String(Math.round(previous + (value - previous) * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) requestAnimationFrame(step);
    };
    node.closest(".kpi").classList.add("bump");
    setTimeout(() => node.closest(".kpi") && node.closest(".kpi").classList.remove("bump"), 900);
    requestAnimationFrame(step);
  }

  function renderKpis() {
    const items = visibleItems();
    const count = (kind) => items.filter((item) => item.kind === kind).length;
    const cut = cursor();
    const lifecycle = state.model.lifecycle.filter((item) => C.matches(item, state.filters, null) && C.existsAt(state.model, item, cut));
    const statusOf = (item) => C.statusAt(state.model, item, cut);
    const alerts = items.filter((item) => item.kind === "alert");
    const quals = items.filter((item) => item.kind === "qualification");
    const activity = items.filter((item) => item.kind === "activity");
    const manifests = items.filter((item) => item.kind === "evidence-manifest");
    const kpis = [
      ["actions", "Agent actions", activity.length, `${activity.filter((item) => ["blocked", "failed"].includes(item.body.action)).length} blocked / failed`, "overview"],
      ["alerts", "Alerts fired", alerts.length, `${alerts.filter((item) => item.body.severity === "high").length} high · ${new Set(alerts.map((item) => item.body.cycle)).size} watcher cycles`, "detection"],
      ["detections", "Detections deployed", lifecycle.filter((item) => item.kind === "detection" && ["deployed", "tested"].includes(statusOf(item))).length,
        `of ${lifecycle.filter((item) => item.kind === "detection").length} detections`, "detection"],
      ["defense", "Defense items", lifecycle.filter((item) => item.kind !== "detection").length,
        `${lifecycle.filter((item) => item.kind !== "detection" && ["deployed", "tested"].includes(statusOf(item))).length} deployed · ${lifecycle.filter((item) => statusOf(item) === "tested").length} tested`, "defense"],
      ["findings", "Suspicious / compromised", quals.filter((item) => ["suspicious", "compromised"].includes(item.body.verdict)).length,
        `${quals.filter((item) => item.body.verdict === "compromised").length} compromised · ${quals.length} qualifications`, "findings"],
      ["decisions", "Decisions", count("c2-decision") + count("release"), `${count("proposal")} proposals · ${count("execution")} executions`, "defense"],
      ["evidence", "Evidence objects", manifests.length, `${new Set(manifests.map((item) => item.source_group)).size} sources · raw bytes never read`, "evidence"],
      ["stix", "STIX objects", count("stix"), `${state.model.projection.counts.withheld["stix-pap-unknown-no-companion"] || 0} withheld (PAP unknown)`, "graph"],
    ];
    const root = byId("cc-kpis");
    if (root.children.length !== kpis.length) {
      put(root, ...kpis.map(([id, label, , , tab]) => h("button", { type: "button", class: "kpi", id: `kpi-${id}`,
        onclick: () => selectTab(tab, { fromUser: true }) }, h("span", { class: "kpi-label", text: label }), h("strong", { id: `kpi-${id}-value`, text: "0" }),
      h("small", { id: `kpi-${id}-note` }))));
    }
    kpis.forEach(([id, , value, note]) => {
      countUp(byId(`kpi-${id}-value`), value);
      byId(`kpi-${id}-note`).textContent = note;
    });
  }

  function renderTimebar() {
    const model = state.model;
    if (!model) return;
    const slider = byId("cc-slider");
    const steps = model.steps;
    slider.max = String(Math.max(0, steps.length - 1));
    slider.disabled = steps.length < 2;
    slider.value = String(state.stepIndex === null ? Math.max(0, steps.length - 1) : state.stepIndex);
    const cut = cursor();
    byId("cc-cursor-clock").textContent = C.formatClock(cut);
    byId("cc-cursor-date").textContent = Number.isFinite(cut) ? `${C.formatDate(cut)} UTC` : "No timed records";
    byId("cc-step").textContent = steps.length ? `Step ${Number(slider.value) + 1} / ${steps.length}` : "No steps";
    byId("cc-play").textContent = state.playing ? "Pause replay" : atEnd() ? "Replay campaign" : "Play";
    byId("cc-play").setAttribute("aria-pressed", String(state.playing));
    byId("cc-play").disabled = steps.length < 2;
    byId("cc-live-jump").disabled = state.following;
    byId("cc-start").textContent = Number.isFinite(model.start) ? C.formatUtc(model.start, false) : "";
    byId("cc-end").textContent = Number.isFinite(model.end) ? C.formatUtc(model.end, false) : "";
    const hist = byId("cc-histogram");
    const buckets = 120;
    const counts = C.histogram(model.records.map((item) => item.t), model.start, model.end, buckets);
    const alertCounts = C.histogram(model.alerts.map((item) => item.t), model.start, model.end, buckets);
    const max = Math.max(1, ...counts);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${buckets} 30`);
    svg.setAttribute("preserveAspectRatio", "none");
    const cutRatio = Number.isFinite(cut) && model.end > model.start ? (cut - model.start) / (model.end - model.start) : 1;
    counts.forEach((value, index) => {
      if (!value) return;
      const height = Math.max(1.5, (value / max) * 28);
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", String(index + 0.1));
      rect.setAttribute("width", "0.8");
      rect.setAttribute("y", String(30 - height));
      rect.setAttribute("height", String(height));
      rect.setAttribute("class", `${alertCounts[index] ? "hist-alert" : "hist-bar"}${index / buckets > cutRatio ? " future" : ""}`);
      svg.append(rect);
    });
    put(hist, svg);
  }

  function selectTab(tab, { fromUser = false } = {}) {
    state.tab = tab;
    setParam("tab", tab);
    document.querySelectorAll(".cc-tabs [role=tab]").forEach((button) => {
      const active = button.dataset.tab === tab;
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll(".cc-panel").forEach((panel) => { panel.hidden = panel.id !== `cc-panel-${tab}`; });
    renderTab();
    if (tab === "graph" && fromUser) {
      const panel = byId("cc-panel-graph");
      if (panel.getBoundingClientRect().top > stickyTop() + 8) panel.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    }
  }

  function renderTab() {
    if (!state.model) return;
    const renderers = { overview: renderOverview, graph: renderGraph, dna: renderDna, timeline: renderTimeline,
      detection: renderDetection, defense: renderDefense, findings: () => { renderFindings(); renderCoverage(); }, evidence: renderEvidence, roles: renderRoles,
      report: renderReport, provenance: renderProvenance, mitre: renderMitre };
    (renderers[state.tab] || renderOverview)();
  }

  function latestQualifications(items) {
    const bySubject = new Map();
    items.filter((item) => item.kind === "qualification").forEach((item) => {
      const subject = (item.body.subject_refs || [])[0] || item.id;
      const current = bySubject.get(subject);
      if (!current || (Number(item.body.revision) || 0) > (Number(current.body.revision) || 0) ||
        ((Number(item.body.revision) || 0) === (Number(current.body.revision) || 0) && (item.t || 0) > (current.t || 0))) bySubject.set(subject, item);
    });
    return bySubject;
  }

  function listBlock(title, values) {
    if (!Array.isArray(values) || !values.length) return null;
    return h("details", { class: "list-block", open: values.length <= 4 }, h("summary", { text: `${title} (${values.length})` }),
      h("ul", {}, ...values.map((value) => h("li", { text: typeof value === "string" ? value : JSON.stringify(value) }))));
  }
  // Tab renderers live in campaign-panels*.js (phase 2 split). They receive this shared console context.
  const app = { state, C, G, byId, reduced, h, put, slug, truncate, more, chip, kindLabel, roleLabel, handlingChips, cursor, visibleItems, isFresh, latestQualifications, listBlock, select, clearSelection, selectTab, setCursorTime, toggleRole, FEED_GROUPS, FEED_LABELS, SEVERITY_ORDER, GRAPH_LAYERS, GRAPH_COLUMNS, graphColumnOf };
  const panels = Object.assign({}, ...(window.ArdexCampaignPanels || []).map((install) => install(app)));
  const { graphData, renderGraph, renderGraphTable, stickyTop, sizeGraphStage, renderDna, renderOverview, renderTimeline, renderDetection, renderDefense, renderFindings, renderEvidence, renderReport, renderProvenance, confidenceSummary, renderRoles, renderCoverage, renderMitre } = panels;

  // ---------- Inspector ----------
  function select(id, { fromGraph = false } = {}) {
    state.selected = id;
    setParam("item", id);
    state.inspectorOpen = true;
    if (state.graph && !fromGraph) state.graph.highlight(id);
    else if (state.graph) state.graph.highlight(id);
    renderInspector();
    if (state.tab !== "graph") renderTab();
    byId("cc-inspector").classList.add("open");
    if (window.innerWidth < 1100) byId("cc-inspector").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }
  function clearSelection() {
    state.selected = null;
    setParam("item", null);
    if (state.graph) state.graph.highlight(null);
    renderInspector();
    if (state.tab !== "graph") renderTab();
  }

  function valueNode(value, depth = 0) {
    if (value === null || value === undefined) return h("span", { class: "muted", text: "null" });
    if (typeof value !== "object") {
      const text = String(value);
      const target = typeof value === "string" ? state.model.resolve(text) : null;
      if (target) return h("button", { type: "button", class: "link-button ref", text, onclick: () => select(target.id) });
      if (typeof value === "string" && state.model.documents.has(text.split("#")[0])) {
        return h("button", { type: "button", class: "link-button ref", text, onclick: () => openDocument(text.split("#")[0]) });
      }
      return h("span", { class: "value", text });
    }
    if (Array.isArray(value)) {
      if (!value.length) return h("span", { class: "muted", text: "[]" });
      if (value.every((entry) => typeof entry !== "object" || entry === null) && value.length <= 12) {
        return h("ul", { class: "value-list" }, ...value.map((entry) => h("li", {}, valueNode(entry, depth + 1))));
      }
      return h("details", { open: depth < 1 && value.length <= 6 }, h("summary", { text: `${value.length} entries` }),
        h("ol", { class: "value-list" }, ...value.map((entry) => h("li", {}, valueNode(entry, depth + 1)))));
    }
    const entries = Object.entries(value);
    if (!entries.length) return h("span", { class: "muted", text: "{}" });
    const dl = h("dl", { class: "value-map" }, ...entries.map(([key, entry]) => h("div", {}, h("dt", { text: key }), h("dd", {}, valueNode(entry, depth + 1)))));
    return depth >= 1 ? h("details", { open: entries.length <= 6 && depth < 2 }, h("summary", { text: `${entries.length} fields` }), dl) : dl;
  }

  function openDocument(path) {
    state.docPath = path;
    selectTab("report");
  }

  function renderInspector() {
    const root = byId("cc-inspector-body");
    const model = state.model;
    if (!model) return;
    const id = state.selected;
    if (!id) {
      put(root, h("p", { class: "muted", text: "Select a node, alert, card, feed entry or timeline dot. Details include markings, source path, Git blob and every resolvable reference." }),
        h("p", { class: "muted small", text: "Keyboard: / focuses search · Esc clears selection · ←/→ move the time cursor when the slider is focused." }));
      return;
    }
    if (id.startsWith("commit:")) {
      const commit = model.commits.find((entry) => `commit:${entry.sha}` === id);
      put(root, h("div", { class: "insp-head" }, chip("Data commit", "kind kind-commit")), h("h3", { text: commit ? commit.sha.slice(0, 12) : id }),
        commit ? h("p", { text: commit.subject }) : null, commit ? h("p", { class: "muted", text: `${C.formatUtc(commit.t)} · ${commit.author}` }) : null,
        h("p", { class: "muted small", text: "Commit metadata of the data branch. A commit is a persistence event, not proof of the described outcome." }));
      return;
    }
    if (id.startsWith("alerts:") || id.startsWith("evidence:")) {
      const group = id.startsWith("alerts:") ? id.slice(7) : id.slice(9);
      put(root, h("div", { class: "insp-head" }, chip(id.startsWith("alerts:") ? "Alert group" : "Evidence source", "kind")),
        h("h3", { text: group }), h("p", { class: "muted", text: "Aggregated graph node. Open the dedicated tab for the individual records." }),
        h("button", { type: "button", text: id.startsWith("alerts:") ? "Open alerts" : "Open evidence", onclick: () => {
          if (id.startsWith("alerts:")) { state.alertFilter = { severity: "", detection: group, cycle: "" }; selectTab("detection"); }
          else { state.evidenceSource = group; selectTab("evidence"); }
        } }));
      return;
    }
    const item = model.byId.get(id);
    if (!item) { put(root, h("p", { class: "muted", text: "The selected element is not present in this generation or at the cursor." })); return; }
    const cut = cursor();
    const future = Number.isFinite(cut) && Number.isFinite(item.t) && item.t > cut;
    const out = model.outgoing.get(id) || [];
    const inc = model.incoming.get(id) || [];
    const unresolved = (item.refs || []).filter((ref) => !model.resolve(ref));
    const docRefs = ["description_ref", "rationale_ref"].map((key) => item.body[key]).filter((value) => typeof value === "string" && model.documents.has(value));
    const linkList = (title, entries, direction) => entries.length ? h("details", { open: entries.length <= 8 }, h("summary", { text: `${title} (${entries.length})` }),
      moreList("insp-links", entries.map((entry) => [entry, model.byId.get(direction === "out" ? entry.target : entry.source)]).filter(([, other]) => other), {
        key: `refs:${id}:${direction}`, page: 60, noun: "references",
        render: ([entry, other]) => h("li", {}, chip(entry.type, "link-type"), " ", h("button", { type: "button", class: "link-button", text: `${kindLabel(other.kind)}: ${truncate(C.itemLabel(other), 90)}`, onclick: () => select(other.id) })) })) : null;
    const TAXONOMY_LABELS = { attack: "ATT&CK", capec: "CAPEC", d3fend: "D3FEND" };
    const taxonomy = item.taxonomy ? Object.entries(item.taxonomy).map(([name, value]) => chip(`${TAXONOMY_LABELS[name] || name.toUpperCase()}: ${value.status}${value.ids.length ? ` (${value.ids.join(", ")})` : ""}`, value.status === "unknown" ? "warn" : "")) : [];
    // The recorded reason explains an unknown or partial mapping; a label never establishes attribution or coverage.
    const reasons = item.taxonomy ? Object.entries(item.taxonomy).filter(([, value]) => value.reason) : [];
    const taxonomyReasons = reasons.length ? h("dl", { class: "insp-taxonomy" }, ...reasons.map(([name, value]) => h("div", {},
      h("dt", { text: `${TAXONOMY_LABELS[name] || name.toUpperCase()} mapping reason` }), h("dd", { text: value.reason })))) : null;
    put(root, 
      h("div", { class: "insp-head" }, chip(item.kind === "stix" ? `STIX ${item.body.type}` : kindLabel(item.kind), `kind kind-${item.kind}`),
        item.role ? chip(roleLabel(item.role), "role") : null, item.status ? chip(item.status, `status status-${slug(item.status)}`) : null),
      h("h3", { class: "insp-title", text: C.itemLabel(item) }),
      future ? h("p", { class: "warn-note", text: "This record is after the time cursor; it is shown because it is selected." }) : null,
      h("p", { class: "insp-time" }, h("strong", { text: timeText(item) }), item.time_original && item.time_original !== item.time ? h("small", { text: ` original: ${item.time_original}` }) : null,
        item.time_field ? h("small", { text: ` · from ${item.time_field}` }) : null),
      h("div", { class: "chips" }, handlingChips(item.handling, item.marking_basis),
        item.lifecycle ? chip(`${item.lifecycle.temporary ? "temporary" : "durable"} · ${item.lifecycle.confirmation || "unconfirmed"}`, item.lifecycle.confirmation === "confirmed" ? "" : "warn") : null,
        ...taxonomy),
      taxonomyReasons,
      item.summary ? h("p", { class: "insp-summary", text: item.summary }) : null,
      item.note ? h("p", { class: "warn-note", text: item.note }) : null,
      h("div", { class: "insp-actions" },
        h("button", { type: "button", text: "Show in graph", onclick: () => { selectTab("graph", { fromUser: true }); setTimeout(() => state.graph && state.graph.center(id), 60); } }),
        Number.isFinite(item.t) ? h("button", { type: "button", text: "Move cursor here", onclick: () => setCursorTime(item.t) }) : null,
        ...docRefs.map((path) => h("button", { type: "button", text: "Open document", onclick: () => openDocument(path) }))),
      linkList("References", out, "out"), linkList("Referenced by", inc, "in"),
      unresolved.length ? h("details", {}, h("summary", { text: `Unresolved references (${unresolved.length})` }),
        h("p", { class: "muted small", text: "Raw evidence, work files and unpublished records are referenced by path only; they are not read or displayed." }),
        moreList("insp-links mono small", unresolved, { key: `unresolved:${id}`, page: 40, noun: "references", render: (ref) => h("li", { text: ref }) })) : null,
      h("details", { class: "insp-fields", open: true }, h("summary", { text: "Recorded fields" }), valueNode(item.body)),
      h("dl", { class: "insp-source" }, h("div", {}, h("dt", { text: "Source path" }), h("dd", { class: "mono", text: item.path })),
        item.recorded_handling ? h("div", {}, h("dt", { text: "Recorded marking" }), h("dd", { class: "mono",
          text: `${item.recorded_handling.tlp || "no TLP"} / ${item.recorded_handling.pap || "no PAP"} → shown as ${item.handling.tlp} / ${item.handling.pap} (training mode is TLP:GREEN)` })) : null,
        item.blob ? h("div", {}, h("dt", { text: "Git blob" }), h("dd", { class: "mono", text: item.blob })) : null,
        item.instance_id ? h("div", {}, h("dt", { text: "Producer instance" }), h("dd", { class: "mono", text: item.instance_id })) : null,
        item.also_in && item.also_in.length ? h("div", {}, h("dt", { text: "Also in bundles" }), h("dd", { class: "mono", text: item.also_in.join(", ") })) : null));
  }

  // ---------- Toasts ----------
  function toast(change, model) {
    const ids = change.added.concat(change.changed);
    const counts = new Map();
    ids.forEach((id) => {
      const item = model.byId.get(id);
      if (item) counts.set(item.kind, (counts.get(item.kind) || 0) + 1);
    });
    const summary = Array.from(counts.entries()).map(([kind, count]) => `${count} ${kindLabel(kind).toLowerCase()}`).join(", ");
    const box = h("div", { class: "toast", role: "status" },
      h("strong", { text: `New commit ${model.campaign.commit.sha.slice(0, 8)}` }),
      h("span", { text: `${change.added.length} new, ${change.changed.length} updated: ${summary}` }),
      h("button", { type: "button", text: "Show", onclick: () => { state.feedGroup = "all"; selectTab("overview"); box.remove(); } }));
    byId("cc-toasts").append(box);
    setTimeout(() => box.remove(), 9000);
  }

  // ---------- Filters ----------
  function toggleRole(role) {
    const roles = state.filters.roles;
    state.filters.roles = roles.includes(role) ? roles.filter((value) => value !== role) : [role];
    byId("cc-role").value = state.filters.roles[0] || "";
    renderAll();
  }

  // The bar's TLP and PAP ceilings become the record filters: labels above them, and unknown labels, are hidden.
  function applyCeilings() {
    const settings = Shell ? Shell.settings() : { tlp: "", pap: "" };
    state.filters.tlp = window.ArdexUI.labelsUpTo("tlp", settings.tlp);
    state.filters.pap = window.ArdexUI.labelsUpTo("pap", settings.pap);
  }

  function setupControls() {
    const tabs = byId("cc-tabs");
    put(tabs, ...TABS.map(([id, label]) => h("button", { type: "button", role: "tab", id: `cc-tab-${id}`, dataset: { tab: id },
      "aria-controls": `cc-panel-${id}`, "aria-selected": String(id === state.tab), tabindex: id === state.tab ? 0 : -1, text: label, onclick: () => selectTab(id, { fromUser: true }) })));
    tabs.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const index = TABS.findIndex(([id]) => id === state.tab);
      const next = event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
      selectTab(TABS[next][0], { fromUser: true });
      byId(`cc-tab-${TABS[next][0]}`).focus();
      event.preventDefault();
    });
    document.querySelectorAll(".cc-panel").forEach((panel) => { panel.hidden = panel.id !== `cc-panel-${state.tab}`; });
    const query = (params.get("q") || "").trim().slice(0, 200);
    if (query) { state.filters.search = query; byId("cc-search").value = query; }
    put(byId("cc-role"), h("option", { value: "", text: "All roles" }), ...C.ROLES.map((role) => h("option", { value: role, text: roleLabel(role) })));
    applyCeilings();
    if (Shell) Shell.onSettings(() => { applyCeilings(); renderAll(); });
    let searchTimer = null;
    byId("cc-search").addEventListener("input", (event) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { state.filters.search = event.target.value.trim(); setParam("q", state.filters.search); renderAll(); }, 180);
    });
    byId("cc-role").addEventListener("change", (event) => { state.filters.roles = event.target.value ? [event.target.value] : []; renderAll(); });
    byId("cc-reset").addEventListener("click", () => {
      state.filters = C.defaultFilters();
      applyCeilings(); // The global TLP/PAP ceilings are not page filters: they stay until changed in the bar.
      ["cc-search", "cc-role"].forEach((id) => { byId(id).value = ""; });
      setParam("q", null);
      renderAll();
    });
    byId("cc-campaign").addEventListener("change", async (event) => {
      state.branch = event.target.value;
      state.sha = null;
      state.model = null;
      state.source = "publication";
      state.projectionError = null;
      state.loadToken += 1; // invalidates any projection read still in flight for the previous branch
      if (state.abortLoad) state.abortLoad();
      if (state.graph) state.graph.positions.clear();
      state.kpiValues.clear();
      window.ArdexUI.resetMore(); // expanded lists start again for another campaign
      await poll();
    });
    byId("cc-slider").addEventListener("input", (event) => {
      const index = Number(event.target.value);
      stopPlay();
      setStep(index);
    });
    byId("cc-play").addEventListener("click", () => (state.playing ? stopPlay() : play()));
    byId("cc-live-jump").addEventListener("click", () => { stopPlay(); state.stepIndex = null; state.following = true; renderAll(); });
    byId("cc-follow").addEventListener("click", () => {
      stopPlay();
      if (state.following) { state.following = false; state.stepIndex = state.model ? state.model.steps.length - 1 : null; }
      else { state.following = true; state.stepIndex = null; }
      renderAll();
    });
    byId("cc-focus").addEventListener("click", () => {
      const focused = document.body.classList.toggle("cc-focused");
      byId("cc-focus").setAttribute("aria-pressed", String(focused));
      byId("cc-focus").textContent = focused ? "Exit focus" : "Focus view";
      window.scrollTo({ top: 0 });
      if (state.tab === "graph" && state.graph) setTimeout(() => { renderGraph(); state.graph.fit(); }, 60);
      if (state.tab === "timeline" && state.lanes) setTimeout(() => state.lanes.draw(), 60);
    });
    byId("cc-fit").addEventListener("click", () => state.graph && state.graph.fit());
    byId("cc-graph-table-details").addEventListener("toggle", () => {
      if (!state.model || state.tab !== "graph") return;
      const { nodes, links } = graphData();
      renderGraphTable(nodes, links);
    });
    byId("cc-relayout").addEventListener("click", () => { if (state.graph) { state.graph.positions.clear(); state.graph.viewKey = null; renderGraph(); } });
    byId("cc-graph-layout").value = state.graphLayout;
    byId("cc-graph-layout").addEventListener("change", (event) => {
      state.graphLayout = GRAPH_LAYOUTS.includes(event.target.value) ? event.target.value : "columns";
      setParam("layout", state.graphLayout);
      if (state.graph) { state.graph.setLayout(state.graphLayout); state.graph.positions.clear(); renderGraph(); }
    });
    byId("cc-zoom-in").addEventListener("click", () => state.graph && state.graph.zoom(1.25));
    byId("cc-zoom-out").addEventListener("click", () => state.graph && state.graph.zoom(0.8));
    byId("cc-lanes-reset").addEventListener("click", () => state.lanes && state.lanes.reset());
    ["cc-alert-severity", "cc-alert-detection", "cc-alert-cycle"].forEach((id) => byId(id).addEventListener("change", () => {
      state.alertFilter = { severity: byId("cc-alert-severity").value, detection: byId("cc-alert-detection").value, cycle: byId("cc-alert-cycle").value };
      renderDetection();
    }));
    byId("cc-inspector-toggle").addEventListener("click", () => {
      const aside = byId("cc-inspector");
      const collapsed = aside.classList.toggle("collapsed");
      byId("cc-inspector-toggle").textContent = collapsed ? "Show" : "Hide";
      byId("cc-inspector-toggle").setAttribute("aria-expanded", String(!collapsed));
      document.querySelector(".cc-workspace").classList.toggle("inspector-collapsed", collapsed);
      if (state.tab === "graph" && state.graph) setTimeout(() => { renderGraph(); state.graph.fit(); }, 50);
    });
    byId("cc-open-file").addEventListener("change", async (event) => {
      const [file] = event.target.files;
      event.target.value = "";
      if (!file) return;
      try {
        const projection = C.validate(JSON.parse(await file.text()));
        state.source = "file";
        state.loadToken += 1; // a publication read still in flight must not replace the opened file
        if (state.abortLoad) state.abortLoad();
        state.model = null;
        state.sha = null;
        stopPlay();
        if (state.graph) state.graph.positions.clear();
        showConsole(true);
        apply(projection);
      } catch (error) {
        byId("cc-file-status").textContent = `Rejected: ${error.message}. Nothing was loaded.`;
      }
    });
    byId("cc-download").addEventListener("click", () => {
      if (!state.projection) return;
      const blob = new Blob([JSON.stringify(state.projection, null, 1)], { type: "application/json" });
      const link = h("a", { href: URL.createObjectURL(blob), download: `ardex-campaign-${state.projection.campaign.branch}.json` });
      document.body.append(link);
      link.click();
      setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
    });
    document.addEventListener("keydown", (event) => {
      if (byId("campaign-console").hidden) return;
      if (document.querySelector("dialog[open]")) return; // the open dialog owns the keyboard
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName);
      if (event.key === "/" && !typing) { event.preventDefault(); byId("cc-search").focus(); }
      if (event.key === "Escape" && state.selected) clearSelection();
    });
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state.tab === "timeline" && state.lanes) state.lanes.draw();
        if (state.tab === "graph" && state.graph && state.model) renderGraph();
      }, 150);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stopPlay(); else poll(); });
  }

  function tick() {
    document.querySelectorAll("#campaign-console time[data-rel]").forEach((node) => {
      node.textContent = C.relative(Number(node.dataset.rel), Date.now());
    });
    renderLive();
  }

  // The standalone report embeds its data gzip-compressed and base64-encoded (or plain JSON with --uncompressed).
  // Decompression is local (DecompressionStream) and bounded; nothing is fetched.
  const MAX_EMBEDDED_BYTES = 32 * 1024 * 1024;
  async function embeddedText(node) {
    if (node.dataset.encoding !== "gzip+base64") return node.textContent;
    if (typeof DecompressionStream !== "function") throw new Error("decompression-unavailable");
    const binary = atob(node.textContent.trim());
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_EMBEDDED_BYTES) { reader.cancel(); throw new Error("embedded-data-too-large"); }
      chunks.push(value);
    }
    const joined = new Uint8Array(total);
    let offset = 0;
    chunks.forEach((chunk) => { joined.set(chunk, offset); offset += chunk.length; });
    return new TextDecoder("utf-8", { fatal: true }).decode(joined);
  }

  async function startEmbedded(node) {
    state.source = "report"; // set before decoding, so nothing writes the address meanwhile
    try {
      const report = JSON.parse(await embeddedText(node));
      if (!report || report.schema_version !== "ardex.campaign-report/1" || typeof report.generated_at !== "string") throw new Error("invalid-report");
      const projection = C.validate(report.projection);
      state.source = "report";
      state.report = report;
      const select = byId("cc-campaign");
      put(select, h("option", { value: projection.campaign.branch, text: `${projection.campaign.branch} · ${projection.status === "data" ? `${projection.items.length} records` : projection.status}` }));
      select.disabled = true;
      document.body.classList.add("report-mode");
      showConsole(true);
      apply(projection);
    } catch (error) {
      showConsole(true);
      byId("cc-empty").hidden = false;
      byId("cc-body").hidden = true;
      byId("cc-empty-title").textContent = "This report could not be read";
      byId("cc-empty-text").textContent = error.message === "decompression-unavailable"
        ? "This browser cannot decompress the embedded data (no DecompressionStream). Open the report in a current browser, or regenerate it with `ardex report --uncompressed`. Nothing is displayed."
        : `Embedded data rejected (${error.message}). Nothing is displayed.`;
    }
  }

  function start() {
    if (!byId("campaign-console")) return;
    setupControls();
    const embedded = byId("ardex-embedded-campaign");
    if (embedded) {
      startEmbedded(embedded);
      setInterval(tick, 1000);
      return;
    }
    const view = params.get("view");
    if (view === "situation" || params.get("profile") === "offline") showConsole(false);
    else {
      // Served pages are usable at once: show the console with its starting state before the first read.
      if (SERVED) { showConsole(true); showEmpty("waiting"); }
      poll();
      state.pollTimer = setInterval(poll, POLL_SECONDS * 1000);
    }
    setInterval(tick, 1000);
    document.querySelectorAll("[data-view-link]").forEach((link) => link.addEventListener("click", (event) => {
      event.preventDefault();
      const campaign = link.dataset.viewLink === "campaign";
      const url = new URL(window.location.href);
      url.searchParams.set("view", campaign ? "campaign" : "situation");
      window.history.replaceState(null, "", url);
      state.userView = campaign ? "campaign" : "situation";
      if (campaign) {
        showConsole(true);
        if (!state.model) { showEmpty(SERVED ? "waiting" : "unpublished"); poll(); }
        if (!state.pollTimer) state.pollTimer = setInterval(poll, POLL_SECONDS * 1000);
        renderAll();
      } else showConsole(false);
    }));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
