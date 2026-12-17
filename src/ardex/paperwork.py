# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Bounded operator-fed paperwork journal and actor-owned display publisher."""

import json
import os
import sqlite3
import stat
import tempfile
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path
from typing import Iterator, Self
from uuid import UUID, uuid4

from .errors import OfflineError
from .inputs import canonical_json, read_bounded, reject_constant, unique_keys
from .markings import label_summary
from .paperwork_models import (
    FILE_NAME,
    MAX_BYTES,
    MAX_HISTORY_BYTES,
    MAX_RECORDS,
    TERMINAL,
    Accepted,
    Event,
    Limits,
    Scope,
    Session,
    StoredSession,
    instant,
)
from .paths import local_path

FORMAT = "ardex-paperwork-store/2"
LEGACY_FORMAT = "ardex-paperwork-store/1"
WEB_PAGE = Path(__file__).parent / "web/index.html"
HEARTBEAT_SECONDS = 8
SCRIPT_PREFIX = b'document.currentScript.dispatchEvent(new CustomEvent("ardex-publication",{detail:'
SCRIPT_SUFFIX = b"}));\n"


def utc(now: datetime) -> str:
    if now.tzinfo is None or now.utcoffset() is None:
        raise OfflineError("paperwork-clock-zone-required")
    return now.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def decode(data: str | bytes) -> dict:
    try:
        value = json.loads(data, object_pairs_hook=unique_keys, parse_constant=reject_constant)
    except (ValueError, UnicodeError, RecursionError) as exc:
        raise OfflineError("paperwork-invalid-json") from exc
    if not isinstance(value, dict):
        raise OfflineError("paperwork-object-required")
    return value


def read_input(path: Path) -> dict:
    return decode(read_bounded(path, 64 * 1024))


def private_path(path: Path) -> Path:
    path = local_path(path)
    if os.name != "posix":
        raise OfflineError("paperwork-posix-private-storage-required")
    for parent in path.parents:
        if os.path.lexists(parent / ".git") or all(
            os.path.lexists(parent / marker) for marker in ("HEAD", "objects", "refs")
        ):
            raise OfflineError("paperwork-storage-inside-git")
    for item in (path.parent, path):
        if item == path and not item.exists():
            continue
        info = item.stat()
        if info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) & 0o077:
            raise OfflineError("paperwork-owner-only-storage-required")
    return path


def scope_key(campaign: str, session: str) -> str:
    return canonical_json([campaign, session])


def digest(value: object) -> str:
    return sha256(canonical_json(value).encode()).hexdigest()


def dashboard_directory(page: Path) -> Path:
    page = local_path(page)
    if page.name != "index.html" or not page.is_file():
        raise OfflineError("paperwork-dashboard-page-required")
    directory = local_path(page.parent / "published/selection.js").parent
    directory.mkdir(mode=0o700, exist_ok=True)
    return directory


def dashboard_file(value: dict) -> Path | None:
    if value["dashboard_directory"] is None:
        return None
    try:
        identity = UUID(value["instance_id"]).hex
    except ValueError as exc:
        raise OfflineError("paperwork-dashboard-instance-invalid") from exc
    return local_path(Path(value["dashboard_directory"]) / f"{identity}.js")


def dashboard_script(value: dict) -> bytes:
    data = SCRIPT_PREFIX + canonical_json(value).encode() + SCRIPT_SUFFIX
    if len(data) > MAX_BYTES:
        raise OfflineError("paperwork-snapshot-limit")
    return data


def read_dashboard_script(path: Path) -> dict:
    data = read_bounded(path, MAX_BYTES)
    if not data.startswith(SCRIPT_PREFIX) or not data.endswith(SCRIPT_SUFFIX):
        raise OfflineError("paperwork-dashboard-output-conflict")
    return decode(data[len(SCRIPT_PREFIX):-len(SCRIPT_SUFFIX)])


