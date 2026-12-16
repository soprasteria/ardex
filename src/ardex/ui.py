# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Local read-only ARDEX web interface: loopback HTTP server and live campaign feed.

`ardex ui` serves the packaged browser pages plus a small JSON API from the
Python standard library, so it runs unchanged on Windows, macOS, Linux and WSL.
A background feed discovers `ardex-data` campaign branches through read-only
Git plumbing and rebuilds a projection only when a branch or policy commit
changes. By default it shows exactly the branch checked out in the data
repository and follows checkouts, so the page never presents another
campaign's data as the current one. The interface is usable immediately: a missing repository, no campaign
branch or a scaffold-only branch are explicit waiting states that resolve on
their own as soon as data appears. Nothing is fetched, checked out or written
in the data repository, and the API offers no command or upload channel.
"""

import ipaddress
import json
import os
import platform
import re
import shutil
import socket
import socketserver
import subprocess
import sys
import threading
import webbrowser
from datetime import datetime, timezone
from hashlib import sha256
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen

from . import campaign
from .errors import OfflineError
from .inputs import canonical_json

SERVICE = "ardex-ui"
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8768  # The URL training status pages already advertise.
PORT_ATTEMPTS = 20
DEFAULT_INTERVAL = 2.0
ENVIRONMENT_VARIABLE = "ARDEX_DATA_REPO"
FOLLOW_MODES = ("checkout", "all")
# `--all-branches`: campaign data trunks only, `<campaign>-<increment>` and attack-main
# branches. Worker drafts (`<campaign>-<increment>-<contributor>`) stay denied by default.
DISCOVERED_BRANCH = re.compile(r"^(?:c\d{3}-\d{2}|ta\d{3}-campaign\d{3}-attack\d{3}-main)$")
WEB_DIRECTORY = campaign.WEB_DIRECTORY
STATIC_PATH = re.compile(
    r"^/(?:[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*\.(?:html|css|js)"
    r"|assets/[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*\.(?:svg|png)"
    r"|published/[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*\.js)$")
# Explicit types: some Windows registries map .js to text/plain, which nosniff would block.
CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
}
JSON_TYPE = "application/json; charset=utf-8"
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'none'; "
       "connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'; "
       "frame-ancestors 'none'")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def candidate_repositories(explicit: Path | None) -> list[Path]:
    """Explicit path, then $ARDEX_DATA_REPO, then the usual sibling-checkout locations."""
    if explicit is not None:
        return [Path(os.path.abspath(explicit))]
    environment = os.environ.get(ENVIRONMENT_VARIABLE)
    if environment:
        return [Path(os.path.abspath(environment))]
    module = Path(os.path.abspath(__file__))
    candidates = [Path.cwd() / "ardex-data", Path.cwd().parent / "ardex-data"]
    if len(module.parents) > 3:
        # Source checkout layout: <workspace>/ardex/src/ardex/ui.py -> <workspace>/ardex-data
        candidates.append(module.parents[3] / "ardex-data")
    return list(dict.fromkeys(Path(os.path.abspath(path)) for path in candidates))


class CampaignFeed:
    """Keeps validated campaign projections in memory and refreshes them on new commits."""

    def __init__(self, repository: Path | None = None, branches: list[str] | None = None, *,
                 policy_branch: str = "main", max_tlp: str = campaign.DEFAULT_MAX_TLP,
                 interval: float = DEFAULT_INTERVAL, follow: str = "checkout", build=campaign.build_campaign):
        if follow not in FOLLOW_MODES:
            raise OfflineError("ui-invalid-follow-mode")
        if max_tlp not in campaign.TLP_LABELS:
            raise OfflineError("marking-unsupported")
        if not 0.5 <= interval <= 3600:
            raise OfflineError("campaign-invalid-interval")
        self.explicit_repository = repository
        self.explicit_branches = list(dict.fromkeys(branches)) if branches else None
        self.follow = "explicit" if self.explicit_branches else follow
        self._checkout: dict = {"branch": None, "state": "unknown"}
        self.policy_branch = policy_branch
        self.max_tlp = max_tlp
        self.interval = interval
        self._build = build
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._source: campaign.GitSource | None = None
        self._repository: dict = {"status": "starting", "name": None, "error": None, "candidates": []}
        self._entries: dict[str, dict] = {}
        self._projections: dict[str, bytes] = {}
        self._built: dict[str, tuple[str, str | None]] = {}
        self._checked_at = _now()

    # ----- background refresh -----
    def start(self) -> None:
        self._thread = threading.Thread(target=self._run, name="ardex-campaign-feed", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=10)

    def _run(self) -> None:
        while not self._stop.is_set():
            try:
                self.refresh()
            except Exception as exc:  # Keep serving; report the failure instead of dying silently.
                with self._lock:
                    self._repository.update(status="error", error=f"feed-failed:{type(exc).__name__}")
                    self._checked_at = _now()
            self._stop.wait(self.interval)

    def _connect(self) -> campaign.GitSource | None:
        if self._source is not None:
            return self._source
        candidates = candidate_repositories(self.explicit_repository)
        names = [str(path) for path in candidates]
        if shutil.which("git") is None:
            self._set_repository("error", None, "git-not-found", names)
            return None
        for path in candidates:
            if not path.is_dir():
                continue
            try:
                self._source = campaign.GitSource(path)
            except OfflineError as exc:
                if self.explicit_repository is not None or os.environ.get(ENVIRONMENT_VARIABLE):
                    self._set_repository("error", path.name, str(exc), names)
                    return None
                continue
            self._set_repository("ready", path.name, None, names)
            return self._source
        self._set_repository("missing", None, "data-repository-not-found", names)
        return None

    def _set_repository(self, status: str, name: str | None, error: str | None, candidates: list[str]) -> None:
        with self._lock:
            self._repository = {"status": status, "name": name, "error": error, "candidates": candidates}
            if status != "ready":
                self._entries.clear()
                self._projections.clear()
                self._built.clear()
            self._checked_at = _now()

    def refresh(self) -> None:
        """One feed cycle: discover branches and rebuild projections whose commit changed."""
        source = self._connect()
        if source is None:
            return
        try:
            refs = source.branches()
        except OfflineError as exc:
            self._source = None  # Repository moved or became unreadable: rediscover next cycle.
            self._set_repository("error", self._repository.get("name"), str(exc), self._repository["candidates"])
            return
        if self.follow == "explicit":
            branches = list(self.explicit_branches)
        elif self.follow == "all":
            branches = sorted(name for name in refs if DISCOVERED_BRANCH.match(name))
        else:
            branches = self._checked_out(source)
        policy_commit = refs.get(self.policy_branch)
        with self._lock:
            for gone in set(self._entries) - set(branches):
                self._entries.pop(gone, None)
                self._projections.pop(gone, None)
                self._built.pop(gone, None)
            self._checked_at = _now()
        for branch in branches:
            if self._stop.is_set():
                return
            commit = refs.get(branch)
            if commit is None:
                self._record(branch, None, "campaign-ref-not-found")
                self._built.pop(branch, None)
                continue
            key = (commit, policy_commit)
            if self._built.get(branch) == key:
                with self._lock:
                    self._entries[branch]["checked_at"] = _now()
                continue
            with self._lock:
                if branch not in self._entries:
                    self._entries[branch] = {**self._blank(branch), "status": "pending"}
            try:
                projection = self._build(source, branch, policy_branch=self.policy_branch, max_tlp=self.max_tlp)
            except OfflineError as exc:
                self._record(branch, None, str(exc))
            else:
                self._record(branch, projection, None)
            self._built[branch] = key
            with self._lock:
                self._checked_at = _now()

    def _checked_out(self, source: campaign.GitSource) -> list[str]:
        """The data repository's checked-out branch; re-read every cycle so checkouts are followed."""
        try:
            head = source.head()
        except OfflineError:
            state = {"branch": None, "state": "unreadable"}  # e.g. a new repository without commits
        else:
            state = {"branch": head, "state": "branch" if head else "detached"}
        with self._lock:
            self._checkout = state
        return [state["branch"]] if state["branch"] else []

    @staticmethod
    def _blank(branch: str) -> dict:
        return {"branch": branch, "file": f"campaign-{campaign._slug(branch)}.js", "checked_at": _now(),
                "key": None, "commit": None, "commit_time": None, "generated_at": None, "sha256": None,
                "bytes": None, "items": None, "handling": None, "error": None}

    def _record(self, branch: str, projection: dict | None, error: str | None) -> None:
        with self._lock:
            entry = self._entries.get(branch) or self._blank(branch)
            entry["checked_at"] = _now()
            if projection is not None:
                data = canonical_json(projection).encode("utf-8")
                self._projections[branch] = data
                entry.update({
                    "status": projection["status"], "key": projection["campaign"]["key"],
                    "commit": projection["campaign"]["commit"]["sha"],
                    "commit_time": projection["campaign"]["commit"]["committed_at"],
                    "generated_at": projection["generated_at"], "sha256": sha256(data).hexdigest(),
                    "bytes": len(data), "items": len(projection["items"]), "handling": projection["handling"],
                    "error": None,
                })
            else:
                # Keep the last valid generation visible, labelled with the new error.
                entry["error"] = error
                if not entry.get("sha256"):
                    entry["status"] = "error"
            self._entries[branch] = entry

    # ----- read side (HTTP threads) -----
    def index(self) -> dict:
        with self._lock:
            return {
                "schema_version": campaign.INDEX_SCHEMA_VERSION,
                "producer": SERVICE,
                "checked_at": self._checked_at,
                "watch_interval_seconds": self.interval,
                "campaigns": [dict(self._entries[name]) for name in sorted(self._entries)],
                "server": {
                    "data_repository": {key: value for key, value in self._repository.items()},
                    "discovery": self.follow,
                    "checkout": dict(self._checkout),
                    "policy_branch": self.policy_branch,
                    "max_tlp": self.max_tlp,
                    "environment_variable": ENVIRONMENT_VARIABLE,
                },
                "authority_verified": False,
            }

    def projection(self, branch: str) -> bytes | None:
        with self._lock:
            return self._projections.get(branch)


