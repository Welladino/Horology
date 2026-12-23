# Implementation Note

## Topic
- landing-page

## Context
- Horology needs a public front door that explains it, lets people try it and points to setup.
- Moving the workspace itself to Cloudflare, with Apps Script as the backend, was considered and rejected. A hosted front end would need its own Google sign-in and token checks, and a lookup from each user to their own Apps Script URL. Running it would either keep users' data on Horology's Cloudflare or need a paid Cloudflare plan for anyone self-hosting, because the free tier's runtime limits are short.

## Decision
- **The workspace stays an Apps Script web app** in each user's Google account. People reach it from any device through Google sign-in. Queued local work already reaches a user's computer because the computer checks in. Making the workspace comfortable on a phone is separate work.
- **The landing page is a static site** in `site/`: one HTML page with no scripts or user data, styled like the Vue workspace (DM Sans and Manrope, the #101012 background, lavender accent). It has a centred hero, four alternating rows (Capture, Run, Decide, Yours), questions and a closing call to action.
- **The demo is the built workspace itself.** `site/build.mjs` copies `Workspace.html` to `/demo/`, where it runs on `fixture.js` sample data.
- **Hosting:** Cloudflare Pages, deployed with Wrangler ([runbook](../../runbook/setup/landing_page.md)).

## Rationale
- A static page costs nothing to host and holds nothing private.
- Reusing the built workspace as the demo means it can't drift from the real app.

## Impact
- New `site/` folder and runbook. No change to the workspace, skills or services.

## Follow-Ups
- Revisited the same day: [Pages front end and bridge](../research/2026-12-23_pages-frontend-and-bridge_research.md) moves the workspace itself to Pages, with each user's Apps Script as the backend. The objection above applied to a Cloudflare backend, which that design doesn't have.
- How people get their own copy: a public "Make a copy of the Pipeline" link and how a copy connects to its own Apps Script deployment.
- A question on what Horology costs, once MCP access terms are settled.
- `docs/architecture/subscription-agents/apps-script.md` still describes the old teal workspace look.
