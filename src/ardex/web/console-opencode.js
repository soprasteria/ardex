// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // ARDEX Console on the local OpenCode service (decision 0024). The operator picks the campaign, an ARDEX session
  // (or a new one), the model and its effort level. Prompts run in OpenCode under the running mode's rules, which the
  // server applies to the session before every prompt; actions that need approval wait here for Allow once or
  // Reject. Everything OpenCode returns is shown as inert text, never HTML.
  const HEADER = "X-ARDEX-Session";
  const RECORDED = { learning: "paperwork", training: "training", operation: "operation" };
  const MODE_TEXT = {
    paperwork: "Paperwork mode: no action on any system; only data and repository files may change. Shell commands and web fetches wait for your approval below.",
    training: "Training mode: full interaction with the lab environment built for ARDEX, never production. OpenCode runs tools without asking.",
    operation: "Operation mode: production. Not available in the Console: production data must not go to external models, and per-action authenticated approval is not implemented.",
  };
  const HINTS = {
    "console-operation-unavailable": "Operation mode is not available in the Console. Choose paperwork or training in the bar.",
    "console-mode-mismatch": "Training mode needs a training campaign. Choose paperwork in the bar, or another campaign.",
    "console-mode-refused": "This campaign's recorded mode is operation or unknown: the Console does not work on it.",
    "console-marking-above-green": "This campaign holds data above TLP:GREEN. OpenCode reads files directly and may send them to external models, so the Console refuses it.",
    "console-campaign-unknown": "Choose a campaign that has data.",
    "console-session-busy": "This session is still running. Wait for it, or stop it.",
    "console-session-out-of-scope": "That session is outside ARDEX's checkouts and cannot be used here.",
    "console-session-invalid": "Choose a session, or New session.",
    "console-session-not-created": "OpenCode did not create the session. Try again.",
    "console-prompt-invalid": "The prompt is empty or longer than 16,000 characters.",
    "console-prompt-not-accepted": "OpenCode did not confirm the prompt. Check the session before sending it again.",
    "console-model-invalid": "That model or effort level is not valid.",
    "console-approval-invalid": "That approval is no longer valid.",
    "assistant-session-invalid": "This tab has no Console session. Open the address ardex ui printed in its terminal (it ends with #session=…).",
    "assistant-unavailable": "The Console engine is not available on this server.",
    "opencode-unavailable": "The OpenCode service is not running or not reachable. Start it with: opencode service status",
    "opencode-not-installed": "The opencode command is not installed on the computer that runs ardex ui.",
    "opencode-pairing-failed": "ardex ui could not pair with the OpenCode service.",
    "opencode-not-loopback": "The OpenCode service is not on a loopback address, so ardex ui will not use it.",
    "not-delivered": "The prompt did not reach the server. Your text is kept; send it again.",
  };

  function start(info) {
    const { h, put } = root.ArdexUI;
    const Shell = root.ArdexShell;
    const byId = (id) => document.getElementById(id);
    const params = new URLSearchParams(root.location.search);
    const el = {
      status: byId("as-status"), campaign: byId("as-campaign"), session: byId("oc-session"), model: byId("oc-model"),
      effort: byId("oc-effort"), fresh: byId("oc-new"), context: byId("as-context"), mode: byId("as-mode"),
      notice: byId("as-notice"), approvals: byId("oc-approvals"), log: byId("as-log"), input: byId("as-input"),
      send: byId("as-send"), error: byId("as-error"), help: byId("as-help"),
    };
    document.body.classList.add("engine-opencode");
    document.querySelectorAll(".oc-only").forEach((node) => { node.hidden = false; });
    byId("as-profile-field").hidden = true;
    el.input.placeholder = "Ask ARDEX (OpenCode) about the selected campaign, or give it a task…";
    el.input.setAttribute("maxlength", "16000");
    el.help.textContent = "Enter sends · Shift+Enter adds a line. Conversations are OpenCode sessions: they persist and also appear in the OpenCode terminal and apps.";
    const footer = document.querySelector("footer .footer-note");
    if (footer) footer.textContent = "Served on loopback by ardex ui. Prompts run in the local OpenCode service with your user's rights, under the running mode's rules; you approve pending actions here. Replies are model output, not verified findings.";

    const view = { info, entries: [], branch: params.get("campaign"), models: [], sessions: [],
      session: params.get("session") || "", state: null, connected: true, sending: false, timer: null,
      signature: "", modelChoice: params.get("model") || "", effortChoice: params.get("effort") || "",
      sessionsBusy: false, stateBusy: false };

    async function call(path, options = {}) {
      const token = Shell.session();
      const headers = { Accept: "application/json", ...(token ? { [HEADER]: token } : {}), ...(options.headers || {}) };
      const response = await fetch(path, { cache: "no-store", credentials: "same-origin", ...options, headers });
      const body = await response.json().catch(() => ({}));
      return { status: response.status, body };
    }
    const post = (path, body) => call(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

    const entry = () => view.entries.find((candidate) => candidate.branch === view.branch) || null;
    const recordedMode = (current) => (current && Array.isArray(current.modes) && current.modes.length === 1 ? RECORDED[current.modes[0]] || null : null);
    const sessionOk = () => Boolean(view.info && view.info.available && view.info.session_valid);
    const current = () => view.sessions.find((candidate) => candidate.id === view.session) || (view.state && view.state.session) || null;
    const busy = () => Boolean(view.state && view.state.session && view.state.session.busy);
    const approvals = () => (view.state && view.state.approvals) || [];

    function modeBlock() {
      const mode = Shell.settings().mode;
      if (mode === "operation") return "console-operation-unavailable";
      const campaign = entry();
      if (!campaign || !campaign.sha256) return "console-campaign-unknown";
      const recorded = recordedMode(campaign);
      if (recorded === "operation") return "console-mode-refused";
      if (mode === "training" && recorded !== "training") return "console-mode-mismatch";
      const tlp = campaign.handling && campaign.handling.tlp;
      if (tlp && tlp !== "TLP:CLEAR" && tlp !== "TLP:GREEN") return "console-marking-above-green";
      return null;
    }

    function showError(code, detail) {
      el.error.hidden = !code;
      el.error.textContent = code ? `${HINTS[code] || detail || "The request was refused."} (${code})` : "";
    }
    function setStatus(label, cls) {
      el.status.textContent = label;
      el.status.className = `chip as-status ${cls}`;
    }
    function remember() {
      try {
        const url = new URL(root.location.href);
        [["campaign", view.branch], ["session", view.session], ["model", el.model.value], ["effort", el.effort.value]]
          .forEach(([key, value]) => (value ? url.searchParams.set(key, value) : url.searchParams.delete(key)));
        root.history.replaceState(null, "", url);
      } catch (failure) { /* keep the choice in the page */ }
    }

    // ----- pickers -----
    function fillCampaigns() {
      const options = view.entries.map((candidate) => [candidate.branch, `${candidate.branch} · ${candidate.status}`]);
      if ([...el.campaign.options].map((option) => option.value).join() !== options.map(([value]) => value).join()) {
        put(el.campaign, ...options.map(([value, text]) => h("option", { value, text })));
      }
      el.campaign.value = view.branch || "";
    }
    function relative(iso) {
      const ms = Date.parse(iso || "");
      if (!Number.isFinite(ms)) return "";
      const minutes = Math.round((Date.now() - ms) / 60000);
      if (minutes < 1) return "just now";
      if (minutes < 60) return `${minutes} min ago`;
      if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
      return `${Math.round(minutes / 1440)} d ago`;
    }
    function fillSessions() {
      const options = [["", "New session (created when you send)"]].concat(view.sessions.map((item) => [item.id,
        `${item.title}${item.busy ? " · running" : ""} · ${(item.directory || "").split("/").pop()} · ${relative(item.updated)}`]));
      if (view.session && !view.sessions.some((item) => item.id === view.session)) options.splice(1, 0, [view.session, `${view.session} (not listed)`]);
      const signature = options.map(([value, text]) => value + text).join("|");
      if (el.session.dataset.signature !== signature) {
        el.session.dataset.signature = signature;
        put(el.session, ...options.map(([value, text]) => h("option", { value, text })));
      }
      el.session.value = view.session;
    }
    function fillModels() {
      if (el.model.options.length) return;
      const groups = new Map();
      view.models.forEach((model) => {
        if (!groups.has(model.provider)) groups.set(model.provider, []);
        groups.get(model.provider).push(model);
      });
      put(el.model, h("option", { value: "", text: view.info.default_model ? `OpenCode default (${view.info.default_model})` : "OpenCode default" }),
        ...[...groups.entries()].map(([provider, list]) => h("optgroup", { label: provider },
          ...list.map((model) => h("option", { value: model.ref, text: `${model.name}${model.status && model.status !== "active" ? ` (${model.status})` : ""}` })))));
    }
    function fillEfforts() {
      const ref = el.model.value || view.info.default_model || "";
      const model = view.models.find((candidate) => candidate.ref === ref);
      const variants = model ? model.variants : [];
      const keep = el.effort.value || view.effortChoice;
      put(el.effort, h("option", { value: "", text: variants.length ? "Model default" : "No effort levels" }),
        ...variants.map((variant) => h("option", { value: variant, text: variant })));
      el.effort.disabled = !variants.length;
      el.effort.value = variants.includes(keep) ? keep : "";
    }
    function adoptSessionModel() {
      const item = current();
      if (!item || !item.model) return;
      if (view.models.some((model) => model.ref === item.model)) {
        el.model.value = item.model;
        fillEfforts();
        if (item.variant && [...el.effort.options].some((option) => option.value === item.variant)) el.effort.value = item.variant;
      }
    }

    // ----- rendering -----
    function refresh() {
      const block = modeBlock();
      const waiting = approvals().length > 0;
      el.input.disabled = !sessionOk() || !view.connected;
      el.send.textContent = busy() ? "Stop" : view.sending ? "Sending…" : "Send";
      el.send.classList.toggle("danger", busy());
      el.send.disabled = busy() ? false : view.sending || !sessionOk() || !view.connected || Boolean(block) || !el.input.value.trim();
      [el.session, el.model, el.effort, el.fresh, el.campaign].forEach((node) => { node.disabled = !sessionOk() || view.sending; });
      if (!el.effort.options.length || el.effort.options.length === 1) el.effort.disabled = true;
      if (!view.connected) setStatus("DISCONNECTED", "stale");
      else if (!view.info.available) setStatus("UNAVAILABLE", "stale");
      else if (!view.info.session_valid) setStatus("READ-ONLY", "stale");
      else if (waiting) setStatus("WAITING FOR YOU", "live");
      else if (busy()) setStatus("RUNNING", "live");
      else setStatus("READY", "ready");

      const settings = Shell.settings();
      const campaign = entry();
      const recorded = recordedMode(campaign);
      el.context.textContent = campaign && campaign.sha256
        ? `Campaign ${campaign.branch} · recorded mode ${recorded || "unknown"} · ardex-data commit ${(campaign.commit || "").slice(0, 12)} · ` +
          `${campaign.handling ? `${campaign.handling.tlp || "TLP unknown"} / ${campaign.handling.pap || "PAP unknown"}` : "markings unknown"}. ` +
          `OpenCode reads repository files directly; your TLP/PAP ceilings (${settings.tlp || "all TLP"} / ${settings.pap || "all PAP"}) travel with each prompt as instructions.`
        : view.entries.length ? "This campaign has no data yet." : "Waiting for a campaign from ardex-data.";
      el.mode.textContent = block && HINTS[block] && block !== "console-campaign-unknown"
        ? `${MODE_TEXT[settings.mode]} ${HINTS[block]}` : MODE_TEXT[settings.mode];
      el.mode.className = `as-mode mode-${settings.mode}${block && block !== "console-campaign-unknown" ? " blocked" : ""}`;

      const item = current();
      if (!view.info.available) {
        el.notice.textContent = `OpenCode is not available: ${HINTS[view.info.reason] || view.info.reason || "unknown reason"}`;
      } else if (!view.info.session_valid) {
        el.notice.textContent = HINTS["assistant-session-invalid"];
      } else if (!view.session) {
        el.notice.textContent = `New session: it starts in ${view.info.directory} with ${el.model.value || view.info.default_model || "the default model"}` +
          `${el.effort.value ? ` at ${el.effort.value} effort` : ""}, under the ${settings.mode} rules. OpenCode ${view.info.version || ""} · sessions listed: ARDEX checkouts only.`;
      } else if (item) {
        const rules = item.mode ? `last run under ${item.mode} rules` : "not yet run from the Console";
        el.notice.textContent = `Session "${item.title}" in ${(item.directory || "").split("/").pop()} · ${item.model || "default model"}` +
          `${item.variant ? ` · ${item.variant}` : ""} · ${rules}. Your next prompt applies the ${settings.mode} rules` +
          `${el.model.value && el.model.value !== item.model ? ` and switches to ${el.model.value}` : ""}${el.effort.value && el.effort.value !== item.variant ? ` at ${el.effort.value} effort` : ""}.`;
      }
    }

    function textNode(text, cls) {
      return h("p", { class: cls || "as-text", text: text || "" });
    }
    function toolNode(part) {
      const label = `${part.name || "tool"} · ${part.status || "?"}`;
      return h("li", { class: `as-entry as-tool oc-tool status-${part.status || "unknown"}` }, h("details", {},
        h("summary", {}, h("span", { text: label }), part.summary ? h("code", { class: "oc-summary", text: part.summary }) : null,
          part.error ? h("span", { class: "warn-note small", text: part.error }) : null),
        part.input ? h("pre", { class: "as-arguments", text: part.input }) : null,
        part.output ? h("pre", { class: "as-arguments oc-output", text: part.output }) : null));
    }
    function messageNodes(message) {
      const time = h("time", { class: "muted small", datetime: message.time || "", text: (message.time || "").slice(11, 19) });
      if (message.kind === "user") {
        return [h("li", { class: "as-entry as-user" }, h("div", { class: "as-meta" }, h("strong", { text: "You" }), time),
          textNode(message.text),
          message.context ? h("details", { class: "oc-context" }, h("summary", { text: "ARDEX context sent with it" }), h("pre", { class: "as-arguments", text: message.context })) : null)];
      }
      if (message.kind === "assistant") {
        const nodes = [];
        const texts = [];
        message.parts.forEach((part) => {
          if (part.type === "tool") nodes.push(toolNode(part));
          else if (part.type === "reasoning" && part.text) {
            nodes.push(h("li", { class: "as-entry as-tool oc-reasoning" }, h("details", {}, h("summary", { text: "Reasoning" }), textNode(part.text, "as-text small"))));
          } else if (part.type === "text" && part.text) texts.push(part.text);
        });
        if (texts.length || message.error || !nodes.length) {
          nodes.push(h("li", { class: "as-entry as-reply" },
            h("div", { class: "as-meta" }, h("strong", { text: "ARDEX" }), h("span", { class: "chip as-model", text: "MODEL OUTPUT" }),
              message.model ? h("span", { class: "muted small", text: `${message.model}${message.variant ? ` · ${message.variant}` : ""}` }) : null, time),
            texts.length ? textNode(texts.join("\n\n")) : message.error ? null : textNode(message.completed ? "(no text)" : "…", "as-text muted"),
            message.error ? h("p", { class: "warn-note", text: message.error }) : null));
        }
        return nodes;
      }
      if (message.kind === "idle") {
        if (message.outcome === "succeeded") return [];
        return [h("li", { class: "as-entry as-note" }, h("p", { class: message.outcome === "failed" ? "warn-note" : "muted small",
          text: `Run ${message.outcome}${message.error ? `: ${message.error}` : "."}` }))];
      }
      return [h("li", { class: "as-entry as-note" }, h("p", { class: "muted small", text: message.text || "" }))];
    }
    function renderLog() {
      const messages = view.state ? view.state.messages : [];
      const stick = el.log.scrollTop + el.log.clientHeight >= el.log.scrollHeight - 60;
      const nodes = messages.flatMap(messageNodes);
      if (view.state && view.state.truncated) nodes.unshift(h("li", { class: "as-entry as-note" }, h("p", { class: "muted small", text: "Older messages are not shown here; open the session in OpenCode for the full history." })));
      if (busy() && !approvals().length) nodes.push(h("li", { class: "as-entry as-note oc-working" }, h("p", { class: "muted small", text: "OpenCode is working…" })));
      put(el.log, ...(nodes.length ? nodes : [h("li", { class: "as-empty muted", text: view.session ? "No messages in this session yet." : "Start a new session: choose the model and effort, then send your first prompt." })]));
      if (stick) el.log.scrollTop = el.log.scrollHeight;
    }
    function renderApprovals() {
      const list = approvals();
      el.approvals.hidden = !list.length;
      put(el.approvals, ...list.map((request) => h("article", { class: "oc-approval" },
        h("div", { class: "as-meta" }, h("strong", { text: "OpenCode asks to run" }), h("span", { class: "chip", text: request.action || "action" })),
        ...(request.resources || []).map((resource) => h("pre", { class: "as-arguments", text: resource })),
        request.message ? textNode(request.message, "muted small") : null,
        h("div", { class: "oc-approval-actions" },
          h("button", { type: "button", class: "primary", text: "Allow once", onclick: (event) => answer(request, "once", event.target) }),
          h("button", { type: "button", class: "danger", text: "Reject", onclick: (event) => answer(request, "reject", event.target) })))));
    }

    // ----- server state -----
    async function readIndex() {
      try {
        const { status, body } = await call("/api/campaigns");
        if (status !== 200 || !Array.isArray(body.campaigns)) throw new Error(String(status));
        view.connected = true;
        view.entries = body.campaigns;
        if (body.server) Shell.limitTlp(body.server.max_tlp);
        if (!view.entries.some((candidate) => candidate.branch === view.branch)) {
          const pick = view.entries.find((candidate) => candidate.status === "data") || view.entries[0];
          view.branch = pick ? pick.branch : null;
        }
        fillCampaigns();
      } catch (failure) {
        view.connected = false;
      }
      refresh();
    }
    async function readSessions() {
      if (!sessionOk() || view.sessionsBusy) return;
      view.sessionsBusy = true;
      try {
        const { status, body } = await call("/api/console/sessions");
        if (status === 200) { view.sessions = body.sessions || []; fillSessions(); }
        else if (body.error) showError(body.error);
      } catch (failure) {
        view.connected = false;
      } finally {
        view.sessionsBusy = false;
        refresh();
      }
    }
    async function readState() {
      clearTimeout(view.timer);
      if (!sessionOk()) return;
      if (!view.session) {
        view.state = null;
        renderApprovals();
        renderLog();
        refresh();
        return;
      }
      if (view.stateBusy) return;
      view.stateBusy = true;
      const asked = view.session;
      try {
        const { status, body } = await call(`/api/console/session?id=${encodeURIComponent(asked)}`);
        if (asked !== view.session) return;
        view.connected = true;
        if (status !== 200) {
          showError(body.error);
          view.state = null;
        } else {
          const messages = body.messages || [];
          const last = messages[messages.length - 1];
          const signature = `${messages.length}|${last ? last.id + (last.completed || "") + JSON.stringify(last.parts || "").length : ""}|${(body.approvals || []).map((item) => item.id).join()}|${body.session.busy}`;
          view.state = body;
          if (signature !== view.signature) {
            view.signature = signature;
            renderApprovals();
            renderLog();
          }
        }
      } catch (failure) {
        view.connected = false;
      } finally {
        view.stateBusy = false;
        refresh();
        const delay = !view.connected ? 4000 : busy() || approvals().length ? 1200 : 5000;
        view.timer = setTimeout(readState, delay);
      }
    }

    // ----- actions -----
    async function send() {
      const text = el.input.value.trim();
      const block = modeBlock();
      if (!text || view.sending || busy() || !sessionOk()) return;
      if (block) { showError(block); return; }
      const settings = Shell.settings();
      const choice = { campaign: view.branch, mode: settings.mode, model: el.model.value || null, variant: el.effort.value || null };
      view.sending = true;
      showError(null);
      el.input.value = "";
      refresh();
      try {
        if (!view.session) {
          const created = await post("/api/console/session", choice);
          if (created.status !== 200) { showError(created.body.error); el.input.value = text; return; }
          view.session = created.body.session.id;
          view.sessions.unshift(created.body.session);
          fillSessions();
          remember();
        }
        const { status, body } = await post("/api/console/prompt", { ...choice, session: view.session, text,
          ceilings: { tlp: settings.tlp || null, pap: settings.pap || null } });
        if (status !== 202) { showError(body.error); el.input.value = text; }
      } catch (failure) {
        el.input.value = text;
        showError("not-delivered");
      } finally {
        view.sending = false;
        view.signature = "";
        refresh();
        readState();
        readSessions();
      }
    }
    async function stop() {
      if (!view.session) return;
      el.send.disabled = true;
      try { await post("/api/console/interrupt", { session: view.session }); } catch (failure) { /* next read reports it */ }
      readState();
    }
    async function answer(request, decision, button) {
      button.disabled = true;
      try {
        const { status, body } = await post("/api/console/permission", { session: view.session, request: request.id, decision });
        if (status !== 200) showError(body.error);
      } catch (failure) {
        showError("not-delivered");
      }
      view.signature = "";
      readState();
    }

    // ----- events -----
    el.send.addEventListener("click", () => (busy() ? stop() : send()));
    el.input.addEventListener("input", refresh);
    el.input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); send(); }
    });
    el.campaign.addEventListener("change", () => { view.branch = el.campaign.value; remember(); refresh(); });
    el.session.addEventListener("change", () => {
      view.session = el.session.value;
      view.state = null;
      view.signature = "";
      showError(null);
      adoptSessionModel();
      remember();
      renderLog();
      readState();
    });
    el.fresh.addEventListener("click", () => {
      view.session = "";
      el.session.value = "";
      view.state = null;
      view.signature = "";
      showError(null);
      remember();
      renderApprovals();
      renderLog();
      refresh();
      el.input.focus();
    });
    el.model.addEventListener("change", () => { fillEfforts(); remember(); refresh(); });
    el.effort.addEventListener("change", () => { remember(); refresh(); });
    Shell.onSettings(() => refresh());

    async function boot() {
      refresh();
      renderLog();
      await readIndex();
      if (sessionOk()) {
        try {
          const { status, body } = await call("/api/console/models");
          if (status === 200) view.models = body.models || [];
          else showError(body.error);
        } catch (failure) { view.connected = false; }
        fillModels();
        if (view.modelChoice && view.models.some((model) => model.ref === view.modelChoice)) el.model.value = view.modelChoice;
        fillEfforts();
        await readSessions();
        if (view.session && !view.modelChoice) adoptSessionModel();
        readState();
      }
      refresh();
      setInterval(readIndex, 5000);
      setInterval(readSessions, 15000);
    }
    boot();
  }

  root.ArdexOpenCodeConsole = { start };
}(globalThis));
