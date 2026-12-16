# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Role contracts stay in sync with the ardex-data agent exchange catalog.

Regenerate the sections with: python tests/test_agent_exchange_contracts.py --write
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "specs" / "ardex-data" / "definitions" / "agent-exchange.yaml"
BEGIN = "<!-- exchange-catalog:begin -->"
END = "<!-- exchange-catalog:end -->"
SHORT = {
    "X-01": "evidence manifests", "X-02": "victim profile", "X-03": "legitimate baselines",
    "X-04": "alerts and sightings", "X-05": "live tracking", "X-06": "hunt results",
    "X-07": "detections and coverage", "X-08": "analysis and qualifications",
    "X-09": "Attack Path DNA", "X-10": "STIX graph", "X-11": "adversary profile and requirements",
    "X-12": "exposures", "X-13": "posture items", "X-14": "antigens", "X-15": "security kits",
    "X-16": "action proposals", "X-17": "risk assessments", "X-18": "deception",
    "X-19": "tasks and priorities", "X-20": "validation results", "X-21": "requests",
    "X-22": "responses", "X-23": "feedback", "X-24": "activity", "X-25": "STIX contributions",
}


def _labels(ids: list[str]) -> str:
    return ", ".join(f"{i} {SHORT[i]}" for i in ids) or "—"


def render(role: dict) -> str:
    lines = [
        BEGIN, "## Objectives, tasks and exchanges", "",
        "Generated from the embedded catalog `specs/ardex-data/definitions/agent-exchange.yaml`, which",
        "is authoritative for identifiers. The role also runs the common tasks",
        "`COM-T1` to `COM-T5`: read and record cursors, return every request, give",
        "feedback, contribute STIX and escalate stalled loops",
        "([decision 0016](../../docs/decisions/0016-mdr-aligned-agent-objectives-and-exchange.md)).", "",
        f"**Objective.** {role['objective']}", "",
        "| Task | Trigger | Consumes | Produces | Done when |", "| --- | --- | --- | --- | --- |",
    ]
    for t in role["tasks"]:
        lines.append(
            f"| `{t['id']}` {t['name']} | {t['trigger']} | {_labels(t['consumes'])} "
            f"| {_labels(t['produces'])} | {t['done_when']} |"
        )
    lines += ["", "Outcome measures, each read with its counter-measure:", ""]
    lines += [f"- {m['measure']}; read with {m['counter_measure']}." for m in role["outcome_measures"]]
    if role["efficiency_measures"]:
        lines += ["", "Efficiency measures, never targets on their own: "
                  + "; ".join(role["efficiency_measures"]) + "."]
    lines += ["", "Escalation:", ""]
    lines += [f"- {e['trigger']} → {', '.join(e['to'])} ({e['path']})." for e in role["escalation"]]
    return "\n".join(lines + [END]) + "\n"


def _section(text: str) -> str | None:
    match = re.search(re.escape(BEGIN) + r".*?" + re.escape(END) + r"\n", text, flags=re.S)
    return match.group(0) if match else None


def _catalog() -> dict:
    assert CATALOG.is_file(), f"embedded ardex-data catalog missing: {CATALOG}"
    return yaml.safe_load(CATALOG.read_text(encoding="utf-8"))


def test_every_exchange_has_a_short_label() -> None:
    catalog = _catalog()
    assert {x["id"] for x in catalog["exchanges"]} == set(SHORT)


@pytest.mark.parametrize("role", [
    "victim-profiler", "investigation", "detection", "threat-intelligence",
    "vulnerability-management", "response", "risk-evaluation", "deception", "command-and-control",
])
def test_role_contract_matches_catalog(role: str) -> None:
    catalog = _catalog()
    text = (ROOT / "agents" / role / "README.md").read_text(encoding="utf-8")
    assert _section(text) == render(catalog["roles"][role]), (
        f"agents/{role}/README.md is out of sync; run python tests/test_agent_exchange_contracts.py --write"
    )


if __name__ == "__main__" and "--write" in sys.argv:
    data = yaml.safe_load(CATALOG.read_text(encoding="utf-8"))
    for name, spec in data["roles"].items():
        path = ROOT / "agents" / name / "README.md"
        text = path.read_text(encoding="utf-8")
        current = _section(text)
        new = render(spec)
        if current is not None:
            text = text.replace(current, new)
        else:
            text = text.replace("\n## Boundaries and success", "\n" + new + "\n## Boundaries and success", 1)
        path.write_text(text, encoding="utf-8")
