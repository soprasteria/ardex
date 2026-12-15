# 0009: Independent TLP disclosure and PAP use controls

**Status:** proposed design; maintainer/security review and an explicit runtime
stack decision remain required. No handling service, parser or executor is added.

## Problem and options

ARDEX must preserve information-sharing restrictions and restrictions on actions
using that information across nine roles, derived defenses, tools and exports.
A visual tag cannot enforce either boundary.

| Option | Assessment |
| --- | --- |
| Display labels only | Rejected: disclosure or execution could occur before a user sees the label |
| Map colors to confidentiality or L1-L5 | Rejected: different semantics and missing source/recipient context |
| Let models infer or relax labels | Rejected: untrusted content would control access or execution |
| Trusted, versioned handling policy with independent TLP and PAP gates | Proposed: restrictions follow provenance and are checked before each relevant boundary |

## Proposed decision and data flow

Use [FIRST TLP 2.0 and the pinned MISP PAP profile](../tlp-pap.md). Add
`handling_policy_ref` and structured TLP/PAP descriptors to the existing envelope,
with original/effective restrictions and explicit unknown/conflicting states.
This is contract revision 0.13, not a new specialist record type.

```text
Verified source/markings -> trusted scoped handling policy
    -> restricted ingress or authorized processing
    -> derived restriction intersection + provenance
    -> TLP audience/disclosure AND PAP action-use checks
    -> existing mode/scope/level/approval/executor gates
    -> marked result, independent validation and controlled export
```

Reuse existing policy, storage, approval and audit boundaries. Source permission
to relax a restriction and customer approval to act/share remain separate.
Unverified or incompatible markings block dependent use, not silently default
to permissive access. Earlier records require reviewed binding to the new
contract; no migration may invent source labels or authority.

STIX uses the pinned OASIS TLP 2.0 extension and canonical markings.
PAP uses explicit statement markings and a bound structured companion under
[the output profile](../stix-interoperability.md), not invented standard fields.
Recipients unable to preserve required semantics cannot receive that export.

## Consequences and acceptance

All handoffs, model/tool boundaries, UI projections, caches and action releases
must carry and enforce the effective restrictions. Marking/policy changes
invalidate affected pending use and approvals without rewriting past results.
Neither CLEAR nor a successful label check grants execution or declassifies data.

Use the [synthetic cases](../../collaboration/examples/tlp-pap.md) for contextual
audiences, mixed inputs, PAP-limited actions, legacy labels, missing markings,
revocation/replay, and lossless permitted STIX exchange. These are future checks;
this decision neither implements them nor selects a PAP extension/runtime.
