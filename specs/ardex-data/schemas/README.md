# Declarative schemas

These JSON Schema 2020-12 files validate the repository's own metadata, not
native STIX/CACAO or ARDEX's full collaboration contract. They are data
definitions; no validator or executable pipeline is installed here.

| Schema | Validates |
| --- | --- |
| `repository-policy.schema.json` | Discoverable root policy and required branch/persistence invariants |
| `metadata.schema.json` | Scope, producer, handling, lineage, lifecycle and mandatory taxonomy assessments |
| `identity.schema.json` | Actor/campaign/attack keys, opaque IDs and readable alias mappings |
| `artifact.schema.json` | Integrity-bound native payload location and companion metadata |
| `branch-owner.schema.json` | Exclusive worker ownership and its persistent instance identity |
| `promotion.schema.json` | Exact selected revisions and expected target/source commit bindings |
| `qualification.schema.json` | Legitimate/suspicious/compromised element qualification or live-tracking decision, with impact status, evidence and rationale |
| `lifecycle-item.schema.json` | Detection, defense posture item, kill-chain antigen or security kit: status `todo` to `tested`, mitigated attacker elements, deployment receipts and test outcome |
| `activity-event.schema.json` | One immutable, visible agent activity event |
| `agent-exchange-catalog.schema.json` | Role objectives, paired measures, standing tasks, escalation and the exchange matrix in `definitions/agent-exchange.yaml` |
| `exchange-request.schema.json` | Immutable request, challenge or handover from one role to another, with question, decision consumer, scope, review deadline and acceptance criteria |
| `exchange-response.schema.json` | Revisioned return to a request; `no-hit` needs visibility limits and refusals need a reason |
| `exchange-feedback.schema.json` | Consumer feedback on a product: usefulness, issues and the effect it enabled |
| `exchange-cursor.schema.json` | Per-instance read position over consumed exchanges |

The role-data schemas are specified by
[mission data](../definitions/mission-data.md); the exchange schemas by
[agent exchange](../definitions/agent-exchange.md). They check structure and status
preconditions (for example, `deployed` needs release and execution references,
`compromised` needs attacker elements and an impact status). They cannot check
that the referenced receipts, tests or evidence are authentic.

Register each file by its `$id` in an offline resolver. URN references are
local schema identifiers, not URLs to fetch. Enable format checking for UUIDs
and timestamps; rejecting duplicate JSON/YAML keys and unsafe YAML tags/aliases
is a separate parser responsibility. Use bounded, JSON-compatible YAML.

`metadata.schema.json#/$defs/missionMetadata` requires an attack and full mission
binding. Higher-level registry metadata may explicitly omit lower-level scope.
`#/$defs/promotableMetadata` additionally requires confirmed, non-temporary
state and known TLP/PAP; it still cannot verify the authority of a receipt.

Unbound templates intentionally contain `null` values or empty required
collections and must **fail** bound-record validation. Filling every field with
plausible strings is not authorization or native-format validation.

Cross-record uniqueness, parent identity, native ID rules, payload hashes,
timestamps, branch ownership/ancestry, taxonomy existence and all access checks
remain mandatory semantic gates in
[acceptance](../definitions/acceptance.md). Do not claim those controls from
JSON Schema success.
