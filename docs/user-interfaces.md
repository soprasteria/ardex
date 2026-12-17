# Three user-interface profiles

**Status: complete UI profiles remain requirements.** The
[offline engineering CLI](offline-core.md) is a small synthetic replay/validation
tool, not the complete prompting interface below. A
[synthetic-only, read-only dashboard](dashboard.md) implements the bounded
profile-2 slice selected in [decision 0012](decisions/0012-synthetic-browser-dashboard.md).
It has no embedded CLI or live/customer inputs. No browser launcher or native
bridge is implemented; native browser/OS compatibility still needs verification.

ARDEX must offer three interfaces to the same scoped backend:

| Profile | Human interaction | Browser role |
| --- | --- | --- |
| 1. Full CLI | Enter prompts and receive results in the terminal | None required |
| 2. Live dashboard + CLI | Continue entering prompts in the terminal | A simple page rereads an approved projection folder every configured X seconds |
| 3. Full interaction | Launch from the shell, then enter prompts in the browser | Submit prompts to the ARDEX CLI and display streamed results and situation views |

Every graphical profile and future page follows the
[Sopra Steria visual standard](visual-style.md), using shared local brand tokens.
Visual styling cannot hide safety states or change any authority boundary.

These are **UI profiles**, not the [learning/training/operation modes](operating-modes.md)
or [L1-L5 interaction ceilings](interaction-levels.md). Profile 3 does not mean
L5, administrator access or approval. All profiles preserve authenticated
campaign/mode/customer/case binding and the same policy, approval and audit gates.

UI selection is also independent of [coordination mode](collaboration-modes.md).
Show standalone/collaborative configuration separately from actual shared/
disconnected status, local continuity readiness, shared checkpoint age,
unpublished work and conflicts. A fresh browser poll does not establish fresh
shared state, peer termination or action authority.

All profiles must display [TLP/PAP](tlp-pap.md) separately, with current handling
status and additional restrictions. Enforce recipient/processing and use checks
before terminal/browser delivery, folder export or prompt/tool forwarding;
neither a local UI nor a label displayed after delivery satisfies these gates.

## 1. Full CLI

The terminal is a complete interface: prompts, responses, task progress,
evidence references, scoped situation summaries, warnings and stop/status
controls must not require a browser. Keep missing data and stale assessments
visible in text, not available only in a graphical view.

Selecting this profile must not start a browser, web server or dashboard writer
unless the operator separately requests an authorized export. An operating-system
shell starts ARDEX; that does not give agents unrestricted shell access.

## 2. Live dashboard + CLI

