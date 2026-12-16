# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Actor-local written-session records; never executable instructions."""

import re
from datetime import datetime, timedelta
from typing import Annotated, Literal, Self
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import Field, StrictInt, StrictStr, StringConstraints, model_validator

from .errors import OfflineError
from .markings import PAPLabel, TLPLabel
from .models import Digest, Text
from .timestamps import StrictModel

Identifier = Annotated[StrictStr, StringConstraints(pattern=r"^[A-Za-z0-9_.:-]{1,128}$")]
Content = Annotated[StrictStr, StringConstraints(min_length=1, max_length=16000)]
Count = Annotated[StrictInt, Field(ge=0, le=1_000_000_000)]
Status = Literal["preparing", "ready", "running", "waiting", "paused", "blocked", "completed", "stopped", "failed"]
TERMINAL = {"completed", "stopped", "failed"}
MAX_RECORDS = 500
MAX_BYTES = 2 * 1024 * 1024
MAX_HISTORY_BYTES = 16 * 1024 * 1024
FILE_NAME = "ardex-paperwork.json"


def instant(value: str) -> datetime:
    if not isinstance(value, str) or not re.fullmatch(
        r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)", value
    ):
        raise OfflineError("paperwork-explicit-source-time-required")
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise OfflineError("paperwork-invalid-time") from exc


class Scope(StrictModel):
    campaign_id: Identifier
    session_id: Identifier
    run_id: Identifier
    actor: Literal["ardex"]


class Session(Scope):
    schema_version: Literal["ardex.paperwork-session/1"]
    mode: Literal["example", "live"]
    classification: Literal["public-synthetic"]
    tlp: TLPLabel
    pap: PAPLabel
    profile_revision: Text
    project_revision: Text
    reference_timezone: Text
    source_at: Text

    @model_validator(mode="after")
    def clocks(self) -> Self:
        instant(self.source_at)
        try:
            ZoneInfo(self.reference_timezone)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise OfflineError("paperwork-reference-zone-unavailable") from exc
        return self


class Limits(StrictModel):
    max_publications: Annotated[StrictInt, Field(ge=2, le=1200)] = 1200
    max_publication_bytes: Annotated[StrictInt, Field(ge=2 * MAX_BYTES, le=128 * 1024 * 1024)] = 128 * 1024 * 1024
    duration_seconds: Annotated[StrictInt, Field(ge=1, le=5400)] = 5400
    source_stale_seconds: Annotated[StrictInt, Field(ge=1, le=86400)] = 30


class Event(Scope):
    schema_version: Literal["ardex.paperwork-event/1"]
    tlp: TLPLabel
    pap: PAPLabel
    id: Identifier
    source_at: Text
    kind: Literal["activity", "turn", "prompt", "response", "proposal", "observation", "review", "correction"]
    summary: Text
    evidence: Annotated[list[Text], Field(max_length=20)]
    status: Status | None = None
    phase: Text | None = None
    turn: Count | None = None
    content: Content | None = None
    reply_to: Identifier | None = None
    corrects: Identifier | None = None

    @model_validator(mode="after")
    def fields_for_kind(self) -> Self:
        instant(self.source_at)
        required = {
            "activity": {"status", "phase"}, "turn": {"turn"},
            "prompt": {"content"}, "response": {"content", "reply_to"},
            "proposal": {"content"}, "observation": set(), "review": {"content"},
            "correction": {"content", "corrects"},
        }[self.kind]
        supplied = {key for key in ("status", "phase", "turn", "content", "reply_to", "corrects")
                    if getattr(self, key) is not None}
        if supplied != required:
            raise OfflineError("paperwork-event-fields-do-not-match-kind")
        return self


class Accepted(StrictModel):
    event: Event
    accepted_at: Text
    sequence: Annotated[StrictInt, Field(ge=1, le=MAX_RECORDS)]


class StoredSession(StrictModel):
    session: Session
    limits: Limits
    output: Text
    dashboard_directory: Text | None = None
    instance_id: Identifier
    started_at: Text
    deadline_at: Text
    attempts: Count
    payload_bytes: Count
    published_sequence: Annotated[StrictInt, Field(ge=0, le=MAX_RECORDS)]
    published_at: Text | None
    last_attempt_digest: Digest | None
    last_success_digest: Digest | None
    stopped_reason: Text | None

    @model_validator(mode="after")
    def accounting(self) -> Self:
        start = instant(self.started_at)
        if (instant(self.session.source_at) > start or
                instant(self.deadline_at) != start + timedelta(seconds=self.limits.duration_seconds) or
                self.attempts > self.limits.max_publications or
                self.payload_bytes > self.limits.max_publication_bytes):
            raise OfflineError("paperwork-invalid-session-accounting")
        if self.published_at is not None and instant(self.published_at) < start:
            raise OfflineError("paperwork-invalid-publication-clock")
        return self