class _Handler(BaseHTTPRequestHandler):
    server_version = "ARDEX"
    sys_version = ""
    server: "InterfaceServer"

    def do_GET(self) -> None:  # noqa: N802 - http.server naming
        self._respond(include_body=True)

    def do_HEAD(self) -> None:  # noqa: N802
        self._respond(include_body=False)

    def version_string(self) -> str:
        return self.server_version

    def log_message(self, _format, *args) -> None:
        """Do not copy request data into terminal or operational logs."""

    def _host_allowed(self) -> bool:
        # DNS-rebinding defence: only loopback names for this exact port.
        host = (self.headers.get("Host") or "").lower()
        port = self.server.server_address[1]
        return host in {f"127.0.0.1:{port}", f"localhost:{port}", f"[::1]:{port}"}

    def _fetch_allowed(self, page: bool) -> bool:
        # Resource isolation: no cross-site reads of data; top-level navigation to pages is fine.
        site = self.headers.get("Sec-Fetch-Site")
        if site in (None, "same-origin", "none"):
            return True
        return page and self.headers.get("Sec-Fetch-Mode") == "navigate" and \
            self.headers.get("Sec-Fetch-Dest") in (None, "document")

    def _send(self, status: int, body: bytes, content_type: str, include_body: bool) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Content-Security-Policy", CSP)
        self.end_headers()
        if include_body:
            self.wfile.write(body)

    def _json(self, status: int, value: object, include_body: bool) -> None:
        self._send(status, canonical_json(value).encode("utf-8"), JSON_TYPE, include_body)

    def _respond(self, include_body: bool) -> None:
        if not self._host_allowed():
            self._json(HTTPStatus.MISDIRECTED_REQUEST, {"error": "host-not-allowed"}, include_body)
            return
        parts = urlsplit(self.path)
        path = parts.path
        if path in ("/", ""):
            path = "/index.html"
        page = path.endswith(".html")
        if not self._fetch_allowed(page):
            self._json(HTTPStatus.FORBIDDEN, {"error": "cross-site-request-denied"}, include_body)
            return
        feed = self.server.feed
        if path == "/api/health":
            self._json(HTTPStatus.OK, {"service": SERVICE, "status": "ok", "authority_verified": False}, include_body)
        elif path == "/api/campaigns":
            self._json(HTTPStatus.OK, feed.index(), include_body)
        elif path == "/api/campaign":
            branch = parse_qs(parts.query).get("branch", [""])[0]
            data = feed.projection(branch) if campaign.BRANCH.match(branch) else None
            if data is None:
                self._json(HTTPStatus.NOT_FOUND, {"error": "campaign-not-published"}, include_body)
            else:
                self._send(HTTPStatus.OK, data, JSON_TYPE, include_body)
        elif STATIC_PATH.match(path):
            target = self.server.web / path.lstrip("/")
            content_type = CONTENT_TYPES.get(target.suffix)
            try:
                if content_type is None or target.is_symlink() or not target.is_file():
                    raise FileNotFoundError(path)
                body = target.read_bytes()
            except OSError:
                self._json(HTTPStatus.NOT_FOUND, {"error": "not-found"}, include_body)
                return
            self._send(HTTPStatus.OK, body, content_type, include_body)
        else:
            self._json(HTTPStatus.NOT_FOUND, {"error": "not-found"}, include_body)


class InterfaceServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = sys.platform != "win32"  # Windows reuse would allow two listeners on one port.

    def __init__(self, address: tuple[str, int], feed: CampaignFeed, web: Path = WEB_DIRECTORY):
        self.feed = feed
        self.web = Path(os.path.abspath(web))
        super().__init__(address, _Handler)

    def server_bind(self) -> None:
        # Skip HTTPServer's reverse-DNS lookup of the host, which can stall for seconds on some systems.
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    @property
    def url(self) -> str:
        host, port = self.server_address[:2]
        return f"http://{'[::1]' if ':' in host else host}:{port}/"


class _IPv6Server(InterfaceServer):
    address_family = socket.AF_INET6


def loopback_host(host: str) -> str:
    if host == "localhost":
        return DEFAULT_HOST
    try:
        address = ipaddress.ip_address(host)
    except ValueError as exc:
        raise OfflineError("ui-host-not-loopback") from exc
    if not address.is_loopback:
        raise OfflineError("ui-host-not-loopback")
    return str(address)


def existing_interface(host: str, port: int) -> bool:
    """True when an ARDEX interface already answers on this loopback port."""
    url = f"http://{'[::1]' if ':' in host else host}:{port}/api/health"
    try:
        with urlopen(url, timeout=1.5) as response:  # noqa: S310 - fixed loopback URL
            return json.loads(response.read(4096)).get("service") == SERVICE
    except (OSError, URLError, ValueError):
        return False


