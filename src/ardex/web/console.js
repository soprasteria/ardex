// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  "use strict";
  // ARDEX Console (decisions 0021 and 0023): chat with the ARDEX assistant about one campaign. Served by
  // `ardex ui --assistant-config` only. The session token comes from the shell (this tab's session storage); the
  // running mode and the TLP/PAP ceilings come from the application bar and travel with every prompt, and the server
  // enforces them. The assistant only reads; replies are model output rendered as inert text, never HTML.
  const { h, put } = window.ArdexUI;
  const Shell = window.ArdexShell;
  const byId = (id) => document.getElementById(id);
  const SERVED = /^https?:$/.test(window.location.protocol);
  const HEADER = "X-ARDEX-Session";
  const SCHEMA = "ardex.prompt/1";
  const params = new URLSearchParams(window.location.search);
  const RECORDED = { learning: "paperwork", training: "training", operation: "operation" };
  const MODE_TEXT = {
    paperwork: "Paperwork mode: ARDEX takes no action on any system; only data and repository files may change.",
    training: "Training mode: ARDEX may interact fully with the lab environment built for it, never with production.",
    operation: "Operation mode: production. Every action needs your explicit approval before it runs.",
  };
  const HINTS = {
    busy: "A prompt is still being answered. Wait for it, or stop it.",
    "limit-reached": "This server session reached its prompt limit. Restart ardex ui for a new session.",
    "prompt-context-stale": "The campaign changed after you sent the prompt. Send it again to ask about the current data.",
    "prompt-text-invalid": "The prompt is empty or too long.",
    "prompt-profile-unknown": "That model profile is not configured.",
    "prompt-settings-invalid": "The running mode or TLP/PAP selection is not valid.",
    "assistant-mode-refused": "The assistant answers only about paperwork and training campaigns, never operation data.",
    "assistant-mode-mismatch": "This running mode does not fit the campaign: training needs a training campaign. Choose paperwork, or another campaign.",
    "assistant-operation-unavailable": "Operation mode needs an approval for every action, and the approval service does not exist yet.",
    "assistant-session-invalid": "This tab has no assistant session. Open the address that ardex ui printed in its terminal.",
    "assistant-provider-denied": "The model provider refused the credential. Check the vault entry for this profile.",
    "assistant-provider-rate-limited": "The model provider is rate limiting. Try again later.",
    "assistant-provider-unreachable": "The model provider could not be reached from this computer.",
    "assistant-tool-rounds-exhausted": "The model kept asking for data without answering. Ask a narrower question.",
    "not-delivered": "The prompt did not reach the server. Your text is kept; send it again.",
  };

  const status = byId("as-status");
  const campaignSelect = byId("as-campaign");
  const profile = byId("as-profile");
  const context = byId("as-context");
  const modeNote = byId("as-mode");
  const notice = byId("as-notice");
  const log = byId("as-log");
  const input = byId("as-input");
  const send = byId("as-send");
  const error = byId("as-error");
  const view = { info: null, entries: [], branch: params.get("campaign"), cursor: 0, items: [], prompts: new Map(),
    running: null, polling: false, timer: null, connected: true, pending: null, indexBusy: false };

  async function call(path, options = {}) {
    const token = Shell.session();
    const headers = { Accept: "application/json", ...(token ? { [HEADER]: token } : {}), ...(options.headers || {}) };
    const response = await fetch(path, { cache: "no-store", credentials: "same-origin", ...options, headers });
    const body = await response.json().catch(() => ({}));
    return { status: response.status, body };
  }

  const entry = () => view.entries.find((candidate) => candidate.branch === view.branch) || null;
  const recordedMode = (current) => (current && Array.isArray(current.modes) && current.modes.length === 1 ? RECORDED[current.modes[0]] || null : null);

  // Why the running mode cannot be used with this campaign, or null (the server checks the same rules).
  function modeBlock() {
    const mode = Shell.settings().mode;
    if (mode === "operation") return "assistant-operation-unavailable";
    const recorded = recordedMode(entry());
    if (recorded === "operation") return "assistant-mode-refused";
    if (mode === "training" && recorded && recorded !== "training") return "assistant-mode-mismatch";
    return null;
  }

  function setStatus(label, cls) {
    status.textContent = label;
    status.className = `chip as-status ${cls}`;
  }
  function showError(code) {
    error.hidden = !code;
    error.textContent = code ? `${HINTS[code] || "The request was refused."} (${code})` : "";
  }
  const sessionOk = () => Boolean(view.info && view.info.available && view.info.session_valid);
  function canSend() {
    const current = entry();
    return sessionOk() && view.connected && !view.running && !view.pending && Boolean(current && current.sha256) && !modeBlock();
  }

  function refresh() {
    input.disabled = !sessionOk() || !view.connected;
    send.textContent = view.running ? "Stop" : "Send";
    send.classList.toggle("danger", Boolean(view.running));
    send.disabled = view.running ? false : !canSend() || !input.value.trim();
    if (!SERVED) setStatus("UNAVAILABLE", "stale");
    else if (!view.info) setStatus("CHECKING", "checking");
    else if (!view.connected) setStatus("DISCONNECTED", "stale");
    else if (!view.info.available) setStatus("UNAVAILABLE", "stale");
    else if (!view.info.session_valid) setStatus("READ-ONLY", "stale");
    else if (view.running) setStatus("ANSWERING", "live");
    else setStatus("READY", "ready");

    const settings = Shell.settings();
    const current = entry();
    const recorded = recordedMode(current);
    const marks = current && current.handling ? `${current.handling.tlp || "TLP unknown"} / ${current.handling.pap || "PAP unknown"}` : "markings unknown";
    context.textContent = current && current.sha256
      ? `Campaign ${current.branch}, recorded mode ${recorded || "unknown"}, commit ${(current.commit || "").slice(0, 12)}, projection ${current.sha256.slice(0, 12)} (${marks}). ` +
        `Shown and sent to the model: records up to ${settings.tlp || "TLP:GREEN"} and ${settings.pap || "any PAP"}` +
        `${settings.tlp && settings.tlp !== "TLP:CLEAR" && settings.tlp !== "TLP:GREEN" ? " (the assistant never sends anything above TLP:GREEN)" : ""}.`
      : view.entries.length ? "This campaign has no data yet." : "Waiting for a campaign from ardex-data.";
    const block = modeBlock();
    const blocked = block === "assistant-operation-unavailable"
      ? "Not available yet: the approval service that would record your decision for each action does not exist."
      : HINTS[block];
    modeNote.textContent = `${MODE_TEXT[settings.mode]} ${block ? blocked : "The assistant still only reads: any action it suggests is for you to decide."}`;
    modeNote.className = `as-mode mode-${settings.mode}${block ? " blocked" : ""}`;
    if (!SERVED) notice.textContent = "The console works only when ardex ui serves this page.";
    else if (!view.info) notice.textContent = "Checking whether the assistant is enabled…";
    else if (!view.info.available) notice.textContent = "The assistant is not enabled. Start ardex ui with --assistant-config to use it.";
    else if (!view.info.session_valid) notice.textContent = "This tab has no assistant session. Open the address that ardex ui printed in its terminal (it ends with #session=…).";
    else {
      const selected = view.info.profiles.find((candidate) => candidate.name === profile.value) || view.info.profiles[0];
      notice.textContent = `Read-only assistant. It reads the selected campaign with ARDEX tools and sends what it reads to ${selected ? `${selected.model} at ${selected.endpoint}` : "the model provider"}. It cannot change data, run commands or approve actions. Answers are model output, not verified findings.`;
    }
  }

  function campaignLink(id) {
    const href = Shell.withSettings(`index.html?view=campaign&campaign=${encodeURIComponent(view.branch || "")}&item=${encodeURIComponent(id)}`);
    return h("a", { class: "link-button as-ref", href, text: id });
  }

  function entryNode(item) {
    const time = h("time", { class: "muted small", datetime: item.time, text: (item.time || "").slice(11, 19) });
    if (item.kind === "user") {
      return h("li", { class: "as-entry as-user" }, h("div", { class: "as-meta" }, h("strong", { text: "You" }), time,
        item.mode ? h("span", { class: "small", text: `${item.mode} · ${item.context ? item.context.branch : ""}` }) : null),
        h("p", { class: "as-text", text: item.text }));
    }
    if (item.kind === "assistant") {
      const receipt = view.prompts.get(item.prompt_id);
      const usage = item.usage && (item.usage.input_tokens || item.usage.output_tokens)
        ? `${item.usage.input_tokens ?? "?"} in · ${item.usage.output_tokens ?? "?"} out tokens` : "";
      const records = Array.isArray(item.records) ? item.records : [];
      return h("li", { class: "as-entry as-reply" },
        h("div", { class: "as-meta" }, h("strong", { text: "Assistant" }), h("span", { class: "chip as-model", text: "MODEL OUTPUT" }),
          receipt ? h("span", { class: "muted small", text: `${receipt.profile} · ${receipt.model}` }) : null, time,
          usage ? h("span", { class: "muted small", text: usage }) : null),
        h("p", { class: "as-text", text: item.text || "(no text)" }),
        records.length ? h("div", { class: "as-refs" }, h("span", { class: "muted small", text: "Records mentioned (open in the campaign view): " }),
          ...records.map(campaignLink)) : null);
    }
    if (item.kind === "tool") {
      return h("li", { class: "as-entry as-tool" }, h("details", {},
        h("summary", {}, h("span", { text: `Read with ${item.tool}` }), " ", h("span", { class: "muted small", text: item.summary || "" })),
        h("pre", { class: "as-arguments", text: JSON.stringify(item.arguments || {}, null, 2) })));
    }
    if (item.kind === "error") {
      return h("li", { class: "as-entry as-failure" }, h("p", { class: "warn-note", text: `${HINTS[item.error] || "The prompt failed."} (${item.error})` }));
    }
    return h("li", { class: "as-entry as-note" }, h("p", { class: "muted small", text: item.text || "" }));
  }

  function renderLog() {
    const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
    put(log, ...(view.items.length ? view.items.map(entryNode)
      : [h("li", { class: "as-empty muted", text: "No prompts in this server session yet." })]));
    if (stick) log.scrollTop = log.scrollHeight;
  }

  // ----- server state -----
  async function readIndex() {
    if (view.indexBusy) return;
    view.indexBusy = true;
    try {
      const { status: code, body } = await call("/api/campaigns");
      if (code !== 200 || !Array.isArray(body.campaigns)) throw new Error(String(code));
      view.connected = true;
      view.entries = body.campaigns;
      if (body.server) Shell.limitTlp(body.server.max_tlp);
      if (!view.entries.some((candidate) => candidate.branch === view.branch)) {
        const pick = view.entries.find((candidate) => candidate.status === "data") || view.entries[0];
        view.branch = pick ? pick.branch : null;
      }
      const options = view.entries.map((candidate) => [candidate.branch, `${candidate.branch} · ${candidate.status}`]);
      if ([...campaignSelect.options].map((option) => option.value).join() !== options.map(([value]) => value).join()) {
        put(campaignSelect, ...options.map(([value, text]) => h("option", { value, text })));
      }
      campaignSelect.value = view.branch || "";
    } catch (failure) {
      view.connected = false;
    } finally {
      view.indexBusy = false;
      refresh();
    }
  }

  async function describe() {
    try {
      const { body } = await call("/api/assistant");
      view.info = body;
      view.connected = true;
      if (body.available && !profile.options.length) {
        put(profile, ...body.profiles.map((candidate) => h("option", { value: candidate.name, text: `${candidate.name} · ${candidate.model}` })));
        profile.value = body.default_profile;
      }
    } catch (failure) {
      view.connected = false;
    }
    refresh();
    if (sessionOk()) poll();
  }

  async function poll() {
    if (view.polling || !Shell.session()) return;
    view.polling = true;
    clearTimeout(view.timer);
    try {
      const { status: code, body } = await call(`/api/prompts?since=${view.cursor}`);
      if (code !== 200) throw new Error(String(code));
      view.connected = true;
      if (body.cursor < view.cursor) {
        // The server restarted: this tab's session ended; nothing is resubmitted.
        view.items = [];
        view.info = { ...view.info, session_valid: false };
      }
      view.cursor = body.cursor;
      view.items = view.items.concat(body.items).slice(-2000);
      (body.prompts || []).forEach((receipt) => view.prompts.set(receipt.prompt_id, receipt));
      view.running = body.running;
      if (body.items.length) renderLog();
    } catch (failure) {
      view.connected = false;
    } finally {
      view.polling = false;
      refresh();
      const delay = !view.connected ? 4000 : view.running || view.pending ? 1000 : 5000;
      if (sessionOk()) view.timer = setTimeout(poll, delay);
    }
  }

  async function submit() {
    const text = input.value.trim();
    const current = entry();
    if (!canSend() || !text || !current) return;
    const settings = Shell.settings();
    const promptId = window.crypto.randomUUID();
    view.pending = promptId;
    showError(null);
    input.value = "";
    refresh();
    try {
      const { body } = await call("/api/prompts", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schema_version: SCHEMA, prompt_id: promptId, text, profile: profile.value || undefined,
          context: { branch: current.branch, sha256: current.sha256 }, mode: settings.mode,
          ceilings: { tlp: settings.tlp || null, pap: settings.pap || null } }) });
      if (body.outcome === "rejected" || body.error) {
        showError(body.error);
        input.value = text; // Nothing was accepted: keep the operator's text.
      }
    } catch (failure) {
      // Uncertain delivery: ask for the prompt's state instead of sending it again.
      try {
        const { body } = await call(`/api/prompts?id=${encodeURIComponent(promptId)}`);
        if (body.state === "unknown") { input.value = text; showError("not-delivered"); }
      } catch (lookup) {
        view.connected = false;
        error.hidden = false;
        error.textContent = "Disconnected while sending. The prompt's state is unknown; it will not be sent again.";
      }
    } finally {
      view.pending = null;
      refresh();
      poll();
    }
  }

  async function stop() {
    if (!view.running) return;
    send.disabled = true;
    try {
      await call("/api/prompts/stop", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt_id: view.running }) });
    } catch (failure) { /* the next poll reports the state */ }
    poll();
  }

  send.addEventListener("click", () => (view.running ? stop() : submit()));
  input.addEventListener("input", refresh);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  });
  profile.addEventListener("change", refresh);
  campaignSelect.addEventListener("change", () => {
    view.branch = campaignSelect.value;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("campaign", view.branch);
      window.history.replaceState(null, "", url);
    } catch (failure) { /* keep the choice in the page */ }
    refresh();
  });
  // Record links carry the global settings: redraw them when the bar changes.
  Shell.onSettings(() => { refresh(); renderLog(); });

  function startAssistant() {
    renderLog();
    refresh();
    if (SERVED) {
      describe();
      readIndex();
      setInterval(readIndex, 5000);
    }
  }

  // Decision 0024: when ardex ui runs the OpenCode engine, its controller drives this page instead.
  if (SERVED) {
    call("/api/console").then(({ status: code, body }) => {
      if (code === 200 && body.engine === "opencode" && window.ArdexOpenCodeConsole) window.ArdexOpenCodeConsole.start(body);
      else startAssistant();
    }).catch(() => startAssistant());
  } else {
    startAssistant();
  }
}());
