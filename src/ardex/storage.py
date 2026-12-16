# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import os
import sqlite3
from contextlib import contextmanager
from hashlib import sha256
from pathlib import Path
from types import TracebackType
from typing import Iterator, Self

from .errors import OfflineError
from .inputs import canonical_json, parse_record, record_json
from .models import Bindings, Record
from .paths import local_path

STORE_FORMAT = "ardex-synthetic-store/1"
MAX_STORE_RECORDS = 1000
MAX_STORE_BODY_BYTES = 16 * 1024 * 1024


def database_path(path: Path) -> Path:
    resolved = local_path(path)
    if any((parent / ".git").exists() for parent in resolved.parents):
        raise OfflineError("database-inside-checkout")
    if not resolved.parent.is_dir():
        raise OfflineError("database-parent-missing")
    if resolved.exists() and (not resolved.is_file() or resolved.stat().st_nlink != 1):
        raise OfflineError("unsupported-database-file")
    return resolved


class RecordStore:
    def __init__(self, path: Path, bindings: Bindings, *, create: bool = False):
        self.bindings = bindings
        path = database_path(path)
        created = False
        if create:
            try:
                fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            except FileExistsError:
                pass
            else:
                os.close(fd)
                created = True
        elif not path.exists():
            raise OfflineError("database-not-found")
        self.connection = sqlite3.connect(
            f"{path.as_uri()}?mode={'rw' if create else 'ro'}",
            uri=True,
            isolation_level=None,
            timeout=5,
        )
        self.connection.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 4 * 1024 * 1024)
        try:
            with self.transaction(write=create):
                if created:
                    self.connection.execute(
                        "CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
                    )
                    self.connection.execute(
                        "CREATE TABLE records ("
                        "record_id TEXT PRIMARY KEY, object_id TEXT NOT NULL, "
                        "revision INTEGER NOT NULL, body TEXT NOT NULL, digest TEXT NOT NULL, "
                        "UNIQUE(object_id, revision))"
                    )
                    self.connection.executemany(
                        "INSERT INTO metadata VALUES (?, ?)",
                        [
                            ("format", STORE_FORMAT),
                            ("bindings", canonical_json(bindings.model_dump(mode="json"))),
                        ],
                    )
                schema = set(self.connection.execute(
                    "SELECT name, type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'"
                ))
                if schema != {("metadata", "table"), ("records", "table")}:
                    raise OfflineError("unrecognized-database")
                metadata = dict(self.connection.execute("SELECT key, value FROM metadata"))
                if metadata.get("format") != STORE_FORMAT:
                    raise OfflineError("unsupported-store-version")
                if metadata.get("bindings") != canonical_json(bindings.model_dump(mode="json")):
                    raise OfflineError("scope-binding-mismatch")
        except (OfflineError, sqlite3.Error):
            self.connection.close()
            raise

    @contextmanager
    def transaction(self, *, write: bool) -> Iterator[None]:
        self.connection.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        with self.connection:
            yield

    def __enter__(self) -> Self:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        self.connection.close()

    def _usage(self) -> tuple[int, int]:
        count, size = self.connection.execute(
            "SELECT COUNT(*), COALESCE(SUM(length(body)), 0) FROM records"
        ).fetchone()
        if count > MAX_STORE_RECORDS or size > MAX_STORE_BODY_BYTES:
            raise OfflineError("store-quota-exceeded")
        return count, size

    def _decode(self, row: tuple[str, str, int, str, str]) -> Record:
        record_id, object_id, revision, body, digest = row
        if (
            not all(isinstance(value, str) for value in (record_id, object_id, body, digest))
            or not isinstance(revision, int)
        ):
            raise OfflineError("stored-record-shape-invalid")
        if sha256(body.encode()).hexdigest() != digest:
            raise OfflineError("stored-record-integrity-failed")
        record = parse_record(body)
        if (record.record_id, record.object_id, record.revision) != (record_id, object_id, revision):
            raise OfflineError("stored-record-identity-mismatch")
        if record.bindings() != self.bindings:
            raise OfflineError("scope-binding-mismatch")
        return record

    def _check_references(self, record: Record) -> None:
        for reference in set(record.evidence_refs + record.derived_from):
            row = self.connection.execute(
                "SELECT record_id, object_id, revision, body, digest FROM records WHERE record_id=?",
                (reference,),
            ).fetchone()
            if row is None:
                raise OfflineError("missing-record-dependency")
            dependency = self._decode(row)
            if reference in record.evidence_refs and dependency.record_type != "evidence-manifest":
                raise OfflineError("invalid-evidence-reference")

    def publish(self, records: tuple[Record, ...]) -> int:
        inserted = 0
        with self.transaction(write=True):
            count, size = self._usage()
            for record in records:
                # Revalidate even programmatic inputs constructed without Pydantic validation.
                record = parse_record(record_json(record))
                if record.bindings() != self.bindings:
                    raise OfflineError("scope-binding-mismatch")
                body = record_json(record)
                existing = self.connection.execute(
                    "SELECT record_id, object_id, revision, body, digest FROM records WHERE record_id=?",
                    (record.record_id,),
                ).fetchone()
                if existing is not None:
                    if record_json(self._decode(existing)) != body:
                        raise OfflineError("record-id-collision")
                    self._check_references(record)
                    continue
                prior = self.connection.execute(
                    "SELECT record_id, object_id, revision, body, digest FROM records "
                    "WHERE object_id=? ORDER BY revision DESC LIMIT 1",
                    (record.object_id,),
                ).fetchone()
                if prior is None:
                    if record.revision != 1 or record.supersedes is not None:
                        raise OfflineError("revision-conflict")
                else:
                    previous = self._decode(prior)
                    if (
                        record.supersedes != previous.record_id
                        or record.revision != previous.revision + 1
                    ):
                        raise OfflineError("revision-conflict")
                    if (
                        record.record_type != previous.record_type
                        or record.producer_identity != previous.producer_identity
                    ):
                        raise OfflineError("record-ownership-mismatch")
                self._check_references(record)
                count += 1
                size += len(body)
                if count > MAX_STORE_RECORDS or size > MAX_STORE_BODY_BYTES:
                    raise OfflineError("store-quota-exceeded")
                self.connection.execute(
                    "INSERT INTO records VALUES (?, ?, ?, ?, ?)",
                    (
                        record.record_id, record.object_id, record.revision,
                        body, sha256(body.encode()).hexdigest(),
                    ),
                )
                inserted += 1
        return inserted

    def read_all(self) -> tuple[Record, ...]:
        with self.transaction(write=False):
            self._usage()
            rows = self.connection.execute(
                "SELECT record_id, object_id, revision, body, digest FROM records "
                "ORDER BY object_id, revision"
            ).fetchall()
            records = tuple(self._decode(row) for row in rows)
            for record in records:
                self._check_references(record)
            return records
