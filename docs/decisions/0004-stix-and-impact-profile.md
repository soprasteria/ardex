# 0004: STIX interoperability and local impact assessment

**Status:** proposed design; maintainer and security review required before
implementation. No exporter, evaluator, schema registry, stack or permission
grant is introduced. **Amended by
[0015](0015-continuous-stix-graph-and-role-data-products.md):** a canonical
STIX projection is maintained continuously in the data repository, and
investigation produces element-level impacts. Export stays release-gated.

## Problem and options

ARDEX needs interoperable STIX files and self-contained use of the supplied
incident-impact scales. Internal evidence/authority contracts are richer than
an interchange format; the local score must not masquerade as a STIX-defined
severity or confidence metric.

| Option | Assessment |
| --- | --- |
| Make every internal record a STIX object | Couples authorization, workflow and evidence to an interchange format; loses required distinctions |
| Generate ad hoc JSON or resolve floating upstream definitions at export | Cannot reproduce conformance; risks invalid objects and untrusted network resolution |
| Depend on a neighboring incident directory for scoring | Not autonomous and risks accessing unrelated customer material |
| Local impact reference plus pinned, validated STIX projection | Proposed: keeps evidence/authority local and makes mappings and limitations explicit |

## Proposed decision and data flow

Adopt the [local impact method](../impact-assessment.md) inside existing
`risk-assessment` records and the [STIX output profile](../stix-interoperability.md)
as a separate, release-gated projection.

```text
Permitted findings + owner-validated business context + local scale version
    -> evidence-qualified impact choices + deterministic vector/maximum
    -> immutable risk assessment -> situation view / human decision support

Release-authorized record revisions + recipient scope + pinned schema registry
    -> explicit STIX mapping -> schema and semantic validation
    -> authorized bundle + companion provenance/completeness report
```

Unknowns, conflicts and incomplete evidence remain reportable internally.
The pinned upstream schema's missing integrity/traceability unknown values
block their affected exports; do not falsify the assessment to achieve a pass.
Any upstream or local schema resolution needs reviewed provenance and a new
profile version, not a silent edit under an OASIS identifier.

## Authorization and consequences

Assessment automation cannot grant evidence access, approve response, accept
organizational risk or authorize sharing. Exports inherit tenant/mode, source
restrictions, markings, retention and exact recipient-release requirements.
STIX objects and relationship IDs must not bypass the private record boundary.

Keep core/extension schemas and transitive dependencies in a reviewed offline
registry. Preserve upstream object identity, attribution and BSD notices.
The implementation stack, core validation dependency set and registry tooling
are still undecided. No automatic network access or hosted processing is chosen.

Existing records remain authoritative. If mapping or validation fails, withhold
the export and show a diagnostic; internal assessment and incident response
procedures continue without treating STIX as an approval mechanism.

## Acceptance

Use the [synthetic impact/export cases](../../collaboration/examples/impact-assessment.md):
fixed weight lookup, unknown/absent versus zero, evidence-qualified categories,
canonical ordering, invalid-value rejection, correct extension placement,
immutable common identities, reference resolution, known schema conflicts,
lossless internal time, source restrictions and cross-tenant denial.
Validate full bundles against pinned base and extension schemas plus semantic
rules before claiming exporter conformance. These remain future runtime gates.
