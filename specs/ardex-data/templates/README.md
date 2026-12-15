# Unbound templates

These are blank construction aids, not valid mission records, approvals or
playbooks. Do not ingest `templates/` as data or promote a template because its
JSON/YAML parses. Required IDs, scope, handling, times and authorities are
intentionally absent. `template_only: true` denotes a non-native blueprint.

Copy only needed templates into the owning worker branch after identity/scope
registration. Populate fields from authenticated context and actual sources;
never invent values merely to pass validation. Embed a completed copy of
`metadata.yaml` wherever a typed template has `metadata: null`.

| Template | Purpose |
| --- | --- |
| `repository-binding.yaml` | One actor/namespace, approved Git cohort and scaffold baseline on registry-main |
| `allocation-request.yaml` | Serialized identity/instance allocation request; not a self-issued reservation |
| `instance.yaml` | Durable instance UUID/key and contributor identity |
| `identity.yaml` | Actor/campaign/attack key, readable names/aliases and native STIX mapping |
| `attack-binding.yaml` | One attack/context and explicit potential/confirmed occurrence state |
| `branch-owner.yaml` | Exclusive worker ownership from the attack-main baseline |
| `metadata.yaml` | Required handling, lineage, lifecycle and enrichment for every artifact |
| `artifact.yaml` | Hash/size/location-bound companion for a native payload |
| `specialist-record.yaml` | ARDEX shared-envelope construction aid; use the relevant type contract |
| `evidence/manifest.yaml`, `evidence/custody.yaml` | Original-byte provenance and protected-service custody |
| `agents/attack-path-dna.yaml`, `agents/dna-context-lock.yaml` | Investigation's Attack Path DNA revision and its embedded ATT&CK/CAPEC context pin |
| `agents/kill-chain-antigen-design.yaml` | Response's D3FEND-based Attack Kill Chain Antigen revision |
| `agents/lifecycle-item.yaml`, `agents/lifecycle-transition.yaml`, `agents/defense-test.yaml` | Detection, posture item, antigen or security kit status (`todo` to `tested`), transitions and tests against expected attacker behavior |
| `agents/qualification.yaml` | Legitimate/suspicious/compromised verdict with impact; also live-tracking decisions |
| `agents/evidence-review.yaml` | Investigation's analysis state of each evidence manifest |
| `agents/alert.yaml`, `agents/tracking-correlation.yaml`, `agents/hunt.yaml`, `agents/hunt-result.yaml` | Detection alerts, live-tracking correlations and DNA-based hunts |
| `agents/victim-platform.yaml`, `agents/business-activity.yaml`, `agents/legitimate-activity-baseline.yaml` | Victim structure, business activity and legitimate-activity profile |
| `agents/stix-curation.yaml` | Threat intelligence's decision on a STIX contribution |
| `agents/activity-event.yaml` | One visible agent activity event |
| `agents/exchange-request.yaml`, `agents/exchange-response.yaml`, `agents/exchange-feedback.yaml`, `agents/exchange-cursor.yaml` | Requests, returns, feedback and read cursors between roles ([agent exchange](../definitions/agent-exchange.md)) |
| `knowledge/technical-artifact.yaml` | Inert configuration, script, command, detection rule or patch metadata |
| `actions/release.yaml`, `actions/execution.yaml` | References to independent release/execution services; agents cannot issue them |
| `work/checkpoint.yaml`, `work/task.yaml` | Complete permitted intermediate work, ownership, gaps and recovery |
| `work/commit-message.txt` | Explanatory message for each logical worker change |
| `promotion.yaml`, `promotion-item.yaml` | Exact confirmed selection on clean target ancestry |
| `indexes/artifacts.csv` | Header-only discovery index; generated from one accepted snapshot |
| `stix/*.template.json` | Native STIX 2.1 skeletons, not ARDEX wrappers, including the qualification `note` and Incident-suite `impact` |
| `cacao/playbook.template.json` | Native CACAO 2.0 start/action/end skeleton, deliberately unbound |

The `agents/` templates are specified by [mission data](../definitions/mission-data.md);
those with a `schema_version` fail their schema by design until bound.

Use the existing ARDEX collaboration envelope/type/time contracts, not just the
outline fields in a blueprint. Bind native payloads to a separate artifact
manifest. Known local formats do not supply permission or prove facts.

In native STIX/CACAO templates, replace required null values and placeholder
dictionary keys with valid identities, references and values. Populate required
collections. Omit optional native properties only where the standard permits
it, retaining their unknown/gap state in the companion. Never remove handling,
scope or provenance requirements to make a file pass.

Do not embed ARDEX metadata or helper template flags into native STIX/CACAO
objects. Validate their native schemas and semantic requirements separately.
No command is executed by a template and no real credentials are populated.

An existing file is not "confirmed" by changing its lifecycle flag. Obtain an
integrity-bound confirmation from its authorized owner/reviewer. Promotion
includes only eligible revisions and their permitted dependency closure;
temporary history stays on the worker.
