# Implementation Note

## Topic
- site-content

## Context
- Step 5 of the [self-hosted Horology brief](../research/2026-12-23_self-hosted-horology_research.md): a top bar like IronPulse's, articles, the four setup guides built from the runbooks, and a privacy page.

## Decision
- **Plain HTML, written at build time.** `frontend/pages.mjs`, a Vite plugin, renders Markdown with `marked` (a build-only dependency) into static pages under `/articles/`, `/guides/` and `/privacy/`. They load only `landing.css` and the fonts: no framework, no script. The workspace stays in Vue because it is interactive; these pages are for reading.
- **One top bar and footer** for every page, `index.html` included (through its `<!--site-top-->` and `<!--site-foot-->` markers). On a phone the links fold into a menu built from `<details>`, so the bar needs no script. It is sticky, marks the current section, and has an **Open workspace** button to `/app/`.
- **Guides come from the runbooks**, so the site and `docs/runbook` cannot disagree: Apps Script (`setup/setup.md`), Hermes (`docker/hermes_setup.md`), Local agents (`subscription-agents/local_runner.md`), and How Horology works as a reference. Headings get GitHub's anchors, so existing `#…` links work. Links to another guide's runbook stay on the site, other repository links go to GitHub, and Mermaid diagrams become a link to the runbook on GitHub.
- **The MCP guide is a placeholder** that links the current runbooks on GitHub. Those runbooks are written for the operator granting access; step 7 rewrites them for self-deployment.
- **Five articles** in `frontend/content/articles/`: what Horology is, how a piece of work moves, what agents do and don't do, what stays in your Google account, and why MCP is part of Horology. Figures are drawn in HTML and CSS.
- **Privacy page:** no database, analytics or tracking cookies; fonts from Google Fonts; Cloudflare's request logs; the browser keeps only the script address and a 12-hour session; data stays in the user's Google account.
- The landing page's **Set up your own** buttons now open `/guides/`.

## Rationale
- Reading pages gain nothing from a framework: plain HTML shows the text at once, works for search engines and link previews, and keeps each page far under the 50 kB budget.
- Rendering the runbooks rather than copying them keeps one source for every setup step.

## Impact
- Sizes: articles about 5 kB, guides 4 to 12 kB, the landing page 5.5 kB (all gzip, first load). `/app/` is unchanged at 88.7 kB.
- `npm run ci` passes 17 tests. `tests/site-pages.test.mjs` fails on a link to a missing page or heading, a missing runbook, or a script or inline style, which the site's Content Security Policy would block.
- Not yet checked visually in a browser; the dev server serves every new page with the top bar.
- Runbook: [landing page](../../runbook/setup/landing_page.md).
