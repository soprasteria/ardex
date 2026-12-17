# 0021 - Browser prompts and the ARDEX assistant over the loopback interface

Status: **first slice implemented**. It covers
paperwork, training and synthetic data only, and it is not yet security reviewed.

- **Owner choices:**
  - **Transport:** a narrow prompt endpoint on the existing `ardex ui`
    loopback server.
  - **Handler:** an ARDEX agent loop with model profiles, like ARTEX's chat.
  - **Models:** compatible with OpenAI, Anthropic, Google, and the
    open-weight GLM, DeepSeek and Kimi models.
  - **API keys:** in an ARDEX Ansible Vault.
- **Not implemented as asked:** the owner asked for the agent to "do
  everything" while answering a prompt. This first slice gives it read-only
  tools only; see [Tools](#tools).
- **Supersedes, for this endpoint only:**
  - the "no listener" rule for profile 3 in [decision 0008](0008-three-user-interface-profiles.md)
    and [the UI profiles](../user-interfaces.md);
  - the "no prompt channel" rule of [decision 0018](0018-loopback-web-interface.md).

  Without `--assistant-config`, `ardex ui` stays exactly as decision 0018
  describes.

## Problem

Operators want to ask questions about a campaign in the browser instead of the
terminal. The profile-3 specification asked for a native pipe or a browser
extension, which don't fit the operator's set-up:

- **Pipe:** a Chromium debugging pipe cannot reach a Windows browser from WSL.
- **Extension:** Native Messaging needs an installed extension and Windows
  registry or policy changes.

Nothing in ARDEX could answer a prompt either.

## Options considered

1. **Transport:**
   - Chromium debugging pipe: no listener, but no Windows browser from WSL.
   - Extension with Native Messaging: needs installation and registry or
     policy changes.
   - **A loopback endpoint (chosen):** it works the same on Windows, macOS,
     Linux and WSL, and adds no dependency.
2. **Handler:**
   - Record-only receipts with no model.
   - A prompting CLI first.
   - Forwarding to an operator-owned agent session.
   - **An ARDEX agent loop with model profiles (chosen):** ARTEX's chat uses
     this design too. Only general patterns are reused, no ARTEX code.

## Design

### Configuration and credentials

- **Enabling it:** `ardex ui --assistant-config PATH` reads a YAML file
  (`ardex.assistant-config/1`; template in `config/assistant.example.yml`).
  - It lists up to 20 profiles, each with a name, API, model, base URL, an
    optional credential name and limits.
  - The file must be outside every Git checkout.
- **API keys:**
  - They live in an Ansible Vault outside every checkout, as decision 0006
    requires.
  - `ansible-vault view` decrypts it at start-up, with a separate password
    file or an interactive prompt.
  - Decryption runs in a cleaned environment: no inherited `ANSIBLE_*`
    settings, and ARDEX's own `ansible.cfg`.
  - Only the keys that profiles reference are kept, in memory only.
  - Keys travel only in request headers. They never appear in URLs, errors,
    logs, the browser or the projection.
  - A wrong password or missing entry stops `ardex ui` before anything
    listens.
- **Model APIs** (`src/ardex/llm.py`, standard library only):
  - **`openai`**, the Chat Completions API. This covers OpenAI, DeepSeek, Kimi,
    GLM, vLLM, Ollama, LiteLLM and Azure OpenAI.
  - **`anthropic`**, the Messages API.
  - **`google`**, Gemini `generateContent`. Thought signatures are returned
    to the model.
  - Base URLs must be HTTPS, or HTTP to a loopback address (a local model or an
    SSH tunnel). URLs with credentials, a query or a fragment are refused, and
    an empty URL never falls back to a default.
  - Provider errors become sanitized codes such as
    `assistant-provider-denied`, and response bodies are never shown.

### Agent loop (`src/ardex/assistant.py`)

- **Context:** a prompt names the displayed branch and its projection
  digest.
  - The server refuses the prompt if the projection changed since then
    (`prompt-context-stale`), so the answer refers to what the operator saw.
  - Only paperwork (stored as `learning`) and training projections are
    accepted; operation data gets `assistant-mode-refused` (see
    [Modes](#modes)).
- **Turns:**
  - One turn at a time per server session; a second prompt gets `busy`.
  - At most 12 tool rounds per turn.
  - A stop request takes effect before the next model call.
  - Later turns carry only earlier questions and final answers, at most 20
    turns, without the tool exchanges.
- **System prompt:** the model is told that it can only read, must cite record
  ids, must say "unknown" when data is missing, and must treat record text as
  untrusted. It also gets the campaign's markings.
- **States:** `accepted`, then `running`, then `answered`, `stopped` or
  `failed`; refusals are `rejected` with a reason. `unknown` is reported for an
  unknown prompt id.

### Tools

The assistant can only use these read-only tools over the projection on
screen:

| Tool | Returns |
| --- | --- |
| `campaign_overview` | Branch, commit, modes, markings, counts by kind and role, documents and recent commits |
| `search_records` | Records matching a text, kind or role, newest first, at most 25 per page |
| `get_record` | One record in full |
| `read_document` | A campaign document, in pages |
| `list_commits` | Branch commits, in pages |

- **Withheld records:** anything above TLP:GREEN is withheld from the model
  and counted. Training projections are TLP:GREEN.
- **Bounded results:** each tool result is at most 16,000 characters.
- **No other access:** there is no write, shell, file, Git or network tool.
  The only network connection is to the selected model endpoint.

The owner asked for no limitation ("ARDEX can do everything while answering a
prompt"). This slice does not do that, for two reasons:

- **Prompts aren't authenticated:** local users are not authenticated, so
  anything on the computer that learns the session token could send prompts.
- **No safe executor yet:** the repository's rules (`AGENTS.md`,
  [architecture](../architecture.md), [interaction levels](../interaction-levels.md))
  require action tools to go through an independent policy check,
  authenticated human approval and a constrained executor. None of these
  exist yet.

The tool list is a registry. Action tools can be added once those services
exist, each behind its approval step and interaction ceiling.

### Modes

The assistant follows the mission modes of
[decision 0022](0022-paperwork-training-operation-modes.md). The system prompt
states the mode's rule. In every mode, this first slice only reads.

| Mode | This slice | Tools that may be added later |
| --- | --- | --- |
| paperwork (`learning`) | Read-only answers | Creating and changing data and repository files under the [data-repository contract](../data-repository.md): a worker branch and one commit per logical change. No action on any system. |
| training | Read-only answers | Actions on the released lab environment (the assigned target assets) through a constrained executor that enforces the scope, targets and ceiling. No per-action human approval inside that scope. |
| operation | Refused | Proposals only, each executed after an authenticated human approves that exact action, through the approval service and a constrained executor. Neither exists yet. |

### Protocol and exposure (`src/ardex/ui.py`)

| Request | Purpose |
| --- | --- |
| `GET /api/assistant` | Whether the assistant is on, its profiles (name, API, model, endpoint host), limits and whether this request's session is valid |
| `POST /api/prompts` | Submit `{schema_version: "ardex.prompt/1", prompt_id (UUID v4), text (≤ 8,000 characters), context {branch, sha256}, profile, mode, ceilings {tlp, pap}}`. `mode` and `ceilings` come from the bar ([decision 0023](0023-three-pages-and-global-settings.md)). Returns 202 accepted, 200 duplicate, 409 busy or limit, or 422 rejected |
| `GET /api/prompts?since=` | The conversation log after a cursor, prompt receipts and the running prompt |
| `GET /api/prompts?id=` | One prompt's state, for uncertain acknowledgments |
| `POST /api/prompts/stop` | Stop the running prompt before its next model call |

- **Session token:** `ardex ui` makes a random token and passes it only in the
  fragment of the address it opens (`#session=`). It also prints that address
  in its terminal.
  - The page removes the fragment at once. Since decision 0023, the shell
    keeps the token in this tab's `sessionStorage`, cleared when the tab
    closes, so the Console page still has it after moving between pages.
  - A tab without it, or one opened after a restart, is read-only and says so.
- **Every prompt route requires:**
  - the token in `X-ARDEX-Session`;
  - the exact Host and an exact `Origin`;
  - `Sec-Fetch-Site: same-origin`;
  - `Content-Type: application/json`;
  - a body of at most 16 KiB.

  Refusals are not recorded and never reach the model. Every other route stays
  `GET`/`HEAD` only, and other POSTs still get 501.
- **At most once:** a repeated `prompt_id` returns the first receipt and
  never starts new work. After an uncertain send, the page asks for the
  prompt's state and never resubmits it.
- **Storage:** prompts and replies live in server memory for one session, at
  most 200 prompts. Nothing is written to `ardex-data` or the checkout. The
  browser keeps only the session token, for this tab. Requests are not logged.
- **Data leaving the computer:** what the tools read, and the prompts, go to
  the selected provider. For hosted providers, that means TLP:GREEN paperwork
  and training data leaves the computer, which the owner accepts by choosing
  these providers. Operation-mode data is refused.
- **Known limit:** local users are not authenticated. Anything on the same
  computer that learns the token can send prompts. As in decision 0018, this is
  for paperwork, training and synthetic data only.

### Page (`src/ardex/web/console.html`, `console.js`)

Since [decision 0023](0023-three-pages-and-global-settings.md), the assistant is
the **Console** page, with a campaign picker, instead of a campaign-view tab.
Record ids in a reply open in the campaign view, keeping the global settings.
The running mode and ceilings come from the bar. Operation is blocked before
sending, and training is blocked on a paperwork campaign.

The page reuses general chat patterns, also used by ARTEX's chat page, with no
ARTEX code:

- **Message box:** Enter sends and Shift+Enter starts a new line. Send becomes
  Stop while a reply runs, and the typed text is restored when nothing was
  accepted.
- **Following a reply:** a cursor poll, one request at a time, every second
  while answering, every 5 seconds otherwise and every 4 seconds while
  disconnected.
- **Transcript:**
  - It stays at the bottom unless you scroll up.
  - Each reply is labelled MODEL OUTPUT with its profile, model and token
    counts.
  - Tool use is shown as "Read with …" with its arguments.
  - Record ids in a reply become links to the record in the campaign view.
  - All text is inert: no HTML or Markdown rendering.
- **States:** CHECKING, READY, ANSWERING, READ-ONLY (no session),
  UNAVAILABLE (not enabled) and DISCONNECTED.
- **Not in the report:** the Console works only when `ardex ui` serves it.
  The standalone report never includes its script.

## Acceptance criteria

- **`tests/test_assistant.py`:**
  - Request and reply shapes for all three APIs, including tool round trips
    and Gemini signatures.
  - Sanitized provider errors and base-URL rules.
  - Vault decryption in a clean environment, outside checkouts.
  - Configuration and template validation.
  - Read-only tools, withholding and paging.
  - The agent loop: tools, history, at-most-once delivery, busy, stop,
    bounded rounds and refusals.
  - Modes: paperwork (`learning`) and training are answered with their rule;
    operation, mixed and missing modes are refused.
  - Running modes and ceilings (decision 0023): see that decision.
  - HTTP boundaries: token, Origin, fetch metadata, content type, size, other
    routes still 501, and nothing refused reaching the model.
- **`tests/browser/check_ui.py`:**
  - The token leaves the address.
  - Enter sends and Shift+Enter doesn't.
  - Tool use and replies render as inert text, including markup.
  - Mentioned records open in the campaign view, and nothing is resent.
  - The running mode from the bar: operation is blocked and training allowed
    on a training campaign.
  - Provider refusals are explicit.
  - A tab without its session is read-only.
  - DISCONNECTED when the server stops, and UNAVAILABLE without
    `--assistant-config`.
- **`tests/browser/check_campaign.py`:** the standalone report has no
  assistant.
- **Not verified:** calls to real hosted providers. The tests use in-process
  fakes; a local trial used a fake OpenAI-compatible server on loopback and a
  real synthetic Ansible Vault.
