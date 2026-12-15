# Taxonomy sources and pinned reference profiles

These public source facts were inspected read-only in the user-designated
ATT&CK/CAPEC and D3FEND checkouts. No source code or offensive artifact was
executed, and no full catalog is vendored. The
[mapping procedure](../collaboration/taxonomy-mapping.md) is local and
self-contained; sibling repositories are not runtime dependencies.

The profiles below establish the reference basis for documentation examples,
not an installed registry, proof of the latest upstream release, or approval to
process customer material. A future mapper requires reviewed, integrity-checked
catalog data in its approved environment. It can use permitted pinned imports
from official sources without these particular checkouts. If a required catalog
is unavailable, publish `unknown`; do not invent a mapping from memory.

## ATT&CK and CAPEC

Source: [MITRE CTI](https://github.com/mitre/cti/tree/e79c7c53d13c08cc21ba3ad77d4f8f49bf64ff07),
commit `e79c7c53d13c08cc21ba3ad77d4f8f49bf64ff07`. The local tag
`ATT&CK-v20.1` points to this commit. It is not a CAPEC release label.

| Profile | Artifact within the source repository | Format and version evidence | SHA-256 |
| --- | --- | --- | --- |
| ATT&CK Enterprise reference | `enterprise-attack/enterprise-attack.json` | STIX 2.0; `enterprise-attack` domain; repository tag and per-entry metadata are distinct | `f92e8ec8b0e6f56fa310063332ba8f7524330ef51286c1b7e5315f4d2ee0b042` |
| CAPEC reference | `capec/2.1/stix-capec.json` | STIX 2.1 objects; inspected attack-pattern entries have `x_capec_version: 3.9` | `ee6244f48259c1963d0507535e1843d67ba08fe58b4dfe351c1b74f9e376fa69` |

Do not mistake the CAPEC `2.1` directory for the CAPEC taxonomy version.
The repository also contains Mobile/ICS ATT&CK data; their availability alone
does not make this Enterprise example profile cover those domains. Select and
pin the applicable domain artifact before claiming support there.

Verified example entries:

| Taxonomy ID and label | Source object ID | Entry metadata | Canonical reference |
| --- | --- | --- | --- |
| `T1110.001` Password Guessing | `attack-pattern--09c4c11e-4fa1-4f8c-8dad-3cf8e69ad119` | `x_mitre_version: 1.7`; modified `2026-11-03T23:41:24.595Z`; `enterprise-attack`; revoked/deprecated flags false | [ATT&CK T1110.001](https://attack.mitre.org/techniques/T1110/001/) |
| `CAPEC-49` Password Brute Forcing | `attack-pattern--8d88a81c-bde9-4fb3-acbe-901c783d6427` | `x_capec_version: 3.9`; modified `2022-02-22T00:00:00.000Z`; status `Draft`; abstraction `Standard` | [CAPEC-49](https://capec.mitre.org/data/definitions/49.html) |

The older CAPEC conversion guidance describes version 3.6 and states that
`Taxonomy_Mappings` are not mapped in that conversion. Do not use that prose
as the release version of the inspected 3.9 artifact or assume that it supplies
a complete ATT&CK/CAPEC crosswalk. Map each behavior independently.

The ATT&CK input's STIX 2.0 format is not ARDEX's output format.
[STIX exports](stix-interoperability.md) require a reviewed STIX 2.1 source
profile or explicit validated conversion with lineage. Never copy a 2.0 object
unchanged into an output and label it 2.1.

## D3FEND

Source: [MITRE D3FEND](https://github.com/d3fend/d3fend/tree/0be84630e7a4130321e195dd1d21a8307cbdc774),
commit `0be84630e7a4130321e195dd1d21a8307cbdc774`.

| Field | Inspected value |
| --- | --- |
| Artifact | `ontologies/d3fend.json`, JSON-LD ontology |
| SHA-256 | `e1546d432c6aa64d45b62dd9e9484b0774ae84de7ff3605ff9dd4e20278957bf` |
| Ontology version | `owl:versionInfo: 1.6.0` |
| Version IRI | `http://d3fend.mitre.org/ontologies/d3fend/1.6.0/d3fend.owl` |
| Source release timestamp | `2026-08-31T00:12:00+00:00` |
| Namespace | `d3f:` = `http://d3fend.mitre.org/ontologies/d3fend.owl#` |

The website changelog's `0.26.1` UI version is not the ontology version.
Pin the ontology bytes and version, not just a mutable website label.

| Verified technique | Ontology identifier |
| --- | --- |
| `D3-AL` Account Locking | `d3f:AccountLocking` |
| `D3-OTF` Outbound Traffic Filtering | `d3f:OutboundTrafficFiltering` |

Both inspected entries have `d3f:d3fend-id` and named ancestry under
`d3f:DefensiveTechnique`. A similarly named artifact, event, reference or
offensive-technique node is not automatically a defensive technique.
Ontology relationships express knowledge-model links, not measured effectiveness
against a customer's activity or a guarantee of antigen success.

## Provenance, licensing and updates

Retain origin, exact commit, artifact digest, serialization, taxonomy/domain,
entry identifiers and available lifecycle metadata in each selected catalog
profile. Record retrieval/review times, permitted lifecycle states, source
terms, maintainer, bounded review policy and approved supersession. These
documentation fingerprints do not replace trusted acquisition/verification.

MITRE identifiers/names and source notices retain their original terms; see
[retained notices](reference/mitre-taxonomy-NOTICES.md). No MITRE endorsement or
completeness guarantee is implied. D3FEND ontology references can carry their own
terms; repository access or the root MIT license does not relicense third-party
material. Review applicable terms before importing or redistributing catalogs.
ARDEX's original mapping method remains AGPL-3.0-only.

Catalog updates are reviewed data changes, not permission to execute source
content or contact customer assets. Do not copy incident material into a shared
public catalog or use a shared taxonomy as shared customer memory.