@contextmanager
def publication_lock(database: Path) -> Iterator[None]:
    import fcntl

    path = private_path(Path(str(database) + ".publisher.lock"))
    descriptor = os.open(path, os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    try:
        try:
            fcntl.flock(descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise OfflineError("paperwork-publisher-busy") from exc
        yield
    finally:
        os.close(descriptor)


def replay(session: Session, records: list[dict]) -> dict:
    state = {"status": "preparing", "phase": "Awaiting written briefing", "turn": 0}
    seen: dict[str, Event] = {}
    pending: set[str] = set()
    events = []
    updated = session.source_at
    previous_acceptance = None
    scope = Scope.model_validate(session.model_dump(include=set(Scope.model_fields)))
    for index, row in enumerate(records, 1):
        event = Event.model_validate(row["event"])
        accepted = instant(row["accepted_at"])
        if Scope.model_validate(event.model_dump(include=set(Scope.model_fields))) != scope:
            raise OfflineError("paperwork-scope-mismatch")
        if (row["sequence"] != index or event.id in seen or instant(event.source_at) > accepted
                or previous_acceptance is not None and accepted < previous_acceptance):
            raise OfflineError("paperwork-history-conflict")
        if state["status"] in TERMINAL:
            raise OfflineError("paperwork-session-closed")
        if instant(event.source_at) < instant(updated) and event.kind != "correction":
            raise OfflineError("paperwork-late-record-needs-correction")
        if event.kind == "activity":
            if event.status == "completed" and pending:
                raise OfflineError("paperwork-unanswered-prompts")
            state.update(status=event.status, phase=event.phase)
        elif event.kind == "turn":
            if state["status"] != "running" or event.turn != state["turn"] + 1:
                raise OfflineError("paperwork-turn-transition-denied")
            state["turn"] = event.turn
        elif event.kind == "prompt":
            pending.add(event.id)
        elif event.kind == "response":
            if event.reply_to not in pending:
                raise OfflineError("paperwork-response-needs-pending-prompt")
            pending.remove(event.reply_to)
        elif event.kind == "correction" and event.corrects not in seen:
            raise OfflineError("paperwork-correction-reference-missing")
        events.append({
            "id": event.id, "sequence": index, "kind": event.kind, "at": event.source_at,
            "accepted_at": row["accepted_at"], "turn": state["turn"], "summary": event.summary,
            "evidence": event.evidence, "reply_to": event.reply_to, "corrects": event.corrects,
            "handling": {"tlp": event.tlp, "pap": event.pap},
        })
        if instant(event.source_at) > instant(updated):
            updated = event.source_at
        previous_acceptance = accepted
        seen[event.id] = event
    return {"state": state, "events": events, "updated_at": updated, "pending_prompts": sorted(pending)}


class Store:
    def __init__(self, path: Path, *, create: bool = False):
        self.path = private_path(path)
        for suffix in ("-journal", "-wal", "-shm"):
            private_path(Path(str(self.path) + suffix))
        created = False
        if create:
            try:
                fd = os.open(self.path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            except FileExistsError:
                pass
            else:
                os.close(fd)
                created = True
        self.connection = sqlite3.connect(
            f"{self.path.as_uri()}?mode=rw", uri=True, isolation_level=None, timeout=5,
        )
        self.connection.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, MAX_HISTORY_BYTES)
        try:
            with self.transaction():
                if created:
                    self.connection.execute("CREATE TABLE metadata (format TEXT NOT NULL)")
                    self.connection.execute("INSERT INTO metadata VALUES (?)", (FORMAT,))
                    self.connection.execute("CREATE TABLE sessions (scope TEXT PRIMARY KEY, body TEXT NOT NULL)")
                    self.connection.execute(
                        "CREATE TABLE events (scope TEXT NOT NULL, sequence INTEGER NOT NULL, "
                        "id TEXT NOT NULL, body TEXT NOT NULL, digest TEXT NOT NULL, "
                        "PRIMARY KEY(scope, sequence), UNIQUE(scope, id))"
                    )
                tables = set(self.connection.execute(
                    "SELECT name, type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'"
                ))
                if (tables != {("metadata", "table"), ("sessions", "table"), ("events", "table")}
                        or self.connection.execute("SELECT format FROM metadata").fetchall()
                        not in ([(FORMAT,)], [(LEGACY_FORMAT,)])):
                    raise OfflineError("paperwork-unrecognized-store")
        except (OfflineError, sqlite3.Error):
            self.connection.close()
            raise

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *args) -> None:
        self.connection.close()

    @contextmanager
    def transaction(self) -> Iterator[None]:
        self.connection.execute("BEGIN IMMEDIATE")
        with self.connection:
            yield

    def _save(self, key: str, value: dict) -> None:
        body = dict(value)
        if body.get("dashboard_directory") is None:
            body.pop("dashboard_directory", None)
        else:
            self.connection.execute("UPDATE metadata SET format=?", (FORMAT,))
        self.connection.execute("UPDATE sessions SET body=? WHERE scope=?", (canonical_json(body), key))

    def _load(self, key: str) -> tuple[dict, list[dict]]:
        row = self.connection.execute("SELECT body FROM sessions WHERE scope=?", (key,)).fetchone()
        if row is None:
            raise OfflineError("paperwork-session-not-found")
        value = StoredSession.model_validate(decode(row[0])).model_dump()
        session = Session.model_validate(value["session"])
        Limits.model_validate(value["limits"])
        if scope_key(session.campaign_id, session.session_id) != key:
            raise OfflineError("paperwork-scope-mismatch")
        count, size = self.connection.execute(
            "SELECT COUNT(*), COALESCE(SUM(length(body)), 0) FROM events WHERE scope=?", (key,)
        ).fetchone()
        if not 1 <= count <= MAX_RECORDS or size > MAX_HISTORY_BYTES:
            raise OfflineError("paperwork-history-limit")
        rows = self.connection.execute(
            "SELECT sequence, id, body, digest FROM events WHERE scope=? ORDER BY sequence", (key,)
        ).fetchall()
        records = []
        for sequence, identity, body, checksum in rows:
            raw = decode(body)
            record = Accepted.model_validate(raw).model_dump()
            if (digest(raw) != checksum or record["sequence"] != sequence
                    or record["event"]["id"] != identity):
                raise OfflineError("paperwork-history-integrity-failed")
            records.append(record)
        replay(session, records)
        if value["published_sequence"] > len(records):
            raise OfflineError("paperwork-publication-ahead-of-history")
        return value, records

    def _reason(self, value: dict, now: datetime) -> str | None:
        limits = Limits.model_validate(value["limits"])
        if value["stopped_reason"]:
            return value["stopped_reason"]
        if now >= instant(value["deadline_at"]):
            return "session-deadline-reached"
        if value["attempts"] >= limits.max_publications - 1:
            return "publication-count-reserve-reached"
        destinations = 2 if value.get("dashboard_directory") else 1
        if value["payload_bytes"] + 2 * MAX_BYTES * destinations > limits.max_publication_bytes:
            return "publication-byte-reserve-reached"
        return None

    def initialize(self, session: Session, output: Path, limits: Limits, now: datetime,
                   *, dashboard_page: Path | None = None) -> str:
        session = Session.model_validate(session.model_dump())
        limits = Limits.model_validate(limits.model_dump())
        key = scope_key(session.campaign_id, session.session_id)
        destination = private_path(output / FILE_NAME)
        if destination.exists() or instant(session.source_at) > now:
            raise OfflineError("paperwork-existing-output-or-future-source")
        if dashboard_page is not None and limits.max_publication_bytes < 4 * MAX_BYTES:
            raise OfflineError("paperwork-dashboard-publication-reserve-required")
        directory = dashboard_directory(dashboard_page) if dashboard_page is not None else None
        event = Event(
            **session.model_dump(include=set(Scope.model_fields)),
            tlp=session.tlp, pap=session.pap,
            schema_version="ardex.paperwork-event/1", id="initialized", source_at=session.source_at,
            kind="activity", summary="Written ARDEX session registered; no agent or action executed.",
            evidence=[], status="preparing", phase="Awaiting written briefing",
        )
        value = {
            "session": session.model_dump(), "limits": limits.model_dump(), "output": str(destination),
            "instance_id": str(uuid4()), "started_at": utc(now),
            "deadline_at": utc(now + timedelta(seconds=limits.duration_seconds)),
            "attempts": 0, "payload_bytes": 0, "published_sequence": 0, "published_at": None,
            "last_attempt_digest": None, "last_success_digest": None, "stopped_reason": None,
        }
        if directory is not None:
            value["dashboard_directory"] = str(directory)
        record = {"event": event.model_dump(), "accepted_at": utc(now), "sequence": 1}
        with self.transaction():
            if self.connection.execute("SELECT 1 FROM sessions WHERE scope=?", (key,)).fetchone():
                raise OfflineError("paperwork-session-already-bound")
            for existing in self.connection.execute("SELECT body FROM sessions"):
                if StoredSession.model_validate(decode(existing[0])).output == str(destination):
                    raise OfflineError("paperwork-output-already-bound")
            if self.connection.execute("SELECT COUNT(*) FROM sessions").fetchone()[0] >= 100:
                raise OfflineError("paperwork-session-limit")
            self.connection.execute("INSERT INTO sessions VALUES (?, ?)", (key, canonical_json(value)))
            if directory is not None:
                self.connection.execute("UPDATE metadata SET format=?", (FORMAT,))
            self._insert(key, record)
        return key

    def bind_dashboard(self, key: str, page: Path, now: datetime) -> None:
        directory = dashboard_directory(page)
        with publication_lock(self.path), self.transaction():
            value, _ = self._load(key)
            if value["dashboard_directory"] not in (None, str(directory)):
                raise OfflineError("paperwork-dashboard-already-bound")
            value["dashboard_directory"] = str(directory)
            if self._reason(value, now):
                raise OfflineError("paperwork-publication-budget-exhausted")
            self._save(key, value)

    def select_dashboard(self, key: str) -> None:
        with publication_lock(self.path), self.transaction():
            value, records = self._load(key)
            destination = dashboard_file(value)
            if destination is None:
                raise OfflineError("paperwork-dashboard-not-bound")
            snapshot = read_dashboard_script(destination)
            if (digest(snapshot) != value["last_success_digest"]
                    or value["published_sequence"] != len(records)):
                raise OfflineError("paperwork-dashboard-publication-pending")
            selection = {"schema_version": "ardex.paperwork-selection/1",
                         "mode": snapshot["mode"], "context": snapshot["context"]}
            self._write(destination.with_name("selection.js"), selection, dashboard=True)

    def _insert(self, key: str, record: dict) -> None:
        body = canonical_json(record)
        size = self.connection.execute("SELECT COALESCE(SUM(length(body)), 0) FROM events").fetchone()[0]
        if size + len(body) > MAX_HISTORY_BYTES:
            raise OfflineError("paperwork-history-limit")
        self.connection.execute("INSERT INTO events VALUES (?, ?, ?, ?, ?)",
                                (key, record["sequence"], record["event"]["id"], body, digest(record)))

    def accept(self, key: str, event: Event, now: datetime) -> bool:
        utc(now)
        event = Event.model_validate(event.model_dump())
        with self.transaction():
            value, records = self._load(key)
            for record in records:
                if record["event"]["id"] == event.id:
                    if record["event"] != event.model_dump():
                        raise OfflineError("paperwork-event-id-collision")
                    return False
            if self._reason(value, now):
                raise OfflineError("paperwork-publication-budget-exhausted")
            if value["published_at"] and instant(value["published_at"]) > now:
                raise OfflineError("paperwork-clock-moved-backwards")
            candidate = {"event": event.model_dump(), "accepted_at": utc(now), "sequence": len(records) + 1}
            if len(records) >= MAX_RECORDS:
                raise OfflineError("paperwork-history-limit")
            records.append(candidate)
            state = replay(Session.model_validate(value["session"]), records)
            snapshot = self._snapshot(value, records, state, now, None)
            # Keep room for larger counters and the final exhaustion reason.
            if len(canonical_json(snapshot).encode()) > MAX_BYTES - 1024:
                raise OfflineError("paperwork-snapshot-limit")
            if value["dashboard_directory"] is not None:
                dashboard_script(snapshot)
            self._insert(key, candidate)
        return True

    def _snapshot(self, value: dict, records: list[dict], state: dict, now: datetime, reason: str | None) -> dict:
        session = value["session"]
        result = {
            "schema_version": "ardex.paperwork/2", "project": "ardex", "profile": "paperwork",
            "mode": session["mode"], "classification": "public-synthetic", "audience": "ardex-operator",
            "authority_verified": False, "prompt_delivery": "not-dispatched",
            "handling": label_summary(event["handling"] for event in state["events"]),
            "context": {key: session[key] for key in (
                "campaign_id", "session_id", "run_id", "profile_revision", "project_revision", "reference_timezone"
            )} | {"instance_id": value["instance_id"]},
            **state, "generated_at": utc(now), "heartbeat_at": utc(now),
            "last_progress_at": records[-1]["accepted_at"], "generation": value["attempts"],
            "source_stale_seconds": value["limits"]["source_stale_seconds"], "heartbeat_stale_seconds": 10,
            "watermark": digest(records),
            "publication": {
                "state": "exhausted" if reason else "available", "reason": reason,
                "attempts": value["attempts"], "payload_bytes": value["payload_bytes"],
                "max_attempts": value["limits"]["max_publications"],
                "max_payload_bytes": value["limits"]["max_publication_bytes"],
                "deadline_at": value["deadline_at"],
            },
        }
        if len(canonical_json(result).encode()) > MAX_BYTES:
            raise OfflineError("paperwork-snapshot-limit")
        return result

    def publish(self, key: str, now: datetime, *, coalesce: bool = False) -> dict:
        utc(now)
        with publication_lock(self.path):
            return self._publish(key, now, coalesce=coalesce)

    def _publish(self, key: str, now: datetime, *, coalesce: bool = False) -> dict:
        with self.transaction():
            value, records = self._load(key)
            if instant(records[-1]["accepted_at"]) > now or (
                value["published_at"] and instant(value["published_at"]) > now
            ):
                raise OfflineError("paperwork-clock-moved-backwards")
            if value["stopped_reason"]:
                raise OfflineError("paperwork-publication-budget-exhausted")
            destination = private_path(Path(value["output"]))
            dashboard = dashboard_file(value)
            outputs_current = True
            if destination.exists():
                previous = decode(read_bounded(destination, MAX_BYTES))
                if digest(previous) not in (value["last_attempt_digest"], value["last_success_digest"]):
                    raise OfflineError("paperwork-output-conflict")
                outputs_current = digest(previous) == value["last_success_digest"]
            if dashboard is not None:
                if dashboard.exists():
                    previous = read_dashboard_script(dashboard)
                    if digest(previous) not in (value["last_attempt_digest"], value["last_success_digest"]):
                        raise OfflineError("paperwork-dashboard-output-conflict")
                    outputs_current = outputs_current and digest(previous) == value["last_success_digest"]
                else:
                    outputs_current = False
            reason = self._reason(value, now)
            state = replay(Session.model_validate(value["session"]), records)
            if (not reason and coalesce and destination.exists() and outputs_current and
                    value["last_attempt_digest"] == value["last_success_digest"] and
                    value["published_sequence"] == len(records) and value["published_at"] and
                    (now - instant(value["published_at"])).total_seconds() < HEARTBEAT_SECONDS):
                return {"state": "unchanged", "generation": value["attempts"]}
            value["attempts"] += 1
            base_bytes = value["payload_bytes"]
            snapshot = self._snapshot(value, records, state, now, reason)
            for _ in range(12):
                size = len(canonical_json(snapshot).encode())
                total = base_bytes + size + (len(dashboard_script(snapshot)) if dashboard is not None else 0)
                if snapshot["publication"]["payload_bytes"] == total:
                    break
                snapshot["publication"]["payload_bytes"] = total
            else:
                raise OfflineError("paperwork-byte-accounting-failed")
            if (value["attempts"] > value["limits"]["max_publications"]
                    or total > value["limits"]["max_publication_bytes"] or size > MAX_BYTES):
                raise OfflineError("paperwork-publication-budget-exhausted")
            value.update(payload_bytes=total, last_attempt_digest=digest(snapshot), stopped_reason=reason)
            self._save(key, value)
        # Charge before replacement; a failed write cannot renew the session budget.
        self._write(destination, snapshot)
        if dashboard is not None:
            self._write(dashboard, snapshot, dashboard=True)
        with self.transaction():
            current, _ = self._load(key)
            if current["last_attempt_digest"] != digest(snapshot):
                raise OfflineError("paperwork-concurrent-publication")
            current.update(last_success_digest=digest(snapshot), published_sequence=len(records), published_at=utc(now))
            self._save(key, current)
        if reason:
            raise OfflineError("paperwork-publication-budget-exhausted")
        return {"state": state["state"]["status"], "generation": snapshot["generation"], "events": len(records)}

    def _write(self, destination: Path, snapshot: dict, *, dashboard: bool = False) -> None:
        check_path = local_path if dashboard else private_path
        check_path(destination)
        payload = dashboard_script(snapshot) if dashboard else canonical_json(snapshot).encode()
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode="wb", prefix=".ardex-paperwork-", dir=destination.parent,
                                             delete=False) as stream:
                temporary = Path(stream.name)
                stream.write(payload)
                stream.flush()
                os.fsync(stream.fileno())
            check_path(destination)
            os.replace(temporary, destination)
        finally:
            if temporary is not None:
                temporary.unlink(missing_ok=True)

    def status(self, key: str, now: datetime) -> dict:
        utc(now)
        with self.transaction():
            value, records = self._load(key)
            state = replay(Session.model_validate(value["session"]), records)
            source_age = (now - instant(state["updated_at"])).total_seconds()
            publisher_age = ((now - instant(value["published_at"])).total_seconds()
                             if value["published_at"] else None)
            reason = self._reason(value, now)
            return {
                "campaign_id": value["session"]["campaign_id"], "session_id": value["session"]["session_id"],
                "run_id": value["session"]["run_id"], "state": state["state"],
                "accepted_records": len(records), "published_records": value["published_sequence"],
                "pending_records": len(records) - value["published_sequence"],
                "pending_prompts": state["pending_prompts"], "attempts": value["attempts"],
                "payload_bytes": value["payload_bytes"], "deadline_at": value["deadline_at"],
                "publication_stop": reason, "last_published_at": value["published_at"],
                "source_age_seconds": source_age, "publisher_age_seconds": publisher_age,
                "source_status": "future" if source_age < 0 else
                "stale" if source_age > value["limits"]["source_stale_seconds"] else "fresh",
                "publisher_status": "exhausted" if reason else "missing" if publisher_age is None else
                "future" if publisher_age < 0 else "stopped" if state["state"]["status"] in TERMINAL else
                "stale" if publisher_age > 10 else "fresh",
                "last_source_at": state["updated_at"], "last_accepted_at": records[-1]["accepted_at"],
                "prompt_delivery": "not-dispatched", "supervisor_integration": "supervisor-initiated-only",
                "supervisor_reader": "not-implemented", "consumer_render": "not-reported",
                "dashboard_publication": "configured" if value["dashboard_directory"] else "manual-selection-required",
                "dashboard_url": (Path(value["dashboard_directory"]).parent / "index.html"
                                  if value["dashboard_directory"] else WEB_PAGE).absolute().as_uri(),
            }

    def messages(self, key: str, *, include_content: bool = False) -> dict:
        with self.transaction():
            value, records = self._load(key)
            state = replay(Session.model_validate(value["session"]), records)
            messages = []
            for record in records:
                event = record["event"]
                if event["kind"] not in ("prompt", "response"):
                    continue
                message = {key: event[key] for key in ("id", "kind", "summary", "source_at", "reply_to")}
                message["accepted_at"] = record["accepted_at"]
                if include_content:
                    message["content"] = event["content"]
                messages.append(message)
            return {"messages": messages, "pending_prompts": state["pending_prompts"],
                    "content_included": include_content, "prompt_delivery": "not-dispatched"}


