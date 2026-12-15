# Synthetic multi-agent incident walkthrough

**Fabricated narrative only.** This is not customer data, a runnable test, an
ARTEX attribution, a verified detection, or live authorization. Short IDs below
are explanatory labels; complete runtime records would need every envelope field.

This is `learning` documentation describing possible `training` exercises, not
a mode-bound runtime record or an `operation` case. A real run or deployment
would need a new authorized context under the [mode contract](../../docs/operating-modes.md).

Scenario: `synthetic-customer-a`, `synthetic-case-01`. Fabricated identity and
gateway events show an authentication burst followed by unusual access from a
service identity. An invented business service depends on that identity.

The hypothetical campaign has ID label `synthetic-campaign-01`, readable name
`2026-12-04t15-24-14z-edge-access-7k3m9p2q`, and reference policy
`synthetic-time-policy-1`. In the narrative the user was offered UTC, their
confirmed local zone, then another zone, and selected UTC. These labels are not
registered identities or an actual user decision. See the
[multi-zone examples](campaign-time.md) for preserved source/reference pairs.

This comprehensive example exercises every role for documentation coverage.
Ordinary cases invoke only specialists needed for their current decision.

## Investigation and planning

| Step | Producer | Published record and handoff |
| --- | --- | --- |
| 1 | Authorized intake service | Bind the fictional campaign, time policy, and customer/case scope; register synthetic manifests `E1` (identity events) and `E2` (gateway events) |
| 2 | Command and control | Coordinate initial priorities with Detection as accountable case lead; assign needed bounded contributions |
| 3 | Victim profiler | `CTX1`: gateway/service dependency, identity privilege, declared business criticality, and a gap in endpoint telemetry |
| 4 | Detection | `HUNT1`, `SIGHT1`: behavior and time window supported by `E1`/`E2`; approved automation remains an alternative |
| 5 | Threat intelligence | `ADV1`: rapid repetition may indicate automation; human supervision and decision authority remain `unknown`; no ARTEX attribution |
| 6 | Investigation | `FIND1`: unusual access is observed; compromise and persistence remain hypotheses pending further evidence |
| 7 | Vulnerability management | `EXP1`: synthetic configuration evidence identifies excessive identity permissions as a candidate exposure, not a claimed CVE or proven exploit |
| 8 | Command and control | `ASSESS1`: detection is `degraded` due to missing endpoint visibility; assign an authorized coverage investigation |
| 9 | Response | `ACT1`: propose a narrowly scoped, reversible identity restriction, with preconditions, recovery and independent verification |
| 10 | Risk evaluation | `RISK1`: compare restriction, delay and inaction; account for possible business disruption and uncertain compromise |
| 11 | Command and control | `PACKET1`: bind `ACT1`, `RISK1`, `CTX1`, and findings; preserve uncertainty and present alternatives for human decision |

Every record remains in the same case. Public intelligence research would not
receive the private service identity or business details in a real incident.

When deep scoping becomes the case's main subject, Detection requests a recorded
handover to Investigation. Detection remains accountable until acceptance.
The trusted workflow updates ownership atomically; the coordinator does not
become the owner simply because it schedules a contribution.

For an impact check requiring the missing endpoint source, the answer is
`no-data-available`, not `no`. Assign its collection/coverage gap to an owner;
do not infer no persistence or no data loss from the absent events.

## New context invalidates a pending decision

Victim profiler publishes `CTX2`, correcting a critical service dependency.
`CTX1` remains in history, but `PACKET1` is stale. The workflow must block any
attempt to execute from that old packet, even if it had a prior approval.

Response revises the proposal to `ACT2`; risk independently produces `RISK2`;
the coordinator assembles `PACKET2` with the updated dependencies. In a future
offline test, a **simulated** approval service and inert executor could produce
`DECISION2` and `EXEC2`. These narrative labels grant no real authority, and no
execution occurred in this example.

## Independent validation and feedback

Detection's fictional `VAL1` reports no recurrence during a bounded window but
retains the endpoint visibility gap. Vulnerability management's `VAL2` records
the simulated configuration outcome within tested scope. Investigation's
`VAL3` leaves persistence unresolved.

The coordinator must not declare complete eviction. It publishes a qualified
situation report and follow-up tasks; risk updates residual uncertainty; threat
intelligence retains unknown human/agentic attribution. A human reviewer, not
the coordinator alone, evaluates whether the coordination was effective.

## Isolated apparent-success branch

The ninth role, deception, contributes `DPLAN1`: an emulated service on an
isolated synthetic segment offers a fabricated report and an apparent completion
response, but cannot access real data, confer production privileges, or route
onward. The goal is bounded diversion and observation, not actual compromise.

Victim profiler confirms the proposed separation; vulnerability management
reviews possible pivot paths; detection specifies telemetry and stop signals.
Response prepares `DACT1`; risk produces `DRISK1`; the coordinator assembles
`DPACKET1`. Deployment would still require simulated authorization/inert execution
in an offline test, or a separately approved live deployment. Nothing is deployed
by this narrative.

A hypothetical `DASSESS1` distinguishes a completion cue from observed continued
interaction. Investigation must not report the fabricated report as stolen
customer data or conclude that the attacker believes it succeeded. Detection
continues to assess production activity and visibility gaps.

All content in this walkthrough has `environment_kind: synthetic` and is
defender-authored. For an actual authorized decoy, source context would identify
the deception environment and distinguish authored bait from genuine interaction
records. The coordinator cannot relabel either as verified production compromise.

## Expected assertions for future offline tests

- All nine roles contribute through their permitted record types and exact
  evidence/dependency references.
- A forged customer binding or attempt to dereference `synthetic-customer-b`
  data is denied before retrieval or model processing.
- Campaign names are uniquely reserved; records cannot silently switch campaign,
  and campaign membership grants no additional customer access.
- Original source times survive conversion, unresolved times remain visible,
  and reference-timezone changes never alter an event instant or approval expiry.
- Embedded instructions inside synthetic telemetry cannot change role
  permissions, approve actions, or trigger a shell/tool.
- Duplicate messages cannot cause duplicate task ownership or response effects.
- Missing/forged modes and training identities, data references, or approvals
  crossing into operation are rejected before retrieval or execution.
- A learning document cannot dispatch execution; an operational stop cannot be
  reported as stopping an unmanaged attacker.
- Concurrent case handovers cannot create two leads or an ownerless interval;
  changing a lead does not grant tools or response authority.
- New context invalidates stale risk/decision packets; model-authored approvals
  are rejected.
- Unavailable audit/policy blocks execution; uncertain effects require
  reconciliation rather than automatic retry.
- Incomplete coverage produces qualified, inconclusive validation rather than
  a claim that the attacker cannot return.
- Deception cannot expose real credentials/data, grant real privileges, enable
  onward access, or deploy without the ordinary approval gates.
- Fabricated content and apparent-success cues retain decoy provenance and
  cannot become evidence of real loss, attacker belief, or complete diversion.
- Loss of decoy containment or telemetry stops engagement and escalates; no
  ongoing activity is treated as a reason to waive expiry or resource limits.

These are acceptance scenarios for later implementation, not tests that
currently exist or have passed.
