# 0013: Bounded operator-fed paperwork

**Status:** implements the user's request to add ARDEX's missing paperwork
capabilities using the already selected Python/SQLite and local-file browser
stacks. No new dependency ecosystem, model provider, network listener, agent
launcher, mission-mode activation or action executor is selected.

## Choice and data flow

The learning-fixture replay cannot represent a current written training session
without misleadingly relabeling historical evidence. Keep that prototype
unchanged. Add a separate, explicitly actor-local journal and projection:

```text
Reviewed ARDEX-local manifest and events -> private SQLite journal
    -> bounded, atomic ardex.paperwork/2 export in ARDEX-owned storage
    -> main index.html situation dashboard, with strict native-paperwork validation
       and a session-bound local startup publication
       (explicit folder polling and historical file selection remain available)
```

The operator supplies written progress, prompts/responses and model-turn
advances. There is no autonomous reasoning or dispatch. `live` means current
written-record origin, never infrastructure effects or activated training
authority. Only public synthetic scenario material, with explicit known simulated
TLP/PAP values, is accepted. New session identities retain the owner's explicit
reference timezone; fixed examples remain examples.

Private message/proposal bodies are retained only in the journal and excluded
from display. A separate explicit CLI read can show local message content.
An operator response is not proof of agent authorship or independent assessment.

The main dashboard is the required entry point for every written campaign;
`paperwork.html` remains a compatible detail view. Prefer this shared native
reader over a second exporter, lossy fixture conversion or network listener.
Its graph links explicit replies/corrections and its timeline uses record
acceptance, preserving original source time and modeled turns separately.
No attack/infrastructure flow or specialist attribution is inferred from prose.
Initialization selects the new native session for fresh page loads. The same
publisher writes a sanitized, instance-specific script envelope alongside the
UI assets, charging its bytes to the existing native budget and completing
publication only after both outputs succeed. Generated `web/published/` assets
are excluded from Git and distribution packages; no private bodies or paths
enter them. The small selection manifest is operator-controlled UI configuration.
This closes the former gap where opening `index.html` showed no records until
someone manually imported a file or granted a folder handle.

The user's marking requirement makes TLP/PAP record attributes, not fixed UI
labels or session-identity fields. Display version 2 preserves each event's pair;
the session pair marks initialization only. Both readers offer exact, combined
filters without changing clocks, history, scope, publication accounting or prompt
delivery. Version 1 remains readable through explicit envelope inheritance.
A new publication can make legacy labels explicit but cannot silently relabel
retained events. Label summaries and filters are not recipient/use authorization;
actual restricted material and policy enforcement remain outside this prototype.

Open tabs pin the selected instance; a new CLI selection cannot silently retarget
one. Reload or **Show published session** explicitly selects the current binding.
Changing feed profiles or selecting another session clears the previous context,
with no expansion of browser permissions or CSP, browser storage, HTTP listener
or scenario execution.

## Boundaries and compatibility

External exercise supervisors remain the sole initiators of cross-actor
integration. They may supply authorized actor-local inputs and retrieve
approved actor-local projections. ARDEX has no access to supervisor private
state or offensive adversary tooling. Add supervisor-path denial alongside the
existing adversary guard, without claiming pathname checks provide host isolation.
There are no callbacks, shared supervisor mounts, tokens or sibling imports.

The native export deliberately preserves model clocks and source freshness.
It is not a legacy external projection and no lossy downgrade is provided.
External readers must be implemented separately by their owners; this work does
not inspect or modify external supervisor projects.

## Persistence, limits and failure behavior

Pin a shared, owner-only POSIX SQLite store outside every Git checkout. Each
campaign/session has immutable scope/output/limits. Budgets cover publication
attempts, bytes and an absolute deadline, survive restarts, and reserve a final
exhaustion checkpoint. Failed writes count. Records persist before publication,
and pending work remains visible rather than being rerun as an action.
Bound history and projection sizes; reject overflow without eviction.
Main-dashboard bindings are stored in format 2, with transactionally upgraded
format-1 rows retaining their original records and limits. A connection cannot
renew an expired session. Both projection files share the byte ceiling and final
checkpoint reserve; selection configuration does not create new scenario data.

Private-folder/file checks, SQLite and hashes are application safeguards, not
authenticated provenance, encrypted evidence custody, tamper-proof budgets,
separate actor identities or independent release controls. Deployment must pin
the store and enforce filesystem/process/network separation before actor startup.

## Acceptance and rollback

Use only inert fixtures. Exercise exact scope, prompt/response linkage, turn
ordering, duplicates/corrections, restart limits, failed writes/backlog, private
content omission, forbidden paths and browser stale/paused/invalid states.
Validate actual producer output in the offline, sandboxed browser; simulated
folder handles do not certify native browser picker permissions.
Startup coverage must open the page without a synthetic picker, injected source
or manual file import, and include updates, reload, closure and scope isolation.

Removing the feature does not delete or migrate retained operator-owned journals.
The previous learning-fixture commands and projection schema remain separate;
the main page selects between the two strict readers without merging scopes.
Full supervised exercise release still needs native external-reader integration, accepted training
materials, independent assessment and independently enforced isolation.
