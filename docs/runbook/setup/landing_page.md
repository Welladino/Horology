# Landing page

## Purpose

Run, build and publish Horology's public site: the landing page, the blog, the privacy page, the sample demo and the `/app/` workspace. The site is static and holds no user data. On `/app/`, each person's browser calls the Apps Script web app in their own Google account.

Every page is built by Vite from `frontend/`:

| Served path | Source |
| --- | --- |
| `/` | `frontend/index.html`, `frontend/home.css` and `frontend/public/home.js` |
| `/demo/` | `frontend/demo/index.html`, the Vue workspace. It runs on the sample data in `frontend/src/features/fixture.js` and shows **Preview mode** beside the name. Nothing a visitor does is saved. |
| `/app/` | `frontend/app/index.html`, the same workspace connected to a visitor's own Apps Script ([site bridge runbook](../subscription-agents/site_bridge.md)). |
| `/blog/` | `frontend/content/blog/*.md`, four posts. Three explain how work moves, what agents do and what stays yours, and one covers how Horology is built. Each explainer is built around a diagram drawn in HTML and CSS; reuse the classes in `landing.css` rather than inline styles, which the CSP blocks. A test checks that every GitHub link in a post points at a file that exists. Posts link to `main`, and the built pages link to the branch the site was built from (`WORKERS_CI_BRANCH` on Cloudflare, the checked-out branch locally). The blog list spans the page; each post sits in a centred column. Posts are listed as numbered rows. |
| `/setup/` | A card for each part of the setup guide, then a card for each prompt for after setup. |
| `/setup/get-your-workspace/`, `/setup/connect-your-agent/` | `frontend/content/setup-guide.md`: a page for each `# ` part, with its steps as rows joined by a line, then **If you get stuck**. A row opens to the instructions and a drawing. The format is described above `readGuide` in `pages.mjs`. The drawings of Google's screens are HTML in `frontend/setup-visuals.mjs`, with markers that match the step's numbers. The guide doesn't track progress; the workspace's **Set up** page checks it. `starter:` at the top holds the public starter Pipeline's `/copy` link. While it is empty, the page says the starter isn't public yet |
| `/setup/<prompt>/` | `frontend/content/setup.md`: the prompts for after setup, one per `# ` section, to paste into Claude Code or Codex. Each prompt has its own page with the prompt to copy, what to expect, and what happens as rows joined by a line, marked as your agent's, yours or both. Each section has `Short:`, optionally `Lede:`, `Prompt:`, `Expect:` lines and `- who \| title \| line` steps. Each prompt points the agent at a section of the [agent guide](agent_setup.md), and a test checks those sections exist. People read the guide on GitHub; `/setup/agent/` redirects there. The copy button is `public/copy.js`; **Show the whole prompt** is CSS only |
| `/privacy/` | `frontend/content/privacy.md` |

