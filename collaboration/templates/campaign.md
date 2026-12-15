# Campaign setup template

**Blank documentation template. No campaign, timezone choice, or authority exists
until the approved private services and authorized humans establish it.**

Follow the [campaign creation procedure](../campaigns.md). Do not fill this file
with real campaign/customer details in Git.

| Field | Value |
| --- | --- |
| `campaign_id` | Unassigned; immutable service-generated identity |
| `campaign_name` | Unreserved; unique readable UTC-registration name and suffix |
| Purpose and grouping evidence | Unspecified; attribution not assumed |
| Authorized owner and metadata audience | Unassigned |
| Mode/customer/case scope and association approval | Unassigned |
| Registration time | Original, UTC instant, and reference representation required |
| Proposed reference timezone | UTC; recommendation only, not confirmed |
| User-confirmed `reference_timezone` | Pending |
| Choice shown | UTC first; confirmed user-local IANA zone second; another IANA zone third |
| Confirming user and confirmation time | Unassigned; use the time contract |
| `time_policy_ref` and timezone-rules version | Unassigned |
| Source-time ambiguities and their owners | Unassessed |
| Private workspace and scoped access policy | Unassigned |
| Retention, legal hold, and release restrictions | Unassigned |

Unknown user-local timezone must be asked, not inferred from a remote host,
language, or current UTC offset. Do not silently accept the recommended UTC
selection on the user's behalf.

Every case/run must bind the campaign, mode, customer, scope, and active time
policy. A new timezone choice creates a policy revision, not renamed evidence
or a changed event instant. Use [lossless time values](../contracts/time.md) for
all actual timestamps and retain unresolved source times explicitly.
