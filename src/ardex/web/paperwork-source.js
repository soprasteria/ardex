// Copyright © 2026, Sopra Steria, https://www.soprasteria.com
// SPDX-License-Identifier: AGPL-3.0-only
(function (root) {
  "use strict";
  const core = typeof module !== "undefined" && module.exports ?
    require("./dashboard-core.js") : root.ArdexDashboard;
  const paperwork = typeof module !== "undefined" && module.exports ?
    require("./paperwork-core.js") : root.ArdexPaperwork;
  let request = 0;

  function readScript(name) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const url = new URL(`published/${name}`, document.baseURI);
      url.searchParams.set("read", `${Date.now()}-${++request}`);
      script.src = url.href;
      let received = false;
      let data;
      script.addEventListener("ardex-publication", (event) => {
        if (received) return;
        received = true;
        data = event.detail;
      });
      script.onload = () => {
        script.remove();
        if (received) resolve(data);
        else reject(new Error("invalid-snapshot"));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error("publication-unavailable"));
      };
      document.head.append(script);
    });
  }

  function source(load = readScript) {
    let selected = null;
    const key = paperwork.options().contextKey;
    return async () => {
      const selection = selected || await load("selection.js");
      core.shape(selection, ["schema_version", "mode", "context"]);
      core.requireValue(selection.schema_version === "ardex.paperwork-selection/1");
      core.requireValue(selection.context && typeof selection.context.instance_id === "string" &&
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(selection.context.instance_id));
      const snapshot = paperwork.validate(await load(`${selection.context.instance_id.replaceAll("-", "")}.js`));
      core.shape(selection.context, Object.keys(snapshot.context));
      core.requireValue(key(selection.context, selection) === key(snapshot.context, snapshot), "context-changed");
      selected = selection;
      return new File([JSON.stringify(snapshot)], paperwork.FILE_NAME, { type: "application/json" });
    };
  }

  const api = { source };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArdexPaperworkSource = api;
})(globalThis);