def bind(feed: CampaignFeed, host: str, port: int, web: Path = WEB_DIRECTORY) -> InterfaceServer:
    host = loopback_host(host)
    factory = _IPv6Server if ":" in host else InterfaceServer
    ports = [0] if port == 0 else list(range(port, port + PORT_ATTEMPTS))
    for candidate in ports:
        try:
            return factory((host, candidate), feed, web)
        except OSError:
            continue
    raise OfflineError("ui-port-unavailable")


def _is_wsl() -> bool:
    return "microsoft" in platform.uname().release.lower() or "WSL_DISTRO_NAME" in os.environ


def open_browser(url: str) -> bool:
    """Best-effort: opens the default graphical browser; never a terminal browser."""
    try:
        if _is_wsl():
            for command in (["wslview", url], ["explorer.exe", url]):
                if shutil.which(command[0]):
                    subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    return True
            return False
        if sys.platform.startswith("linux") and not (os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")):
            return False
        return webbrowser.open(url, new=2)
    except (OSError, webbrowser.Error):
        return False


def serve(repository: Path | None = None, branches: list[str] | None = None, *, host: str = DEFAULT_HOST,
          port: int = DEFAULT_PORT, policy_branch: str = "main", max_tlp: str = campaign.DEFAULT_MAX_TLP,
          interval: float = DEFAULT_INTERVAL, follow: str = "checkout", launch_browser: bool = True,
          web: Path = WEB_DIRECTORY) -> dict:
    if not 0 <= port <= 65535:
        raise OfflineError("ui-port-unavailable")
    host = loopback_host(host)
    feed = CampaignFeed(repository, branches, policy_branch=policy_branch, max_tlp=max_tlp, interval=interval,
                        follow=follow)
    if port and existing_interface(host, port):
        url = f"http://{'[::1]' if ':' in host else host}:{port}/"
        opened = launch_browser and open_browser(url)
        return {"status": "already-running", "url": url, "browser_opened": bool(opened),
                "authority_verified": False}
    server = bind(feed, host, port, web)
    feed.start()
    url = server.url
    opened = launch_browser and open_browser(url)
    print(json.dumps({"status": "serving", "url": url, "browser_opened": bool(opened),
                      "data_repository_candidates": [str(path) for path in candidate_repositories(repository)],
                      "authority_verified": False}, sort_keys=True), flush=True)
    print(f"ARDEX web interface: {url}  (loopback only, read-only; press Ctrl+C to stop)", file=sys.stderr, flush=True)
    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        feed.stop()
    return {"status": "stopped", "url": url, "authority_verified": False}
