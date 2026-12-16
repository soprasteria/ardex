# Sopra Steria visual style

This is the user-selected design standard for **every existing and future ARDEX
graphical interface, page, slide, report, carousel and poster**. Use it at the
start of visual work, not as an optional final polish. It does not change
mission modes, handling, scope, approval, provenance or read-only boundaries.

## Brand essence and copy

**Strength through serenity.** Corporate, confident and calm; premium technology
and cybersecurity without flash. Use generous white space, strong hierarchy,
short assertive copy and one message per slide. Visuals carry the story.

Use pairs and triplets where useful: "Efficiency. Effectiveness. Together."
or "Less workload. More defense effect." Speak as one team: "we", "together",
"our customers". These are tone examples, not permission to claim a verified
defensive effect, customer relationship or deployment.

Keep operational warnings, unknowns, source markings and evidence qualifiers
visible. Do not shorten a safety condition into an ambiguous status merely
to reduce word count. Dashboard detail may be denser than a presentation.

## Shared palette

| Purpose | Colours |
| --- | --- |
| Signature hero gradient, left to right | `#4D1D82` at 0%, `#8B1D82` at 14%, `#CF022B` at 50%, `#EF7D00` at 100% |
| Titles and dark text | `#2A1449`; never pure black |
| Subheadings and labels | `#8B1D82` |
| Alerts and highlights | `#CF022B` |
| Key numbers and calls to action | `#EF7D00`; `#4D1D82` is also suitable for large KPIs |
| Neutrals | White `#FFFFFF`, light grey `#F2F2F2`, borders `#D9D9D9` |
| Muted text | `#595959` / `#7F7F7F`, subject to contrast |
| Chart and area tints | `#C9B4DE`, `#D8C8E8`, `#E6DCF1`, `#F3EEF8` |
| Dark social/event background | `#0B0511` |
| Dark body / small labels | `#C9BFD8` / `#8A7F9B` |
| Dark kicker and line icons | Orange `#F07D00` / violet `#B14AFF` |
| Dark emphasised-word gradient | `#B14AFF` to `#E91E63` to `#F07D00` |

Preserve the four signature stops exactly. Purple anchors the identity; red
and orange supply energy. Do not spread the gradient over every panel or invent
additional colours. Transparencies of palette colours may provide shadows,
photo fades and subtle borders.

## Light corporate mode

This is the default for ARDEX application interfaces and presentations.

- White background, top-left title in dark purple, regular weight, roughly
  32-40 pt on slides. Use generous margins of at least 0.6 in / 50 px for
  presentation canvases. Data-dense application pages use compact 8-12 px
  outer gutters, narrow pane gaps and full available width; preserve readable
  text, keyboard focus, warnings and 44 px button targets.
- Left-aligned text, rounded white cards with subtle purple-tinted shadows,
  light grey secondary surfaces, magenta bold card headings and neutral borders.
  Slide body text is normally 14-16 pt; application detail uses readable
  responsive sizes rather than a fixed print point size.
- Footer at bottom-left: page number, `|`, presentation/page name in small grey.
  Approved Sopra Steria logo at bottom-right; a thin signature-gradient band
  runs along the bottom edge.
- Cover, section and quote slides may use full-bleed signature gradients,
  white text and a thin white line beneath the title. This is a special slide
  treatment, not a decorative title underline for ordinary content pages.

The current situation and paperwork pages share this mode. They retain ARDEX's
product name and a small gradient-outline hexagon, which is a decorative accent
of this standard and not a logo: ARDEX has no logo of its own. The only logo is
the official Sopra Steria logo. The README and both page
footers reuse the [official, locally stored logo artwork](../src/ardex/web/assets/sopra-steria-logo.svg)
retrieved from Sopra Steria's own site. Preserve its
original colours and aspect ratio; authentic logo colours are an exception to
the UI palette, not permission to add unrelated UI colours. Read its
[source and rights notice](../src/ardex/web/assets/NOTICE.md). Do not trace,
recolour or invent logo variants, and never fetch it at runtime.
The README uses a white-backed raster rendering of the unchanged SVG so it
remains legible in GitHub's dark theme; interfaces use the original vector.

## Dark social / event mode

Use this for LinkedIn carousels, posters and event assets; do not silently switch
operational pages based on the host's colour preference.

- Portrait 1080 x 1350 px, 4:5 aspect ratio, very dark purple background.
- A real warm photograph fills the upper half and fades smoothly into the
  background. Text sits below the fade, not on a busy photograph.
- Small uppercase, letter-spaced orange kicker above the headline, numbered
  like `01 · WHY CREPS`.
- Bold white sans-serif headline. Emphasise at most **one final key word**
  with Georgia bold italic and the violet/pink/orange word gradient, including
  its full stop: "Performance. Pertinence. *Together.*"
