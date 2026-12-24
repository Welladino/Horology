# Horology workspace sandbox

Open the [built workspace](../google_appscript/pipeline-decisions/src/Workspace.html) in a browser for the standalone preview. With no Apps Script bridge it uses fictional Pipeline items. Run requests and decision outcomes stay in memory and reset on reload. For development, use Node 22.12+ or Node 24 and run the following commands from `frontend/`.

```sh
npm ci
npm run dev
```

`npm run dev` serves the public site: the landing page (`index.html`) at `/` and the workspace (`demo/index.html`) at `/demo/`, running on sample data. `npm run build:site` writes that site to `dist/` for Cloudflare Pages ([landing page runbook](../docs/runbook/setup/landing_page.md)).

`npm run build` packages Vue, JavaScript and CSS into `google_appscript/pipeline-decisions/src/Workspace.html`. `npm test` verifies that rebuilding reproduces that file. Run `python test_browser.py` from `frontend/` with Python Playwright and Chromium for desktop and mobile interaction tests. Run `npm test` in both Apps Script project directories for their server tests.

The unchanged web app URL opens the classic workspace. After owner review and a separate deployment, `?ui=vue` opens the Vue workspace. The spreadsheet menu offers both entries. The Vue review form passes the version returned by getDecisionReview to submitDecisionReview, including the selected outcome, wording and note. The server owns validation and application. The classic workspace also supports revising prior decisions, folder browsing and item editing.

## Local runner

Connecting a computer, setting agent locations, and starting, stopping and recovering the runner are in the [local runner runbook](../docs/runbook/subscription-agents/local_runner.md). The page is `src/views/Computers.vue`; the queue and computer records are in `google_appscript/pipeline-decisions/src/LocalRuns.js`; the runner is `scripts/ops/local_worker/`.

An explicit request creates one queued ticket per item in Script Properties under the script lock. The runner asks for work with `next`, which also returns the agent locations saved for that computer. It rereads the item, checks recent active runs, obtains the atomic supervisor claim, and verifies the assignment again before invoking the fixed CLI adapter. The adapter uses the location this computer checked. The child receives only the numeric item ID and the validated run ID. The Codex adapter runs noninteractively with the `workspace-write` sandbox and approval policy `never`. While the CLI runs, the runner checks in every 60 seconds. After the session exits, the runner reads the durable run outcome and asks for review. The launch request never updates Pipeline status or approves a proposal. Cancelling a running session from the workspace is not supported.

## Set up

The Set up page (`#setup`, `src/views/Setup.vue`) opens from the **Set up** button at the right of the top bar on every page, not from the menu. The button shows a progress ring and the count of steps done, such as 2/5, and a tick with "Set up" when all five are done. The page lists the steps on the left (copy the files, domains and folders, sharing, MCP access, a connected computer) and shows the selected one on the right. The folders step uses `src/components/SetupFolders.vue`, a tree of Locations where you add domains, businesses and folders, copy their links and remove the example rows. It calls `getSetupStatus`, `copySetupFiles`, `addSetupFolder`, `setSetupFolderLink`, `removeSetupExamples`, `updateSetupDropdowns` and `setSetupShared` in `Setup.js`, and the top bar calls `getSetupProgress`. The MCP page reads the sharing tick from it and links back to it.

The Guide page (`#guide`, `src/views/Guide.vue`) explains how Horology works. It is in the menu and linked from Set up. Its sheet pictures are drawn from example data.

## Knowledge and shared UI

The Vue workspace has a Knowledge page with searchable Pipeline, decision, and document records, a keyboard-accessible relationship map, and a list alternative. `getWorkspaceKnowledge` reads explicit relationships from the three Sheets; it does not connect to a database or fetch Drive document contents. Graph Inclusion and indexing state do not hide valid Document Index records. Missing/ambiguous links are reported, and large graphs are bounded to 500 nodes and 1,500 edges.

## Pages

The Pages page (`#pages`, `src/views/Pages.vue`) lists the private pages agents have published, newest first and grouped by month, with a link to each page and to its Pipeline item. `getPublishedPages` in `google_appscript/pipeline-decisions/src/Pages.js` reads the Document Index's **Pages** tab by column name ([workspace records](../docs/architecture/subscription-agents/workspace-records.md)). Only `https` addresses are shown as links.

Where code goes in `src/`:

| Folder | Holds |
| --- | --- |
| `views/` | One file per page |
| `components/ui/` | Small shared pieces: buttons, inputs, chips, badges, cards, empty and loading states |
| `components/layout/` | The frame around pages: title bar, menu, panels, toasts, update notice |
| `components/mobile/` | The phone dock and the phone list's groups and rows |
| `components/<page>/` | Parts used by one page: `pipeline/` (items and decisions), `knowledge/`, `folders/`, `goals/`, `guide/` |
| `composables/` | Shared Vue state and behaviour, such as `useWorkspace` and `useToasts` |
| `features/` | Plain functions and data: server calls, sample data, status rules and colours |

Page actions such as Refresh, New item and Edit item sit in the secondary bar as black icon buttons (`IconAction.vue`), with their label as a tooltip. The classic URL remains available; the new interface uses `?ui=vue`.
