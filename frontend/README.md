# Horology workspace sandbox

The demo runs on made-up Pipeline items. Run requests and decision outcomes stay in memory and reset on reload. For development, use Node 22.12+ or Node 24 and run the following commands from `frontend/`.

```sh
npm ci
npm run dev
```

`npm run dev` serves the public site: the landing page (`index.html`) at `/` and the workspace (`demo/index.html`) at `/demo/`, running on sample data. `npm run build:site` writes that site to `dist/` for its Cloudflare Worker ([landing page runbook](../docs/runbook/setup/landing_page.md)).

`npm run ci` runs the tests, builds the site and checks its size, as Cloudflare does before publishing. The script's own tests are in `google_appscript/pipeline-decisions/`. Every suite is in [tests and audits](../docs/runbook/testing/running_tests_and_audits.md).

The workspace is at `/app/` and talks to the owner's own Apps Script. The review form passes the version returned by getDecisionReview to submitDecisionReview, including the selected outcome, wording and note. The server owns validation and application.

## Local runner

Connecting a computer, setting agent locations, and starting, stopping and recovering the runner are in the [local runner runbook](../docs/runbook/subscription-agents/local_runner.md). The page is `src/views/Computers.vue`; the queue and computer records are in `google_appscript/pipeline-decisions/src/LocalRuns.js`; the runner is `scripts/ops/computer-runner/`.

An explicit request creates one queued ticket per item in Script Properties under the script lock. The runner asks for work with `next`, which also returns the agent locations saved for that computer. It rereads the item, checks recent active runs, obtains the atomic supervisor claim, and verifies the assignment again before invoking the fixed CLI adapter. The adapter uses the location this computer checked. The child receives only the numeric item ID and the validated run ID. The Codex adapter runs noninteractively with the `workspace-write` sandbox and approval policy `never`. While the CLI runs, the runner checks in every 60 seconds. After the session exits, the runner reads the durable run outcome and asks for review. The launch request never updates Pipeline status or approves a proposal. Cancelling a running session from the workspace is not supported.

## Set up

The Set up page (`#setup`, `src/views/Setup.vue`) opens from the **Set up** button in the top bar, which shows a progress ring and the count of steps done. It shows the three steps the workspace can check (your files, your folders, your agent), in the style of the setup guide, each with a button to where it is done and a **Check** button. Fixes such as removing the example rows appear only when needed. It calls `getSetupStatus`, `copySetupFiles`, `removeSetupExamples`, `updateSetupDropdowns`, `getSheetCheck` and `addMissingSheetParts`; the top bar calls `getSetupProgress`. The guide is on the site's `/setup/` pages (`content/setup-guide.md`), and explanations are in the blog.

## Knowledge and shared UI

Knowledge has Documents, grouped by the Pipeline item each was written for, and Entities, the map of what the documents mention. A trace panel shows how any item, decision or document links to the others. The script sends rows from the three Sheets (`getRows`) and `src/features/knowledge.js` works out the explicit relationships in the browser; it does not connect to a database or fetch Drive document contents. Graph Inclusion and indexing state do not hide valid Document Index records. Missing/ambiguous links are reported, and large graphs are bounded to 500 nodes and 1,500 edges.

## Artifacts

The Artifacts page (`#artifacts`, `src/views/Artifacts.vue`) lists what agents made for the user to open, newest first and grouped by month: pages, notebooks, Sheets, slides, images and data files, each with its type, a link and its Pipeline item. `buildPages` in `src/features/lists.js` reads the Document Index's **Pages** tab by column name ([workspace records](../docs/architecture/subscription-agents/workspace-records.md)). The tab, its row type `page` and the old address `#pages` keep their first name. Only `https` addresses are shown as links.

Where code goes in `src/`:

| Folder | Holds |
| --- | --- |
| `views/` | One file per page |
| `components/ui/` | Small shared pieces: buttons, inputs, chips, badges, cards, empty and loading states |
| `components/layout/` | The frame around pages: title bar, menu, panels, toasts, the Update button and steps |
| `components/mobile/` | The phone dock and the phone list's groups and rows |
| `components/<page>/` | Parts used by one page: `pipeline/` (items and decisions), `knowledge/`, `folders/`, `goals/` |
| `composables/` | Shared Vue state and behaviour, such as `useWorkspace` and `useToasts` |
| `features/` | Plain functions and data: server calls, working pages out from Sheet rows, sample data, status rules and colours |

Page actions such as Refresh, New item and Edit item sit in the secondary bar as black icon buttons (`IconAction.vue`), with their label as a tooltip.
