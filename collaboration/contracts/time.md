# Lossless time values

Every absolute timestamp in campaign data must retain its original source value
and a derived representation in the campaign's confirmed reference timezone.
This includes event, observation, ingestion, collection, creation, last-seen,
deadline, approval, expiry, execution, validation, audit, and interval endpoints.
It applies to payload fields as well as the shared record envelope.

This is a language-neutral contract. The [offline core](../../docs/offline-core.md)
implements only explicit-offset RFC 3339 conversion to fixture UTC, with visible
unresolved states; the full contract is not implemented. Original evidence
remains immutable; normalized fields never replace it.

## Timestamp representation

| Field | Requirement |
| --- | --- |
| `source.value` | Exact original text or numeric lexeme, including original spelling, offset and fractional digits; null only if absent |
| `source.type`, `source.format`, `source.unit` | Original type/known format and epoch unit when relevant; never guess seconds versus milliseconds |
| `source.zone` | Timezone/offset exactly supplied by the source, or explicitly absent |
| `source.precision`, `source.clock_uncertainty` | Known precision and clock uncertainty; unknown stays unknown |
| `source.ref` | Evidence/field location or trusted ARDEX clock identity for generated timestamps |
| `resolution.status`, `resolution.reason` | `resolved`, `missing`, `ambiguous`, `invalid`, `partial`, or `unsupported`, with explanation |
| `resolution.basis` | Parser/version, source timezone-rules version where applicable, and evidence or human-confirmed source configuration; record inferred zone separately, never overwrite `source.zone` |
| `instant_utc` | RFC 3339 UTC instant when uniquely resolvable; otherwise null |
| `reference.value` | RFC 3339 value with explicit offset in the campaign reference zone when resolvable; otherwise null with status/reason |
| `reference.timezone`, `reference.time_policy_ref` | Confirmed `UTC` or IANA zone and exact campaign policy revision |
| `reference.tzdb_version` | Timezone-rules version used for conversion; do not silently substitute the host's current rules |

The reference fields always exist, even when conversion is unresolved. A null
reference is a visible blocker/uncertainty, not permission to invent a time.
Preserve numeric lexemes without floating-point rounding and retain source
precision; do not manufacture missing date/time components.

ARDEX-generated timestamps also have both forms: record the trusted clock's
original UTC value, then derive the reference value. They do not pretend to be
timestamps from the attacker or another system.

## Conversion procedure

1. Preserve the original value and its source/field provenance before parsing.
2. Determine format, units, precision, and source timezone from explicit data or
   verified source configuration. The campaign reference zone is never a
   fallback source zone.
3. Resolve one instant only when justified. Record conflicting offsets/zones,
   ambiguous dates, missing zones, clock concerns, and parser limitations.
4. Convert that instant to UTC and to the confirmed campaign zone using the
   recorded timezone-rules version. Keep all three representations.
5. Expose original and reference values together in investigation views/exports,
   with zone/offset, policy revision, precision, and unresolved status.

An explicit numeric source offset can establish an instant without identifying
an IANA zone. A bare timezone abbreviation cannot. If a named zone and supplied
offset conflict for that date, preserve both and block silent reconciliation.

## Ambiguity and incomplete data

- **Missing zone or unclear date format:** request source-owner/user
  clarification and preserve the unresolved original. Never assume UTC or the
  campaign zone merely because one is configured.
- **Daylight-saving overlap:** a local wall time can identify two instants.
  Require a supported offset, fold, or corroborating evidence; retain candidate
  instants separately and do not select one silently.
- **Daylight-saving gap:** a nonexistent local time is invalid; do not roll it
  forward to the next valid time.
- **Date-only, truncated time, or uncertain bounds:** retain `partial` status.
  If justified, represent a bounded interval with converted endpoints, not an
  invented exact event time. Otherwise leave the reference value unresolved.
- **Invalid value, unsupported leap second, or unsupported precision:** retain
  the original and explicit error; never clamp, truncate, or replace with now.
- **Clock skew:** timezone conversion does not fix an inaccurate clock. Keep
  any estimated correction/bounds separately with evidence and uncertainty.

Preserve distinct event and ingestion times. Ingestion may support a labeled
fallback view but never replace or masquerade as the event time.

## Ordering, deadlines, and revisions

Order and compare resolved instants in UTC, retaining uncertainty and source
precision. Reference-zone wall clocks are for readable comparison, not duration
arithmetic. Do not infer causal order from ambiguous/overlapping time bounds.

Deadlines and approval validity require unambiguous instants and trusted service
clocks. Unresolved time blocks time-dependent execution; it must not silently
extend authority. A timezone display change does not change the deadline.

Keep the representation used for each original record/decision. A new reference
policy produces labeled derived views; a parsing/source-zone correction creates
a new record revision and reassessment of affected conclusions or approvals.

Durations are not timezones: preserve their source value/unit and a normalized
duration with precision. Relative expressions such as "five minutes ago" also
need a recorded anchor before an absolute timestamp can be derived.

See the [synthetic examples](../examples/campaign-time.md). No timezone or
timestamp is inferred from a campaign name.
