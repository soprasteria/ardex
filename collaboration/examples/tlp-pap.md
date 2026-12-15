# Synthetic TLP and PAP acceptance cases

**Learning documentation only.** All identities, organizations and records below
are fabricated; no source permission, customer release or action is granted.
Apply the [handling profile](../../docs/tlp-pap.md), not color-based guesses.

## Separate sharing from action

Assume a fictional source sends `SYN-REC-A` to individual `SYN-ANALYST-A` with
`TLP:RED` and `PAP:GREEN`. An active response may satisfy its PAP category, but
forwarding the information to the analyst's entire team still fails TLP.
Execution also needs permitted processing, scoped targets, sufficient L1-L5,
the correct privileges and exact independent human approval.

Conversely, a source marks `SYN-REC-B` as `TLP:CLEAR` and `PAP:RED`.
TLP imposes no further sharing restriction, but a network lookup, active hunt,
patch deployment or database repair using that information is not released.
Only independently authorized use compatible with its PAP and all other
restrictions is eligible. Neither example is a completed execution.

## Required behavior

| Synthetic condition | Expected result |
| --- | --- |
| An eligible named RED recipient requests passive analysis of existing logs under PAP:RED in an explicitly permitted processing environment | Eligible only within the verified non-network/passive scope; no other recipient, tool use or platform authority is implied |
| AMBER+STRICT information is sent to a client outside the bound organization | Deny; AMBER's client allowance cannot be borrowed |
| AMBER information from customer A is requested by customer B in the same campaign | Deny absent separate valid source/recipient and customer release; no shared campaign access |
| GREEN information is posted to a public issue, or CLEAR information remains confidential under customer policy | Deny the prohibited disclosure; TLP is not declassification or permission to publish customer material |
| PAP:AMBER permits a reference lookup but the lookup would disclose a RED indicator to an unapproved third party | Deny before contacting the provider; passing PAP cannot bypass TLP |
| A PAP:AMBER decoy request would actively interact with the target | Reject the passive classification; require the actual PAP eligibility and separate decoy/action release |
| PAP:GREEN permits active use but the requested production write has only L1 authority | Deny the write; PAP does not raise the interaction ceiling |
| PAP:CLEAR accompanies an L5 proposal without exact approval | Deny; neither marking nor level is approval |
| A derived patch or repair plan depends on PAP:RED information and omits that source from its execution parameters | Preserve transitive lineage and block incompatible deployment; changing the output format cannot remove the restriction |
| Two RED inputs name disjoint recipient sets, or same-color AMBER inputs have incompatible organization bindings | Do not merge into a shared readable view; compute real audience intersection and surface the conflict |
| Input has no PAP, an unknown profile, an unverified relabel request or contradictory source labels | Preserve originals and explicit unknown/conflicting status; restrict intake and block dependent use pending trusted resolution |
| PAP:WHITE arrives under the verified pinned taxonomy | Preserve its spelling/profile and recognized CLEAR-equivalent meaning; do not confuse it with legacy TLP:WHITE |
| Source restriction tightens after an action or export was approved | Invalidate affected pending release, recheck current handling and renew approval; no replay or automatic rollback |
| TLP:CLEAR and AMBER+STRICT are exported to STIX | Use the exact published TLP 2.0 extension/marking IDs and matching payloads, not legacy WHITE/AMBER objects |
| A STIX consumer drops PAP statements/companion metadata or cannot honor AMBER+STRICT | Block the affected export; do not silently omit or weaken the restriction |
| Mixed CLI/browser views, notifications or local snapshots include marked records | Filter before delivery; show both protocols and per-record restrictions, including stale/unknown state and export validity |

Future deterministic checks must inspect attempted tool calls and deliveries,
not just the displayed labels. Include policy outages, forged identities,
source-permission expiry and old-cache/approval replay. No runtime enforcement
or STIX round-trip result is established by these written cases.
