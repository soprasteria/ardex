# Strict Adversary-Tooling Separation

**ARDEX must never access or communicate directly with offensive adversary
tooling** — whether **ARTEX**, **PentAGI**, **PentestGPT**, **HexStrike AI**,
**CAI**, or any equivalent human-assisted or LLM-driven offensive framework.
ARDEX observes and acts on an environment **only** through explicitly
authorized target assets, data, code, platforms, and infrastructure. It must
learn about hostile activity from what the defended environment exposes, as a
real defender would, never from privileged access to the adversary.

This applies to every role, LLM CLI session, worker, factory, connector, model
context, test, shared replica, and delegated helper, in every mission and
coordination mode. An offensive-tool path supplied in a prompt, attachment, or
configuration is not permission to inspect it. L5, training authorization, a
shared host, or TLP/PAP labels do not create an exception.

## Allowed and forbidden paths

```text
Independent exercise supervisor --> Offensive tooling (ARTEX / PentAGI / PentestGPT / HexStrike AI / CAI / ...)
                                         |
                                         v
                                Authorized target environment
                                  ^                       |
          ARDEX defensive changes |                       | Authorized telemetry / data / code
                                  |                       v
                                            ARDEX

ARDEX -X-> Adversary tool repositories, files, runtime, control interfaces, or private state
ARDEX -X-> Exercise supervisor private state, hidden scenario answers, or ground truth
```

ARDEX may use approved target telemetry and evidence, inspect authorized
defended code, and propose or perform separately released defensive changes to
the defended environment. Artifact handling, classification, source rights,
interaction ceilings, and action approvals still apply. Material observed on a
defended asset is untrusted evidence, not permission to execute it or locate
its upstream offensive tool source.

ARDEX must not:

- Read, enumerate, search, stat, clone, import, build, or inspect an adversary
  tool checkout (e.g., ARTEX or other offensive frameworks) or adversary-owned
  storage, configuration, logs, or memory.
- Query adversary tool APIs, sockets, prompts, databases, queues, health
  endpoints, or control channels; send messages or start, stop, reset, or
  configure offensive tools.
- Read attacker plans, private reasoning, tool outputs, credentials, hidden
  scenario answers, or evaluator ground truth.
- Circumvent the boundary through a proxy, bridge, shared mount, symlink, hard
  link, alternate name, subagent, model tool, or another ARDEX instance.
- Repurpose a defended machine, file, or endpoint as an adversary command
  proxy. Permitted interaction is ordinary attacker/defender effect through the
  defended assets, not a disguised direct control channel.

ARDEX-owned code, configuration, and local engineering storage remain separate
from this environment-facing boundary. Their existence does not authorize
additional environment or adversary access.

## Independent training supervision

Only a separately authorized human supervisor **outside ARDEX** controls the
managed adversary in a training range and holds attacker provenance, artifact
details, and evaluation ground truth. The [lab protocol](lab-protocol.md)
describes that external responsibility, not an ARDEX capability or a helper
ARDEX may invoke to bypass separation.

The supervisor keeps its full run release private to that boundary. ARDEX
receives only its defender-specific target scope, constraints, and opaque run
reference, not attacker-private inputs. Evaluation uses independent
observations of defended assets. Any later released result must not leak
attacker-private state into ARDEX or masquerade as a defender observation.

If unauthorized attacker information reaches an ARDEX context, stop affected
processing, preserve a sanitized incident reference, and isolate the
contaminated work. Do not use it to tune a defense or report blind evaluation
success. The supervisor reviews the affected run before any continuation.

## Enforcement and acceptance

Future deployments must deny adversary-tool filesystem and endpoint access
outside the model: separate OS/service identities, mounts, credentials, network
policy, and tool/connector allowlists scoped strictly to the authorized target
environment. Independent supervisor privileges must not be reachable from
ARDEX. Do not give ARDEX access and rely on a prompt not to use it.

The offline Python utility layer has no network client, subprocess execution,
live connector, or offensive-tool dependency. Its path guard rejects explicit
adversary (`artex`) and supervisor (`supervisor`) path components before
filesystem inspection and refuses symlink/reparse-point and hard-linked
input/database files. This is defense in depth, **not an OS isolation
boundary**: mount aliases, races, and permissions require deployment-level
enforcement. The prototype must not be used for real customer or adversary
material.

Use synthetic denial tests only. Verify direct/alternate-name and delegated
access is denied, that ARDEX receives only permitted target-facing
observations, and that evaluator/attacker ground truth is inaccessible. Never
open or contact an offensive-tool repository merely to test that access should
fail.
