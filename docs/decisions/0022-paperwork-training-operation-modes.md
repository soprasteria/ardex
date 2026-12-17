# 0022 - Mission modes: paperwork, training and operation

Status: **decided**. This decision updates
[the operating modes](../operating-modes.md) and supersedes the `learning` mode
definition.

## Decision

ARDEX has three mission modes:

| Mode | What ARDEX may do | Human approval |
| --- | --- | --- |
| **paperwork** | No action on any system. ARDEX may only create or change data and repository files: campaign data in `ardex-data` under [the data-repository contract](../data-repository.md), and documentation. | Not needed for data and file changes. Nothing else is allowed. |
| **training** | Full interaction with the lab environment built for it: the assigned target assets of the released exercise. | Not needed per action inside the released lab scope. |
| **operation** | Defend real production systems that ARDEX has access to. Every action can affect production. | **Every action needs explicit human approval** before it runs. |

## What stays the same

- **The stored value for paperwork is still `learning`.** It is used by the
  `ardex-data` metadata schema (`scope.mode`), existing records, fixtures and
  code. Renaming it is a migration of the data repository, which belongs to its
  owner. Until then, `learning` in data, code and older documents means
  paperwork mode.
- **The paperwork workflow** ([decision 0013](0013-operator-fed-paperwork.md))
  is how paperwork mode is practised today.
- **Training is still bounded outside the models.** "Full interaction" never
  removes these:
  - the released scope, target allow-list, interaction ceiling, resource
    limits and the supervisor's out-of-band stop;
  - [strict ARTEX separation](../adversarial-separation.md);
  - the ban on reaching production, customer or third-party systems.

  An action outside the released lab scope is refused; nobody approves it on
  the spot.
- **Operation approvals come from authenticated humans.** An approval belongs
  to one exact action, target and policy revision. A prompt, a model output or
  a UI label is never an approval.
- **Mode binding is unchanged:** one authenticated mode per case, no in-place
  escalation, and separate identities and credentials per mode.

## Consequences

- **Training gets faster:** ARDEX can act in its lab without waiting for a
  human on each action. Lab results still don't prove production effect.
- **Operation stays the strict mode:** nothing touches production without an
  approval. The approval service and constrained executor that enforce this do
  not exist yet, so ARDEX takes no operation action today.
- **The assistant** ([decision 0021](0021-browser-prompts-over-loopback.md))
  follows these modes. Its first slice only reads, in paperwork and training
  campaigns.
