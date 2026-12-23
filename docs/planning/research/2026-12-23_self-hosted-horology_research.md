# Research Brief

## Topic
- self-hosted-horology

## Question
- How should Horology be shaped so that each technical user runs their own copy (their own Apps Script and their own MCP services), while one public site serves only the front end and explains how to set it up?

## Summary
- Keep the backend on each user's Apps Script. The site at Cloudflare only serves the front end and the guide. The Apps Script stops serving the workspace page and keeps only the bridge sign-in.
- Each user deploys their own MCP services, and both are required: the document graph (with embeddings) and the gateway. The document graph enforces run claims, unique register IDs and safe register writes, which a Sheet cannot guarantee. The author's Supabase tools move out of the gateway into a separate, optional custom MCP service, which also serves as the pattern for users adding their own. No shared MCP access is offered.
- Build the site on Cloudflare from GitHub. Each push runs the tests and a size budget before deploying, with no deploy token stored in GitHub. clasp is the standard way to set up and update the script. The site tells users when their script is behind.

## Sources
- Decisions in conversation, 23 Dec 2026: stay on Apps Script rather than a hosted backend; users are technical; clasp is the standard path; no shared MCP access; Cloudflare builds from GitHub (option 1); the document graph and gateway are required; Supabase moves to its own custom MCP service. The goals are listed under Findings.
- [Pages front end and bridge brief](2026-12-23_pages-frontend-and-bridge_research.md) and the [site bridge note](../notes/2026-12-23_site-bridge_note.md): the bridge, `/app/` and the trusted site address.
- Cloudflare docs, checked 23 Dec 2026:
  - a Direct Upload Pages project "cannot switch to Git integration later" ([Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/));
  - for new Git-connected sites Cloudflare recommends Workers static assets with Workers Builds ([Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/));
  - both support a `_headers` file for custom headers such as a Content Security Policy ([Pages headers](https://developers.cloudflare.com/pages/configuration/headers/), [Workers headers](https://developers.cloudflare.com/workers/static-assets/headers/)).
- Repository:
  - `plugins/*/skills/*`: the four document-graph tools above are named in the supervisor, planner, capture-triage, digest, strategist, watcher-setup, research, technical-assessment, synthesis and Hermes coordinator skills;
  - `document-graph-core/graph_core/history/service.py`: run status is checked, while skill names are stored as free text;
  - `google_appscript/pipeline-decisions/src/LocalRuns.js`: device pairing, tokens and run reservations already live in the script.
- Neon (read-only, `production` branch, 23 Dec 2026):
  - `run_log` has 113 runs up to 7 Dec;
  - `pipeline_items`, `document_index` and `decisions` were last synced on 16 Oct, the last time the graph sync was run;
  - the free-text fields hold mixed values (details under Findings).
- Current build: `frontend/dist/assets/main-*.js` is 606 kB raw and 177 kB gzip; the CSS is 132 kB raw and 25 kB gzip.

## Findings

### Goals agreed
- **a.** The Apps Script web app no longer serves a front end.
- **b.** The front end is built from GitHub. Each build runs the tests first, fails if the app goes over a size budget, then deploys.
- **c.** The landing page gains blog-style articles on what Horology is, how it works and what it's for, and a top bar like IronPulse's.
- **d.** First goal: Horology works without MCP. **Changed the same day:** the document graph (with embeddings) and the gateway are required, and Supabase becomes a separate, optional custom MCP service (see section d).
- **e.** Each user deploys their own copy. The site only serves the front end and connects to the user's own Apps Script.
- **f.** The site guides people through four setup parts:
  1. Apps Script, Sheets and Drive;
  2. MCP: the document graph and gateway, on the user's own infrastructure;
  3. Hermes, a custom setup for tests and data analysis by agents;
  4. local setup, so Codex, Claude and Hermes run from the web page.
- **g.** Explore Pydantic on the MCP tools so agents write valid values.
- **h.** When the Apps Script changes in the repository, users are told to `clasp push`, or to update by hand if the Apps Script API isn't available to them.
- No shared MCP access: every user deploys their own.

### a. The Apps Script stops serving the workspace
- `doGet` keeps the bridge's sign-in page, which has to stay because Google only reports who is visiting on a page the script serves. Without `mode=signin`, the owner gets a short page linking to the site instead of `Workspace.html`.
- The Sheets menu item becomes "Open Horology". It asks for the email permission (what `checkBridgeAccount` does today), then opens `/app/` with `#horology_script=<this script's address>`, so nobody copies `/exec` addresses. `ScriptApp.getService().getUrl()` gives the address once the script is deployed.
- Removed: `Workspace.html`, `frontend/build.mjs`, the byte-for-byte rebuild check, and the `google.script.run` transport in `api.js`. `api.js` keeps two modes, bridge and sample data.
- Removing the page also removes a security concern: no HTML page from the script can then call its public functions, apart from the sign-in page.

### b. Builds on Cloudflare from GitHub
- The current `horology` project was created by Direct Upload, so it can't be connected to Git. A new project is needed, which gives a new address, and the bridge's trusted site address changes once more.
- Two Cloudflare routes, both building from GitHub with no token kept in GitHub:
  - **Pages with Git integration:** a build command, preview addresses for branches, and a `_headers` file.
  - **Workers static assets with Workers Builds:** Cloudflare's current recommendation for new Git-connected sites. It has the same build-on-push and `_headers` support, and a `workers.dev` address. IronPulse already runs as a Worker.
- The build command is the gate: unit tests, then `vite build`, then the size check. A failure at any step stops the deploy. Pull requests from forks don't get preview builds.
- **Size budget:**
  - The workspace is one 606 kB raw (177 kB gzip) script today, so a 500–600 kB raw limit would already fail.
  - What to measure: compressed size for each page's first load, plus a raw ceiling per file.
  - What would make it smaller: load each view only when it opens (Vite splits these automatically), keep icon imports by name, drop unused CSS, and give the landing page none of the workspace code.
  - Research other options only if the budget still can't be met.
- **Security headers** (`_headers`): a strict Content Security Policy that allows only the site itself plus `script.google.com` and `script.googleusercontent.com` for calls; no third-party scripts or analytics; framing denied; referrer off. Every user's session passes through this site's code, so a compromised build could act in anyone's workspace.
- **A custom domain** keeps the trusted address stable across any later Cloudflare change. Someone who hosts their own copy of the site adds its address to `ALLOWED_ORIGIN`.

### c. Landing page and articles
- Top bar modelled on IronPulse's (`IronPulse` repository), restyled for Horology rather than copied.
- Articles: what Horology is, how a Pipeline item moves through the stages, what agents do and don't do, what stays in your Google account, and when MCP is worth adding.
- The setup guides should be built from the repository's runbooks at build time, so the site and `docs/runbook` never disagree. The articles are written for the site; the runbooks stay the single source for steps.
- A short privacy page: the site stores nothing, has no analytics, and your data stays in your Google account (true today, and part of the trust model).

### d. MCP is required
- **Why not a Sheet instead:** a Runs tab could stand in for Neon's `run_log`, but Neon enforces what a Sheet can only ask agents to respect:

  | | Neon through MCP | Runs tab in the Pipeline |
  | --- | --- | --- |
  | Two agents claiming one item | Prevented by the database | Safe only if every claim goes through the Apps Script lock |
  | New register IDs | `reserve_id` gives each ID once | Highest ID plus one, read back afterwards: clashes caught, not prevented |
  | Writing the right register row | `check_register_write` refuses a mismatch | No equivalent without new script code |
  | Expired claims | Two-hour expiry in the database | Coded and checked by hand |
  | History | Runs linked to documents, entities and the item's timeline | A flat list |
  | Cloud agents | Signed in by the connector | Need a token, or local only |

  The options looked at for working without MCP, recorded for reference:
  - script actions with a `horology` command for agents;
  - the computer runner claiming and finishing runs itself;
  - Sheet-only claims.

  All of them trade guarantees for an easier setup, and that trade was rejected.
- **What each user deploys:**

  | Service | Status | Holds |
  | --- | --- | --- |
  | Document graph, with Neon and OpenRouter embeddings | Required | Run claims and outcomes, register IDs and write checks, document search, entities, topics, Sheet copies |
  | Gateway | Required | Capped Tavily and Firecrawl search and extraction, credit budgets and cache; Cloudflare Pages publishing stays optional inside it |
  | Custom MCP services | Optional | The user's own fixed, bounded tools. The author's Supabase metadata tools become the first one. |

- **Access is checked by each service, not by the gateway.** The gateway and the document graph each have their own sign-in and token tables, and each checks the shared `access` tables (user, service grant, workspace membership) on every request. Making the gateway required is about its tools, not about access.
- **Moving Supabase out of the gateway:**
  - `supabase_list_schema`, `supabase_describe_table` and `supabase_performance_summary` go to their own service, for example `mcp-servers/custom-supabase/`;
  - it uses the same sign-in, an `access.mcp_servers` row and its own grant;
  - the gateway's policy, image and `SUPABASE_METADATA_DSN` secret lose the Supabase parts.
  A short guide explains how to add a custom service on the same pattern: fixed tools, provider keys inside the service, a grant per user.
- **Where users can run the services:**
  - locally with Docker plus a free Neon database (`docs/runbook/mcp/document_graph_server.md` already covers the graph); agents on that machine reach it, cloud agents can't;
  - or on their own Google Cloud (Cloud Run, Secret Manager, a Google sign-in client), as the author does today, which cloud agents can reach.
- The skills keep calling `claim_item`, `finish_run`, `reserve_id` and `check_register_write` as they do now. No fallback path is needed.

### f. The four setup guides
1. **Apps Script, Sheets and Drive** (the complete path):
   - copy the Starter Pack's Pipeline;
   - clone the repository, `npm install`, `clasp login`, and turn on the Apps Script API;
   - `npm run setup`, which writes `.clasp.json`, pushes, and creates the deployment with access *Anyone*;
   - "Open Horology" from the Sheets menu;
   - the Set up page copies the registers and adds domains and folders;
   - triggers.
2. **MCP (required):** the document graph and the gateway, run locally with Docker or on the user's own Google Cloud. The existing `docs/runbook/gcp` and `docs/runbook/mcp` guides are rewritten for someone deploying their own copy, with their own Neon, OpenRouter, Tavily and Firecrawl keys, Google sign-in client and secrets. A section covers adding optional custom MCP services, with Supabase as the example.
3. **Hermes:** its own guide, keeping the Coordinator, Operator and Explorer profiles and permission limits.
4. **Local agents from the web page:** pairing the computer runner, agent paths and checks, and how runs started from the Computers page reach Codex, Claude and Hermes.
- The Set up page's "request MCP access" flow, `recordMcpAccessRequest` and `setMcpAccessStatus` are removed or become "set up your own".

### g. Pydantic on the MCP tools
- Neon's records show where values drift:
  - **Skill names** (`run_log.skills_used`) are free text. Entries include notes in brackets (`horology-supervisor (implementation route, no specialist)`), tools rather than skills (`google-sheets`, `anthropic-skills:chrome-browser`) and two names for one skill (`horology-synthesis`, `horology-synthesis-artifacts`).
  - **Document authors** (`documents.created_by_agent`) appear as `gtm-manager` and `code-sentinel` rather than skill names.
  - **Domains** (`documents.domain`) are blank or `welladino` in lowercase.
- Already checked today: the run status (`done`, `failed`, `released`) and `doc_type`.
- Proposal: Pydantic models for each tool's input, with allowed values taken from the canonical `workflow.yaml` and the skill list. They would reject unknown skill names and anything that isn't a skill. Domains would be matched against the workspace's Locations, with only letter case corrected.
- The graph sync job can check Sheet rows against the same models when copying them to Neon, and report bad rows rather than copying them silently.
- Pydantic cannot check what agents write to the Sheets, because those writes go through Google's Sheets connector and never touch our code. `check_register_write` already guards register rows before agents write them. Beyond that, the option is Apps Script checks on the Sheets.
- **Separate finding:** Neon's copies of the Sheets date from 16 Oct because the graph sync, which refreshes them along with the embeddings, hasn't been run since (confirmed by the author). They are refreshed on demand, not broken. The 37 copied items are all in one domain; if a fresh sync still shows that, the workspace points at an older Pipeline.

### What Neon holds, and what could go
Checked read-only on 23 Dec 2026 (`production` branch). Every table below is still read or written by current code in `document-graph-core`, `mcp-servers` or `jobs`, so none is leftover schema. The whole database is under 4 MB.

| Group | Tables | Used for | Rows | Under the new structure |
| --- | --- | --- | --- | --- |
| Sign-in and access | `access.*`, `gateway_auth.records`, `graph_auth.records` | Who may use each MCP service; OAuth clients and hashed tokens | 2 users, about 320 token records | Stays in every MCP deployment. Each user's own copy holds only their accounts. |
| Gateway budgets | `gateway_quotas.*` | Tavily and Firecrawl credit reservations and the one-hour cache | 98 reservations, 73 cached | Stays with the gateway. |
| Documents and search | `documents`, `document_chunks`, `document_embeddings`, `document_links` | The searchable document graph | 5 documents, 22 sections | Stays. This is the reason to run MCP. |
| Entities and topics | `entities`, `entity_*`, `relation_evidence`, `topics`, `section_topics` | Named things in documents, their relations and topic groups | 59 entities, 1 topic; last written 14 Oct | Stays with the graph. Small and lightly used. |
| Runs and IDs | `run_log`, `register_ids`, `register_reservations`, `graph_runs` | Run claims and outcomes, safe register IDs, one sync at a time | 113 runs, 108 reservations | Stays. Required for every user (section d). |
| Sheet copies | `pipeline_items`, `decisions`, `document_index`, `pipeline_events`, `run_outputs` | The sync's records pass: copies of the three Sheets, field-change history, documents linked to runs; read by `get_item_history` and `list_runs` | 37 items and 15 index rows from 16 Oct; `decisions`, `pipeline_events` and `run_outputs` empty | Stays. In use, but refreshed only when the graph sync runs; none has run since 16 Oct. Dropping it would remove item history from the graph. |
| Migrations | `alembic_version` | Schema version | 1 | Stays. |

- Dropping anything needs a decision first, then a backup branch in Neon, an Alembic migration and the matching code removed together, never a hand-run `DROP`.

### h. Telling users about updates
- One release number covers the site, the script, the skills and the MCP services, with release notes on GitHub.
- `app.ping` already returns `BRIDGE_VERSION`. The site shows a banner when the script is behind, saying what changed and how to update. The site keeps working with older scripts for a stated number of versions.
- **Updating the script:**
  - with clasp: `git pull` then `npm run update`, which runs the tests, pushes, and updates the existing deployment so its address stays the same. The exact clasp 3 command for updating a deployment by ID needs checking first.
  - without the Apps Script API: a single combined script file attached to the release, pasted into the editor. Build it only when someone needs it.
- **Sheet changes:** a release that adds tabs or columns ships a check on the Set up page that finds what's missing and offers to add it. Code updates alone don't change existing Sheets.
- **New users:** the Starter Pack's own script and Sheets are updated with each release, so they start current. Today it has neither the bridge nor the email permission.

## Recommendation
- Do the work in this order. Each step is usable on its own. The order was changed on 23 Dec 2026: shrinking comes first, because the new build would fail the budget straight away, and MCP comes last, because the author's MCP keeps working with Supabase in the gateway and nobody else can use it without being granted access.
  1. **Shrink the app** to meet the budget: split the views, slim the icons and add the size check. Done: see the [site size note](../notes/2026-12-23_site-size_note.md).
  2. **Site build and hosting:**
     - a new Cloudflare project (Workers static assets with Workers Builds) on its `workers.dev` address;
     - tests, size budget and `_headers` in the build;
     - point the bridge's trusted address at the new address;
     - retire the `horology-98s` upload project.
     Done: see the [Workers site note](../notes/2026-12-23_workers-site_note.md).
  3. **Retire the Apps Script workspace page:**
     - "Open Horology" in the Sheets menu;
     - `doGet` keeps sign-in only;
     - remove `Workspace.html`, `build.mjs` and `google.script.run`.
     Done and deployed: see the [retire the script page note](../notes/2026-12-23_retire-script-page_note.md).
  4. **Setup and updates:**
     - `npm run setup` and `npm run update` with clasp;
     - the version banner and release notes;
     - Sheet checks for new tabs and columns.
     Done: the author's script was updated to release 1 with `npm run update`. See the [setup and updates note](../notes/2026-12-23_setup-and-updates_note.md). Bringing the Starter Pack up to date moved to step 8.
  5. **Site content:** the top bar, the articles, the four setup guides built from the runbooks, and the privacy page.
     Done as one blog instead of runbook-built guides; the MCP setup post is completed in step 7. See the [site content note](../notes/2026-12-23_site-content_note.md).
  6. **Pydantic on the MCP tools,** with the sync job's row checks. Run the graph sync first so the Sheet copies are current.
  7. **MCP for every user:** move the Supabase tools into their own custom service, then rewrite the MCP guides for self-deployment (local Docker or Google Cloud), including the custom-service pattern.
  8. **Remove live identifiers from the public repository,** last by the author's choice: `ORIGINAL_WEB_APP_URL`, `ORIGINAL_PIPELINE_SHEET_ID` and similar constants in `pipeline-decisions/src/Config.js` and `clickup-sync/src/Config.js`. Then make a new deployment so the published address stops working, since Git history keeps the old one. In the same step, bring the Starter Pack's Pipeline up to date by running `npm run setup` against its script.
  - **Test and security gaps,** found on 23 Dec 2026; nothing written yet:
    - GitHub CI runs only the Python tests. The site tests run in the Cloudflare build and the Apps Script tests run before `npm run setup` and `npm run update`, but neither runs in CI.
    - The computer runner's 45 tests (`scripts/ops/local_worker/tests`) run in no automatic check. `pytest tests/` skips them, and from the repository root they fail to import; they pass from their own folder.
    - `frontend/test_browser.py` still tests the retired `Workspace.html`. Rewrite it for `/app/` and `/demo/`, or remove it.
    - npm packages aren't audited in CI: run `npm audit` for `frontend/` and the Apps Script project. The Apps Script project has no `package-lock.json`, so its packages beyond clasp aren't pinned and can't be audited.
    - The repository has no `.github/dependabot.yml`. Dependabot runs from the repository's settings, so check which folders it watches, `frontend/` included.
- Keep out of this work: ClickUp Sync, which stays personal. Hermes keeps its profile boundaries.

## Decided on 23 Dec 2026
- **Size budget, measured gzip-compressed for what each page loads first (its HTML, JS and CSS):**
  - the landing page and articles at most 50 kB;
  - `/app/` and `/demo/` at most 150 kB, against 202 kB today;
  - any single file at most 500 kB uncompressed, to catch one oversized file.
  Compressed size is what a phone actually downloads; per page keeps the landing page from carrying the workspace.
- **No custom domain for now.** The bridge trusts the new Cloudflare address directly.
- **Workers static assets with Workers Builds** for the new Cloudflare project. It's Cloudflare's current recommendation for new Git-built sites, it supports `_headers`, and IronPulse already runs this way. Its address is `<name>.<account subdomain>.workers.dev`.
- **clasp commands, checked against clasp 3.4.1 on the author's script:**
  - `clasp list-deployments` lists each deployment's ID;
  - `clasp update-deployment <deployment ID> -d "<release>"` creates a new version and moves the existing deployment to it, so the `/exec` address stays the same;
  - `clasp create-deployment` makes a first deployment.
  Access and *Execute as* come from `appsscript.json`, which now says `ANYONE_ANONYMOUS`.
- **clasp only handles code, never Sheets.** The user copies the Starter Pack's Pipeline first, with a one-click `…/copy` link. The copy brings its own bound script, whose Script ID setup then uses. The Set up page copies the other registers. `clasp create --type sheets` would only make a blank spreadsheet, and building every tab from code isn't worth it.
- **Older scripts:** the site supports the current script release and the one before it. An older script gets an "update your workspace" screen with the steps instead of the workspace.
- **Local MCP is acceptable.** A user who runs MCP only on their own machine can't use cloud agent sessions; the guide says so rather than steering everyone to Google Cloud.
- **No graph sync schedule for now.** The author runs it by hand.
- **Setup starts from `git clone`.** One clone serves all four guides: the Apps Script code, the computer runner, the skills, and the MCP and Hermes deployments.
  - setup: `npm install`, `clasp login`, open the copy link, then `npm run setup`, which asks for the copy's Script ID, writes `.clasp.json`, pushes, creates the deployment and prints the `/app/` link;
  - updates: `git pull`, then `npm run update`, which runs the tests, pushes and runs `update-deployment`.

## Open Questions
- **Pipeline copy:** after the next sync, check that `pipeline_items` reflects the current Pipeline rather than an older one.
