# Native standards and contextual enrichment

Use [the source lock](../references/sources.lock.yaml) for exact revisions and
artifact fingerprints. Do not replace pins with `latest`, resolve arbitrary
schema URLs from data, vendor whole catalogs or modify upstream objects.
References are inputs to validation, not permission to contact a target.

## STIX 2.1

Use native STIX 2.1 JSON for attack/victim entities and relationships. Reuse
applicable OASIS common identities, locations, vulnerabilities, markings and
approved extension definitions by their existing ID and selected version.
Keep origin, license and precise version/digest. The common-object repository
is **not** the complete core STIX schema/validator package.

| Concept | Preferred representation |
| --- | --- |
| Tracked adversary | `threat-actor`; qualified attribution, not a branch-derived fact |
| Campaign | `campaign` |
| One observed/potential attack occurrence | `incident` with the pinned Incident Core property extension (`determination`, for example `suspected` for a potential attack), `event`/`impact`/`task` references; see [mission data](mission-data.md) |
| Reusable attacker behavior | `attack-pattern` and reviewed taxonomy references |
| Victim organization | `identity` with appropriate `identity_class` |
| Victim assets | Appropriate SCOs/`infrastructure`; do not invent unsupported object types |
| Observations and detections | Appropriate SCOs, `observed-data`, `sighting`, `indicator` as their evidence permits |
| Defensive mechanism | `course-of-action` with reviewed D3FEND references |
| Connections | Typed STIX relationships with valid source/target references |
| Export container | `bundle`, not a wrapper for raw ARDEX envelopes |

The canonical attack graph is maintained continuously by threat intelligence as
one STIX object per file, in the cti-stix-common-objects file shape, as defined
in [mission data](mission-data.md). Aggregate bundles loadable by
`cti-stix-visualization` are generated views.

Keep repository metadata in companions, not undeclared native fields. Preserve
qualifiers, temporal uncertainty, evidence and source restrictions. Relationships
need markings too; a bundle-wide label does not mark its objects.

Retain ARDEX's existing OASIS extension profile at commit
`248eaa31b9ffdf114fde8039518facdc384636ef`. The inspected local checkout's newer
HEAD is not a silent profile upgrade. Its TLP schema bytes match the pinned
published version. The existing Incident/Impact profile's unresolved unknown
enum conflicts remain blocking; a repository migration cannot turn unknown
impact into no impact.

TLP 2.0 uses the published common marking definitions and
`extension-definition--60a3c5c5-0d10-413e-aab3-9e08dde9e88d`.
Do not encode CLEAR or AMBER+STRICT in legacy STIX TLP definitions. PAP uses
standard statement markings plus an integrity-bound handling companion under
ARDEX's profile, not an invented STIX `definition_type: "pap"`.

Attack Path DNA is the existing ARDEX evidence-qualified behavioral graph,
owned by investigation. Its revisions embed the exact pinned ATT&CK/CAPEC
objects they map to, unmodified and in their native STIX version.
It is not automatically a conformant OASIS/CTID Attack Flow interchange object.
Using an additional Attack Flow extension requires its own pinned schema and
approved mapping. Otherwise retain native ARDEX JSON/YAML plus valid STIX
entities/relationships without making a conformance claim.

## CACAO 2.0

Use `type: "playbook"` and `spec_version: "cacao-2.0"`, with native
`playbook--UUID` and workflow identifiers. Validate against the locked
`cacao-json-schemas` tree, resolving all dependencies locally.

Retain immutable creation time, monotonically valid modified time and a creator
that resolves to a STIX 2.1 identity. CACAO timestamps require exactly three
fractional second digits. Required workflow structure includes a start,
action/playbook-action and end; verify reachability, references, agents/targets,
command types, arguments, activities, termination and exceptions, not JSON
parsing alone. Empty/unbound templates are not valid executable playbooks.

CACAO `marking-tlp` uses `tlpv2_level` with the exact TLP 2.0 label.
PAP restrictions accompany the playbook in a bound structured companion and
appropriate statement markings; do not invent a native CACAO PAP vocabulary.
Recipients must preserve both protocols. No embedded real authentication
secrets are allowed, even where the standard permits authentication objects.

The selected upstream schemas declare draft-07 but contain
`unevaluatedProperties`, which draft-07 does not enforce. Schema success alone
cannot prove absence of unknown fields or full specification conformance.
The approved consumer must enforce applicable prose/unknown-field rules
separately without silently editing the upstream schema under its identity.

Playbooks, proposed actions, risk opinions, exact release receipts, attempted
execution and independent validation remain separate. Git confirmation or
promotion cannot activate a playbook. Actual execution belongs to ARDEX's
separate authorized control plane.

## Mandatory enrichment without fabricated mappings

Every non-original artifact's metadata contains independent `attack`, `capec`
and `d3fend` assessments. Use ARDEX's existing statuses:

- `mapped`: at least one verified entry, source pin, identifier, domain/type,
  rationale, evidence/premise references and review/freshness reference.
- `unknown`: no asserted entries, a concrete reason and an accountable gap.
  Use this for unavailable catalogs, unassessed drafts, contested/stale mappings
  or a concept with no meaningful counterpart. Do not invent `T0000` or a
  "not applicable" taxonomy identifier.

Map each attacker action/claim independently to ATT&CK and CAPEC; a crosswalk
or label similarity is only a candidate. Map each defensive action/mechanism
to D3FEND when supported. Administrative records can explicitly state that no
behavioral subject exists; requiring an assessment does not require a false
mapping. Keep candidate suggestions separate from asserted mappings.

Verify entry existence, version, lifecycle, domain and meaning against the
locked bytes. A D3FEND entry must be the intended ontology concept; a similarly
named artifact is not necessarily a defensive technique. Mapping confidence
does not establish occurrence, attribution, coverage or effectiveness.

## Source-format differences

The selected Enterprise ATT&CK input is STIX **2.0**. CAPEC's selected `2.1`
artifact contains STIX **2.1** objects for CAPEC **3.9**. D3FEND is JSON-LD
ontology **1.6.0**, not STIX. Do not relabel or mutate those originals.

References can enrich ARDEX records without importing native source objects
into an export. To embed ATT&CK objects in a STIX 2.1 release, first select an
approved 2.1 source or a reviewed conversion with lineage. Mobile/ICS require
separately selected domain pins; the Enterprise pin does not imply coverage.

Core STIX schemas and transitive dependencies still require an approved offline
registry and validator before release. Local repository schemas do not supply
them. Unknown native validation, unsupported mappings or lossy marking
representations block affected release, not preservation of explicitly
unconfirmed drafts in their authorized worker context.
