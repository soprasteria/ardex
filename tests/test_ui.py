# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import http.client
import json
import socket
import subprocess
import threading
import time
from hashlib import sha256
from pathlib import Path

import pytest

from ardex import campaign, ui
from ardex.cli import main
from ardex.errors import OfflineError
from tests.test_campaign import READ_ONLY_GIT, build_repo, git, metadata, write

_POPEN = subprocess.Popen
_CREATE_CONNECTION = socket.create_connection
GIT_CALLS: list[list[str]] = []


@pytest.fixture(autouse=True)
def no_runtime_network_or_processes(monkeypatch):
    """Module override: loopback connections only; only local read-only `git` processes."""

    def loopback_only(address, *args, **kwargs):
        assert address[0] in ("127.0.0.1", "::1", "localhost"), "web interface attempted non-loopback dispatch"
        return _CREATE_CONNECTION(address, *args, **kwargs)

    def git_only(args, *rest, **kwargs):
        assert isinstance(args, list) and args[0] == "git", "only local git processes are permitted"
        GIT_CALLS.append(args)
        return _POPEN(args, *rest, **kwargs)

    monkeypatch.setattr(socket, "create_connection", loopback_only)
    monkeypatch.setattr(subprocess, "Popen", git_only)
    GIT_CALLS.clear()


def feed_subcommands() -> set[str]:
    return {args[args.index("core.fsmonitor=false") + 1] for args in GIT_CALLS if "core.fsmonitor=false" in args}


class Running:
    def __init__(self, feed: ui.CampaignFeed):
        self.server = ui.bind(feed, "127.0.0.1", 0)
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
        self.thread.start()

    def get(self, path: str, headers: dict | None = None, method: str = "GET"):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            connection.request(method, path, headers=headers or {})
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            connection.close()

    def json(self, path: str):
        status, _, body = self.get(path)
        assert status == 200
        return json.loads(body)

    def close(self):
        self.server.shutdown()
        self.server.server_close()


@pytest.fixture
def running():
    servers = []

    def start(feed):
        server = Running(feed)
        servers.append(server)
        return server

    yield start
    for server in servers:
        server.close()


def add_alert(repo: Path, cycle: str) -> None:
    git(repo, "checkout", "-q", "c901-01")
    write(repo, f"agents/detection/alerts/2026-01-01/20260101T12000000{cycle}Z--a{cycle}.yaml", {
        "record_type": "alert", "detection_key": "unsigned-intake", "cycle": cycle, "severity": "medium",
        "status": "firing", "fired_at": "2026-01-01T12:00:00.000Z", "metadata": metadata("detection")})
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", f"watcher cycle {cycle}")
    git(repo, "checkout", "-q", "main")


def test_interface_is_ready_before_any_data_repository_exists(tmp_path, running):
    missing = tmp_path / "ardex-data"
    feed = ui.CampaignFeed(missing, follow="all")
    server = running(feed)
    # Before the first feed cycle the page and the index are already served.
    status, headers, body = server.get("/")
    assert status == 200 and b'id="campaign-console"' in body
    assert headers["Content-Type"] == "text/html; charset=utf-8"
    starting = server.json("/api/campaigns")
    assert starting["server"]["data_repository"]["status"] == "starting" and starting["campaigns"] == []
    feed.refresh()
    index = server.json("/api/campaigns")
    assert index["schema_version"] == campaign.INDEX_SCHEMA_VERSION and index["producer"] == "ardex-ui"
    assert index["server"]["data_repository"]["status"] == "missing"
    assert index["server"]["data_repository"]["candidates"] == [str(missing)]
    assert index["campaigns"] == [] and index["authority_verified"] is False
    assert index["watch_interval_seconds"] == ui.DEFAULT_INTERVAL
    # The repository appears later: no restart, the next cycle picks it up.
    build_repo(missing)
    feed.refresh()
    index = server.json("/api/campaigns")
    assert index["server"]["data_repository"]["status"] == "ready"
    assert [(entry["branch"], entry["status"]) for entry in index["campaigns"]] == [("c901-01", "data"), ("c902-01", "empty")]
    # Read-only operating figures: build time per branch, start time and feed cycles; recorded modes for the Console.
    assert all(isinstance(entry["build_seconds"], float) and entry["build_seconds"] >= 0 for entry in index["campaigns"])
    assert all(campaign.normalize_instant(entry["built_at"]) for entry in index["campaigns"])
    assert campaign.normalize_instant(index["server"]["started_at"])
    assert index["server"]["cycles"] == 0 and index["server"]["last_cycle_seconds"] is None  # refresh() was called directly
    assert [entry["modes"] for entry in index["campaigns"]] == [["training"], []]
    status, headers, body = server.get("/console.html")
    assert status == 200 and b'id="as-log"' in body and headers["Content-Type"] == "text/html; charset=utf-8"
    assert server.get("/operations.html")[0] == 404  # decision 0023: three pages only


