# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import re
from datetime import date, datetime, timezone
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StrictStr, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


Status = Literal["resolved", "missing", "ambiguous", "invalid", "partial", "unsupported"]
OFFSET_TIME = re.compile(
    r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?P<fraction>\.\d+)?"
    r"(?P<zone>Z|[+-]\d{2}:\d{2})$"
)


def interpret(value: str | None) -> tuple[Status, str | None, str | None, str]:
    if value is None:
        return "missing", None, None, "unknown"
    match = OFFSET_TIME.fullmatch(value)
    if not match:
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            try:
                date.fromisoformat(value)
            except ValueError:
                return "invalid", None, None, "day"
            return "partial", None, None, "day"
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?", value):
            try:
                datetime.fromisoformat(value)
            except ValueError:
                return "invalid", None, None, "unknown"
            return "ambiguous", None, None, "unknown"
        return "unsupported", None, None, "unknown"
    fraction = match["fraction"] or ""
    zone = match["zone"]
    precision = f"fractional-digits:{len(fraction) - 1}" if fraction else "second"
    if len(fraction) > 7 or zone == "-00:00":
        return "unsupported", None, zone, precision
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        # datetime accepts some normalized invalid offsets; retain only RFC 3339 ones.
        if zone != "Z" and (int(zone[1:3]) > 23 or int(zone[4:]) > 59):
            return "invalid", None, zone, precision
        utc = parsed.astimezone(timezone.utc).isoformat(timespec="seconds")[:-6]
    except (ValueError, OverflowError):
        return "invalid", None, zone, precision
    return "resolved", f"{utc}{fraction}Z", zone, precision


class SourceTime(StrictModel):
    value: StrictStr | None
    type: Literal["text", "absent"]
    format: Literal["RFC3339", "unknown"]
    unit: None
    zone: StrictStr | None
    precision: StrictStr
    clock_uncertainty: Literal["unknown"]
    ref: StrictStr = Field(min_length=1, max_length=256)


class Resolution(StrictModel):
    status: Status
    reason: StrictStr
    basis: Literal["ardex-rfc3339-offset-v1"]


class ReferenceTime(StrictModel):
    value: StrictStr | None
    timezone: Literal["UTC"]
    time_policy_ref: StrictStr
    tzdb_version: Literal["not-applicable-fixed-offset"]


class TimeValue(StrictModel):
    source: SourceTime
    resolution: Resolution
    instant_utc: StrictStr | None
    reference: ReferenceTime

    @model_validator(mode="after")
    def check_conversion(self) -> Self:
        status, instant, zone, precision = interpret(self.source.value)
        if (
            self.resolution.status != status
            or self.resolution.reason != REASONS[status]
            or self.instant_utc != instant
            or self.reference.value != instant
            or self.source.zone != zone
            or self.source.precision != precision
            or self.source.type != ("absent" if self.source.value is None else "text")
            or self.source.format != ("RFC3339" if zone is not None else "unknown")
        ):
            raise ValueError("source and normalized time disagree")
        return self


REASONS: dict[Status, str] = {
    "resolved": "Explicit source offset; reference conversion uses fixed UTC.",
    "missing": "Source supplied no event time.",
    "ambiguous": "Source timezone is absent; no timezone is assumed.",
    "invalid": "Source date, time or offset is invalid.",
    "partial": "Source supplies a date but no event instant.",
    "unsupported": "Source format, precision or unknown offset is not supported.",
}


def time_value(value: str | None, source_ref: str, policy_ref: str) -> TimeValue:
    status, instant, zone, precision = interpret(value)
    return TimeValue(
        source=SourceTime(
            value=value,
            type="absent" if value is None else "text",
            format="RFC3339" if zone is not None else "unknown",
            unit=None,
            zone=zone,
            precision=precision,
            clock_uncertainty="unknown",
            ref=source_ref,
        ),
        resolution=Resolution(
            status=status, reason=REASONS[status], basis="ardex-rfc3339-offset-v1"
        ),
        instant_utc=instant,
        reference=ReferenceTime(
            value=instant,
            timezone="UTC",
            time_policy_ref=policy_ref,
            tzdb_version="not-applicable-fixed-offset",
        ),
    )


def resolved_instant(value: TimeValue) -> datetime:
    if value.instant_utc is None:
        raise ValueError("a resolved instant is required")
    return datetime.fromisoformat(value.instant_utc.replace("Z", "+00:00"))
