# 0015 - Continuous STIX graph and role data products

Status: data model specified in the data repository; runtime storage adapters,
agents' producers/consumers and the web views remain unimplemented and require
implementation review.

## Problem

ARDEX must state precisely which data it handles and where. Several ARDEX
instances work concurrently on the same attack. Each role pursues its own goal,
and they share one overall goal: cure the victim and make it resistant to the
attacker's next attack without impacting its legitimate business. The roles
must collaborate only through storage, and their activity and all STIX
knowledge about the attack must be visible in the ARDEX web interface.

## Decision

Adopt the [mission data model](../../specs/ardex-data/definitions/mission-data.md)
of the data repository. Its main points:

1. **Continuous canonical STIX graph.** Threat intelligence maintains one pure
   STIX 2.1 graph of everything known about the attack, the victim and the
   defense. It is stored as one object per file in the `cti-stix-common-objects`
   file shape and can be loaded by `cti-stix-visualization`. Other roles propose
   STIX content as native bundles, and threat intelligence curates them.
   Concurrency relies on STIX versioning (`id`, `created`, strictly later
   `modified`), deterministic SCO IDs, one deployment `created_by_ref` and
   explicit reconciliation. Objects are revoked, never deleted.
2. **Investigation** keeps a review state for every evidence manifest and a
   complete analysis folder. It qualifies every element as `legitimate`,
   `suspicious` or `compromised`. Compromised elements carry an impact
   assessment under [0004](0004-stix-and-impact-profile.md), projected to
   Incident-suite `impact` objects. Element-level impacts are produced by
   investigation. Risk evaluation still owns aggregate `risk-assessment`
   records and consumes these impacts.
3. **Investigation owns Attack Path DNA**, which previously belonged to threat
   intelligence. Each DNA revision embeds the exact pinned ATT&CK/CAPEC
   objects and a context explanation for every mapped node.
4. **Detection** maintains detections with a lifecycle, alerts kept as evidence,
   live tracking with correlations and rationale-backed decisions (same verdicts
   and schema as investigation), and hunts driven by an exact DNA revision.
5. **Response** maintains a defense posture folder of plans, scripts, playbooks
   and other items. Each item has a name, a detailed description, a status
   (`todo`, `designed`, `developed`, `deployed`, `tested`) and links to the
   attacker elements it mitigates. Response also maintains **Attack Kill Chain
   Antigens**, which are platform-independent and D3FEND-based and break DNA
   links. It packages them into **security kits**, one per infrastructure and
   platform. `deployed` requires release and execution receipts. `tested`
   requires an independent test against the expected attacker behavior.
6. **Victim profiler** maintains the victim structure, business activity and
   legitimate-activity profiles that justify `legitimate` verdicts and protect
   the business during defense.
7. **Visibility.** Every role writes one immutable activity event per
   meaningful action. The web interface shows these events, each role's data
   products and a Relationship Graph of the attack's STIX objects, modelled on
   `cti-stix-visualization`.
8. **Current-state documents.** A small, listed set of documents is edited in
   place at a stable path, such as canonical STIX object files, `analysis.md`
   and lifecycle items. Every status or verdict change also writes an immutable
   record.

## Amendments

- [0004](0004-stix-and-impact-profile.md) rejected making every internal record
  STIX. This remains true: ARDEX records, evidence, authority and lifecycle stay
  outside STIX, in companions and role records. What changes is that a
  canonical STIX projection of the attack knowledge is now **maintained
  continuously** inside the data repository, instead of only being generated
  at export. External export and sharing remain release-gated as in 0004.
  Values that the pinned schemas cannot represent (`IN:U`, `TR:UA`) remain
  export blockers.
- [0002](0002-dna-derived-defensive-antigens.md): the defensive antigen is
  split into the platform-independent kill-chain antigen and per-platform
  security kits. Its record type is now `kill-chain-antigen`, with the new
  `security-kit` and `posture-item` records.
- [0014](0014-data-repository-contract.md): role folders under `agents/` now hold
  the canonical role data products listed above, and the per-file immutability
  rule has the current-state exception.

## Alternatives rejected

- **STIX only at export time.** Other roles and the Relationship Graph would see
  no shared, continuously current graph, and concurrent instances would rebuild
  diverging projections.
- **One shared bundle file edited by all instances.** This guarantees Git
  conflicts and cannot represent object-level versioning.
- **Custom `x_` properties for ARDEX status.** This breaks the "pure STIX"
  requirement. Status appears as labels, and the authoritative state stays in
  role records.
- **Agents calling each other directly.** This hides the collaboration from
  storage, audit and the web view.

## Consequences and boundaries

No producer, consumer, curation service or web view is implemented by this
decision. Schemas check structure and status preconditions only. A merged kit,
posture item or detection is not deployed. Deployment still follows proposal,
independent approval and the separate executor. ARDEX still never reads
adversary-tool or supervisor private data. All web visibility is served
through ARDEX's own web interface (`src/ardex/web`).