def test_background_cycles_are_counted_and_timed(tmp_path):
    feed = ui.CampaignFeed(build_repo(tmp_path / "data-repo"), interval=0.5, follow="all")
    feed.start()
    try:
        deadline = time.monotonic() + 10
        while feed.index()["server"]["cycles"] < 2 and time.monotonic() < deadline:
            time.sleep(0.1)
    finally:
        feed.stop()
    server = feed.index()["server"]
    assert server["cycles"] >= 2 and isinstance(server["last_cycle_seconds"], float) and server["last_cycle_seconds"] >= 0


def test_feed_discovers_campaign_trunks_and_follows_new_commits(tmp_path, running):
    repo = build_repo(tmp_path / "data-repo")
    for name in ("c901-01-alice", "registry-main", "feature/x", "ta001-campaign002-attack003-main"):
        git(repo, "branch", name, "main")
    builds = []

    def counting(*args, **kwargs):
        builds.append(args[1])
        return campaign.build_campaign(*args, **kwargs)

    feed = ui.CampaignFeed(repo, follow="all", build=counting)
    server = running(feed)
    feed.refresh()
    index = server.json("/api/campaigns")
    # Worker drafts, registry and other branches are never discovered.
    assert [entry["branch"] for entry in index["campaigns"]] == ["c901-01", "c902-01", "ta001-campaign002-attack003-main"]
    entry = index["campaigns"][0]
    assert entry["status"] == "data" and entry["file"] == "campaign-c901-01.js" and entry["error"] is None
    status, headers, body = server.get("/api/campaign?branch=c901-01")
    assert status == 200 and headers["Content-Type"] == "application/json; charset=utf-8"
    assert sha256(body).hexdigest() == entry["sha256"] and len(body) == entry["bytes"]
    projection = json.loads(body)
    assert projection["schema_version"] == campaign.SCHEMA_VERSION and projection["authority_verified"] is False
    alerts = sum(item["kind"] == "alert" for item in projection["items"])

    feed.refresh()
    assert len(builds) == 3, "unchanged commits are not rebuilt"
    add_alert(repo, "2")
    feed.refresh()
    assert builds[3:] == ["c901-01"]
    updated = server.json("/api/campaigns")["campaigns"][0]
    assert updated["sha256"] != entry["sha256"] and updated["commit"] == git(repo, "rev-parse", "c901-01")
    fresh = server.json("/api/campaign?branch=c901-01")
    assert sum(item["kind"] == "alert" for item in fresh["items"]) == alerts + 1
    # Deleted branches disappear from the index and the API.
    git(repo, "branch", "-D", "c902-01")
    feed.refresh()
    assert "c902-01" not in [entry["branch"] for entry in server.json("/api/campaigns")["campaigns"]]
    assert server.get("/api/campaign?branch=c902-01")[0] == 404
    assert feed_subcommands() <= READ_ONLY_GIT | {"for-each-ref"}


