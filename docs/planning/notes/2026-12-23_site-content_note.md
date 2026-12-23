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

## Revised the same day, after the author's review
- **One blog replaces the articles and the guides.** The runbooks are too detailed for the site and stay on GitHub. The blog (`/blog/`) has six posts on how Horology works (adding Goals) and five setup posts written in plain language (workspace, MCP, connecting a computer, Hermes, keeping up to date), each linking to its runbook. The runbook renderer was removed.
- **Top bar:** Blog, Demo and a GitHub icon, last. How it works and Open workspace left the bar; **Open workspace** is the first button under the hero text.
- **Full width,** as on IronPulse: pages use the whole window with side padding that grows with it, instead of a centred column.
- **Landing page:** nine numbered sections (Capture, Plan, Run, Decide, Goals, Remember, Watch, Connect, Yours), each with a drawn piece of the app. On a large screen each sticks under the top bar and the next slides up over it, with CSS only. The FAQ is two columns.
- The MCP setup post describes today's request-access path and says self-hosting is coming in step 7. The posts say plainly that MCP data is run for the user during early testing.
- Sizes: landing page 7.1 kB, posts about 5 kB. `npm run ci` passes 16 tests.
- **Second review:** the hero's "New here?" line became a third button, **Set up your own**, beside Open workspace and Try the demo. The stacking sections were removed; the page scrolls normally. The blog lists posts as numbered rows, as on IronPulse, and the blog and posts sit in a centred column; each post ends with two Keep reading rows.
- **Third review:** the five setup posts became one page, `/setup/` (`frontend/content/setup.md`), covering the whole setup in order: get the code, copy the Pipeline, `npm run setup`, the two editor functions, open the workspace, the Set up page, MCP and skills and a first run, then the optional computer runner and Hermes, updating, and links to the runbooks. Its parts are listed beside it on a large screen. Every **Set up your own** button and the footer lead there, and the old post addresses redirect to its parts. The blog keeps the six how-it-works posts as numbered rows, without a type label.
- Writing the setup page found a runbook error: the computer runner's install command named `requirements.txt`, which doesn't exist; it is `requirements-dev.txt`. Fixed in the [local runner runbook](../../runbook/subscription-agents/local_runner.md).
- **Fourth review:** `/setup/` now looks and reads like the workspace's Set up page: a rail of steps, an overview with phase cards, and each step with its time and "Done when". The workspace's Set up page gained the same first phase, **Before you start** (get the code, copy the Pipeline, deploy your script, open your workspace), shown done, so one numbering runs from step 1 on the site to step 10 in the workspace; its progress counts those four. A test keeps the two lists matching. The in-app Guide keeps its page-by-page help; its overview drops the routes and pieces sections, which the blog now explains, for links to the blog posts.
- **Fifth review:** the fourth review's layout read as too much text. `/setup/` now follows IronPulse's setup page: five steps in a row across the top (get the code, copy the Pipeline, deploy your script, open your workspace, finish in your workspace), one shown at a time, each with numbered instructions beside a drawing of the screen with the same numbers. The extras (updating, the computer runner, Hermes) are cards below. It uses CSS `:target`, no script. The workspace's Set up page went back to its own six steps, since the site no longer shares its numbering.
- **Sixth review:** `/setup/` now leads with **Set up with your agent**: a starter prompt that has Claude Code or Codex clone the code and follow [agent setup](../../runbook/setup/agent_setup.md), what only the person does, and an example conversation. The five manual steps follow under "Prefer to do it yourself?". The guide is a first draft, not yet tried on a fresh account; it lives in the repository so it matches the release installed, and the site shows it at `/setup/agent/`. The copy button is a small `/copy.js`, the only script on a reading page, allowed by the existing `script-src 'self'`.
