# STIX 2.1 and OASIS common-object interoperability

**Status: mandatory output requirements, not an implemented STIX exporter or
validator.** Any STIX files ARDEX produces must conform to
[STIX 2.1](https://docs.oasis-open.org/cti/stix/v2.1/os/stix-v2.1-os.html)
and the applicable objects/extensions from
[OASIS CTI Common Objects](https://github.com/oasis-open/cti-stix-common-objects).
Internal ARDEX contracts are not STIX schemas. Do not label an internal JSON
record, an illustrative fragment, or unvalidated model output a compliant file.

## Pinned source and supported profile

Use repository revision
[`248eaa31b9ffdf114fde8039518facdc384636ef`](https://github.com/oasis-open/cti-stix-common-objects/tree/248eaa31b9ffdf114fde8039518facdc384636ef),
not floating `main`, for this profile's definitions and schema review.
The repository supplies shared objects and extension specifications; it does
not replace the core STIX standard or imply that every draft extension is
supported by every consumer.

| Material | Required identity/version |
| --- | --- |
| Core interchange format | STIX 2.1, OASIS Standard dated 10 June 2021 |
| Incident suite prose | Incident Core Extension Version 2.1 for STIX 2.1, draft dated 7 March 2025 |
| Incident Core Extension Definition | `extension-definition--ef765651-680c-498d-9894-99799f2fa126`, object `version` = `2.0.0`, `property-extension` |
| Impact Extension Definition | `extension-definition--7cc33dd6-f6a1-489b-98ea-522d351d71b9`, object `version` = `1.0.0`, `new-sdo` |
| TLP 2.0 Extension Definition | `extension-definition--60a3c5c5-0d10-413e-aab3-9e08dde9e88d`, object `version` = `1.0.0`, `property-extension` |
| Local impact calculation | [Supplied scales](reference/stix_impact_scales.md), applied through [ARDEX impact profile](impact-assessment.md) |

These are different version namespaces; never rewrite a published extension's
`version` to match the prose title or the local vector prefix.
Relevant pinned sources:

- [Incident suite specification](https://github.com/oasis-open/cti-stix-common-objects/blob/248eaa31b9ffdf114fde8039518facdc384636ef/extension-definition-specifications/incident-ef7/Incident%20Extension%20Suite.adoc).
- [Incident Extension Definition](https://github.com/oasis-open/cti-stix-common-objects/blob/248eaa31b9ffdf114fde8039518facdc384636ef/objects/extension-definition/extension-definition--ef765651-680c-498d-9894-99799f2fa126.json).
- [Impact Extension Definition](https://github.com/oasis-open/cti-stix-common-objects/blob/248eaa31b9ffdf114fde8039518facdc384636ef/objects/extension-definition/extension-definition--7cc33dd6-f6a1-489b-98ea-522d351d71b9.json).
- [Impact JSON schema](https://github.com/oasis-open/cti-stix-common-objects/blob/248eaa31b9ffdf114fde8039518facdc384636ef/extension-definition-specifications/incident-ef7/impact/extension-definition--7cc33dd6-f6a1-489b-98ea-522d351d71b9.json).
- [TLP 2.0 Extension Definition](https://github.com/oasis-open/cti-stix-common-objects/blob/248eaa31b9ffdf114fde8039518facdc384636ef/objects/extension-definition/extension-definition--60a3c5c5-0d10-413e-aab3-9e08dde9e88d.json).
- [TLP 2.0 schema and canonical IDs](https://github.com/oasis-open/cti-stix-common-objects/blob/248eaa31b9ffdf114fde8039518facdc384636ef/extension-definition-specifications/tlp-2.0/extension-definition--60a3c5c5-0d10-413e-aab3-9e08dde9e88d.json).

OASIS-origin definitions and reused text retain their
[BSD-3-Clause notice](reference/cti-stix-common-objects-LICENSE.md), sourced from
[the pinned repository license](https://github.com/oasis-open/cti-stix-common-objects/blob/248eaa31b9ffdf114fde8039518facdc384636ef/LICENSE.md).
ARDEX's original work remains AGPL-3.0-only. Do not imply OASIS endorsement,
certification, or rights to unrelated third-party objects.

## Continuous canonical graph in the data repository

[Decision 0015](decisions/0015-continuous-stix-graph-and-role-data-products.md)
adds a continuously maintained canonical graph next to the release-gated
export. Threat intelligence keeps it in the data repository as one STIX 2.1
object per file (`agents/threat-intelligence/stix/objects/<type>/<id>.json`), in
the `cti-stix-common-objects` file shape. Every other role contributes bundles
for curation. The [mission data model](../specs/ardex-data/definitions/mission-data.md)
defines the concept-to-STIX mapping, versioning under concurrency and
contribution rules. Every rule in this document applies to that graph too:
pure STIX, pinned extensions, per-object markings, `IN:U`/`TR:UA` blockers and
no invented values. A generated aggregate bundle can be opened in
`cti-stix-visualization` with the Incident suite's `stix-viz-config.json`.
Sharing it outside the authorized scope remains a release-gated export.

## Object identity and serialization

- Serialize valid UTF-8 JSON using STIX's object-specific required properties,
  types, IDs, UTC timestamps, versioning, relationships and reference rules.
  Use a STIX `bundle` for the export set; a bundle is a container, not an SDO,
  an authorization context, or an ARDEX record envelope.
- Reuse applicable common objects by their published IDs and selected versions.
  Preserve their authorship and content; never mint duplicate IDs for the same
  common object, change a definition under its ID, or assign that ID to ARDEX
  content. Keep a stable private mapping from ARDEX objects/revisions to exported
  STIX identities/versions, following each STIX object's ID-generation rules.
- Include referenced Extension Definitions and required referenced objects, or
  identify an explicit recipient-approved registry containing their exact
  versions. No dangling references or implicit internet resolution. A registry
  resolves public common definitions, not private cross-customer evidence.
- Incident Core properties belong under
  `extensions["extension-definition--ef765651-680c-498d-9894-99799f2fa126"]`,
  with `extension_type: "property-extension"`. Use the suite's documented
  properties and relationships, not invented top-level incident fields.
- Each Impact SDO has `type: "impact"` and
  `extensions["extension-definition--7cc33dd6-f6a1-489b-98ea-522d351d71b9"]`
  containing `extension_type: "new-sdo"`. Category content is a sibling entry
  in `extensions`, using the named category extension below.
- In this ARDEX profile use separate Impact objects for each category, scope
  and time interval. `impact_category` is the category name **without** `-ext`;
  it must match the category extension. Resolve affected-object references
  within the authorized export. Do not fabricate incident/impact determinations
  merely because an event or assessment exists.

| Metric | `impact_category` | Category extension/property | Value |
| --- | --- | --- | --- |
| AV | `availability` | `extensions["availability-ext"].availability_impact` | Integer from the local AV row, 0-100; not the short name |
| TR | `traceability` | `extensions["traceability-ext"].traceability_impact` | Full traceability enumeration value |
| IN | `integrity` | `extensions["integrity-ext"].alteration` | Full integrity enumeration value |
| CF | `confidentiality` | `extensions["confidentiality-ext"].loss_type` | Full confidentiality enumeration value |

For IN and CF, include `information_type` whenever the selected value is not
`none`, including unknown/suspected/potential values. If that context cannot be
supplied, block that mapping; do not invent a data type to pass a schema.
Respect counts, nonnegative sizes, temporal ordering and all other prose rules,
not merely those enforced by the JSON schema.

AV `NS` and absent metrics are not numeric zero; do not create an availability
extension without its required integer. Record the missing assessment in the
export's authorized completeness metadata. `CNR` is a local meaning for 100,
not an OASIS enum or an interpretation of every incoming value of 100: the
standard availability range 80-100 also covers denial/loss of control.

The local vector/maximum score is not STIX `confidence` or automatically
`impact.criticality`. That separate criticality property has its own semantics
in the suite. Leave it absent unless independently assessed by an explicit,
reviewed mapping; do not copy the local maximum into it.
Likewise, no arbitrary numeric conversion of ARDEX's ordinal confidence levels
is permitted.

Keep the local vector, score, evidence gaps and calculation provenance in the
internal assessment and an authorized companion assessment report. Do not put
short codes, undeclared fields, raw ARDEX envelopes or local severity meanings
into standard properties. A future machine-readable ARDEX extension requires
its own reviewed Extension Definition and schema; it cannot impersonate OASIS.

## Taxonomy inputs and output mappings

Follow the [continuous taxonomy method](../collaboration/taxonomy-mapping.md)
and [pinned source profiles](taxonomy-sources.md). The inspected Enterprise
ATT&CK artifact uses STIX 2.0; the selected CAPEC artifact contains STIX 2.1
objects; D3FEND is a JSON-LD ontology, not a STIX bundle. These source formats
do not relax ARDEX's STIX 2.1 release requirements.

Before exporting referenced ATT&CK objects, select a reviewed corresponding
STIX 2.1 source profile or a separately reviewed, validated conversion with
lineage. Do not relabel 2.0 bytes as 2.1, silently change upstream objects, or
assume a taxonomy ID alone supplies a valid STIX object/version. Preserve
canonical identities, source attribution and applicable markings.

Use reviewed external-reference/relationship mappings for taxonomy assertions;
D3FEND concepts may be cited on appropriate defensive `course-of-action`
objects, but ontology nodes are not automatically STIX objects. An ontology
relationship or D3FEND label is not evidence for an incident-specific
`mitigates` relationship or successful countermeasure.

Unknown, candidate, disputed and stale mapping status remains explicit in the
authorized companion completeness/provenance report. Never invent a taxonomy
ID for unknown, promote candidates to asserted relationships, or silently
discard uncertainty to make an export appear complete. Mapping confidence
does not become numeric STIX confidence without a separately reviewed method.

## TLP 2.0 and PAP markings

Apply the [handling profile](tlp-pap.md) before building an export. Use the
published TLP 2.0 marking definitions, with
`extensions["extension-definition--60a3c5c5-0d10-413e-aab3-9e08dde9e88d"]`
containing `extension_type: "property-extension"` and the exact `tlp_2_0` value:

| Label | `tlp_2_0` | Canonical marking-definition ID |
| --- | --- | --- |
| `TLP:CLEAR` | `clear` | `marking-definition--94868c89-83c2-464b-929b-a1a8aa3c8487` |
| `TLP:GREEN` | `green` | `marking-definition--bab4a63c-aed9-4cf5-a766-dfca5abac2bb` |
| `TLP:AMBER` | `amber` | `marking-definition--55d920b0-5e8b-4f79-9ee9-91f868d9b421` |
| `TLP:AMBER+STRICT` | `amber+strict` | `marking-definition--939a9414-2ddd-4d32-a0cd-375ea402b003` |
| `TLP:RED` | `red` | `marking-definition--e828b379-4e03-4974-9ac4-e53a884c97c1` |

Preserve the exact published marking objects and Extension Definition. The
upstream files may themselves contain bundles: extract their contained objects,
do not nest a bundle as an object in the output bundle. Apply `object_marking_refs`
and valid `granular_markings` where required on each disclosed object/field,
including relationships; a bundle-wide banner does not mark every member.

Do not put `clear` or `amber+strict` into legacy STIX `definition_type: "tlp"`
definitions, substitute old WHITE/AMBER marking IDs, or weaken AMBER+STRICT for a
consumer. Preserve legacy source markings/version and require a reviewed
semantics-preserving mapping. Check exact IDs, extension presence and values,
not schema acceptance alone.

The published Extension Definition's `schema` points to a repository directory.
Resolve it only through an explicit approved offline-registry mapping to the
pinned schema above, preserving the published object. Pin its transitive
dependencies too; mutable/HTTP schema references are not permission to fetch
definitions while processing a customer export.

This ARDEX profile represents PAP with standard `marking-definition` objects
using `definition_type: "statement"` and `definition.statement`, plus an
integrity-bound authorized companion carrying the structured PAP descriptors.
Statements identify the exact PAP label/profile and applicable use restrictions;
the companion preserves source/effective constraints, context and permission
references and binds them to the exact exported objects/output digest.
These are ARDEX exchange conventions, not an OASIS PAP vocabulary or a selected
PAP Extension Definition. Do not invent `definition_type: "pap"`, put PAP into
TLP values, reuse a TLP ID for PAP or add undeclared PAP fields.

Recipients must support the selected TLP representation and retain/honor both
PAP statements and their bound semantics. Unsupported or lossy consumers block
the affected export; do not silently discard restrictions or assert a lossless
round trip. Import restores source markings and explicit unresolved states,
never action permission. See the
[synthetic marking cases](../collaboration/examples/tlp-pap.md).

## Known schema conflicts: do not silently repair meaning

At the pinned revision, the suite prose and supplied local scales include:

| Value | Prose location | Pinned Impact JSON schema |
| --- | --- | --- |
| Integrity `unknown` (`IN:U`) | Section 5.4 | Missing from `integrity-ext.alteration` enum |
| Traceability `unknown-accountability` (`TR:UA`) | Section 5.9 | Missing from `traceability-ext.traceability_impact` enum |

Retain both unknown states in ARDEX. Export of an affected category is **blocked
under this profile** until a reviewed upstream-compatible schema/profile
resolution is pinned. Do not substitute `none`/provable accountability, remove
the value silently, patch an upstream definition under its original identity,
or claim that schema rejection means the internal assessment is invalid.

Default release fails if the requested export includes an unrepresentable
assessment. A deliberately reduced export needs an explicitly revised scope
and a recipient-visible completeness report retaining the omitted category,
reason and unknown status within the permitted disclosure boundary. Never
present that partial export as a complete incident-impact assessment.

The published Impact Extension Definition's `schema` URL points at a different
directory name (`incident-core/impact`) from the pinned schema above
(`incident-ef7/impact`). Preserve the published object, record this mismatch,
and configure only an explicitly reviewed local registry resolution. Do not
trust a mutable URL or fetch arbitrary schema URLs from an input bundle.

## Authorization, time and release validation

Build exports only from release-authorized revisions in one bound campaign/
mode/customer/case and recipient scope. Apply source licensing, markings,
granular restrictions and authorized redaction to objects, relationships and
metadata. STIX markings are not encryption, tenant isolation or release approval.
Removing a name, using a shared campaign, or producing STIX cannot declassify data.

Preserve raw source timestamps and campaign-reference representations in the
private records and permitted companion provenance. STIX timestamps serialize
resolved UTC instants; never insert ARDEX time objects or ambiguous local strings
in STIX timestamp fields. Unknown optional event times stay omitted with an
explicit gap; unknown required times block export. Creation timestamps must
not substitute for unknown event times. Do not claim a lossless round trip
from a STIX file that omits source/reference-time provenance.

Before releasing a file, the future exporter must:

1. Pin and integrity-check the standard schemas, common objects, Extension
   Definitions and transitive schema dependencies in an approved offline
   registry; record versions, digests, source licenses and resolution overrides.
   Core schema dependencies and a validator implementation are not selected yet.
2. Validate JSON, base STIX rules, extension schemas and semantic constraints,
   including ID/version uniqueness, reference resolution, category consistency,
   enum values, required conditional fields and chronology. A permissive
   "allow custom" option or JSON parsing alone cannot establish compliance.
3. Verify release scope, markings, provenance, evidence qualifiers, synthetic/
   training labels and omission reporting. Shared standard IDs must not join
   private tenants or transmit credentials, raw evidence or restricted URLs.
4. Retain an authorized export manifest with input revisions, mapping/profile
   versions, registry digests, recipient/release reference, output digest,
   validation results and limitations. Errors block publication and remain
   explicit; no success-shaped fallback or silent omission.

Include exact handling-policy, TLP/PAP source/effective marking and permission
revisions, companion integrity binding and verified recipient support in that
manifest. Recheck disclosure/use restrictions at release; a prior export or
syntactically valid marking does not retain revoked rights.

Import or re-import never grants action authority and must retain source/mode
provenance. A STIX Course of Action or assessment is not an approved ARDEX
execution request. See the [proposed decision](decisions/0004-stix-and-impact-profile.md)
and [synthetic acceptance cases](../collaboration/examples/impact-assessment.md).
