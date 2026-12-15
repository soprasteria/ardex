# 0011: Python synthetic-only offline core

**Status:** implementation stack and bounded offline scope explicitly selected
by the user. This does not approve a lab, customer processing, live execution,
or completion of roadmap milestone 1.

## Problem and options

The repository needs executable engineering foundations before a training
runtime can be built. Changing a mode label cannot supply those foundations or
the independently approved training environment.

The user selected Python 3.11+, argparse, Pydantic 2, PyYAML, SQLite and pytest
over TypeScript/Node.js and Go alternatives. Use standard-library SQLite and
CLI facilities, a small setuptools package, and a development virtual environment.
No model provider, agent framework, network transport or cloud service is chosen.

## First implementation slice

Build a standalone, synthetic-only CLI with:

- Bounded YAML scenario input and typed validation; reject unsupported fields,
  versions, mission modes, non-synthetic scope and ambiguous configuration.
- A deliberately narrow contract-0.14 implementation for synthetic
  `evidence-manifest` and `finding` records, retaining original timestamps,
  provenance, handling bindings and explicit unknowns.
- Deterministic collector and investigation stubs over fabricated access events.
  They do not execute commands, interrogate systems, use models, identify an
  attacker or prove defensive effectiveness.
- A single-scope local SQLite record store with immutable revisions, atomic
  batch publication, duplicate detection and expected-prior revision checks.
- Schema validation and a scoped listing command, with sanitized failures.

```text
Explicit synthetic YAML -> bounded parser + typed fixture context
    -> deterministic evidence manifest + investigative finding
    -> validated, single-scope SQLite transaction -> synthetic CLI summary
```

Only a UTC-referenced learning fixture is supported initially. Offset-bearing
source timestamps retain their original text; unresolved times stay unresolved.
The fixture is not campaign registration or confirmation of a user's timezone.
Other record types, IANA-zone conversion, live mission modes, collaborative
storage and the remaining nine-role workflow are not implemented by this slice.

## Trust boundary and data placement

Use public synthetic fixtures only. Fixture identity and authorization references
are simulation inputs, not authenticated grants. Schema checks and SQLite are
not a policy service, encrypted evidence store or independently protected audit.
No confidential/customer input, credentials, Ansible Vault decryption, model
calls, networking, ARTEX acquisition, arbitrary shell or response executor.

The design requires [strict adversary separation](../adversarial-separation.md):
ARDEX never directly accesses offensive adversary tooling, including via helpers or aliases. Its future
environment-facing connectors are scoped strictly to authorized target environments. Add lexical-before-I/O
path rejection and synthetic denial checks, without claiming that application
checks replace independent OS/network isolation.

Require an explicit database location outside any checkout. Do not reuse an
unrecognized existing database, silently initialize a missing store during reads,
or merge a different scope into an existing store. No automatic shared-path
fallback. This is engineering persistence, not deployment of private mission
storage or a claim of production-grade filesystem isolation.

Training and operation remain unavailable. The approved lab, signed run release,
independent controls and subsequent implementation milestones are still required.
The user selecting this stack changes none of those gates.

## Acceptance, dependencies and rollback

Use pytest plus CLI smoke checks with synthetic fixtures and temporary stores.
Cover deterministic replay, durable readback, exact duplicates versus changed
content, revision conflicts, atomic rollback, wrong scope, forged producer
bindings, unsupported modes/records, malformed/oversized input, YAML aliases,
timestamp ambiguity and sanitized errors. No test may contact real systems.

Declare dependency ranges and record the versions actually used for validation;
installation is development setup, not permission for runtime network access.
Review dependency provenance/licenses before production packaging, pin an
operational lock/build manifest at that milestone, and keep real secrets out of
package indexes and build logs.

Rollback removes the prototype package through the normal reviewed change
process. Synthetic database files remain explicitly owned by the operator;
uninstalling or reverting code must not silently delete them. There is no
production migration or operational effect to roll back.
