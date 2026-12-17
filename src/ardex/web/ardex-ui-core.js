// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  // Shared ARDEX browser basics: data-marking and role vocabularies, safe DOM construction and
  // progressive "Show more" lists. One definition for every page; Python parity is tested
  // (tests/test_web_vocabulary.py). No network, storage or HTML parsing.

  // Marking labels, least to most restrictive. They belong to the data, never to the viewer.
  const TLP_LABELS = Object.freeze(["TLP:CLEAR", "TLP:GREEN", "TLP:AMBER", "TLP:AMBER+STRICT", "TLP:RED"]);
  const PAP_LABELS = Object.freeze(["PAP:CLEAR", "PAP:WHITE", "PAP:GREEN", "PAP:AMBER", "PAP:RED"]);
  // The nine defensive roles, in the canonical order of agents/README.md and src/ardex/campaign.py.
  const ROLES = Object.freeze([
    "threat-intelligence", "vulnerability-management", "detection", "investigation", "response",
    "command-and-control", "risk-evaluation", "victim-profiler", "deception",
  ]);
  const ROLE_LABELS = Object.freeze({
    "threat-intelligence": "Threat intelligence", "vulnerability-management": "Vulnerability management",
    detection: "Detection", investigation: "Investigation", response: "Response",
    "command-and-control": "Command & control", "risk-evaluation": "Risk evaluation",
    "victim-profiler": "Victim profiler", deception: "Deception",
  });
  const ROLE_CODES = Object.freeze({
    "threat-intelligence": "CTI", "vulnerability-management": "VM", detection: "DET", investigation: "INV",
    response: "RESP", "command-and-control": "C2", "risk-evaluation": "RISK", "victim-profiler": "VP", deception: "DEC",
  });

  // Role responsibilities and primary outputs, paraphrased from agents/README.md. `kinds` are the projected
  // record kinds that carry each output; an empty list means the console does not project that output yet.
  const ROLE_CATALOG = Object.freeze({
    "threat-intelligence": { duty: "Profile adversary behavior and human/automation involvement; keep the attack's canonical STIX 2.1 graph accurate.",
      outputs: [["Adversary profile", ["threat-profile"]], ["Canonical STIX graph", ["stix", "stix-curation"]]] },
    "vulnerability-management": { duty: "Identify targeted weaknesses, assess exploitability and recommend exposure reduction.",
      outputs: [["Exposure assessment", []]] },
    detection: { duty: "Develop detections, gather alerts, track the attacker with qualified decisions, hunt with Attack Path DNA, find visibility gaps.",
      outputs: [["Detections", ["detection"]], ["Alerts", ["alert"]], ["Hunts", ["hunt", "hunt-query", "hunt-result"]], ["Tracking decisions", ["qualification", "correlation"]]] },
    investigation: { duty: "Analyse collected evidence; qualify each element as legitimate, suspicious or compromised with impact; build Attack Path DNA.",
      outputs: [["Qualifications", ["qualification"]], ["Attack Path DNA", ["dna"]], ["Evidence reviews", ["evidence-review"]], ["Timeline", ["timeline", "timeline-event"]]] },
    response: { duty: "Maintain the defense posture; design kill-chain antigens and per-platform security kits; plan approved containment, eviction and recovery.",
      outputs: [["Posture items", ["posture-item"]], ["Kill-chain antigens", ["kill-chain-antigen", "antigen-design"]], ["Security kits", ["security-kit"]],
        ["Action proposals", ["proposal"]], ["Defense tests", ["defense-test"]], ["Window reviews", ["window-review"]]] },
    "command-and-control": { duty: "Coordinate the defensive mission, assess control and agent capability, prioritize work and audit outcomes.",
      outputs: [["Situation reports", ["processed-record"]], ["C2 decisions", ["c2-decision"]], ["Releases and executions", ["release", "execution"]],
        ["Mission tasks and agent assessments", []]] },
    "risk-evaluation": { duty: "Evaluate consequences and continuously assess scoped antigen success confidence.",
      outputs: [["Risk and antigen-confidence assessments", ["assessment"]]] },
    "victim-profiler": { duty: "Model the defended organization's technical, business and organizational context, including legitimate activity.",
      outputs: [["Victim profile", ["victim-profile"]]] },
    deception: { duty: "Propose isolated decoys and synthetic apparent success; assess diversion without exposing real resources.",
      outputs: [["Deception plan and assessment", []]] },
  });

  // Builds elements with text content and attributes only; untrusted values never become HTML.
  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([key, value]) => {
        if (value === undefined || value === null || value === false) return;
        if (key === "class") node.className = value;
        else if (key === "text") node.textContent = value;
        else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
        else if (key === "dataset") Object.assign(node.dataset, value);
        else if (key === "style" && typeof value === "object") Object.entries(value).forEach(([name, css]) => node.style.setProperty(name, css));
        else node.setAttribute(key, value === true ? "" : String(value));
      });
    }
    children.flat(Infinity).forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(child instanceof root.Node ? child : document.createTextNode(String(child)));
    });
    return node;
  }
  function put(node, ...children) {
    node.replaceChildren(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
    return node;
  }
  const slug = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  function truncate(value, max) {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  }
  // Local paths are shown by their last two folders only; the full path stays in the terminal.
  function shortPath(value) {
    const parts = String(value || "").split(/[\\/]+/).filter(Boolean);
    return parts.length > 2 ? `…/${parts.slice(-2).join("/")}` : parts.join("/");
  }

  // Progressive lists replace hard caps: the first page renders, a button adds the next one, and the
  // number shown is remembered per list across live re-renders. Nothing is hidden without saying so.
  const expanded = new Map();
  function more(container, items, options) {
    const { key, page = 50, render, colspan = 0, noun = "entries", empty = null } = options;
    const shown = Math.min(items.length, Math.max(page, expanded.get(key) || page));
    put(container, items.slice(0, shown).map(render));
    if (!items.length && empty) container.append(empty());
    const rest = items.length - shown;
    if (rest > 0) {
      const button = h("button", { type: "button", class: "more-button", "data-more": key,
        text: `Show ${Math.min(page, rest)} more ${noun} (${rest} not shown)`,
        onclick: () => {
          expanded.set(key, shown + page);
          more(container, items, options);
          const next = container.children[shown];
          if (next && typeof next.querySelector === "function") (next.querySelector("button, a, [tabindex]") || button).focus();
        } });
      container.append(colspan ? h("tr", { class: "more-row" }, h("td", { colspan: String(colspan) }, button)) : h("li", { class: "more-row" }, button));
    }
    return shown;
  }
  function resetMore() { expanded.clear(); }

  // Reads one inert publication envelope (`published/<name>`), written by `ardex campaign` next to the page.
  // The script only dispatches its data to its own element; nothing else is read or executed from it.
  let reads = 0;
  function readPublication(name) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const url = new URL(`published/${name}`, document.baseURI);
      url.searchParams.set("read", `${Date.now()}-${++reads}`);
      script.src = url.href;
      let data;
      let received = false;
      script.addEventListener("ardex-publication", (event) => { if (!received) { received = true; data = event.detail; } });
      script.onload = () => { script.remove(); received ? resolve(data) : reject(new Error("invalid-publication")); };
      script.onerror = () => { script.remove(); reject(new Error("publication-unavailable")); };
      document.head.append(script);
    });
  }

  // Global TLP/PAP ceilings (decision 0023): every label at or below a ceiling. PAP:WHITE is the legacy PAP:CLEAR.
  // No ceiling gives [] (no filter); an unknown ceiling gives no labels at all, so nothing passes.
  const PAP_RANK = Object.freeze({ "PAP:CLEAR": 0, "PAP:WHITE": 0, "PAP:GREEN": 1, "PAP:AMBER": 2, "PAP:RED": 3 });
  function labelsUpTo(kind, ceiling) {
    if (!ceiling) return [];
    if (kind === "tlp") {
      const index = TLP_LABELS.indexOf(ceiling);
      return index < 0 ? ["(none)"] : TLP_LABELS.slice(0, index + 1);
    }
    const rank = PAP_RANK[ceiling];
    return rank === undefined ? ["(none)"] : PAP_LABELS.filter((label) => PAP_RANK[label] <= rank);
  }

  const api = Object.freeze({ TLP_LABELS, PAP_LABELS, labelsUpTo, ROLES, ROLE_LABELS, ROLE_CODES, ROLE_CATALOG, h, put, slug, truncate, shortPath, more, resetMore, readPublication });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexUI = api;
})(globalThis);