def test_scaffold_only_repository_waits_then_shows_new_branch(tmp_path):
    repo = tmp_path / "data-repo"
    repo.mkdir()
    git(repo, "init", "-q", "-b", "main")
    write(repo, "AGENTS.md", "# Synthetic policy\n")
    write(repo, "ardex-data.json", {"schema_version": "ardex-data.policy/1", "status": "scaffold"})
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "scaffold")
    feed = ui.CampaignFeed(repo, follow="all")
    feed.refresh()
    index = feed.index()
    assert index["server"]["data_repository"]["status"] == "ready" and index["campaigns"] == []
    git(repo, "branch", "c903-01")
    feed.refresh()
    [entry] = feed.index()["campaigns"]
    assert (entry["branch"], entry["status"], entry["items"]) == ("c903-01", "empty", 0)


def test_default_shows_only_the_checked_out_branch_and_follows_checkouts(tmp_path, running):
    repo = build_repo(tmp_path / "data-repo")
    git(repo, "checkout", "-q", "c902-01")
    feed = ui.CampaignFeed(repo)
    server = running(feed)
    feed.refresh()
    index = server.json("/api/campaigns")
    assert index["server"]["discovery"] == "checkout"
    assert index["server"]["checkout"] == {"branch": "c902-01", "state": "branch"}
    # Other campaign branches with data are never presented as the current campaign.
    assert [(entry["branch"], entry["status"]) for entry in index["campaigns"]] == [("c902-01", "empty")]
    assert server.get("/api/campaign?branch=c901-01")[0] == 404
    git(repo, "checkout", "-q", "c901-01")
    feed.refresh()
    index = server.json("/api/campaigns")
    assert [(entry["branch"], entry["status"]) for entry in index["campaigns"]] == [("c901-01", "data")]
    assert server.get("/api/campaign?branch=c902-01")[0] == 404
    assert server.json("/api/campaign?branch=c901-01")["campaign"]["branch"] == "c901-01"
    git(repo, "checkout", "-q", "--detach", "c901-01")
    feed.refresh()
    index = server.json("/api/campaigns")
    assert index["campaigns"] == [] and index["server"]["checkout"] == {"branch": None, "state": "detached"}
    with pytest.raises(OfflineError, match="ui-invalid-follow-mode"):
        ui.CampaignFeed(repo, follow="worker-drafts")
    assert feed_subcommands() <= READ_ONLY_GIT | {"for-each-ref"}


def test_errors_are_reported_and_keep_the_last_valid_generation(tmp_path):
    repo = build_repo(tmp_path / "data-repo")
    failing = {"active": False}

    def build(*args, **kwargs):
        if failing["active"]:
            raise OfflineError("campaign-mode-not-synthetic")
        return campaign.build_campaign(*args, **kwargs)

    feed = ui.CampaignFeed(repo, ["c901-01", "c999-01"], build=build)
    feed.refresh()
    entries = {entry["branch"]: entry for entry in feed.index()["campaigns"]}
    assert entries["c999-01"]["status"] == "error" and entries["c999-01"]["error"] == "campaign-ref-not-found"
    assert feed.index()["server"]["discovery"] == "explicit"
    previous = entries["c901-01"]["sha256"]
    failing["active"] = True
    add_alert(repo, "3")
    feed.refresh()
    entry = {entry["branch"]: entry for entry in feed.index()["campaigns"]}["c901-01"]
    assert entry["status"] == "data" and entry["sha256"] == previous and entry["error"] == "campaign-mode-not-synthetic"
    assert feed.projection("c901-01") is not None