- Lavender-grey body text and subdued labels; slightly lighter purple rounded
  cards with thin subtle borders. Check label contrast against the actual card,
  not just the page background.
- Footer: thin gradient line, Sopra Steria logo bottom-left and
  `01 / 10` style page count bottom-right in small grey.

The bundled logo is a light-surface version. Keep it unchanged on a white
clear-space panel on dark pages, or obtain an independently sourced official
dark-surface variant; do not use CSS inversion or recolouring.

The shared stylesheet provides dark-event palette tokens and the optional
`.brand-emphasis` treatment. It is not a finished slide or poster renderer.
Compose the photograph, headline and footer for that medium; do not claim a
dashboard with a dark background is a completed social layout.

## Typography and composition

Use **Tahoma** first, then an available clean sans-serif such as Inter.
The browser fallback is `"Segoe UI", sans-serif`; never download fonts at runtime.
Use bold headlines except for the regular-weight light corporate title treatment.
Keep body text regular and labels small, uppercase and letter-spaced.

Use Georgia bold italic only for the single emphasised word in a dark-mode
headline. Keep paragraphs left-aligned. Centre only statistic callouts, short
quotes and the short key-message banner described below.

Maintain consistent gaps and strong size contrast. Prefer a few clear content
blocks to crowded grids. Dense operational tables must remain usable through
local scrolling rather than shrinking text to fit.

## Motifs and components

| Element | Treatment |
| --- | --- |
| Six-pillar MDR model | A hexagon split into six triangles for Detection, Investigation, Response, CTI, VM and C2; gradient fills or outlines |
| Product chips | Small gradient-filled hexagons, bold white bracketed text such as `[ C2 ]` or `[ CTI ]`; verify text contrast |
| Icons | Thin purple line icons: `#4D1D82` on light, `#B14AFF` on dark; or icons inside small gradient hexagons |
| Location pins | Teardrop, purple-to-orange gradient, white dot |
| Key-message hero banner | Full-width rounded pill, signature gradient, short bold centred white text with sufficient contrast |
| KPI | Large bold orange or deep-purple number and a short caption |
| Charts | Soft-purple curves/areas, key curve in orange, grey baseline, clean thin axes; no heavy grid |
| Maps | Light grey countries, in-scope countries light purple, gradient pins |
| Diagrams | Gradient outlines, arrows, timelines and rings with strong strokes, not large gradient content backgrounds |

The six-pillar motif is a visual model, not a replacement for ARDEX's nine-role
catalog or proof that those capabilities are installed or active. Do not add
fake graphs, topology, scores or deployment results to fill a visual template.

Use real, warm, naturally lit photographs of people, teams, workshops, talks,
sport, activities or venues only when approved assets and subject permissions
exist. Preserve the repository's synthetic/private-data boundary. No hoodie
hackers, green code rain, padlocks, clip-art or generic stock security imagery.

## Browser implementation contract

Load [`brand.css`](../src/ardex/web/brand.css) before page/component CSS on every
browser page. It is the single palette, font and semantic-token source:

```html
<html lang="en" data-brand-mode="light-corporate">
  <!-- Inside head, before component styles: -->
  <link rel="stylesheet" href="brand.css">
  <link rel="stylesheet" href="dashboard.css">
```

Reuse existing component classes for panels, controls, badges, notices,
navigation, evidence detail and footers. Do not create another hard-coded
palette. Every graphical page includes the packaged official logo with meaningful
alternative text, original aspect ratio and appropriate clear space. The README
uses the accompanying white-backed rendering; do not create unrelated copies
or hotlink the artwork. A future dark event page explicitly selects
`data-brand-mode="dark-event"`; reuse those tokens without adding a UI theme
switch, frontend dependency, hosted asset service or local web server implicitly.
Non-browser assets use the same values and medium-specific rules.

Meet WCAG AA text contrast: 4.5:1 for ordinary text and 3:1 for large text.
Orange on white and white on the orange end of a gradient are not suitable
small-text pairings. Current light-mode CTAs therefore use dark-purple text on
orange, and KPI numbers use deep purple. Do not darken or invent brand colours
as a shortcut. Place gradient-hero text over a sufficiently contrasting part
of the gradient or use a solid palette-colour text surface.

Keep visible keyboard focus, semantic headings/labels, readable disabled states,
mobile layouts and reduced-motion/forced-colour support. Colour must never be
the only status signal or imply approval, protection or freshness. Leave
untrusted-data rendering, CSP, privacy and filesystem/network boundaries intact.

Before delivery, inspect every affected page at desktop and narrow widths,
exercise empty/loaded/error states and keyboard controls, check text contrast,
verify local assets are packaged, and run relevant existing browser tests.
No remotely loaded fonts, analytics, photographs or logo dependencies.

Avoid neon blues, extra rainbow colours, pure-black text, decorative side
stripes, title underlines on content pages, centred paragraphs, crowded slides
and more than one gradient-italic word per headline.
