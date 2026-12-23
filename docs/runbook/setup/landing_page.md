# Landing page

## Purpose

Build and publish Horology's public landing page and its sample demo. The site is static: it holds no user data and calls no backend. Each person's real workspace stays an Apps Script web app in their own Google account.

| Served path | Source |
| --- | --- |
| `/` | `site/index.html` |
| `/demo/` | `google_appscript/pipeline-decisions/src/Workspace.html`, the built Vue workspace. Outside Apps Script it runs on the sample data in `frontend/src/features/fixture.js` and shows **Preview mode**. Nothing a visitor does is saved. |

## Prerequisites

- Node 22.12+ or 24.
- For publishing: a Cloudflare account that can create Pages projects. Wrangler opens a browser sign-in the first time.

## Build

Rebuild the workspace first, so the demo matches the current app:

```bash
cd frontend && npm ci && npm run build && cd ..
```

```bash
node site/build.mjs
```

Expected result: `Built site/dist: index.html, demo/index.html`. `site/dist/` is ignored by Git.

## Check locally

```bash
python3 -m http.server 8080 --directory site/dist
```

Open `http://localhost:8080/` and `http://localhost:8080/demo/`. The demo's top bar shows **Preview mode**. Stop the server with Ctrl+C.

## Publish to Cloudflare Pages

The first run asks to create the project; later runs upload a new deployment to it.

```bash
npx wrangler pages deploy site/dist --project-name horology
```

Expected result: Wrangler prints the deployment URL, for example `https://<hash>.horology.pages.dev`. The production address is `https://horology.pages.dev` unless a custom domain is added in the Cloudflare dashboard.

## Recover

- **Wrong content published:** in the Cloudflare dashboard, open the Pages project, then Deployments, and roll back to an earlier deployment. Or rebuild and deploy again.
- **Demo shows an error:** rebuild the workspace (`npm run build` in `frontend/`) and the site, then deploy again.

## Before publishing changes

- Keep private identifiers out of `site/index.html` and the demo data: no live Sheet, Drive folder, web-app URL, email or credential. Links point to this public repository.
- The demo must use only `fixture.js`. Don't add a real workspace URL or `google.script` bridge to the site.