def test_http_boundaries(tmp_path, running):
    feed = ui.CampaignFeed(build_repo(tmp_path / "data-repo"))
    feed.refresh()
    server = running(feed)
    port = server.port
    status, headers, _ = server.get("/campaign-view.js")
    assert status == 200 and headers["Content-Type"] == "text/javascript; charset=utf-8"
    for name, value in (("X-Content-Type-Options", "nosniff"), ("Cache-Control", "no-store"),
                        ("Cross-Origin-Resource-Policy", "same-origin"), ("X-Frame-Options", "DENY"),
                        ("Referrer-Policy", "no-referrer")):
        assert headers[name] == value
    assert "connect-src 'self'" in headers["Content-Security-Policy"]
    assert "frame-ancestors 'none'" in headers["Content-Security-Policy"]
    assert server.get("/assets/sopra-steria-logo.svg")[1]["Content-Type"] == "image/svg+xml"
    # DNS rebinding: a foreign Host header never reaches data.
    assert server.get("/api/campaigns", {"Host": f"attacker.example:{port}"})[0] == 421
    assert server.get("/api/campaigns", {"Host": f"localhost:{port}"})[0] == 200
    # Cross-site subresource reads are refused; a top-level navigation to a page is fine.
    cross = {"Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "no-cors", "Sec-Fetch-Dest": "script"}
    assert server.get("/api/campaign?branch=c901-01", cross)[0] == 403
    assert server.get("/published/campaigns.js", cross)[0] == 403
    navigate = {"Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document"}
    assert server.get("/index.html", navigate)[0] == 200
    assert server.get("/api/campaigns", {"Sec-Fetch-Site": "same-origin"})[0] == 200
    for path in ("/../pyproject.toml", "/%2e%2e/cli.py", "/ui.py", "/web/index.html", "/assets/NOTICE.md",
                 "/api/campaign?branch=../../x", "/api/campaign?branch=c404-01", "/published/../ui.py"):
        assert server.get(path)[0] == 404, path
    assert server.get("/api/campaigns", method="POST")[0] == 501
    assert server.get("/api/campaigns", method="DELETE")[0] == 501
    status, headers, body = server.get("/api/campaigns", method="HEAD")
    assert status == 200 and body == b"" and int(headers["Content-Length"]) > 0


def test_only_loopback_addresses_are_accepted():
    assert ui.loopback_host("localhost") == "127.0.0.1"
    assert ui.loopback_host("127.0.0.1") == "127.0.0.1"
    assert ui.loopback_host("::1") == "::1"
    for host in ("0.0.0.0", "::", "192.0.2.10", "example.com", ""):
        with pytest.raises(OfflineError, match="ui-host-not-loopback"):
            ui.loopback_host(host)
    with pytest.raises(OfflineError, match="ui-host-not-loopback"):
        ui.serve(host="0.0.0.0", launch_browser=False)


def test_busy_port_falls_back_and_an_existing_interface_is_reused(tmp_path, running):
    feed = ui.CampaignFeed(tmp_path / "absent")
    first = running(feed)
    second = ui.bind(feed, "127.0.0.1", first.port)
    try:
        assert second.server_address[1] != first.port
    finally:
        second.server_close()
    result = ui.serve(tmp_path / "absent", port=first.port, launch_browser=False)
    assert result == {"status": "already-running", "url": f"http://127.0.0.1:{first.port}/",
                      "browser_opened": False, "authority_verified": False}


def test_repository_candidates_and_cli_validation(tmp_path, monkeypatch, capsys):
    monkeypatch.delenv(ui.ENVIRONMENT_VARIABLE, raising=False)
    assert ui.candidate_repositories(tmp_path / "x") == [tmp_path / "x"]
    defaults = ui.candidate_repositories(None)
    assert Path(ui.__file__).resolve().parents[3] / "ardex-data" in [path.resolve() for path in defaults]
    monkeypatch.setenv(ui.ENVIRONMENT_VARIABLE, str(tmp_path / "env-data"))
    assert ui.candidate_repositories(None) == [tmp_path / "env-data"]
    assert main(["ui", "--host", "0.0.0.0", "--no-browser"]) == 2
    assert json.loads(capsys.readouterr().err) == {"error": "ui-host-not-loopback"}
    assert main(["ui", "--interval", "0", "--no-browser"]) == 2
    assert json.loads(capsys.readouterr().err) == {"error": "campaign-invalid-interval"}
