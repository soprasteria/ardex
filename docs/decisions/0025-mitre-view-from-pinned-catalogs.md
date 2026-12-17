# 0025 - MITRE view from referenced identifiers and pinned catalogs

Status: implemented. The campaign view has a visual MITRE tab for ATT&CK,
D3FEND, CAPEC and CWE. It shows only catalog items seen in the data, never the
full matrix, laid out as a structured flow.

## Problem

Campaign records carry ATT&CK, CAPEC and D3FEND identifiers:
- STIX external references
- DNA node `attack_refs` and `capec_refs`
- record enrichment

The console showed them only as raw fields. Names and tactics need the
referential, but the taxonomy contract forbids naming or mapping from memory.
The data itself also separates assertions from unasserted candidates.

## Decision

- **Observed identifiers only.** `taxonomy.py` walks the displayed records and
  keeps every identifier with each referencing record and its basis:
  - **asserted**: STIX external reference, DNA node, record field or record
    enrichment.
  - **candidate**: anything under a `candidate`/`unasserted` path.

  Free-text mentions are not mappings. No catalog entry is added unless a record
  references it.
- **Pinned catalogs only.** ATT&CK, CAPEC and D3FEND come from the artifacts
  pinned in `references/sources.lock.yaml` (read at the pinned policy commit).
  - They are found through `local_checkout_hint` and used only when the file's
    SHA-256 matches the pin.
  - A mismatch, a missing file or an unknown identifier leaves the name and
    tactic unknown, with an explicit status.
  - ARDEX never downloads catalogs at runtime. Placing them next to the data
    repository is an operator step.
- **CWE.** No CWE catalog is pinned. Weaknesses appear only as links from the
  pinned CAPEC catalog for observed CAPEC patterns. They are labelled as such,
  without names, and the toggle can hide them.
- **Flows.**
  - **ATT&CK:** tactics in the catalog matrix order. Arrows follow the recorded
    DNA `typed_edges` between techniques.
  - **CAPEC on technique cards:** a pattern appears when one STIX object or one
    DNA node records both, or when the CAPEC catalog links them.
  - **D3FEND:** tactics in catalog display order. Counters come from STIX
    `mitigates` relationships, the same record, or a lifecycle item's
    `mitigates.stix_refs`.
- **Scope.** Only the matching subset of the catalogs enters the projection
  (and therefore the standalone report); never the catalogs themselves.

## Acceptance criteria

- `tests/test_taxonomy.py`:
  - observed-only entries and prose ignored
  - candidate versus asserted
  - names, tactics and parents from verified catalogs
  - D3FEND tactic inherited through a parent class
  - CWE derived only from observed CAPEC
  - sequence and counter pairs
  - hash mismatch and missing catalogs
- `tests/browser/check_campaign.py` covers the served tab and the standalone
  report: cards, the "No tactic" column without catalogs, the candidate chip
  and toggle, the inferred-sequence arrow, and the detail panel linking to
  records.
- On campaign data, identifiers absent from the pinned catalog (for example,
  D3FEND identifiers missing from D3FEND 1.6.0) are flagged rather than named,
  and identifiers the data marks as unasserted are shown as candidates.
