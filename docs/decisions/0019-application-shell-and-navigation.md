# 0019 - One application shell and navigation for every page

Status: implemented. Its page list is superseded by
[decision 0023](0023-three-pages-and-global-settings.md): three pages (Campaign
view, Mission data, Console) and global TLP, PAP and running-mode selectors. It changes page structure only. It adds no endpoint, listener,
dependency, build step, write channel or browser storage, and it changes no
data, marking, authority or mode rule.

## Problem

The four graphical views grew separately:

- The campaign console has its own header with a branch picker, live status,
  clock and links.
- The situation view, the mission page and the paperwork page each have a
  different header or sidebar with different links.
- Pages did not all link to each other (fixed in phase 0).
- The console tab bar wraps onto two rows below 1440 px.
- There was no quick way to reach a section, no list of keyboard shortcuts,
  and the selected record was not kept in the address.

The live-situation specification requires the header to show the campaign
context, including reference timezone and coordination status. When they are
unknown, they must be shown as unknown, not left out.

## Options considered

1. **Left navigation rail on every page, holding the page and section
   links.** Familiar admin-console pattern. Rejected: it takes 200 px (64 px
   collapsed) from every page. The relationship graph and timeline need the
   width, and the brand standard asks dense pages to use the full width.
2. **A thin application bar at the top of every page (chosen).** It holds the
   product mark, the four page links, a navigation palette, a shortcuts sheet
   and the UTC clock. Each page keeps its own section tabs below it. It costs
   one 56 px row that scrolls away, while the data marking banner and the
   console tab bar stay sticky.
3. **Leave each page's header as it is and only align the links.** Rejected:
   it does not give one recognisable shell, a palette or a shortcut sheet.

## Design

- Shared, dependency-free `shell.css` and `shell.js` load after `brand.css` on
  every page. They follow the [visual standard](../visual-style.md): Sopra
  Steria tokens only, 44 px targets, visible focus, forced-colours support and
  reduced motion.
- **Application bar.**
  - Contents: the ARDEX hexagon mark and name; links to the campaign console,
    the situation view, the paperwork session and the mission data, with
    `aria-current` on the current page; **Go to… (Ctrl+K)**; **Shortcuts (?)**;
    and the UTC clock.
  - The standalone report shows only the mark, "Standalone report" and the
    clock, because it has no other pages.
- **Navigation palette.**
  - It opens with Ctrl+K or ⌘K. It lists the pages, the current page's
    sections and the campaign console tabs, and filters them as the operator
    types.
  - Arrow keys, Enter and Escape work, following the ARIA combobox and listbox
    pattern.
  - It only navigates. It never runs a command, prompt, approval or request.
- **Shortcut sheet.** It opens with `?` or its button and lists the global
  and per-page shortcuts. Pages register their own entries.
- **Addressable console state.**
  - `?tab=`, `?item=` (the inspected record) and `?q=` (search) are kept in
    the address with `history.replaceState`, so a view can be shared or
    reopened. `?campaign=` and `?layout=` already existed.
  - These parameters select display state only. An `item` that is not in the
    projection, or that the filters hide, opens nothing and is reported as not
    found.
  - The standalone report never writes to the address.
- **Context strip.** It adds **Reference timezone**, **Time policy** and
  **Coordination**. The current projection records none of them, so they read
  "not recorded" (times shown in UTC) and "standalone · shared status not
  implemented". They are never guessed from the host.

## Data flow and authorization

Unchanged. The shell reads nothing except the page's own address and the
navigation targets packaged with the pages. It sends nothing. Address
parameters cannot widen markings, filters, branches or authority; the
existing validators still accept or reject every projection. Loopback-only
serving, the CSP, the GET/HEAD-only server and `authority_verified: false`
are unchanged.

## Acceptance criteria

- Every page, and the report, shows the application bar with the official
  logo and footer kept. The current page is marked, and there is no
  horizontal overflow at 320, 390, 768 and 1440 px.
- The palette opens from the keyboard and the button, filters, moves to a
  console tab or another page, closes with Escape and returns focus. It holds
  only navigation entries.
- The shortcut sheet opens with `?` (not while typing) and lists the current
  page's shortcuts.
- `?tab=graph&item=<id>` reopens that tab and inspects that record. Changing
  the tab or the selection updates the address. An unknown `item` is reported,
  not invented.
- The context strip shows reference timezone, time policy and coordination
  as explicit unknowns.
- Every existing browser, Node and Python check still passes.
