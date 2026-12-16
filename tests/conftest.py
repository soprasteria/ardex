# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import socket
import subprocess
from pathlib import Path

import pytest

from ardex.inputs import load_scenario
from ardex.replay import replay

FIXTURE = Path(__file__).parents[1] / "examples" / "synthetic" / "access-review.yml"


@pytest.fixture(autouse=True)
def no_runtime_network_or_processes(monkeypatch):
    def denied(*args, **kwargs):
        raise AssertionError("offline core attempted network or process dispatch")

    monkeypatch.setattr(socket, "socket", denied)
    monkeypatch.setattr(socket, "create_connection", denied)
    monkeypatch.setattr(subprocess, "Popen", denied)


@pytest.fixture
def fixture_path():
    return FIXTURE


@pytest.fixture
def scenario():
    return load_scenario(FIXTURE)[0]


@pytest.fixture
def records():
    scenario, original = load_scenario(FIXTURE)
    return replay(scenario, original)
