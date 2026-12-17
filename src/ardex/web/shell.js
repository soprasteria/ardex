// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  "use strict";
  // ARDEX application shell (decisions 0019 and 0023): application bar with three pages and three global selectors
  // (TLP ceiling, PAP ceiling, running mode), navigation palette and shortcut sheet. Navigation and display settings
  // only: nothing here runs a command, prompt, approval or request, and a selector never grants authority.

  const PAGES = [
    { id: "campaign", label: "Campaign view", href: "index.html?view=campaign", viewLink: "campaign" },
    { id: "mission", label: "Mission data", href: "mission.html" },
    { id: "console", label: "Console", href: "console.html" },
  ];
  // Marking vocabularies come from the shared core; PAP:WHITE is only the legacy name of PAP:CLEAR.
  const TLP_LEVELS = [...window.ArdexUI.TLP_LABELS];
  const PAP_LEVELS = window.ArdexUI.PAP_LABELS.filter((label) => label !== "PAP:WHITE");
  const MODES = [
    ["paperwork", "Paperwork", "No action on any system: only data and repository files change."],
    ["training", "Training", "Full interaction with the lab environment built for ARDEX; never production."],
    ["operation", "Operation", "Production: every action needs your explicit approval before it runs."],
  ];
  const SESSION_KEY = "ardex-assistant-session";
  const CONSOLE_TABS = [
    ["overview", "Overview"], ["roles", "Roles"], ["graph", "Relationship graph"], ["dna", "Attack Path DNA"],
    ["timeline", "Timeline"], ["detection", "Detection"], ["defense", "Defense"], ["findings", "Findings"],
    ["evidence", "Evidence"], ["report", "Report"], ["provenance", "Provenance"],
  ];
  const SHORTCUTS = {
    global: [["Ctrl + K", "Open Go to… (navigation only)"], ["?", "Show this shortcut sheet"], ["Esc", "Close the open dialog"]],
    campaign: [["/", "Focus the search field"], ["Esc", "Clear the inspected record"], ["← → Home End", "Move between tabs when a tab has focus"],
      ["← → ↑ ↓, Enter", "Move between timeline events and inspect one (Timeline tab)"],
      ["Enter / Space", "Inspect the focused graph element"], ["Ctrl + scroll", "Zoom the relationship graph in the column layout"],
      ["← →", "Move the time cursor when the slider has focus"]],
    situation: [["← → Home End", "Move between graph tabs when a tab has focus"], ["Enter / Space", "Inspect the focused graph element"]],
    mission: [["← → Home End", "Move between tabs when a tab has focus"], ["Enter / Space", "Inspect the focused element"]],
    paperwork: [["Tab", "Move through the session sections and history"]],
    console: [["Enter", "Send the prompt"], ["Shift + Enter", "New line in the prompt"]],
    report: [["/", "Focus the search field"], ["Esc", "Clear the inspected record"], ["← → Home End", "Move between tabs when a tab has focus"],
      ["← → ↑ ↓, Enter", "Move between timeline events and inspect one (Timeline tab)"]],
  };

  const byId = (id) => document.getElementById(id);
  const { h } = window.ArdexUI;
  const typing = (target) => Boolean(target && (/^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName) || target.isContentEditable));
  const pad = (value) => String(value).padStart(2, "0");

  const report = Boolean(byId("ardex-embedded-campaign"));
  const pageFile = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();

  // ---------- Assistant session (decision 0021) ----------
  // `ardex ui` opens the browser with #session=<token>. Keep it for this tab only (sessionStorage, cleared when the
  // tab closes) so moving between pages keeps the Console usable, and remove it from the address at once.
  (function captureSession() {
    const fragment = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
    if (!fragment.has("session")) return;
    const token = fragment.get("session") || "";
    try {
      if (/^[A-Za-z0-9_-]{20,128}$/.test(token)) window.sessionStorage.setItem(SESSION_KEY, token);
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState(null, "", url);
    } catch (error) { /* opaque origin or storage refused: the Console then reports no session */ }
  }());
  function session() {
    try { return window.sessionStorage.getItem(SESSION_KEY); } catch (error) { return null; }
  }

  // ---------- Global settings: TLP and PAP ceilings and the running mode (decision 0023) ----------
  const query = new URLSearchParams(window.location.search);
  const settings = {
    tlp: TLP_LEVELS.includes(query.get("tlp")) ? query.get("tlp") : "",
    pap: PAP_LEVELS.includes(query.get("pap")) ? query.get("pap") : "",
    mode: MODES.some(([id]) => id === query.get("mode")) ? query.get("mode") : "paperwork",
  };
  let tlpLimit = null;
  const listeners = [];
  function settingParams(url) {
    [["tlp", settings.tlp, ""], ["pap", settings.pap, ""], ["mode", settings.mode, "paperwork"]].forEach(([key, value, fallback]) => {
      if (value && value !== fallback) url.searchParams.set(key, value); else url.searchParams.delete(key);
    });
    return url;
  }
  function withSettings(href) {
    try {
      const url = settingParams(new URL(href, window.location.href));
      return `${url.pathname.split("/").pop()}${url.search}`;
    } catch (error) { return href; }
  }
  function applySettings() {
    if (!report) {
      try {
        const url = settingParams(new URL(window.location.href));
        if (url.href !== window.location.href) window.history.replaceState(null, "", url);
      } catch (error) { /* opaque origin: settings stay in the page */ }
      document.querySelectorAll("#app-bar .app-nav a").forEach((link) => {
        const page = PAGES.find((entry) => entry.id === link.dataset.page);
        if (page) link.setAttribute("href", withSettings(page.href));
      });
    }
    document.body.dataset.runningMode = settings.mode;
    const mode = byId("app-mode");
    if (mode) mode.title = MODES.find(([id]) => id === settings.mode)[2];
    listeners.forEach((listener) => listener({ ...settings }));
  }
  function setSetting(key, value) {
    settings[key] = value;
    applySettings();
  }
  // A page that knows a server ceiling (e.g. `ardex ui --max-tlp`) disables levels above it.
  function limitTlp(max) {
    tlpLimit = TLP_LEVELS.includes(max) ? max : null;
    const select = byId("app-tlp");
    if (!select) return;
    const top = tlpLimit ? TLP_LEVELS.indexOf(tlpLimit) : TLP_LEVELS.length - 1;
    [...select.options].forEach((option) => { option.disabled = Boolean(option.value) && TLP_LEVELS.indexOf(option.value) > top; });
    if (settings.tlp && TLP_LEVELS.indexOf(settings.tlp) > top) { select.value = tlpLimit; setSetting("tlp", tlpLimit); }
  }
  function settingsControls() {
    const NAMES = { tlp: "TLP ceiling", pap: "PAP ceiling", mode: "Running mode" };
    const select = (id, label, options, value, key, title) => {
      const node = h("select", { id, "aria-label": NAMES[key], title },
        ...options.map(([optionValue, text]) => h("option", { value: optionValue, text })));
      node.value = value;
      node.addEventListener("change", () => setSetting(key, node.value));
      return h("label", { class: "app-setting", for: id }, h("span", { class: "eyebrow", text: label }), node);
    };
    const controls = [
      select("app-tlp", "TLP", [["", "All"], ...TLP_LEVELS.map((level) => [level, `≤ ${level.slice(4)}`])], settings.tlp, "tlp",
        "Hide records above this TLP on every page, and never send them to a model"),
      select("app-pap", "PAP", [["", "All"], ...PAP_LEVELS.map((level) => [level, `≤ ${level.slice(4)}`])], settings.pap, "pap",
        "Hide records above this PAP on every page, and never send them to a model"),
    ];
    if (!report) {
      controls.push(select("app-mode", "Mode", MODES.map(([id, label]) => [id, label]), settings.mode, "mode",
        "How ARDEX may act: paperwork, training or operation"));
    }
    return h("div", { class: "app-settings", role: "group", "aria-label": "Global settings" }, ...controls);
  }

  function currentPage() {
    if (report) return "report";
    if (pageFile.startsWith("paperwork")) return "paperwork";
    if (pageFile.startsWith("mission")) return "mission";
    if (pageFile.startsWith("console")) return "console";
    const consoleRoot = byId("campaign-console");
    return consoleRoot && !consoleRoot.hidden ? "campaign" : "situation";
  }
  const onIndex = () => !report && Boolean(byId("campaign-console"));

  // ---------- Application bar ----------
  let clock = null;
  function buildBar() {
    const bar = h("header", { id: "app-bar", class: "app-bar", "aria-label": "ARDEX application" });
    const brand = h("div", { class: "app-brand" }, h("span", { class: "brand-mark", "aria-hidden": "true", text: "A" }),
      h("span", { class: "app-name" }, h("strong", { text: "ARDEX" }), h("small", { text: report ? "Standalone report" : "Defensive console" })));
    bar.append(brand);
    if (!report) {
      const nav = h("nav", { class: "app-nav", "aria-label": "Interfaces" }, ...PAGES.map((page) => h("a", {
        href: withSettings(page.href), "data-page": page.id, "data-view-link": onIndex() && page.viewLink ? page.viewLink : null, text: page.label,
      })));
      bar.append(nav);
    }
    bar.append(settingsControls());
    const tools = h("div", { class: "app-tools" },
      h("button", { type: "button", class: "app-tool", id: "app-goto", "aria-haspopup": "dialog", "aria-keyshortcuts": "Control+K",
        onclick: () => openPalette() }, "Go to…", h("kbd", { text: "Ctrl K" })),
      h("button", { type: "button", class: "app-tool", id: "app-shortcuts", "aria-haspopup": "dialog", "aria-keyshortcuts": "Shift+Slash",
        onclick: () => openShortcuts() }, "Shortcuts", h("kbd", { text: "?" })),
      h("div", { class: "app-clock" }, h("span", { class: "eyebrow", text: "UTC now" }), clock = h("strong", { id: "app-clock", text: "--:--:--" })));
    bar.append(tools);
    const slot = byId("ardex-app-bar");
    if (slot) slot.replaceWith(bar);
    else {
      const skip = document.querySelector(".skip-link");
      if (skip) skip.after(bar); else document.body.prepend(bar);
    }
    markCurrent();
    applySettings();
  }

  function markCurrent() {
    const page = currentPage();
    document.querySelectorAll("#app-bar .app-nav a").forEach((link) => {
      if (link.dataset.page === page) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
    });
  }

  function tick() {
    const now = new Date();
    if (clock) clock.textContent = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;
  }

  // ---------- Destinations ----------
  // Sections are discovered from the page's own tabs, so the palette never offers anything the page does not.
  function sectionsHere() {
    const entries = [];
    document.querySelectorAll('[role="tab"][id]').forEach((tab) => {
      const label = tab.textContent.trim();
      if (!label) return;
      const inConsole = Boolean(tab.closest("#campaign-console"));
      const inSituation = Boolean(tab.closest("#situation-root"));
      // The situation view is no longer a page (decision 0023): offer its sections only while it is showing.
      if (inSituation && currentPage() !== "situation") return;
      const group = inConsole ? (report ? "Report sections" : "Campaign view") : inSituation ? "Situation view" : pageGroup();
      const elsewhere = (inConsole && currentPage() === "situation") || (inSituation && currentPage() === "campaign");
      entries.push({ group, label, hint: elsewhere ? `switches to the ${inConsole ? "campaign view" : "situation view"}` : "", run: () => {
        if (inConsole && onIndex() && byId("campaign-console").hidden) clickView("campaign");
        if (!inConsole && onIndex() && byId("situation-root") && byId("situation-root").hidden) clickView("situation");
        tab.click();
        tab.focus();
      } });
    });
    document.querySelectorAll('nav[aria-label="Paperwork sections"] a[href^="#"]').forEach((link) => {
      entries.push({ group: "Paperwork session", label: link.textContent.trim(), run: () => { link.click(); } });
    });
    return entries;
  }
  function pageGroup() {
    return { situation: "Situation view", mission: "Mission data", paperwork: "Paperwork session", console: "Console" }[currentPage()] || "This page";
  }
  function clickView(view) {
    const link = document.querySelector(`#app-bar [data-view-link="${view}"]`);
    if (link) link.click();
  }
  function destinations() {
    const entries = sectionsHere();
    if (report) return entries;
    PAGES.forEach((page) => {
      if (page.id === currentPage()) return;
      entries.push({ group: "Pages", label: page.label, run: () => {
        if (onIndex() && page.viewLink) clickView(page.viewLink); else window.location.href = withSettings(page.href);
      } });
    });
    if (!onIndex()) {
      CONSOLE_TABS.forEach(([id, label]) => entries.push({ group: "Campaign view", label, hint: "opens the campaign view",
        run: () => { window.location.href = withSettings(`index.html?view=campaign&tab=${encodeURIComponent(id)}`); } }));
    }
    return entries;
  }

  // ---------- Dialogs ----------
  let returnFocus = null;
  function dialog(id, title) {
    let node = byId(id);
    if (node) return node;
    node = h("dialog", { id, class: "app-dialog", "aria-labelledby": `${id}-title` },
      h("div", { class: "section-heading" }, h("h2", { id: `${id}-title`, text: title }),
        h("button", { type: "button", class: "app-close", text: "Close", onclick: () => node.close() })));
    node.addEventListener("close", () => {
      // The close event arrives after Escape is handled: restore focus only if it was lost, never steal it
      // from a control the operator has already moved to.
      const current = document.activeElement;
      const lost = !current || current === document.body || node.contains(current);
      if (lost && returnFocus && returnFocus.isConnected) returnFocus.focus();
      returnFocus = null;
    });
    document.body.append(node);
    return node;
  }
  function show(node) {
    document.querySelectorAll("dialog.app-dialog[open]").forEach((other) => { if (other !== node) other.close(); });
    if (!node.open) {
      returnFocus = document.activeElement;
      node.showModal();
    }
  }

  let paletteItems = [];
  let active = 0;
  function openPalette() {
    const node = dialog("app-palette", "Go to…");
    if (!node.querySelector("input")) {
      const input = h("input", { type: "search", id: "app-palette-input", class: "app-palette-input", role: "combobox",
        "aria-expanded": "true", "aria-controls": "app-palette-list", "aria-autocomplete": "list", autocomplete: "off",
        "aria-label": "Search pages and sections", placeholder: "Page or section…" });
      const list = h("ul", { id: "app-palette-list", class: "app-palette-list", role: "listbox", "aria-label": "Destinations" });
      const note = h("p", { class: "muted small", text: "Navigation only: entries open a page or a section. Nothing is run, sent or approved." });
      node.append(input, list, note);
      input.addEventListener("input", () => { active = 0; renderPalette(); });
      input.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          if (paletteItems.length) active = (active + (event.key === "ArrowDown" ? 1 : -1) + paletteItems.length) % paletteItems.length;
          renderPalette();
        } else if (event.key === "Enter") {
          event.preventDefault();
          choose(paletteItems[active]);
        }
      });
    }
    const input = byId("app-palette-input");
    input.value = "";
    active = 0;
    renderPalette();
    show(node);
    input.focus();
  }
  function renderPalette() {
    const input = byId("app-palette-input");
    const list = byId("app-palette-list");
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    paletteItems = destinations().filter((entry) => {
      const text = `${entry.group} ${entry.label}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    if (active >= paletteItems.length) active = 0;
    list.replaceChildren();
    let group = null;
    paletteItems.forEach((entry, index) => {
      if (entry.group !== group) {
        group = entry.group;
        list.append(h("li", { class: "app-palette-group", role: "presentation", text: group }));
      }
      list.append(h("li", { id: `app-palette-option-${index}`, class: "app-palette-option", role: "option",
        "aria-selected": String(index === active), onclick: () => choose(entry), onmousemove: () => {
          if (active !== index) { active = index; renderPalette(); }
        } }, h("span", { text: entry.label }), entry.hint ? h("small", { text: entry.hint }) : null));
    });
    if (!paletteItems.length) list.append(h("li", { class: "app-palette-empty", role: "presentation", text: "No page or section matches." }));
    input.setAttribute("aria-activedescendant", paletteItems.length ? `app-palette-option-${active}` : "");
    const current = byId(`app-palette-option-${active}`);
    if (current && current.scrollIntoView) current.scrollIntoView({ block: "nearest" });
  }
  function choose(entry) {
    if (!entry) return;
    const node = byId("app-palette");
    returnFocus = null; // the destination takes focus
    node.close();
    entry.run();
    markCurrent();
  }

  function openShortcuts() {
    const node = dialog("app-shortcuts-dialog", "Keyboard shortcuts");
    node.querySelectorAll(".app-shortcut-table").forEach((table) => table.remove());
    const page = currentPage();
    const table = (title, rows) => h("table", { class: "app-shortcut-table" }, h("caption", { text: title }),
      h("tbody", {}, ...rows.map(([keys, text]) => h("tr", {}, h("th", { scope: "row" }, h("kbd", { text: keys })), h("td", { text })))));
    node.append(table("Everywhere", SHORTCUTS.global));
    if (SHORTCUTS[page]) node.append(table({ campaign: "Campaign view", situation: "Situation view", mission: "Mission data",
      paperwork: "Paperwork session", console: "Console", report: "Standalone report" }[page], SHORTCUTS[page]));
    show(node);
    node.querySelector(".app-close").focus();
  }

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openPalette();
    } else if (event.key === "?" && !event.ctrlKey && !event.metaKey && !event.altKey && !typing(event.target)) {
      event.preventDefault();
      openShortcuts();
    }
  });

  // Pages that fit the viewport subtract the bar's real height (it wraps on narrow screens).
  function publishHeight() {
    const bar = byId("app-bar");
    if (!bar) return;
    const style = getComputedStyle(bar);
    const height = bar.getBoundingClientRect().height + parseFloat(style.marginTop || 0) + parseFloat(style.marginBottom || 0);
    document.documentElement.style.setProperty("--app-bar-height", `${Math.ceil(height)}px`);
  }

  function start() {
    buildBar();
    publishHeight();
    if (typeof ResizeObserver === "function") new ResizeObserver(publishHeight).observe(byId("app-bar"));
    else window.addEventListener("resize", publishHeight);
    tick();
    setInterval(tick, 1000);
    // The index page switches between console and situation without a reload; keep the current link right.
    const roots = ["campaign-console", "situation-root"].map(byId).filter(Boolean);
    if (roots.length && typeof MutationObserver === "function") {
      const observer = new MutationObserver(markCurrent);
      roots.forEach((root) => observer.observe(root, { attributes: true, attributeFilter: ["hidden"] }));
    }
  }

  window.ArdexShell = {
    markCurrent, openPalette, openShortcuts, limitTlp, session, withSettings, TLP_LEVELS, PAP_LEVELS, MODES,
    settings: () => ({ ...settings }),
    onSettings: (listener) => { listeners.push(listener); },
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
