# Landing page

## Purpose

Run, build and publish Horology's public site: the landing page, the sample demo and the `/app/` workspace. The site is static and holds no user data. On `/app/`, each person's browser calls the Apps Script web app in their own Google account.

Both pages are built by Vite from `frontend/`:

| Served path | Source |
| --- | --- |
| `/` | `frontend/index.html` |
| `/demo/` | `frontend/demo/index.html`, the Vue workspace. Outside Apps Script it runs on the sample data in `frontend/src/features/fixture.js` and shows **Preview mode**. Nothing a visitor does is saved. |
| `/app/` | `frontend/app/index.html`, the same workspace connected to a visitor's own Apps Script ([site bridge runbook](../subscription-agents/site_bridge.md)). |

`npm run build` in `frontend/` still produces the single-file Apps Script bundle (`google_appscript/pipeline-decisions/src/Workspace.html`) from the same workspace source. The site build doesn't change it.

## Prerequisites

- Node 22.12+ or 24.
- For publishing: a Cloudflare account that can create Pages projects. Wrangler opens a browser sign-in the first time.

## Run locally

```bash
cd frontend && npm ci && npm run dev
```

Expected result: Vite prints a local address such as `http://localhost:5173/`. Open it for the landing page and add `demo/` for the workspace. Edits reload in the browser. Stop with Ctrl+C.

## Build and check

Run the same checks the hosted build will run: the tests, the site build and the size budget.

```bash
cd frontend && npm ci && npm run ci
```

Expected result: the tests pass, Vite writes `dist/index.html`, `dist/demo/index.html`, `dist/app/index.html` and `dist/assets/` (`dist/` is ignored by Git), and the size check ends with `Size budget: within limits.` It prints each page's first download, compressed, against its limit:

| Page | Limit, gzip-compressed |
| --- | --- |
| `/` and any other page, such as an article | 50 kB |
| `/demo/` and `/app/` | 150 kB |
| any single file in `dist/`, before compression | 500 kB |

A page's first download is its HTML plus the scripts and stylesheets it references. The workspace's other pages (Goals, Knowledge, Setup and so on), the new-item and edit forms, and the demo's sample data load when first opened, so they count only against the per-file limit. Fonts from Google are not counted. To build without the checks, run `npm run build:site`; to check an existing build, run `npm run check:size`.

**When the size check fails:** the message names the page or file and its size. Load the new code on demand (`defineAsyncComponent` in `Workspace.vue`, or `import()`), or remove what it doesn't need. Icons are already trimmed: `icons.mjs` builds only the Phosphor icons the source imports, in the regular, bold and fill weights. Raise a limit in `size-budget.mjs` only as a recorded decision.

```bash
cd frontend && npm run preview:site
```

Open the address it prints, check `/` and `/demo/`, then stop with Ctrl+C. In `/demo/`, open a few workspace pages: each one loads the first time it's opened.

## Publish to Cloudflare Pages

The first run asks to create the project; later runs upload a new deployment to it.

```bash
cd frontend && npm run ci && npx wrangler pages deploy dist --project-name horology
```

Expected result: Wrangler prints the deployment URL, for example `https://<hash>.horology-98s.pages.dev`. The production address is `https://horology-98s.pages.dev`: Cloudflare added `-98s` because `horology.pages.dev` belongs to someone else. A custom domain can be added in the Cloudflare dashboard.

The first deploy created the project with `feat/pages-frontend` as its production branch. Once the site is merged, set the production branch to `main` in **Workers & Pages → horology → Settings → Builds & deployments**, or deploys from `main` become previews.

## Recover

- **Wrong content published:** in the Cloudflare dashboard, open the Pages project, then Deployments, and roll back to an earlier deployment. Or fix, rebuild and deploy again.
- **Demo shows an error:** run `npm run dev`, open `/demo/` and check the browser console; then rebuild and deploy.

## Before publishing changes

- Keep private identifiers out of `frontend/index.html` and the sample data: no live Sheet, Drive folder, web-app URL, email or credential. Links point to the public repository.
- The demo must use only `fixture.js`. Don't add a real workspace URL to the site until the bridge in the [Pages front end brief](../../planning/research/2026-12-23_pages-frontend-and-bridge_research.md) exists.
