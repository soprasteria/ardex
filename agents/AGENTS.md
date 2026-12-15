# Developing specialist roles

Follow [the root instructions](../AGENTS.md). This file adds guidance for changes
under `agents/`; it does not grant operational authority.

- Keep the nine role IDs and output types consistent with
  [the catalog](README.md) and [collaboration contracts](../collaboration/contracts/README.md).
- Apply [the local defense method](DEFENSE_METHOD.md). Retain only knowledge
  needed for a concrete defensive decision, effect, or mandatory control
  against automated and AI-assisted offensive tooling (ARTEX, PentAGI,
  PentestGPT, HexStrike AI, CAI, or equivalents). Do not add external training-
  repository dependencies, course imports, commercial processes, or mandatory
  calls to every role.
- Role READMEs are design contracts, not installed system prompts, executable
  agents, tool permissions, or authorization records.
- Apply the shared [mode contract](../docs/operating-modes.md) to every role.
  Do not duplicate role implementations by mode or let agent output select/
  escalate its mode. Learning has no execution; training has an owner-controlled
  adversary; operation does not.
- Define mission, inputs, work, outputs, handoffs, capability limits, and outcome
  measures for each role. Avoid duplicating shared policy in future prompts.
- Use the shared record envelope and private case workspace; do not create
  role-specific customer evidence folders in the repository.
- Role changes must preserve independent risk advice, authenticated human
  approvals, independent policy, and a separate constrained executor.
- Deception must remain isolated, approval-gated, and explicitly marked in
  evidence lineage. Apparent success in a decoy is not a real compromise or
  proof that an attacker believes it succeeded.
- Add deterministic synthetic handoff and negative tests when a runtime is
  implemented. Do not introduce a runtime or hosted provider just to populate
  these directories.
