# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Static checks for the shared web modules (phase 2): one vocabulary, Python parity, wired panels."""

import json
import re
from pathlib import Path

from ardex import campaign, markings, mission

WEB = Path(campaign.__file__).with_name("web")
CORE = (WEB / "ardex-ui-core.js").read_text(encoding="utf-8")


def js_array(name: str) -> list[str]:
    match = re.search(rf"const {name} = Object\.freeze\(\[(.*?)\]\)", CORE, re.S)
    assert match, name
    return json.loads(f"[{match.group(1).strip().rstrip(',')}]")


def test_shared_vocabularies_match_the_python_definitions():
    assert tuple(js_array("TLP_LABELS")) == markings.TLP_LABELS
    assert tuple(js_array("PAP_LABELS")) == markings.PAP_LABELS
    assert tuple(js_array("ROLES")) == campaign.ROLES == mission.ROLES
    for role in campaign.ROLES:
        assert f'"{role}":' in CORE or f"{role}:" in CORE
    # The role catalog (duties and primary outputs) covers exactly the nine roles, in the canonical order.
    catalog = CORE[CORE.index("const ROLE_CATALOG"):CORE.index("// Builds elements")]
    keys = re.findall(r'^    "?([a-z-]+)"?: \{ duty:', catalog, re.M)
    assert tuple(keys) == campaign.ROLES


def test_vocabularies_are_defined_once():
    # Marking and role lists live only in ardex-ui-core.js; other scripts read them from there.
    for path in sorted(WEB.glob("*.js")):
        if path.name == "ardex-ui-core.js":
            continue
        text = path.read_text(encoding="utf-8")
        assert '"TLP:AMBER+STRICT"' not in text, path.name
        assert '"vulnerability-management"' not in text, path.name


def test_every_page_loads_the_shared_core_first():
    for page in sorted(WEB.glob("*.html")):
        scripts = re.findall(r'<script defer src="([^"]+)"', page.read_text(encoding="utf-8"))
        assert scripts[:2] == ["ardex-ui-core.js", "shell.js"], page.name
    assert campaign.REPORT_SCRIPTS[:2] == ("ardex-ui-core.js", "shell.js")
    assert campaign.REPORT_SCRIPTS[-1] == "campaign-view.js"
    assert {path.name for path in WEB.glob("campaign-panels*.js")} <= set(campaign.REPORT_SCRIPTS)
    # The Console (decisions 0021 and 0023) is its own page and never part of the standalone report.
    assert (WEB / "console.js").is_file() and "console.js" not in campaign.REPORT_SCRIPTS
    assert {path.name for path in WEB.glob("*.html")} == {"index.html", "mission.html", "console.html", "paperwork.html"}


def test_console_panels_receive_every_core_name_they_use():
    view = (WEB / "campaign-view.js").read_text(encoding="utf-8")
    context = {name.strip() for name in re.search(r"const app = \{([^}]*)\}", view).group(1).split(",")}
    core = set(re.findall(r"^  (?:async )?function ([A-Za-z_$][\w$]*)", view, re.M))
    core |= set(re.findall(r"^  const ([A-Za-z_$][\w$]*)\s*=", view, re.M))
    panels = sorted(path.name for path in WEB.glob("campaign-panels*.js"))
    assert len(panels) >= 3
    for name in panels:
        text = (WEB / name).read_text(encoding="utf-8")
        received = {item.strip() for item in re.search(r"const \{([^}]*)\} = app;", text, re.S).group(1).split(",") if item.strip()}
        own = set(re.findall(r"^    (?:async )?function ([A-Za-z_$][\w$]*)", text, re.M))
        own |= set(re.findall(r"^    const ([A-Za-z_$][\w$]*)\s*=", text, re.M))
        called = set(re.findall(r"(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(", text))
        assert received <= context, (name, sorted(received - context))
        assert not (called & core) - received - own, (name, sorted((called & core) - received - own))
