# Implementation Note

## Topic
- workers-site

## Context
- Step 2 of the [self-hosted Horology brief](../research/2026-12-23_self-hosted-horology_research.md): build the site from GitHub, with tests and the size budget, on Cloudflare Workers static assets with Workers Builds.

## Decision
- **A Worker named `horology` with static assets only**, at `https://horology.horology-1e6.workers.dev`. `frontend/wrangler.jsonc` serves `dist/`; there is no Worker code.
- **Workers Builds:** root directory `frontend`, build command `npm ci && npm run ci` (tests, `vite build`, size budget), deploy command `npx wrangler deploy`. Production branch `feat/pages-frontend` until it is merged, then `main`. Preview builds and preview addresses are off.
- **Security headers in `frontend/public/_headers`:** a Content Security Policy allowing only the site, Google Fonts and Apps Script (`script.google.com`, `script.googleusercontent.com`); `nosniff`; HSTS; `no-referrer` on `/app/`; a year's caching for hashed files in `/assets/`. The landing page's inline styles moved to `landing.css` so the policy needs no `'unsafe-inline'`.
- **The bridge trusts the new address.** `BRIDGE_SITE` in `Bridge.js` is the Workers address. The tests refuse the old Pages address, version-style and other subdomains of the account, and plain `http`.

## Rationale
- Cloudflare recommends Workers with static assets for new Git-built sites; a Direct Upload Pages project cannot be switched to Git builds.
- A failed test or budget stops the deploy, so the live site only changes to a build that passed.

## Impact
- First build: Cloudflare cloned `main` (which has no `frontend/`) until the production branch was changed; Retry reuses the old branch, so a new push started the first good build.
- Live check: `/`, `/demo/` and `/app/` return 200 with the headers above.
- The script was pushed and its deployment updated to version 67. The owner signed in on `https://horology.horology-1e6.workers.dev/app/`, then deleted the old Pages project (`horology-98s`).
- Runbooks: [landing page](../../runbook/setup/landing_page.md), [site bridge](../../runbook/subscription-agents/site_bridge.md).
