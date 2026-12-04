# Horology workspace sandbox

Open the committed `../src/Workspace.html` in a browser for the standalone preview. With no Apps Script bridge it uses two fictional items. Run requests and decision outcomes stay in memory and reset on reload. For development use Node 22.12+ or Node 24, run `npm ci` here, then `npm run dev`. The views, components, composables and feature modules follow the Article Aggregator frontend layout.

`npm run build` packages Vue, JavaScript and CSS into the single Apps Script HTML file. `npm test` verifies that rebuilding reproduces it. Run `python test_browser.py` with Python Playwright and Chromium for desktop and mobile interaction tests. Run `npm test` in both Apps Script project directories for their server tests.

The unchanged web app URL opens the classic workspace. After owner review and a separate deployment, `?ui=vue` opens the Vue workspace. The spreadsheet menu offers both entries. The Vue review form passes the version returned by getDecisionReview to submitDecisionReview, including the selected outcome, wording and note. The server owns validation and application. The classic workspace also supports revising prior decisions, folder browsing and item editing.

## Claude Code Local prototype

The default configuration disables both the request queue and the local process. Test the worker offline from the repository root with:

```sh
python scripts/ops/claude/local_worker/test_worker.py
```

The production transport is experimental. Real owner authentication, Google web app redirects, graph credentials and Claude CLI dispatch require separate verification in a disposable sandbox. No setup or deployment runs as part of the build or tests. Never use production credentials for fixture tests.

For a future opt-in sandbox, keep the Apps Script web app owner-only. The two Script Properties are LOCAL_RUN_ENABLED (literal true) and LOCAL_WORKER_TOKEN (a dedicated high-entropy secret). The foreground Python worker at scripts/ops/claude/local_worker/poll.py requires the repository's MCP SDK version (mcp 2.2.0), httpx and the SDK's httpx2 client. It reads HOROLOGY_WORKER_ENABLE (literal 1), HOROLOGY_WORKER_WEB_URL (owner-only execution URL), HOROLOGY_WORKER_GOOGLE_OAUTH (owner access token), HOROLOGY_WORKER_GRAPH_OAUTH (authorized graph access token), and HOROLOGY_WORKER_TOKEN (matching secret). Tokens are provisioned outside the worker and are excluded from the Claude child environment. Run only from a dedicated local Horology checkout with the supervisor skill available to the CLI; the prototype uses that checkout as its working directory. It has no listener, credential refresh, startup registration or installer.

An explicit request creates one queued ticket per item in Script Properties under the script lock. A poll reserves one ticket. The worker rereads the item, checks recent active runs, obtains the atomic supervisor claim, and verifies the assignment again before invoking the fixed local CLI adapter. The child receives only the numeric item ID and validated run ID. The item session owns its completion report. The worker records a failed launch if process creation fails. After the session exits it reads the durable run outcome and asks for review. The launch request never updates Pipeline status or approves a proposal.

The UI shows the most recent request per item and the worker's last poll freshness (90 seconds). While a long CLI process runs there may be no recent poll. Refresh the item for current state. A reserved or claimed ticket after an interruption requires manual reconciliation with the graph and local session; the worker does not replay it on restart. A review with an unconfirmed run blocks another request. A confirmed closed run, release or failure can be requested again only while the item is eligible. Script Properties keep only the latest ticket for each item; graph history remains authoritative. Disable LOCAL_RUN_ENABLED and stop the foreground process to stop intake. An already launched session must be reviewed independently.
