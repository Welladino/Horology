# Implementation Note

## Topic
- landing-page-redesign

## Context
- The first landing page took its section order and several shapes from mobbin.com, and read as a copy of it. The text was good.

## Decision
- **The opening and the workspace window stay as they were.**
- **Below them the page takes its restraint from linear.app:** thin lines instead of large grey tiles, and one idea to a section.
- **The story is two cards.** A faded one with closed chat tabs holds the problem, and a lavender one holds "Now you ask once, and it is kept." A typed version was tried and dropped.
- **Saved work shows at a glance.** Eight coloured cards replace the moving row. The search above them types a question, and the card that answers it lifts. A video-style player was tried and dropped.
- **The six features sit beside the four statuses** they belong to, which light up as the page scrolls. Every feature has the same height.
- **No clock or watch designs.** The two small tiles in the headline are the exception, since the opening was kept.
- **The example is choosing a booking tool,** not carrier rates.
- **One top bar for the whole site.** `pages.mjs` writes it, the workspace's sign-in page uses the same markup, and it ends with a **Workspace** button. The sign-in page shows where to find the address without an accordion.

## Impact
- Checks: `npm run ci`, and the movement run against a stand-in for the browser. The author approved the mockup; the final page was not checked in a browser before the commit.
- Runbook: [landing page](../../runbook/setup/landing_page.md). Earlier design: [landing page note](2026-12-24_landing-page_note.md).
