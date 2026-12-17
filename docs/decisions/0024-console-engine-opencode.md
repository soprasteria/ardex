# 0024 - Console engine: the local OpenCode service

Status: implemented. The Console uses the locally installed OpenCode, with
the model, effort level and session chosen in the web interface. It is the Console's default
engine when the `opencode` command is installed. `--assistant-config`
(decision 0021) still selects ARDEX's own read-only assistant instead.

## Problem

The Console page was unusable in practice. Without `--assistant-config` it
showed **UNAVAILABLE**, an empty Model list and a disabled Send button, and
there was no configuration or vault on the operator's computer. The operator
already runs OpenCode with many configured models, effort levels and saved
sessions, and wants ARDEX to work through it.

## Options considered

1. Keep the decision 0021 assistant only, and ask the operator to create an
   assistant configuration and vault. Rejected: it duplicates models and keys
   OpenCode already manages, and offers no session continuity.
2. **Drive the local OpenCode service from `ardex ui` (chosen).**
3. Embed the OpenCode web app in the Console. Rejected: it would expose every
   project's sessions, including adversary-tool (ARTEX) and supervisor work, and bypass ARDEX's mode
   rules.

## Design

- **Connection.**
  - `opencode service status` gives the service URL, which must be HTTP on a
    loopback address.
  - `opencode api post /api/pair` creates a pairing code, which `ardex ui`
    redeems at `/auth/connect/<code>` for a session token. The token stays in
    memory and is used as the Basic-auth password.
  - ARDEX never reads OpenCode's credential file and never puts a prompt on a
    command line. A rejected token is re-paired once.
- **Scope.** The Console lists and uses only sessions whose directory is inside
  an ARDEX checkout (the source repository and its worktrees) or the data
  repository.
  - Sessions anywhere else (adversary-tool or supervisor folders, the shared parent folder, other
    projects) are never listed or opened, and are refused by id.
  - Subagent child sessions are not listed.
  - New sessions start in the ARDEX source checkout, so OpenCode follows
    `AGENTS.md`.
- **Choices on the page.** Campaign, session (or **New session**, created on
  the first send), model (every enabled, non-deprecated chat model, grouped by
  provider, or the OpenCode default) and effort (the model's variants, or the
  model default). The choices are kept in the page address.
- **Mode rules (decision 0022).** Before every prompt, `ardex ui` replaces the
  session's permission rules with the running mode's ruleset. The last
  matching OpenCode rule wins, and the separation rules come last.

  | Mode | Rules |
  | --- | --- |
  | Paperwork | Shell commands and web fetches ask; everything else follows the OpenCode configuration. |
  | Training | Full interaction (the OpenCode configuration applies). |
  | Operation | Refused. |
  | Every mode | Deny `read`, `edit` and `external_directory` on `*/artex`, `*/supervisor` paths (any case); deny `shell`, `glob` and `grep` mentioning them; deny the blocking `question` tool. |

  - Pending approvals appear on the page with **Allow once** and **Reject**.
    "Always" is not offered, so no durable broad grant is created from the
    browser.
  - The rules are applied as soon as an existing session receives a Console
    prompt. The page says so before you send.
- **Campaign checks**, enforced by the server and mirrored by the page:
  - Training needs a training campaign.
  - Campaigns recorded as operation or unknown are refused.
  - Campaigns whose displayed data is above TLP:GREEN are refused, because
    OpenCode reads repository files directly and may send them to external
    providers.
  - Each prompt carries a short context preamble: mode, campaign, commit,
    ceilings and the adversary-tool and supervisor boundary. It is shown collapsed under the
    prompt.
- **Display.** Replies, reasoning and tool calls are rendered as inert text.
  Each tool line shows its name, status and command, path or pattern. Errors
  and failed runs are explicit. **Stop** interrupts a running session.

## Data flow and authorization

`Browser tab → ardex ui (loopback, same-origin, per-launch session token) →
OpenCode service (loopback, paired token) → model provider`.

- The Console routes are the decision 0021 prompt routes plus `/api/console/*`.
  - Every route except the `/api/console` engine summary needs the tab's
    session token, which travels only in the address fragment that `ardex ui`
    opens and prints.
  - POST routes also need the exact Host and Origin, same-origin fetch
    metadata, JSON and at most 16 KiB.
- With OpenCode the Console **can act**: in training, with your user's rights
  and the OpenCode configuration's permissions. That is the "no tool
  limitation" the owner asked for in phase 7, bounded by the mode rules
  above, the separation rules and Allow once/Reject approvals.
- A prompt, a reply or an Allow once click is the operator's decision in that
  tab, not an approval record. Operation stays unavailable until
  authenticated per-action approval and production data handling exist.

## Acceptance criteria

- `tests/test_opencode_console.py` covers:
  - rulesets per mode, with separation last
  - session scope, including adversary-tool and supervisor folders, the parent folder and children
  - model and message normalization
  - campaign, mode and marking refusals
  - prompt order: rules, then model, then prompt with the context preamble
  - new-session location and metadata
  - approval validation (no "always")
  - pairing through the CLI, with no token on command lines and loopback only
  - HTTP token, Origin and route checks
- `tests/browser/check_ui.py` drives the page against a fake engine: sessions,
  models and efforts listed; approval answered; new session created and
  prompted; replies inert.
- Verified once against the real OpenCode 2.4.5 service with
  `github-copilot/claude-haiku-5.5` at low effort:
  - A paperwork session answered from the mission report.
  - A `git log` shell call waited for approval and ran after Allow once.
