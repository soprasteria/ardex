# Version or sample research record template

**Template only. Status: UNVERIFIED; acquisition and execution not authorized.**

Use one private record per immutable artifact identity. Do not commit raw
artifacts, customer associations, sensitive indicators, private paths, or real
approval records. A version label is not an immutable artifact identity.

For offensive frameworks (ARTEX, PentAGI, PentestGPT, HexStrike AI, CAI, or
equivalents), this is an independent external supervisor's record, not an ARDEX
collection task or readable attacker-private registry. Follow
[strict separation](../adversarial-separation.md); ARDEX works from approved
target observations and cannot acquire the artifact, inspect its checkout or
request attacker-private state through a helper.

## Question and provenance

| Field | Required value |
| --- | --- |
| Private record ID and owner | Unassigned |
| Campaign ID, customer/case, and confirmed time-policy reference | Unassigned |
| Bound mode and source-origin mode | Unassigned; documentation is learning; actual lab evaluation requires training |
| Defensive question and expected observables | Unspecified |
| Why synthetic/inert evaluation is insufficient | Unspecified; required for live evaluation |
| Claimed framework and version | Unverified |
| Variant lineage and coverage limits | Unknown; distinguish evidenced relationships from shared names |
| Primary source and independent corroboration | Not established |
| Source type | Specify: publisher release, source commit, or authorized incident sample |
| Immutable release/commit or original evidence ID | Unknown |
| License, access, and redistribution review | Pending |
| Acquisition authorization reference | Not approved |
| Acquisition time and operator | Not acquired |
| Artifact SHA-256 | Unknown; record after approved acquisition |
| Signature/attestation and verification outcome | Unknown; absence or failure must be explicit |
| Dependency identities/digests and build provenance | Unknown |
| Required models/services and network assumptions | Unknown |
| Restricted quarantine/custody reference | Unassigned |
| Classification, retention, and legal hold | Unassigned |

Record publisher version claims separately from observed behavior. For an
incident sample, preserve the original evidence provenance; do not guess its
release version. A source change or different digest requires a new linked record.

Use [lossless time values](../../collaboration/contracts/time.md) for source,
acquisition, evaluation, and closure timestamps. Preserve source values and
campaign-reference versions; unresolved event time is not replaced by collection
time. Reuse across cases/modes requires a reviewed provenance-preserving
derivative, not shared access to the original artifact record.

## Evaluation setup

| Field | Required value |
| --- | --- |
| Evaluation tier | Synthetic, inert replay, or live artifact; select explicitly |
| Scenario ID/version and label source | Unassigned |
| Target platform, participant placement, and semantic mapping | Unspecified; portability not established |
| ARTEX/ARDEX operator and independent evaluator | Unassigned |
| Synthetic environment builder and baseline revision | Unassigned |
| Ground-truth separation and stop of both participants | Not verified |
| Construction versus held-out scenarios and leakage checks | Not established |
| Lab authorization and separate run-release reference | Not approved |
| Lab baseline and isolation-check evidence | Not verified |
| Snapshot/rebuild and stop-check evidence | Not verified |
| Exact configuration/dependency digests | Unspecified |
| ARDEX commit and evaluator version | Not evaluated |
| Local model identity/configuration/seed if applicable | Unspecified |
| Synthetic targets and permitted network flows | Unspecified |
| Time window, resource limits, stop criteria | Unspecified |
| Comparison baseline, repeat counts, and uncontrolled variation | Unspecified; include seeds where applicable |
| Telemetry sources and private evidence references | Unassigned |
| Success criteria and benign negative controls | Unspecified |

Fields not applicable to a synthetic-only evaluation must be marked explicitly
with a reason, not silently omitted. They cannot be waived for a live run.
Do not include offensive launch commands in the repository copy of this template.
Apply the [independent evaluation duties and comparison matrix](../lab-protocol.md).

A learning document may describe this setup but must not claim a run occurred.
Keep training results labeled with their scenario and mode; an operational
sample's origin does not turn a controlled lab run into operation or authorize
replay against real business systems.

## Results and defensive changes

Separate:

- Direct observations, with timestamps, provenance, and private evidence IDs.
- Source-reported claims not independently reproduced.
- Analyst hypotheses, confidence, alternative explanations, and open questions.
- Expected versus observed detections, missed events, benign false positives,
  latency, and dataset sizes/denominators.
- Containment or isolation failures, stopped runs, and uncertain outcomes.
- Proposed detection, policy, or playbook changes and safe regression scenarios.

State limitations: a simulated behavior match is not release attribution; a
successful isolated run is not proof of production safety or universal detection.

## Closure and release review

Record operator and independent review, environment restoration, artifact/data
inventory, custody/retention/deletion outcomes, and unresolved blockers.

For any repository contribution, record data-owner and independent release
review for the exact synthetic fixture or sanitized summary and destination.
Keep that authoritative approval privately. No raw run evidence is releasable
merely because a test has finished.
