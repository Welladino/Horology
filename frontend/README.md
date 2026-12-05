# Horology workspace sandbox

Open the [built workspace](../google_appscript/pipeline-decisions/src/Workspace.html) in a browser for the standalone preview. With no Apps Script bridge it uses fictional Pipeline items. Run requests and decision outcomes stay in memory and reset on reload. For development, use Node 22.12+ or Node 24 and run the following commands from `frontend/`.

```sh
npm ci
npm run dev
```

`npm run build` packages Vue, JavaScript and CSS into `google_appscript/pipeline-decisions/src/Workspace.html`. `npm test` verifies that rebuilding reproduces that file. Run `python test_browser.py` from `frontend/` with Python Playwright and Chromium for desktop and mobile interaction tests. Run `npm test` in both Apps Script project directories for their server tests.

The unchanged web app URL opens the classic workspace. After owner review and a separate deployment, `?ui=vue` opens the Vue workspace. The spreadsheet menu offers both entries. The Vue review form passes the version returned by getDecisionReview to submitDecisionReview, including the selected outcome, wording and note. The server owns validation and application. The classic workspace also supports revising prior decisions, folder browsing and item editing.

## Local runner prototype

The default configuration disables both the request queue and the local process. Test the worker offline from the repository root with:

```sh
python scripts/ops/claude/local_worker/test_worker.py
```

The prototype supports Ready Pipeline items assigned to Claude Code or Codex when Run location is Local or empty. Items awaiting a decision cannot be launched. The Apps Script transport and CLI handoff are experimental. Owner authentication, Google web app redirects, graph credentials and actual CLI dispatch require separate verification in a disposable sandbox. Fixture tests run offline with synthetic data.

For a future opt-in sandbox, deploy and verify the worker in a disposable environment before enabling the request queue. Keep the Apps Script web app owner-only. Set the Script Properties `LOCAL_RUN_ENABLED` to `true` and `LOCAL_WORKER_TOKEN` to a dedicated high-entropy secret. The foreground Python worker at `scripts/ops/claude/local_worker/poll.py` requires the repository's MCP SDK version (`mcp` 2.2.0), `httpx` and the SDK's `httpx2` client. It reads `HOROLOGY_WORKER_ENABLE` (literal `1`), `HOROLOGY_WORKER_WEB_URL` (owner-only execution URL), `HOROLOGY_WORKER_GOOGLE_OAUTH` (owner access token), `HOROLOGY_WORKER_GRAPH_OAUTH` (authorized graph access token) and `HOROLOGY_WORKER_TOKEN` (matching secret). Provision the tokens outside the worker. The worker excludes them from child processes. Run from a dedicated local Horology checkout with the supervisor skill available to the selected CLI. The prototype uses that checkout as its working directory. Confirm a fresh worker poll before submitting the first request.

An explicit request creates one queued ticket per item in Script Properties under the script lock. A poll reserves one ticket. The worker rereads the item, checks recent active runs, obtains the atomic supervisor claim, and verifies the assignment again before invoking the fixed local CLI adapter. The child receives only the numeric item ID and validated run ID. The Codex adapter runs noninteractively with the `workspace-write` sandbox and approval policy `never`. Live execution approvals and cancellation are outside the workspace prototype's scope. The item session owns its completion report. The worker records a failed launch if process creation fails. After the session exits it reads the durable run outcome and asks for review. The launch request never updates Pipeline status or approves a proposal.

The UI refreshes run status every 15 seconds while the Pipeline item is open. Use **Refresh status** to check immediately. The worker is shown as offline if its last poll is at least 90 seconds old. A long-running CLI process can exceed that interval. A reserved or claimed ticket after an interruption requires manual reconciliation with the graph and local session. A review with an unconfirmed run blocks another request. A confirmed closed run, release or failure can be requested again only while the item is eligible. Script Properties keep only the latest ticket for each item. Graph history remains authoritative. Disable `LOCAL_RUN_ENABLED` and stop the foreground process to stop intake. Review any already launched session independently.

## Knowledge and shared UI

The Vue workspace has a Knowledge page with searchable Pipeline, decision, and document records, a keyboard-accessible relationship map, and a list alternative. `getWorkspaceKnowledge` reads explicit relationships from the three Sheets; it does not connect to a database or fetch Drive document contents. Graph Inclusion and indexing state do not hide valid Document Index records. Missing/ambiguous links are reported, and large graphs are bounded to 500 nodes and 1,500 edges.

Shared buttons, text inputs, status badges, cards, and empty states live in `src/components/`. The classic URL remains available; the new interface uses `?ui=vue`.

## Authorize and start the local runner

Run these commands from the repository root using the Python environment that has the MCP dependencies. CLI sign-ins and MCP connections belong to the local user. The runner explicitly points each CLI at the supervisor skill in this checkout.

```sh
.venv/bin/python scripts/ops/claude/local_worker/poll.py --graph-login
.venv/bin/python scripts/ops/claude/local_worker/poll.py --config .auth/local-worker.json --google-clasp-auth ~/.clasprc.json --check
.venv/bin/python scripts/ops/claude/local_worker/poll.py --config .auth/local-worker.json --google-clasp-auth ~/.clasprc.json --probe
HOROLOGY_WORKER_ENABLE=1 .venv/bin/python scripts/ops/claude/local_worker/poll.py --config .auth/local-worker.json --google-clasp-auth ~/.clasprc.json
```

The private configuration contains `HOROLOGY_WORKER_WEB_URL` and `HOROLOGY_WORKER_TOKEN`; the token must match the Apps Script `LOCAL_WORKER_TOKEN` property. Set `LOCAL_RUN_ENABLED=true` only when ready to accept explicitly queued requests. Keep configuration and graph OAuth credentials in ignored `.auth/` files with user-only permissions. The selected clasp refresh credentials obtain Google access tokens in memory; graph OAuth refresh credentials stay in `.auth/local-worker-graph.json`. Do not share or commit these files.

`--check` inspects local prerequisites without contacting the queue. `--probe` initializes the graph connection and reads authenticated queue health without reserving work or updating the heartbeat. An enabled foreground worker polls every 30 seconds and processes one request at a time. Stop it with Ctrl+C; disabling `LOCAL_RUN_ENABLED` stops new intake but does not cancel a child already running. No login-startup service is installed.