`frontend/pages.mjs` writes the blog, setup and privacy pages as plain HTML (no script, apart from the setup pages' copy buttons) whenever Vite starts or builds, into `frontend/blog/`, `frontend/setup/` and `frontend/privacy/`, which Git ignores. Every page, `index.html` included, gets the same top bar (Blog, Demo, Set up and a GitHub icon; the current section is highlighted) and footer from it; `index.html` marks their places with `<!--site-top-->` and `<!--site-foot-->`. `public/_redirects` sends earlier addresses (`/articles/`, `/guides/` and the old setup posts) to their pages now.

The workspace runs only here: the Apps Script project serves no page of its own, and its **Open Horology workspace** menu links to `/app/`.

The blog and the setup page are written for people trying Horology. The runbooks in `docs/runbook/` stay the detailed reference on GitHub. **When a setup step changes, update `frontend/content/setup-guide.md` along with its runbook, and the drawing in `frontend/setup-visuals.mjs` if the screen changed.**

## Change the blog

- **A post:** edit or add `frontend/content/blog/NN-slug.md`. The number sets the order and is dropped from the address. The file starts with `title:` and `description:` between `---` lines. Plain HTML is allowed for figures; use the `fig`, `steps` and `split` classes in `landing.css`, never a `style` attribute or a script, which the site's security policy blocks.
- **The landing page:** `frontend/index.html`: the opening with **Set up your own**, **Try the demo** and the **Open workspace** link, the workspace window, the moving row of saved work, six tiles on what Horology does, a short chat, what stays yours, and the questions. Its styles are in `frontend/home.css`. `frontend/public/home.js` moves it all on one tick every 1.6 seconds by changing text, transforms and `data-*` attributes; `home.css` decides how each state looks. It stops when the visitor's system asks for reduced motion, and the page is complete without it, so write the first state of anything that changes in `index.html`. The items and results shown are examples.

With `npm run dev` running, saving a post, the setup page or the privacy page rebuilds the pages and reloads the browser. `npm test` fails on a link to a missing page or heading, a post without a title or description, a redirect to a missing page, or a page with an inline style or a script other than the site's own three.

## Prerequisites

- Node 22.12+ or 24.
- For publishing: a Cloudflare account that can create Workers, connected to the GitHub repository.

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

## Publish with Cloudflare Workers Builds

The site is a Cloudflare Worker named `horology` that serves the built `dist/` folder, with no Worker code. Cloudflare builds it from GitHub on every push to the chosen branch. If the tests, the build or the size budget fail, nothing is deployed and the live site stays as it was.

| File | Purpose |
| --- | --- |
| `frontend/wrangler.jsonc` | Worker name, the `dist/` folder, trailing-slash handling for `/demo/` and `/app/` |
| `frontend/public/_headers` | Content Security Policy and other security headers; long caching for `/assets/`; `no-referrer` on `/app/` |
| `frontend/.node-version` | Node 22 for the build, as used locally |

The Content Security Policy lets the pages load code and styles only from the site, fonts from Google Fonts, and call only `script.google.com` and `script.googleusercontent.com` (where Apps Script redirects its answers). Keep styles and scripts in files: an inline `<style>` or `<script>` is blocked. Change the policy only when the site must reach a new address, and say why in the commit.

**First setup** (Cloudflare dashboard, once):

1. **Workers & Pages → Create → Import a repository.** Connect GitHub if asked and allow the repository.
2. **Project name:** `horology`, the `name` in `wrangler.jsonc`.
3. **Build settings:** root directory `frontend`; build command `npm ci && npm run ci`; deploy command `npx wrangler deploy`; branch `main` (or the branch being tested).
4. **Create and deploy**, then open **Settings → Domains & Routes** for the address, `https://horology.<account subdomain>.workers.dev`. The author's site is `https://horology.horology-1e6.workers.dev`, which `BRIDGE_SITE` in `Bridge.js` trusts.
5. Set the production branch under **Settings → Build → Branch control**. **Retry build** repeats a build on its original branch, so push a new commit after changing it.
6. To see other branches before publishing them, tick **Enable Preview Builds** in **Branch control**, check that preview builds also use root directory `frontend`, build command `npm ci && npm run ci` and preview command `npx wrangler preview`, and turn on **Preview** under the Worker's address settings. `preview_urls` and `previews` in `wrangler.jsonc` are needed for this. Push to the branch, then find its address under **Previews** or in the build log. Preview addresses are public. `/demo/` works there at once; `/app/` needs the address in `ALLOWED_ORIGIN` ([site bridge](../subscription-agents/site_bridge.md)).

Expected result: the build log shows the tests passing, `Size budget: within limits.` and the deployed address. `/`, `/demo/` and `/app/` open.

**Check the site locally as Cloudflare serves it**, headers included:

```bash
cd frontend && npm run build:site && npx wrangler dev
```

Open the address it prints. In the browser's developer tools, the console should show no Content Security Policy errors. Stop with Ctrl+C.

**Deploy by hand** (only if Workers Builds is unavailable; needs `npx wrangler login`):

```bash
cd frontend && npm run ci && npx wrangler deploy
```

## Recover

- **Wrong content published:** in the Cloudflare dashboard, open **Workers & Pages → horology → Deployments** and roll back to an earlier version. Or fix and push again.
- **A build failed:** open the Worker's **Deployments** (or **Builds**) and read the log. A size-budget failure names the page or file; see *Build and check*.
- **Demo shows an error:** run `npm run dev`, open `/demo/` and check the browser console; then rebuild and deploy.

## Before publishing changes

- Keep private identifiers out of `frontend/index.html` and the sample data: no live Sheet, Drive folder, web-app URL, email or credential. Links point to the public repository.
- The demo must use only `fixture.js`. Don't add a real workspace URL to the site until the bridge in the [Pages front end brief](../../planning/research/2026-12-23_pages-frontend-and-bridge_research.md) exists.
