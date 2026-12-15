# Synthetic DNA-to-antigen example

**Learning narrative only.** Nothing was built, deployed, approved, or tested.
This extends the [synthetic DNA](attack-path-dna.md): denied resource access (A),
an applied authorization change (B), and a successful read (C).

## Intended interruption

Candidate antigen: restrict who can grant access to the protected resource,
requiring an owner-controlled administrative process while preserving approved
read access. The intended break is the unauthorized grant in B, not suppression
of the access logs or an IP block.

The `B enables C` dependency must be established in the target environment.
If P already has another right or a surviving authorized session, removing this
grant path alone does not prevent C. Treat that branch as residual exposure
requiring separately assessed controls, not an invisible exception.

| Target mapping | Candidate control intent | Required compatibility evidence |
| --- | --- | --- |
| Host/file service | Limit rights to change protected-object permissions or relevant group membership | Effective permissions, inheritance, delegation, service dependencies, supported administration method |
| Hosted application | Restrict role/share administration to the approved administrative path | Actual role/share semantics, indirect grants, session behavior, legitimate provisioning, supported configuration interface |

These are different platform mappings, not deployable configurations. A real
`kill-chain-antigen` and `security-kit` records would pin exact configurations, target scope, dependencies,
and content digests. Missing platform capability blocks that mapping.

Response proposes the required atomic changes; risk and the business owner
assess disruption. Only independently approved actions reach the constrained
executor. A deployment result is followed by independent effect verification,
not declared successful because a configuration API returned success.

## Future evaluation cases

Use synthetic control models/inert fixtures first. Actual lab or operational
checks require their own authorization; none of these rows is a test result.

| Scenario | Required interpretation |
| --- | --- |
| Unauthorized grant is denied, the corresponding read remains denied, and approved reads/provisioning work | Candidate scoped prevention evidence, subject to independent verification of method, target state, and window |
| Change completes but unauthorized granting still works | Execution may have succeeded; the intended preventive effect failed |
| IPs, account labels, or platform identifiers change without changing the modeled rights | The semantic protection should still hold through its validated platform mapping |
| P can read through a pre-existing right or surviving session | Residual path; no general prevention or eviction claim |
| All reads including required legitimate ones fail | Business acceptance failed; blocking everything is not a successful antigen |
| Access telemetry is missing | Effect is inconclusive, not immunity; pause dependent rollout |
| Package digest, target version, or required configuration changed after approval | Reject stale dispatch; reassess and obtain fresh approval |
| Rollback restores broad grant rights | Restored exposure requires explicit risk handling; rollback is not automatically safe |
| Only training evaluation passed | Report training scope; do not mark real infrastructure protected |

Keep historical DNA, antigen, action, execution, and validation revisions linked.
New evidence of an alternate path informs a revised antigen; it does not
authorize the model to change production automatically.

## Continuous confidence reporting cases

The following are hypothetical [reporting expectations](../antigen-confidence.md),
not actual confidence assessments or completed tests. Each real assessment would
need a scoped claim, exact revisions, mode, time-policy values, evidence,
forecast horizon, and approved reporting cadence.

| Situation | Required current report |
| --- | --- |
| New antigen with no usable assessment | `unknown / assessment pending`, with owner and next review; never a blank or default-high entry |
| Applicable target configuration and relevant independent evaluation support the planned control, but it is not deployed | At most `medium`, explicitly predeployment and conditional; no verified-protection claim |
| Deployed scope has fresh independent path/service verification, healthy sources, and no critical contradiction | `high` may be justified for that exact scope/horizon; not universal or permanent success |
| Required telemetry disappears after a high assessment | Current `unknown / invalidated`; last `high` is historical; disclose the gap and pause dependent rollout |
| No events arrive and the review deadline passes | Current `unknown / stale`; a quiet period cannot renew the rating |
| A required path bypasses the control or required legitimate service fails | Outcome `failed`; fresh success assessment reflects `low`, with evidence and escalation; certainty about failure is not high success confidence |
| One required target is high, another is unknown, and a third has a known failure | Combined confidence `unknown`; failed target stays explicit and overall success is prohibited, not averaged into a favorable score |
| Telemetry returns or an old high update is replayed | No automatic restoration; review current dependencies and evidence; reject obsolete updates |
| Publisher/notification delivery fails | Report unavailable/stale as freshness limits require and escalate delivery failure; do not assume recipients saw the downgrade |
| An old high report is exported or the antigen is retired | Label it historical with its original as-of/expiry; do not advertise current protection |

Future deterministic checks should use a controlled clock for event updates,
deadline expiry, publisher failure, and out-of-order delivery. Verify that
new ratings append history, cannot erase known failures or excluded targets,
and cannot replace human approval. No reporting runtime exists yet.
