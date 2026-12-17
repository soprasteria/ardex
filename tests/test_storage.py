# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest

import ardex.storage as storage
from ardex.errors import OfflineError
from ardex.models import Bindings, EvidenceRecord
from ardex.storage import RecordStore


def test_persistence_and_duplicate_delivery(tmp_path, records):
    path = tmp_path / "records.sqlite"
    with RecordStore(path, records[0].bindings(), create=True) as store:
        assert store.publish(records) == 2
        assert store.publish(records) == 0
    with RecordStore(path, records[0].bindings()) as store:
        actual = {record.record_id: record for record in store.read_all()}
    assert actual == {record.record_id: record for record in records}


def test_scope_mismatch_cannot_read_or_write(tmp_path, records):
    path = tmp_path / "records.sqlite"
    with RecordStore(path, records[0].bindings(), create=True) as store:
        assert store.publish(records) == 2
        wrong = records[0].model_copy(update={"customer_id": "synthetic-other-customer"})
        with pytest.raises(OfflineError, match="scope-binding-mismatch"):
            store.publish((wrong,))
    different = Bindings.model_validate(
        {**records[0].bindings().model_dump(), "case_id": "synthetic-other-case"}
    )
    with pytest.raises(OfflineError, match="scope-binding-mismatch"):
        RecordStore(path, different)


def test_failed_batch_rolls_back_all_records(tmp_path, records):
    bad = records[1].model_copy(
        update={"derived_from": records[1].derived_from + ("synthetic-missing",)}
    )
    with RecordStore(tmp_path / "records.sqlite", records[0].bindings(), create=True) as store:
        with pytest.raises(OfflineError, match="missing-record-dependency"):
            store.publish((records[0], bad))
        assert store.read_all() == ()


def test_quota_failure_rolls_back_without_evicting_work(tmp_path, records, monkeypatch):
    monkeypatch.setattr(storage, "MAX_STORE_RECORDS", 1)
    with RecordStore(tmp_path / "records.sqlite", records[0].bindings(), create=True) as store:
        with pytest.raises(OfflineError, match="store-quota-exceeded"):
            store.publish(records)
        assert store.read_all() == ()
        assert store.publish((records[0],)) == 1
        assert store.publish((records[0],)) == 0


def test_changed_content_under_same_identity_is_not_deduplicated(tmp_path, records):
    changed_payload = records[0].payload.model_copy(update={"original_digest": "0" * 64})
    changed = records[0].model_copy(update={"payload": changed_payload})
    with RecordStore(tmp_path / "records.sqlite", records[0].bindings(), create=True) as store:
        store.publish(records)
        with pytest.raises(OfflineError, match="record-id-collision"):
            store.publish((changed,))
        assert len(store.read_all()) == 2


def test_two_writers_cannot_accept_the_same_predecessor(tmp_path, records):
    path = tmp_path / "records.sqlite"
    bindings = records[0].bindings()
    with RecordStore(path, bindings, create=True) as store:
        store.publish((records[0],))
    barrier = Barrier(2)

    def attempt(name):
        successor = EvidenceRecord.model_validate({
            **records[0].model_dump(),
            "record_id": f"synthetic-{name}",
            "revision": 2,
            "supersedes": records[0].record_id,
        })
        with RecordStore(path, bindings, create=True) as store:
            barrier.wait(timeout=10)
            try:
                store.publish((successor,))
            except OfflineError as exc:
                return str(exc)
        return "accepted"

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt, ["writer-a", "writer-b"]))
    assert sorted(results) == ["accepted", "revision-conflict"]
    with RecordStore(path, bindings) as store:
        assert sorted(record.revision for record in store.read_all()) == [1, 2]


def test_corrupted_record_is_not_returned(tmp_path, records):
    with RecordStore(tmp_path / "records.sqlite", records[0].bindings(), create=True) as store:
        store.publish(records)
        store.connection.execute("UPDATE records SET digest=?", ("0" * 64,))
        with pytest.raises(OfflineError, match="stored-record-integrity-failed"):
            store.read_all()


def test_nontext_stored_body_is_explicitly_rejected(tmp_path, records):
    with RecordStore(tmp_path / "records.sqlite", records[0].bindings(), create=True) as store:
        store.publish(records)
        store.connection.execute("UPDATE records SET body=?", (sqlite3.Binary(b"bad"),))
        with pytest.raises(OfflineError, match="stored-record-shape-invalid"):
            store.read_all()


def test_foreign_database_is_not_modified(tmp_path, records):
    path = tmp_path / "foreign.sqlite"
    with sqlite3.connect(path) as connection:
        connection.execute("CREATE TABLE unrelated (value TEXT)")
    before = path.read_bytes()
    with pytest.raises(OfflineError, match="unrecognized-database"):
        RecordStore(path, records[0].bindings(), create=True)
    assert path.read_bytes() == before


def test_missing_read_and_checkout_destination_do_not_create_store(tmp_path, records):
    missing = tmp_path / "missing.sqlite"
    with pytest.raises(OfflineError, match="database-not-found"):
        RecordStore(missing, records[0].bindings())
    assert not missing.exists()
    checkout = tmp_path / "synthetic-checkout"
    (checkout / ".git").mkdir(parents=True)
    with pytest.raises(OfflineError, match="database-inside-checkout"):
        RecordStore(checkout / "records.sqlite", records[0].bindings(), create=True)
    assert not (checkout / "records.sqlite").exists()