Keep this a plain HTML/CSS/JavaScript page, with no required frontend framework,
database or WebSocket service. `ardex ui` serves it from a loopback-only,
read-only standard-library server
([decision 0018](decisions/0018-loopback-web-interface.md)); opening the files
directly remains a fallback. The CLI remains the only prompt
input surface; the page cannot submit prompts, approvals or execution requests.
Use the [situation screen specification](live-situation-tracking.md) for content,
with tables and explicit unknowns alongside richer graph rendering. The
[synthetic dashboard](dashboard.md#graph-workspace-and-shared-timeline) now has
Relationship Graph, Attack Flow and Infrastructure Flow tabs with a common
timeline, agent-output rail and inspector. These bounded views do not complete
the operational screen specification.

```text
Authorized case records -> scoped projection writer -> private display folder
                                                              |
                                                read every X seconds
                                                              v
                                                   read-only browser page

Human prompts -> terminal / ARDEX CLI -> normal scoped backend
```

### Folder and update contract

- The trusted writer exports only the viewer's permitted projection into a
  dedicated, approved folder outside Git. Do not select an entire case workspace,
  evidence store, credential directory or mixed-customer folder. Browser folder
  permission is not customer authorization.
- Prefer one complete, versioned JSON snapshot per refresh. Define the exact
  filename/schema in the implementation decision. Publish by a verified atomic
  replacement or equivalent complete-generation protocol; never render a
  partially written generation. The page reads only declared projection files,
  not arbitrary folder contents or recursive discovery.
- Bind each snapshot to its audience, authenticated producer/context,
  authorization and time-policy revisions, consistency watermark, source
  revisions, as-of/evidence-through times and validity/freshness limits. Validate
  schema, context, publisher provenance and bounded size before rendering.
  A directory name, file timestamp or self-declared customer ID is not proof.
- X is a configurable positive interval within the approved reporting policy.
  Reject invalid settings explicitly. Keep at most one read/render cycle active;
  do not accumulate overlapping polls. Browser timers are best-effort and can
  be throttled or suspended, not a guaranteed reporting clock.
- Show the configured interval, last successful read, snapshot age, source
  health and current/paused/stale/unavailable state separately. Poll success
  does not renew evidence validity. Check deadlines on resume before presenting
  a view as current; missing inputs and expired confidence remain unknown.
- A new complete snapshot replaces the previous validated generation. A file
  reader does not need a resumable event stream; never infer that no activity
  occurred between polls or claim observation of omitted intermediate history.
  Render imported strings as inert text, never HTML, scripts or commands.
- Missing, malformed, wrong-context or unreadable files produce a visible
  blocker, not demo data, empty success tiles or a falsely live previous view.
  Previously permitted data may remain only as explicitly historical while its
  access remains valid; authorization expiry/revocation clears that context.

The folder is a [private export/cache boundary](../collaboration/storage.md),
not a new source of truth. Approved local storage, encryption, OS permissions,
audience, retention and bounded authorization validity are prerequisites for
customer projections. A disconnected page cannot discover immediate central
revocation or erase copies already delivered. If the required revocation policy
cannot be met, this delivery profile is unavailable for that scope.

### Browser capability and fallback

A normal page cannot silently read a folder by its path. The candidate is a
user-initiated **read-only directory picker** and repeated reads through the
granted handle. Feature-detect the API, verify the actual permission and allow
explicit reselection after loss of access; never request folder write access.

`showDirectoryPicker()` has limited browser availability and requires a secure,
eligible context and user activation. A `file://` page being potentially
trustworthy does not alone establish picker support: origin restrictions and
browser/enterprise policy still apply. Verify local-file launch on each supported
browser/OS combination before advertising it.

Prefer direct local-page opening where verified. An approved static HTTPS origin
could deliver the UI assets without a local server, but is a separate deployment
decision, not permission to upload folder contents or introduce a hosted service.
If automatic folder reads are unsupported or denied, explicitly report profile 2
as unavailable. Continue in the CLI or offer a user-selected historical snapshot;
manual file selection must not be presented as automatic live polling.

## 3. Full interaction through the browser

The shell starts ARDEX, which launches an approved browser instance and binds it
to the CLI session. **The human types prompts in the browser; the ARDEX CLI
processes them and returns streamed results.** The original terminal remains
available for startup diagnostics, status and stop control.

```text
Shell -> ARDEX CLI / presentation bridge -> browser launch
Browser prompt -> session-bound native IPC -> ARDEX CLI -> scoped backend
Browser output <- responses / task events / permitted views <- ARDEX CLI
```

[Decision 0021](decisions/0021-browser-prompts-over-loopback.md) replaces the
native IPC requirement below with a narrow, session-bound prompt endpoint on the
`ardex ui` loopback server. Its first slice is implemented: the Console page
([decision 0023](decisions/0023-three-pages-and-global-settings.md)), whose ARDEX
agent loop only reads the chosen paperwork or training campaign. The rest of
this section remains the general requirement.

Use a reviewed native IPC mechanism without a local TCP/HTTP/WebSocket listener.
Candidates are an isolated Chromium process controlled through an OS debugging
pipe, or an explicitly installed browser extension with Native Messaging.
Neither is selected or implemented here. Native Messaging is not available to
an ordinary page by itself; a debugging pipe also needs a native launcher/bridge.
Launching a browser from a shell does not automatically connect its page to stdin.

The bridge must accept a narrow, versioned prompt/session protocol, not requests
for arbitrary shell/script execution or generic tool invocations. Never
interpolate prompt text into host commands.
Bind the expected UI, process/channel, operator and context before accepting
input; unrelated tabs, origins and stale sessions cannot attach. Do not expose
a remote-debugging port or attach to the operator's everyday browser profile.
Keep prompt IDs, acknowledgments and completion/error states so reconnection
does not silently resubmit work. Deduplicate accepted IDs in trusted session
state; uncertain acknowledgment requires a status lookup, not a new submission.
Bound message/output sizes and queues.

Only authorized output reaches the page. Keep secrets out of prompts, browser
URLs, transcripts and model context; render results as untrusted inert data.
Typing an approval in a prompt is not an authenticated human decision. Actual
response still follows the independent services in [architecture](architecture.md);
the situation panels remain read-only projections.

On browser loss, show disconnected status and block further browser input.
The CLI retains task ownership/status; reconcile uncertain in-flight work rather
than retrying it. Browser closure is not proof of cancellation, rollback or
attacker termination. A stop request uses the existing authenticated stop path.

## Packaging and acceptance gates

Target Windows, Linux and macOS with the fewest additional requirements: reuse
the existing shell and an approved installed browser, and bundle any necessary
native bridge with ARDEX where feasible. No separately installed web-server
runtime or frontend dependency toolchain should be required by operators.
Do not silently install extensions, change browser policy, open listeners or
choose a hosted model. Unsupported environments retain the full CLI.

Keep UI assets separate from writable projection data. No remotely loaded assets,
analytics, external error reporting or unapproved browser persistence. The
user-requested official logo is bundled locally with its source/rights notice
under the [visual standard](visual-style.md), not fetched by the page. Selection
of a UI profile cannot change mission mode, target scope, credentials or ceiling.

Before claiming a profile works, verify these cases with synthetic data:

| Case | Required result |
| --- | --- |
| CLI-only on each target OS | Complete text interaction without browser or listener dependencies |
| Supported folder picker and repeated external updates | Read-only grant; new complete snapshots displayed at the configured best-effort cadence |
| Unsupported browser, opaque origin, denied/revoked permission | Explicit unavailable state and CLI/manual-history fallback; no security bypass |
| Partial writes, invalid schema, oversized input, wrong tenant | Reject affected generation; no partial rendering or cross-scope disclosure |
| Background tab, suspended device, stopped writer, expired source | Recheck on resume; no stale state labeled current or protected |
| Interactive prompt and streamed reply | The bound CLI accepts each prompt ID at most once; progress and failures remain visible |
| Injection, unrelated tab, replayed session, connection loss | No shell dispatch, unauthorized attachment, duplicate work or invented cancellation |
| Loopback read-only deployment | Profile 2 listens on loopback only (decision 0018), with no command/write channel, unexpected network egress or undeclared operator prerequisite; profiles 1 and 3 add no listener |

These are full-profile acceptance gates, not a claim that the synthetic slice
satisfies them. See the [dashboard checks and limitations](dashboard.md), the
[proposed decision](decisions/0008-three-user-interface-profiles.md) and
[roadmap](roadmap.md) for implementation and authorization prerequisites.

## Browser references

- [Directory picker and its availability/permission requirements](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker)
- [File System Access origin and activation rules](https://wicg.github.io/file-system-access/#local-file-system-permissions)
- [Secure contexts and potentially trustworthy local URLs](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts)
- [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging)
- [Chromium launcher pipe option](https://pptr.dev/api/puppeteer.launchoptions)

These references describe candidate platform capabilities, not ARDEX dependencies,
cross-platform verification or authorization to relax host/browser restrictions.
