// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  "use strict";

  const C = window.ArdexCampaign;
  const G = window.ArdexCampaignGraph;
  const byId = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  // Served by `ardex ui` (loopback HTTP): read the live JSON API. Opened as a file: read published envelopes.
  const SERVED = /^https?:$/.test(window.location.protocol);
  const POLL_SECONDS = SERVED ? 2 : 3;
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const TABS = [
    ["overview", "Live overview"], ["graph", "Relationship graph"], ["dna", "Attack Path DNA"],
    ["timeline", "Timeline"], ["detection", "Detection & alerts"], ["defense", "Defense lifecycle"],
    ["findings", "Findings"], ["evidence", "Evidence"], ["report", "Mission report"], ["provenance", "Data & provenance"],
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

  const state = {
    index: null, entries: [], branch: null, model: null, projection: null, sha: null, source: null,
    tab: TABS.some(([id]) => id === params.get("tab")) ? params.get("tab") : "overview",
    stepIndex: null, following: true, playing: false, playTimer: null, filters: C.defaultFilters(),
    selected: null, pulse: new Set(), freshUntil: new Map(), feedGroup: "all",
    layers: new Set(Object.entries(GRAPH_LAYERS).filter(([, layer]) => layer.on).map(([key]) => key)),
    alertFilter: { severity: "", detection: "", cycle: "" }, evidenceSource: "", docPath: null,
    graph: null, lanes: null, lastIndexError: null, history: [], kpiValues: new Map(), pollTimer: null,
    inspectorOpen: true,
    // The operator's explicit view choice; polling never overrides "situation".
    userView: params.get("view") === "situation" || params.get("profile") === "offline" ? "situation" : params.get("view"),
  };

  // ---------- DOM helpers ----------
  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([key, value]) => {
        if (value === undefined || value === null || value === false) return;
        if (key === "class") node.className = value;
        else if (key === "text") node.textContent = value;
        else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
        else if (key === "dataset") Object.assign(node.dataset, value);
        else node.setAttribute(key, value === true ? "" : String(value));
      });
    }
    children.flat().forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return node;
  }
  function put(node, ...children) {
    node.replaceChildren(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
    return node;
  }
  const chip = (label, cls = "") => h("span", { class: `chip ${cls}`.trim(), text: label });
  const slug = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const kindLabel = (kind) => C.KIND_LABELS[kind] || kind;
  const roleLabel = (role) => C.ROLE_LABELS[role] || role || "unattributed";
  const tlpClass = (tlp) => `tlp-${slug(tlp.replace("TLP:", ""))}`;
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
  function truncate(value, max) {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  }

  // ---------- Loading ----------
  let request = 0;
  function readScript(name) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const url = new URL(`published/${name}`, document.baseURI);
      url.searchParams.set("read", `${Date.now()}-${++request}`);
      script.src = url.href;
      let data;
      let received = false;
      script.addEventListener("ardex-publication", (event) => { if (!received) { received = true; data = event.detail; } });
      script.onload = () => { script.remove(); received ? resolve(data) : reject(new Error("invalid-publication")); };
      script.onerror = () => { script.remove(); reject(new Error("publication-unavailable")); };
      document.head.append(script);
    });
  }

  async function readJson(path) {
    let response;
    try {
      response = await fetch(path, { cache: "no-store", credentials: "same-origin", headers: { Accept: "application/json" } });
    } catch (error) {
      throw new Error("server-unreachable");
    }
    if (response.status === 404) throw new Error("publication-unavailable");
    if (!response.ok) throw new Error(`server-http-${response.status}`);
    return response.json();
  }
  const readIndex = () => (SERVED ? readJson("api/campaigns") : readScript("campaigns.js"));
  const readProjection = (entry) => (SERVED
    ? readJson(`api/campaign?branch=${encodeURIComponent(entry.branch)}`) : readScript(entry.file));

  function clearModel() {
    state.model = null;
    state.projection = null;
    state.sha = null;
    state.selected = null;
  }

  async function poll() {
    if (state.source === "file" || state.source === "report") return;
    try {
      const index = C.validateIndex(await readIndex());
      state.index = index;
      state.lastIndexError = null;
      state.entries = index.campaigns;
      renderCampaignPicker();
      if (!state.branch || !state.entries.some((entry) => entry.branch === state.branch)) {
        const preferred = params.get("campaign");
        const pick = state.entries.find((entry) => entry.branch === preferred) ||
          state.entries.find((entry) => entry.status === "data") || state.entries[0];
        state.branch = pick ? pick.branch : null;
        if (pick) byId("cc-campaign").value = pick.branch;
      }
      const entry = state.entries.find((value) => value.branch === state.branch);
      if (entry && entry.sha256 && entry.sha256 !== state.sha) await loadCampaign(entry);
      else if (entry && !entry.sha256) { clearModel(); showEmpty(entry.status === "pending" ? "pending" : "error", entry); }
      else if (!entry) { clearModel(); showEmpty("waiting"); }
      if (state.userView !== "situation") showConsole(true);
    } catch (error) {
      state.lastIndexError = error.message;
      if (!state.model) {
        if (SERVED) { if (state.userView !== "situation") showConsole(true); showEmpty("disconnected"); }
        else if (state.userView === "campaign") { showConsole(true); showEmpty("unpublished"); }
        else showConsole(false);
      }
    }
    renderLive();
  }

  async function loadCampaign(entry) {
    const value = await readProjection(entry);
    const projection = C.validate(value);
    state.sha = entry.sha256;
    state.source = "publication";
    apply(projection);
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
  }

  function showConsole(campaign) {
    byId("campaign-console").hidden = !campaign;
    if (byId("situation-root")) byId("situation-root").hidden = campaign;
    document.body.classList.toggle("campaign-active", campaign);
    if (state.source !== "report") document.title = campaign ? "ARDEX | Campaign console" : "ARDEX | Read-only situation dashboard";
    document.querySelectorAll("[data-view-link]").forEach((link) => {
      if ((link.dataset.viewLink === "campaign") === campaign) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  const ERROR_HINTS = {
    "campaign-ref-not-found": "The branch does not exist yet. It is picked up automatically once it is created.",
    "campaign-policy-missing": "The policy branch has no ardex-data.json. Check --policy-branch.",
    "campaign-mode-not-synthetic": "The branch contains operation-mode records; this interface refuses them.",
    "campaign-git-failed": "Git could not read the repository. Check that Git is installed and the checkout is intact.",
    "git-not-found": "Git is not installed or not on PATH. Install Git, then restart `ardex ui`.",
    "campaign-repository-missing": "The selected folder is not the top of a Git checkout.",
  };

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
    } else if (kind === "waiting") {
      const status = repository ? repository.status : null;
      const variable = (server && server.environment_variable) || "ARDEX_DATA_REPO";
      if (status === "missing") {
        emptyContent("Waiting for an ardex-data repository",
          `No ardex-data checkout was found (looked for: ${(repository.candidates || []).join(", ") || "ardex-data"}). Clone or create it next to the ardex checkout, or point the interface at it. ${auto}`,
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
      if (state.lastIndexError) {
        label = SERVED ? "DISCONNECTED" : "READ ERROR"; cls = "stale";
        text = SERVED ? `The local ARDEX web interface is not answering (${state.lastIndexError}); showing the last valid generation and reconnecting automatically.`
          : `Last read failed (${state.lastIndexError}); showing the last valid generation.`;
      }
    } else if (state.lastIndexError) {
      if (SERVED) { label = "DISCONNECTED"; cls = "stale"; text = `The local ARDEX web interface is not answering (${state.lastIndexError}). Reconnecting automatically.`; }
      else { label = "NOT PUBLISHED"; cls = "stale"; text = "No campaign publication found next to this page. Start `ardex ui` for the live interface."; }
    }
    if (state.model && !state.following && state.source !== "report") { label += " · PAUSED"; }
    pill.textContent = label;
    pill.className = `live-pill ${cls}${state.following ? "" : " paused"}`;
    detail.textContent = text;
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
        onclick: () => selectTab(tab) }, h("span", { class: "kpi-label", text: label }), h("strong", { id: `kpi-${id}-value`, text: "0" }),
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

  function selectTab(tab) {
    state.tab = tab;
    document.querySelectorAll(".cc-tabs [role=tab]").forEach((button) => {
      const active = button.dataset.tab === tab;
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll(".cc-panel").forEach((panel) => { panel.hidden = panel.id !== `cc-panel-${tab}`; });
    renderTab();
  }

  function renderTab() {
    if (!state.model) return;
    const renderers = { overview: renderOverview, graph: renderGraph, dna: renderDna, timeline: renderTimeline,
      detection: renderDetection, defense: renderDefense, findings: renderFindings, evidence: renderEvidence,
      report: renderReport, provenance: renderProvenance };
    (renderers[state.tab] || renderOverview)();
  }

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
    put(list, ...entries.slice(0, 80).map((entry) => h("li", {
      class: `feed-item kind-${entry.kind}${isFresh(entry.id) ? " fresh" : ""}${entry.id === state.selected ? " selected" : ""}${entry.kind === "alert" ? ` sev-${slug(entry.body.severity)}` : ""}`,
    }, h("button", { type: "button", class: "feed-button", onclick: () => select(entry.id) },
      h("span", { class: "feed-time" }, h("strong", { text: C.formatClock(entry.t) }), h("small", { text: C.formatDate(entry.t) })),
      h("span", { class: `feed-dot kind-${entry.kind}`, "aria-hidden": "true" }),
      h("span", { class: "feed-body" },
        h("span", { class: "feed-meta" }, chip(kindLabel(entry.kind), `kind kind-${entry.kind}`), entry.role ? chip(roleLabel(entry.role), "role") : null,
          entry.status && entry.kind !== "activity" ? chip(entry.status, `status status-${slug(entry.status)}`) : null,
          entry.kind === "activity" && entry.body.action ? chip(entry.body.action, `status action-${entry.body.action}`) : null),
        h("strong", { class: "feed-title", text: entry.kind === "alert" || entry.kind === "transition" ? C.itemLabel(entry) : truncate(entry.title, entry.kind === "commit" ? 130 : 160) }),
        entry.summary && entry.kind !== "commit" ? h("span", { class: "feed-summary", text: truncate(entry.summary, 240) }) : null)))));
    if (entries.length > 80) list.append(h("li", { class: "feed-more muted", text: `${entries.length - 80} older entries — scrub the timeline or filter to see them.` }));
    if (!entries.length) list.append(h("li", { class: "empty-row", text: "Nothing at the cursor with the current filters. Empty is not evidence of no activity." }));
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

  function renderQuestions(items, cut) {
    const root = byId("cc-questions");
    const questions = [];
    latestQualifications(items).forEach((item) => {
      (item.body.open_questions || []).forEach((question) => questions.push({ item, question }));
    });
    put(root, ...(questions.length ? questions.slice(0, 12).map(({ item, question }) => {
      const due = C.parseTime(question.due_at);
      const overdue = Number.isFinite(due) && Number.isFinite(cut) && due < cut;
      return h("li", { class: overdue ? "overdue" : "" }, h("button", { type: "button", class: "link-button", text: truncate(question.question, 140), onclick: () => select(item.id) }),
        h("small", { text: `${question.owner_role ? `${roleLabel(question.owner_role)} · ` : ""}due ${Number.isFinite(due) ? C.formatUtc(due, false) : "unspecified"}${overdue ? " · past due at cursor" : ""}` }));
    }) : [h("li", { class: "muted", text: "No open questions recorded at the cursor." })]));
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

  // ---------- Graph ----------
  function graphData() {
    const model = state.model;
    const cut = cursor();
    const allowed = new Set();
    state.layers.forEach((layer) => GRAPH_LAYERS[layer].kinds.forEach((kind) => allowed.add(kind)));
    const filtersNoKind = { ...state.filters, kinds: [] };
    const nodes = [];
    const map = new Map();
    const latest = latestQualifications(model.items.filter((item) => C.matches(item, filtersNoKind, cut)));
    const verdictBySubject = new Map();
    latest.forEach((item, subject) => verdictBySubject.set(subject, item.body.verdict));
    const add = (node) => { if (!map.has(node.id)) { map.set(node.id, node); nodes.push(node); } };
    model.items.forEach((item) => {
      if (!allowed.has(item.kind) || (item.kind === "stix" && item.body.type === "relationship")) return;
      if (!C.matches(item, filtersNoKind, cut)) return;
      const verdict = item.kind === "qualification" ? item.body.verdict : verdictBySubject.get(item.id);
      add({ id: item.id, kind: item.kind, stixType: item.body.type, label: C.shortTitle(item), fullLabel: C.itemLabel(item),
        kindLabel: item.kind === "stix" ? `STIX ${item.body.type}` : kindLabel(item.kind),
        ring: verdict ? G.VERDICT[verdict] : null, dashed: item.kind === "dna-node" && item.hypothesis,
        dim: item.kind === "qualification" && latest.get((item.body.subject_refs || [])[0]) !== item });
    });
    const groupOf = new Map();
    if (state.layers.has("alerts")) {
      model.alerts.forEach((item) => {
        if (!C.matches(item, filtersNoKind, cut)) return;
        const key = `alerts:${item.body.detection_key}`;
        groupOf.set(item.id, key);
        if (!map.has(key)) add({ id: key, kind: "alert-group", label: `${item.body.detection_key}`, fullLabel: `Alerts fired by ${item.body.detection_key}`, kindLabel: "Alert group", weight: 0, badge: "0", detection: item.body.detection_key });
        const node = map.get(key);
        node.weight += 1;
        node.badge = String(node.weight);
        node.label = `${node.weight} alerts`;
      });
    }
    if (state.layers.has("evidence")) {
      model.evidence.forEach((list, source) => {
        list.forEach((item) => {
          if (!C.matches(item, filtersNoKind, cut)) return;
          const key = `evidence:${source}`;
          groupOf.set(item.id, key);
          if (!map.has(key)) add({ id: key, kind: "evidence-group", label: source, fullLabel: `Evidence manifests from ${source}`, kindLabel: "Evidence source", weight: 0 });
          map.get(key).weight += 1;
          map.get(key).badge = String(map.get(key).weight);
        });
      });
    }
    const links = [];
    const seen = new Set();
    model.links.forEach((entry) => {
      const source = map.has(entry.source) ? entry.source : groupOf.get(entry.source);
      const target = map.has(entry.target) ? entry.target : groupOf.get(entry.target);
      if (!source || !target || source === target || !map.has(source) || !map.has(target)) return;
      const key = `${source}|${target}`;
      if (seen.has(key)) return;
      seen.add(key);
      links.push({ ...entry, id: key, source, target });
    });
    return { nodes, links };
  }

  function renderGraph() {
    const layers = byId("cc-graph-layers");
    if (!layers.children.length) {
      put(layers, ...Object.entries(GRAPH_LAYERS).map(([key, layer]) => h("label", { class: "layer" },
        h("input", { type: "checkbox", checked: state.layers.has(key), onchange: (event) => {
          if (event.target.checked) state.layers.add(key); else state.layers.delete(key);
          renderGraph();
        } }), ` ${layer.label}`)));
    }
    if (!state.graph) {
      state.graph = new G.ForceGraph(byId("cc-graph-canvas"), { idPrefix: "ccg", label: "Campaign relationship graph",
        onSelect: (id) => (id ? select(id, { fromGraph: true }) : clearSelection()) });
    }
    const { nodes, links } = graphData();
    const pulse = new Set(nodes.filter((node) => isFresh(node.id)).map((node) => node.id));
    state.graph.set(nodes, links, { pulse });
    state.graph.highlight(state.selected);
    byId("cc-graph-count").textContent = `${nodes.length} nodes · ${links.length} links at the cursor`;
    renderLegend(nodes);
  }

  function renderLegend(nodes) {
    const counts = new Map();
    nodes.forEach((node) => {
      const key = node.kind === "stix" ? `stix:${node.stixType}` : node.kind;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const legend = byId("cc-graph-legend");
    put(legend, ...Array.from(counts.entries()).sort().map(([key, count]) => {
      const [kind, stixType] = key.split(":");
      const style = G.styleOf({ kind, stixType });
      const swatch = h("span", { class: `swatch shape-${style.shape}`, "aria-hidden": "true" });
      swatch.style.setProperty("--swatch", style.color);
      return h("span", { class: "legend-entry" }, swatch, `${stixType ? `STIX ${stixType}` : kindLabel(kind)} (${count})`);
    }), h("span", { class: "legend-entry" }, h("span", { class: "swatch ring-suspicious", "aria-hidden": "true" }), "Ring: suspicious"),
    h("span", { class: "legend-entry" }, h("span", { class: "swatch ring-compromised", "aria-hidden": "true" }), "Ring: compromised"),
    h("span", { class: "legend-entry" }, h("span", { class: "swatch ring-legitimate", "aria-hidden": "true" }), "Ring: legitimate"));
  }

  // ---------- DNA ----------
  function renderDna() {
    const root = byId("cc-dna");
    const cut = cursor();
    const list = state.model.dna.filter((item) => C.matches(item, { ...state.filters, kinds: [] }, cut));
    if (!list.length) { put(root, h("p", { class: "empty-row", text: "No Attack Path DNA revision at the cursor." })); return; }
    put(root, ...list.map((dna) => {
      const flow = h("div", { class: "dna-canvas" });
      G.dnaFlow(flow, dna, {
        key: C.nodeKey,
        coverage: (node) => {
          const id = `${dna.path}#${C.nodeKey(node.node_id)}`;
          const items = (state.model.incoming.get(id) || []).filter((entry) => entry.type === "mitigates")
            .map((entry) => state.model.byId.get(entry.source)).filter((item) => item && (!Number.isFinite(cut) || !Number.isFinite(item.t) || item.t <= cut));
          return { count: items.length, label: Array.from(new Set(items.map((item) => kindLabel(item.kind)))).join(", ") };
        },
        onSelect: (node) => select(`${dna.path}#${C.nodeKey(node.node_id)}`),
      });
      const coverage = Array.isArray(dna.body.cross_platform_coverage) ? dna.body.cross_platform_coverage : [];
      const nodeIds = (dna.body.nodes || []).map((node) => C.nodeKey(node.node_id));
      const short = (value) => C.nodeKey(value).split("-")[0];
      return h("article", { class: "panel dna-card" },
        h("div", { class: "section-heading" }, h("h2", { text: `DNA · ${dna.body.dna_key || dna.title}` }),
          h("span", { class: "chips" }, handlingChips(dna.handling), chip(`revision ${String(dna.body.revision_id || "").slice(0, 8)}`),
            h("button", { type: "button", class: "link-button", text: "Inspect record", onclick: () => select(dna.id) }))),
        h("p", { class: "lead", text: dna.body.behavioral_objective || "" }),
        flow,
        h("p", { class: "muted small", text: "Solid boxes: observed behavior. Dashed boxes: hypotheses (unobserved). Edges keep their recorded type and status (observed / inferred); none is a proven causal chain. Coverage counts defensive items that reference the node, not verified protection." }),
        coverage.length ? h("div", { class: "table-wrap" }, h("table", { class: "matrix" },
          h("caption", { text: "Cross-platform coverage — observed vs unobservable per platform" }),
          h("thead", {}, h("tr", {}, h("th", { text: "Platform" }), ...nodeIds.map((id) => h("th", { title: id, text: short(id) })), h("th", { text: "Reason" }))),
          h("tbody", {}, ...coverage.map((row) => h("tr", {}, h("th", { scope: "row", text: row.platform_key || "?" }),
            ...nodeIds.map((id) => {
              const observed = (row.node_refs_observed || []).some((ref) => C.nodeKey(ref) === id || ref === short(id));
              const unobserved = (row.node_refs_unobserved || []).some((ref) => C.nodeKey(ref) === id || ref === short(id));
              return h("td", { class: observed ? "cell-observed" : unobserved ? "cell-unobserved" : "cell-none", text: observed ? "observed" : unobserved ? "blind" : "–" });
            }), h("td", { class: "small", text: row.reason || "" })))))) : null,
        h("div", { class: "dna-lists" },
          listBlock("Invariants", dna.body.invariants), listBlock("Alternative explanations", dna.body.alternative_explanations),
          listBlock("Refutation conditions", dna.body.refutation_conditions), listBlock("Coverage limits", dna.body.coverage_limits),
          listBlock("Unknowns", (dna.body.unknowns || []).map((entry) => (typeof entry === "object" ? `${entry.subject || ""}: ${entry.mapping_status || ""} — ${entry.reason || ""}` : entry)))));
    }));
  }
  function listBlock(title, values) {
    if (!Array.isArray(values) || !values.length) return null;
    return h("details", { class: "list-block", open: values.length <= 4 }, h("summary", { text: `${title} (${values.length})` }),
      h("ul", {}, ...values.map((value) => h("li", { text: typeof value === "string" ? value : JSON.stringify(value) }))));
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
    put(byId("cc-alert-rows"), ...filtered.slice(0, 250).map((a) => h("tr", { class: `sev-row sev-${slug(a.body.severity)}${isFresh(a.id) ? " fresh" : ""}${a.id === state.selected ? " selected" : ""}` },
      h("td", { class: "nowrap", text: C.formatUtc(a.t) }), h("td", { text: String(a.body.cycle) }), h("td", {}, chip(a.body.severity, `sev sev-${slug(a.body.severity)}`)),
      h("td", { text: a.body.detection_key }), h("td", { class: "mono small", text: a.body.dedup_key || "" }),
      h("td", {}, h("button", { type: "button", class: "link-button", text: truncate(subjectText(a.body.subject) || a.body.triage_note, 160), onclick: () => select(a.id) })))));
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

  // ---------- Defense ----------
  function renderDefense() {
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
            last ? h("small", { class: "muted", text: `${last.body.from_status} → ${last.body.to_status} · ${C.formatUtc(last.t, false)}` }) : null);
        }));
    }));
    // Decision chain
    const items = visibleItems();
    const proposals = items.filter((item) => item.kind === "proposal").sort((a, b) => a.t - b.t);
    const find = (kind, predicate) => items.find((item) => item.kind === kind && predicate(item));
    put(byId("cc-decision-rows"), ...proposals.map((proposal) => {
      const decision = find("c2-decision", (item) => item.body.proposal_ref === proposal.path) || model.resolve(proposal.body.c2_decision_ref);
      const releases = items.filter((item) => item.kind === "release" && item.body.proposal_revision_ref === proposal.path);
      const executions = items.filter((item) => item.kind === "execution" && (item.body.exact_proposal_ref === proposal.path ||
        releases.some((release) => item.body.release_ref === release.path)));
      const cell = (item, text) => (item ? h("button", { type: "button", class: "link-button", onclick: () => select(item.id) }, text, h("small", { text: ` ${C.formatUtc(item.t, false)}` })) : h("span", { class: "muted", text: "—" }));
      return h("tr", {}, h("td", {}, cell(proposal, `${proposal.body.proposal_key || ""} ${truncate(proposal.body.title, 90)}`)),
        h("td", {}, decision && C.matches(decision, state.filters, cut) ? cell(decision, decision.body.decision || "decision") : h("span", { class: "muted", text: "—" })),
        h("td", {}, ...(releases.length ? releases.map((release) => cell(release, release.body.decision || "release")) : [h("span", { class: "muted", text: "no release recorded" })])),
        h("td", {}, ...(executions.length ? executions.map((execution) => cell(execution, execution.body.outcome || "execution")) : [h("span", { class: "muted", text: "no execution recorded" })])));
    }));
    byId("cc-decision-caption").textContent = `${proposals.length} proposals at the cursor. An approval or a recorded execution is not proof of effect; see test outcomes and validation gaps in the inspector.`;
  }

  // ---------- Findings ----------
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
        h("small", { class: "muted", text: `Decided ${C.formatUtc(item.t)} · impact ${(item.body.impact && item.body.impact.status) || "unknown"}` }),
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
    put(byId("cc-evidence-rows"), ...rows.slice(0, 300).map((item) => {
      const collection = item.body.collection || {};
      return h("tr", { class: `${isFresh(item.id) ? "fresh" : ""}${item.id === state.selected ? " selected" : ""}` },
        h("td", { class: "nowrap", text: C.formatUtc(item.t) }), h("td", { text: item.source_group }),
        h("td", {}, h("button", { type: "button", class: "link-button", text: truncate(item.body.original_name || item.title, 110), onclick: () => select(item.id) })),
        h("td", {}, chip(`${collection.outcome || "unrecorded"}${collection.http_status ? ` ${collection.http_status}` : ""}`, /success/.test(collection.outcome || "") ? "ok" : "warn")),
        h("td", { class: "nowrap", text: item.body.original_byte_length !== undefined ? `${item.body.original_byte_length} B` : "?" }),
        h("td", { class: "mono small", text: String(item.body.original_sha256 || "").slice(0, 16) }),
        h("td", { text: item.custody_present ? "receipt" : "missing" }), h("td", {}, handlingChips(item.handling)));
    }));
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

  // ---------- Inspector ----------
  function select(id, { fromGraph = false } = {}) {
    state.selected = id;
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
      h("ul", { class: "insp-links" }, ...entries.slice(0, 120).map((entry) => {
        const other = model.byId.get(direction === "out" ? entry.target : entry.source);
        if (!other) return null;
        return h("li", {}, chip(entry.type, "link-type"), " ", h("button", { type: "button", class: "link-button", text: `${kindLabel(other.kind)}: ${truncate(C.itemLabel(other), 90)}`, onclick: () => select(other.id) }));
      }))) : null;
    const taxonomy = item.taxonomy ? Object.entries(item.taxonomy).map(([name, value]) => chip(`${name.toUpperCase()}: ${value.status}${value.ids.length ? ` (${value.ids.join(", ")})` : ""}`, value.status === "unknown" ? "warn" : "")) : [];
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
      item.summary ? h("p", { class: "insp-summary", text: item.summary }) : null,
      item.note ? h("p", { class: "warn-note", text: item.note }) : null,
      h("div", { class: "insp-actions" },
        h("button", { type: "button", text: "Show in graph", onclick: () => { selectTab("graph"); setTimeout(() => state.graph && state.graph.center(id), 60); } }),
        Number.isFinite(item.t) ? h("button", { type: "button", text: "Move cursor here", onclick: () => setCursorTime(item.t) }) : null,
        ...docRefs.map((path) => h("button", { type: "button", text: "Open document", onclick: () => openDocument(path) }))),
      linkList("References", out, "out"), linkList("Referenced by", inc, "in"),
      unresolved.length ? h("details", {}, h("summary", { text: `Unresolved references (${unresolved.length})` }),
        h("p", { class: "muted small", text: "Raw evidence, work files and unpublished records are referenced by path only; they are not read or displayed." }),
        h("ul", { class: "insp-links mono small" }, ...unresolved.slice(0, 80).map((ref) => h("li", { text: ref })))) : null,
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

  function setupControls() {
    const tabs = byId("cc-tabs");
    put(tabs, ...TABS.map(([id, label]) => h("button", { type: "button", role: "tab", id: `cc-tab-${id}`, dataset: { tab: id },
      "aria-controls": `cc-panel-${id}`, "aria-selected": String(id === state.tab), tabindex: id === state.tab ? 0 : -1, text: label, onclick: () => selectTab(id) })));
    tabs.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const index = TABS.findIndex(([id]) => id === state.tab);
      const next = event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
      selectTab(TABS[next][0]);
      byId(`cc-tab-${TABS[next][0]}`).focus();
      event.preventDefault();
    });
    document.querySelectorAll(".cc-panel").forEach((panel) => { panel.hidden = panel.id !== `cc-panel-${state.tab}`; });
    put(byId("cc-role"), h("option", { value: "", text: "All roles" }), ...C.ROLES.map((role) => h("option", { value: role, text: roleLabel(role) })));
    put(byId("cc-tlp"), h("option", { value: "", text: "All TLP" }), ...C.TLP.map((value) => h("option", { value, text: value })));
    put(byId("cc-pap"), h("option", { value: "", text: "All PAP" }), ...C.PAP.map((value) => h("option", { value, text: value })));
    let searchTimer = null;
    byId("cc-search").addEventListener("input", (event) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { state.filters.search = event.target.value.trim(); renderAll(); }, 180);
    });
    byId("cc-role").addEventListener("change", (event) => { state.filters.roles = event.target.value ? [event.target.value] : []; renderAll(); });
    byId("cc-tlp").addEventListener("change", (event) => { state.filters.tlp = event.target.value ? [event.target.value] : []; renderAll(); });
    byId("cc-pap").addEventListener("change", (event) => { state.filters.pap = event.target.value ? [event.target.value] : []; renderAll(); });
    byId("cc-reset").addEventListener("click", () => {
      state.filters = C.defaultFilters();
      ["cc-search", "cc-role", "cc-tlp", "cc-pap"].forEach((id) => { byId(id).value = ""; });
      renderAll();
    });
    byId("cc-campaign").addEventListener("change", async (event) => {
      state.branch = event.target.value;
      state.sha = null;
      state.model = null;
      state.source = "publication";
      if (state.graph) state.graph.positions.clear();
      state.kpiValues.clear();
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
      if (state.tab === "graph" && state.graph) setTimeout(() => state.graph.fit(), 60);
      if (state.tab === "timeline" && state.lanes) setTimeout(() => state.lanes.draw(), 60);
    });
    byId("cc-fit").addEventListener("click", () => state.graph && state.graph.fit());
    byId("cc-relayout").addEventListener("click", () => { if (state.graph) { state.graph.positions.clear(); renderGraph(); } });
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
      if (state.tab === "graph" && state.graph) setTimeout(() => state.graph.fit(), 50);
    });
    byId("cc-open-file").addEventListener("change", async (event) => {
      const [file] = event.target.files;
      event.target.value = "";
      if (!file) return;
      try {
        const projection = C.validate(JSON.parse(await file.text()));
        state.source = "file";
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
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName);
      if (event.key === "/" && !typing) { event.preventDefault(); byId("cc-search").focus(); }
      if (event.key === "Escape" && state.selected) clearSelection();
    });
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (state.tab === "timeline" && state.lanes) state.lanes.draw(); }, 150);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stopPlay(); else poll(); });
  }

  function tick() {
    byId("cc-clock").textContent = C.formatClock(Date.now());
    document.querySelectorAll("#campaign-console time[data-rel]").forEach((node) => {
      node.textContent = C.relative(Number(node.dataset.rel), Date.now());
    });
    renderLive();
  }

  function startEmbedded(node) {
    try {
      const report = JSON.parse(node.textContent);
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
      byId("cc-empty-text").textContent = `Embedded data rejected (${error.message}). Nothing is displayed.`;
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