def add_parser(commands) -> None:
    parser = commands.add_parser("paperwork", help="Record written sessions; no agent, model or action execution.")
    actions = parser.add_subparsers(dest="paperwork_action", required=True)
    for action in ("init", "accept", "publish", "status", "messages"):
        command = actions.add_parser(action)
        command.add_argument("--database", type=Path, required=True)
        if action == "init":
            command.add_argument("--session", type=Path, required=True)
            command.add_argument("--output-directory", type=Path, required=True)
            command.add_argument("--max-publications", type=int, default=1200)
            command.add_argument("--max-publication-bytes", type=int, default=128 * 1024 * 1024)
            command.add_argument("--duration-seconds", type=int, default=5400)
        else:
            command.add_argument("--campaign-id", required=True)
            command.add_argument("--session-id", required=True)
        if action == "accept":
            command.add_argument("--event", type=Path, required=True)
        if action == "publish":
            command.add_argument("--watch", action="store_true")
            command.add_argument("--connect-dashboard", action="store_true",
                                 help="Bind/select this session in the main local page using its remaining publication budget.")
        if action == "messages":
            command.add_argument("--include-content", action="store_true")


def run(args) -> dict:
    action = args.paperwork_action
    now = datetime.now(timezone.utc)
    if action == "init":
        session = Session.model_validate(read_input(args.session))
        limits = Limits(max_publications=args.max_publications, max_publication_bytes=args.max_publication_bytes,
                        duration_seconds=args.duration_seconds)
        private_path(args.output_directory / FILE_NAME)
        if instant(session.source_at) > now:
            raise OfflineError("paperwork-future-source")
    with Store(args.database, create=action == "init") as store:
        if action == "init":
            key = store.initialize(session, args.output_directory, limits, now, dashboard_page=WEB_PAGE)
        else:
            key = scope_key(args.campaign_id, args.session_id)
        select_dashboard = action == "init" or action == "publish" and args.connect_dashboard
        if action == "publish" and args.connect_dashboard:
            store.bind_dashboard(key, WEB_PAGE, now)
        if action == "accept":
            store.accept(key, Event.model_validate(read_input(args.event)), now)
        if action == "messages":
            return store.messages(key, include_content=args.include_content)
        if action in ("init", "accept", "publish"):
            while True:
                result = store.publish(key, datetime.now(timezone.utc),
                                       coalesce=action == "publish" and args.watch)
                if select_dashboard:
                    store.select_dashboard(key)
                    select_dashboard = False
                if action != "publish" or not args.watch:
                    break
                if result["state"] != "unchanged":
                    print(canonical_json(result), flush=True)
                if store.status(key, datetime.now(timezone.utc))["state"]["status"] in TERMINAL:
                    break
                time.sleep(2)
        result = store.status(key, datetime.now(timezone.utc))
        return result
