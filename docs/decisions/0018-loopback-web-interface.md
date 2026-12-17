# 0018 - Loopback web interface for the read-only console (`ardex ui`)

Status: implemented. This decision replaces the
"no local web server" requirement of [decision 0008](0008-three-user-interface-profiles.md)
for the **read-only** dashboard (profile 2) only. Profile 3 (browser prompts) is
answered by [decision 0021](0021-browser-prompts-over-loopback.md). With
`--assistant-config`, it adds two session-bound POST routes for the read-only
assistant; without it, everything below is unchanged. Opening pages as
local files and the standalone report from
[decision 0017](0017-campaign-console-from-ardex-data.md) keep working.

## Problem

Operators could not reach the web interface:

- The console was only filled when a separate `ardex campaign --watch` publisher
  ran with explicit branch names. Without it, or before a campaign branch
  existed, the page showed nothing useful or fell back to another view.
- Earlier status pages advertised `http://127.0.0.1:8768/`, yet no generic
  console server listened on that port across campaigns.
- `file://` URLs printed under WSL (`file:///mnt/c/...`) cannot be opened by a
  Windows browser. Local-file script loading and folder pickers also behave
  differently from one browser and operating system to another.
- A checkout on a campaign branch that was older than the console had no
  console at all.

## Options considered

1. Keep `file://` pages and improve the instructions. This was rejected:
   operating-system and browser differences remain, and the page still depends
   on a second process.
2. Ship a desktop wrapper (Electron or Tauri). This was rejected because it
   brings in a new runtime and dependency ecosystem.
3. Use a loopback-only HTTP server from the Python standard library, with
   in-process campaign discovery (chosen). It runs the same way on Windows,
   macOS, Linux and WSL and adds no new dependency.

## Data flow

`ardex ui [--data-repo PATH] [--branch B ...] [--port 8768]`:

1. Binds `127.0.0.1:8768` by default. If that port is busy, it uses the next
   free port. If another ARDEX interface already answers on the port, it reuses
   it. Non-loopback addresses are refused.
2. Opens the default graphical browser (`--no-browser` turns this off). Under
   WSL it uses `wslview` or `explorer.exe`, and it never starts a terminal
   browser.
3. A background feed finds the data repository in this order: `--data-repo`,
   `$ARDEX_DATA_REPO`, `./ardex-data`, `../ardex-data`, then the sibling of the
   source checkout. Each cycle (default 2 s) it lists branches with
   `git for-each-ref`. Branches resolve locally first, then from `origin`;
   nothing is fetched.
4. By default it shows exactly the branch checked out in the data
   repository, read with `rev-parse --symbolic-full-name HEAD` on every cycle,
   so checkouts are followed. Data from other branches is never served or
   presented as current. A detached HEAD shows an explicit state.
   `--all-branches` discovers the campaign data trunks instead:
   `<campaign>-<increment>` (`cNNN-NN`) and `taNNN-campaignNNN-attackNNN-main`.
   Worker drafts, `registry-main` and other branches are never discovered.
   `--branch` gives an exact list.
5. A projection is rebuilt with the unchanged `build_campaign` only when the
   branch commit or policy commit changes. The same markings, ceilings,
   withholding, raw-evidence exclusion and operation-mode refusal apply.
6. The page polls `GET /api/campaigns` every 2 s. It fetches
   `GET /api/campaign?branch=` only when a digest changes, and validates both
   responses with the existing browser validators.

The page is always usable, and every state resolves without a reload or a
restart:

- **Starting**: the feed has not finished its first cycle.
- **Waiting for an ardex-data repository**: lists the searched paths and shows
  the command to use.
- **Waiting for campaign data**: the repository has no campaign branch yet.
- **Loading campaign**: a projection is being built.
- **Initialized - no campaign records yet**: the branch is scaffold only.
- **Error**: shows the error code and a hint, and keeps the last valid
  generation. With a kept generation, the status reads **REBUILD ERROR**, never
  **LIVE**.
- **DISCONNECTED**: the server stopped. The page reconnects by itself.

## Authorization and exposure

- The interface is read-only and serves `GET`/`HEAD` only. It has no command,
  prompt, upload, approval or write channel, and `authority_verified` is always
  `false`.
- It listens on loopback only. A `Host` allow-list (loopback names and the
  exact port) blocks DNS rebinding. `Sec-Fetch-Site` checks and
  `Cross-Origin-Resource-Policy: same-origin` stop other sites from reading data
  or published script envelopes. Pages may still be opened by top-level
  navigation.
- Every response carries a strict CSP (`connect-src 'self'`,
  `frame-ancestors 'none'`), `nosniff`, `no-store`, `no-referrer` and
  `X-Frame-Options: DENY`. Content types are set explicitly because a Windows
  registry can map `.js` to `text/plain`.
- Requests are not logged. Static files come from a fixed allow-list of page,
  style, script and image names in the packaged `web/` directory. There are no
  directory listings, symlinks or path traversal.
- Training projections are TLP:GREEN by policy: community
  sharing is allowed, but not public release. Any local user or process on the
  same host can reach a loopback port. Stop the interface with Ctrl+C when it
  is not needed. Authentication of local users is not implemented, so do not
  serve operation-mode data this way.
- Adversary-tool and supervisor path denial, strict adversary separation and the data-repository
  read-only guarantees are unchanged. The feed uses only `for-each-ref` and the
  read-only plumbing listed in decision 0017.

## Acceptance criteria

- `tests/test_ui.py` covers:
  - The checked-out branch only, followed across checkouts and a detached
    HEAD.
  - Readiness before any repository exists, and a repository created later.
  - Discovery that excludes worker, registry and other branches.
  - Rebuilds only on changed commits, and removal of deleted branches.
  - A scaffold-only repository followed by its first branch.
  - Reported errors that keep the last generation.
  - The `Host` check, cross-site checks, traversal, methods, headers and
    content types.
  - Loopback-only binding, busy-port fallback and reuse of a running interface.
  - Repository discovery and CLI validation.
- `tests/browser/check_ui.py` runs against the real served page:
  - Waiting state, then a repository and data arriving live without a reload.
  - A new commit raising the alert count.
  - The empty-branch state.
  - A Situation choice that polling does not override.
  - DISCONNECTED reported after the server stops.
  - REBUILD ERROR, not LIVE, while a refused commit leaves the last valid
    generation on screen.
  - A slow response for a previously selected branch never reaches the
    screen after a branch switch.
- The existing campaign, dashboard and paperwork checks still pass.
