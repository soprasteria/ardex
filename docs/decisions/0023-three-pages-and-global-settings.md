# 0023 - Three pages and global TLP, PAP and running-mode selectors

Status: **implemented**. Supersedes the page
list of [decision 0019](0019-application-shell-and-navigation.md); the rest of
0019 (palette, shortcuts, address state) is unchanged.

## Problem

The application bar listed five pages: Campaign console, Situation,
Paperwork, Mission data and Operations. The owner found this confusing:

- **Situation:** its content is already covered by the campaign console.
- **Paperwork:** paperwork is a running mode of ARDEX
  ([decision 0022](0022-paperwork-training-operation-modes.md)), not a page.
- **Operations:** it read as the operation mode, while it only showed server
  status.

Markings were also filtered per page, with different controls on each page.

## Decision

- **Three pages in the bar:**
  - **Campaign view** (renamed from Campaign console; element ids keep their
    `cc-` prefix).
  - **Mission data**.
  - **Console:** a new page, the chat with the ARDEX assistant
    ([decision 0021](0021-browser-prompts-over-loopback.md)). It replaces the
    former Assistant tab of the campaign view.
- **Three global selectors in the bar, on every page:**
  - **TLP** and **PAP** ceilings:
    - The Campaign view and Mission data hide records above them. The Campaign
      view also hides records whose marking is unknown, since they can't be
      shown to be under the ceiling.
    - The Console never sends records above them to a model, on top of its own
      TLP:GREEN cap.
    - Levels above the server's `--max-tlp` are disabled.
    - The per-page TLP/PAP selects are removed, and a page's Reset filters
      keeps the global ceilings.
  - **Running mode:** Paperwork, Training or Operation
    ([decision 0022](0022-paperwork-training-operation-modes.md)).
    - It travels with each Console prompt, and the server checks it.
    - Paperwork fits any paperwork or training campaign. Training needs a
      training campaign.
    - Operation is refused until an approval service exists, because every
      operation action needs a human approval.
- **Storage:** the selections live in the address (`?tlp=`, `?pap=`,
  `?mode=`) and are carried by the page links and the palette. Nothing is
  stored in the browser. The standalone report shows only the TLP and PAP
  selectors and never writes its address.
- **Removed from the bar:**
  - The **Operations** page is deleted. The server's status stays in the
    campaign view's live line and in `/api/campaigns`.
  - The **situation view** (`index.html?view=situation`) and the **paperwork
    session page** (`paperwork.html`) still open from their addresses and from
    `ardex paperwork`. Paperwork publications feed them, as `AGENTS.md`
    requires, but they are no longer pages of the bar.
- **Assistant session:** the session token, which `ardex ui` puts in the
  address fragment, is captured by the shell on any page. It is kept in this
  tab's `sessionStorage`, cleared when the tab closes, so moving between pages
  keeps the Console usable. Other tabs remain read-only.

## Authorization

The selectors are display and request settings. None of them grants
authority:

- **Running mode:** it cannot raise a campaign's recorded mode, and the server
  refuses a mismatch.
- **Ceilings:** they can only narrow what is shown or sent.

The Console still only reads, in every mode.

## Acceptance

- **Browser checks:**
  - The bar has exactly the three pages and three selectors on every page,
    including the situation view and the paperwork page.
  - The ceilings hide records and survive Reset filters.
  - The selections are kept in the address, carried by links and restored
    on a fresh load.
  - The Mission data page follows the global ceiling.
  - The Console blocks operation before sending and allows training on a
    training campaign.
  - Record links keep the settings, and the bar stays one line at 1440 px.
- **`tests/test_assistant.py`:**
  - Invalid settings are refused.
  - Operation is unavailable, and paperwork on training data is allowed.
  - Training on a paperwork campaign is refused.
  - Ceilings narrow what the model reads but never widen the TLP:GREEN cap,
    and unknown PAP is withheld under a PAP ceiling.
- **`tests/test_ui.py`:** the index carries each campaign's recorded modes,
  `console.html` is served and `operations.html` is gone.
