# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import os
import tempfile
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path

from .errors import OfflineError
from .inputs import canonical_json, parse_record, record_json
from .markings import label_summary
from .models import FixtureContext, Record, Scenario
from .paths import local_path
from .replay import replay
from .timestamps import resolved_instant

SNAPSHOT_NAME = "ardex-dashboard.json"
MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024
MAX_ITEMS = 1000
WEB_DIRECTORY = Path(__file__).with_name("web")


def build_snapshot(
    records: tuple[Record, ...], context: FixtureContext, *, now: datetime | None = None,
    source: tuple[Scenario, bytes] | None = None,
) -> dict[str, object]:
    records = tuple(parse_record(record_json(record)) for record in records)
    if not records:
        raise OfflineError("dashboard-no-records")
    if len(records) > MAX_ITEMS:
        raise OfflineError("dashboard-too-many-records")
    expected = context.model_dump(exclude={"coordination_mode", "reference_timezone"})
    if any(record.bindings().model_dump() != expected for record in records):
        raise OfflineError("scope-binding-mismatch")
    if len({record.record_id for record in records}) != len(records):
        raise OfflineError("dashboard-duplicate-record")
    if len({(record.object_id, record.revision) for record in records}) != len(records):
        raise OfflineError("dashboard-duplicate-revision")
    records = tuple(sorted(records, key=lambda record: (record.object_id, record.revision)))
    by_id = {record.record_id: record for record in records}
    access = {}
    if source is not None:
        scenario, original = source
        manifest, finding = replay(scenario, original)
        if (
            scenario.context != context
            or manifest.record_id not in by_id
            or record_json(by_id[manifest.record_id]) != record_json(manifest)
        ):
            raise OfflineError("dashboard-source-mismatch")
        access = {
            claim.claim_id: (claim, event)
            for claim, event in zip(finding.payload.claims, scenario.events, strict=True)
        }
    for record in records:
        for ref in record.evidence_refs + record.derived_from:
            if ref not in by_id:
                raise OfflineError("missing-record-dependency")
        if any(by_id[ref].record_type != "evidence-manifest" for ref in record.evidence_refs):
            raise OfflineError("invalid-evidence-reference")

    latest = {record.object_id: record.record_id for record in records}
    summaries = []
    events = []
    for record in records:
        if record.revision > 2**53 - 1:
            raise OfflineError("dashboard-revision-out-of-range")
        if any(len(values) > MAX_ITEMS for values in (
            record.source_refs, record.evidence_refs, record.derived_from,
            record.handling.source_use_restrictions,
        )):
            raise OfflineError("dashboard-reference-limit")
        summaries.append({
            "record_id": record.record_id,
            "object_id": record.object_id,
            "revision": record.revision,
            "record_type": record.record_type,
            "producer": record.producer_identity,
            "created_at": record.created_at.instant_utc,
            "valid_until": record.valid_until.instant_utc,
            "digest": sha256(record_json(record).encode("utf-8")).hexdigest(),
            "source_refs": list(record.source_refs),
            "evidence_refs": list(record.evidence_refs),
            "derived_from": list(record.derived_from),
            "restrictions": list(record.handling.source_use_restrictions),
            "handling": {
                "tlp": record.handling.tlp.effective_label,
                "pap": record.handling.pap.effective_label,
            },
        })
        if record.record_type != "finding" or latest[record.object_id] != record.record_id:
            continue
        for claim in record.payload.claims:
            times = [time for time in record.payload.timeline if time.source.ref == claim.claim_id]
            if len(times) != 1:
                raise OfflineError("dashboard-claim-time-unavailable")
            time = times[0]
            bound = access.get(claim.claim_id)
            source_event = (
                bound[1] if bound is not None and bound[0] == claim
                and bound[1].timestamp == time.source.value else None
            )
            if time.source.value is not None and len(time.source.value) > 2000:
                raise OfflineError("dashboard-source-time-too-long")
            if any(len(values) > MAX_ITEMS for values in (
                claim.alternatives, claim.supporting_refs, claim.contradicting_refs,
            )):
                raise OfflineError("dashboard-reference-limit")
            events.append({
                "claim_id": claim.claim_id,
                "record_id": record.record_id,
                "statement": claim.statement,
                "status": claim.status,
                "outcome": claim.outcome,
                "confidence": claim.confidence,
                "confidence_basis": claim.confidence_basis,
                "alternatives": list(claim.alternatives),
                "coverage_limits": claim.coverage_limits,
                "supporting_refs": list(claim.supporting_refs),
                "contradicting_refs": list(claim.contradicting_refs),
                "access": {
                    "principal_id": source_event.principal_id,
                    "resource_id": source_event.resource_id,
                } if source_event is not None else None,
                "time": {
                    "original": time.source.value,
                    "source_zone": time.source.zone,
                    "status": time.resolution.status,
                    "reason": time.resolution.reason,
                    "utc": time.instant_utc,
                },
            })
            if len(events) > MAX_ITEMS:
                raise OfflineError("dashboard-too-many-claims")
    clock = now if now is not None else datetime.now(timezone.utc)
    if clock.tzinfo is None or clock.utcoffset() is None:
        raise OfflineError("dashboard-clock-zone-required")
    snapshot: dict[str, object] = {
        "schema_version": "ardex.dashboard/3",
        "environment_kind": "synthetic",
        "classification": "public",
        "audience": "public-synthetic",
        "authority_verified": False,
        "producer": "synthetic-offline-core",
        "context": context.model_dump(mode="json"),
        "handling": label_summary(record["handling"] for record in summaries),
        "generated_at": clock.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "source_valid_until": min(records, key=lambda record: resolved_instant(record.valid_until))
        .valid_until.instant_utc,
        "watermark": sha256(canonical_json(summaries).encode("utf-8")).hexdigest(),
        "records": summaries,
        "events": events,
    }
    if len(canonical_json(snapshot).encode("utf-8")) > MAX_SNAPSHOT_BYTES:
        raise OfflineError("dashboard-snapshot-too-large")
    return snapshot


def export_dashboard(
    records: tuple[Record, ...], context: FixtureContext, directory: Path, *,
    source: tuple[Scenario, bytes] | None = None,
) -> int:
    # Check the fixed child first so forbidden ancestors are rejected before I/O.
    destination = local_path(directory / SNAPSHOT_NAME)
    if any((parent / ".git").exists() for parent in destination.parents):
        raise OfflineError("dashboard-inside-checkout")
    if not destination.parent.is_dir():
        raise OfflineError("dashboard-directory-missing")
    if destination.parent == WEB_DIRECTORY.resolve():
        raise OfflineError("dashboard-data-with-ui-assets")
    data = canonical_json(build_snapshot(records, context, source=source)).encode("utf-8")
    temporary: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="wb", prefix=".ardex-dashboard-", suffix=".tmp",
            dir=destination.parent, delete=False,
        ) as stream:
            temporary = Path(stream.name)
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        local_path(destination)
        os.replace(temporary, destination)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()
    return len(data)
