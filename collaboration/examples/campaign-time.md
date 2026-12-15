# Synthetic campaign and timezone examples

**Learning documentation only.** These values create no campaign or approval.
The hypothetical user selected and confirmed **UTC** as reference timezone.

```text
campaign_name: 2026-12-04t15-24-14z-edge-access-7k3m9p2q
reference_timezone: UTC
time_policy_ref: synthetic-time-policy-1
```

The name's timestamp is registration time, not inferred attack onset.
A concurrent registration with the same description/time still needs a
different atomically reserved suffix.

## Preserve source and reference values

| Original source value | Established source interpretation | Reference value in UTC |
| --- | --- | --- |
| `2026-12-04T10:24:14-05:00` | Explicit offset | `2026-12-04T15:24:14Z` |
| `2026-12-04T20:54:14+05:30` | Explicit offset; same instant as the first row | `2026-12-04T15:24:14Z` |
| `2026-12-05T00:15:00+09:00` | Explicit offset; source date differs | `2026-12-04T15:15:00Z` |
| `2026-11-01 01:30:00` | Verified source zone `America/New_York`, but no offset/fold | Unresolved: overlap permits `05:30Z` or `06:30Z` on November 1 |
| `2026-03-08 02:30:00` | Verified source zone `America/New_York` | Invalid: daylight-saving gap; no invented replacement |
| `2026-12-04 10:24:14` | No known source zone | Unresolved; selecting UTC as reference does not resolve the source |

The implementation must also record parser evidence, source precision and
uncertainty, and the actual timezone-rules version. This illustrative table
is not a complete runtime record or a verified incident timeline.

If the user later confirms `Europe/Paris`, create a new policy revision.
The first row's new reference view is `2026-12-04T16:24:14+01:00`, while the
original source value, UTC instant, previous UTC reference, and campaign name
remain unchanged. Displaying a different wall clock must not extend an approval.

## Required future acceptance cases

- Concurrent duplicate-name reservations cannot create two campaigns with one name.
- Campaign setup asks in the order UTC, confirmed local zone, other zone; it
  does not infer local timezone from the server or a numeric offset.
- Equivalent instants from different zones correlate without losing source values.
- Source date-boundary changes, daylight-saving overlaps/gaps, missing zones,
  numeric epoch units, precision, and invalid values are handled explicitly.
- Changing reference timezone preserves original data and absolute expiry.
- Campaign association does not permit cross-customer or cross-mode access.

These are proposed acceptance cases, not an implemented registry or test suite.
