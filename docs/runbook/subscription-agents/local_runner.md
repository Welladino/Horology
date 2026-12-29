# Local runner: connect a computer from the Computers page

## Purpose

Lets **Request run** on a Pipeline item start Claude Code, Codex or Hermes on your own computer. The workspace page cannot start programs on a computer itself, so a small runner on that computer checks the workspace for queued work. All connections go out from the computer, and it opens no port.

The **Computers** page in the workspace (menu → Computers, or `#computers`) has four parts:
- check whether the runner is running;
- create a one-time connection command;
- see each connected computer;
- see each agent's status and location on each computer. Select an agent to change its location and see its checks. Hermes is optional and shows **Not set up** until its container exists.

## Prerequisites

On the computer that will run agents:
- A Horology checkout with its `.venv` set up (`python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`, or as in [setup](../setup/)).
- Claude Code or Codex installed and signed in, or Hermes set up in Docker ([Hermes setup](../docker/hermes_setup.md)).
- Your document graph's address saved on the workspace's **MCP** page (or in `HOROLOGY_GRAPH_URL` on this computer). A graph on this computer has no sign-in; for one in your cloud, the first run prints a sign-in link, and a new address needs a new sign-in.

## Connect a computer

1. Open the workspace, go to **Computers** and select **Connect a computer**. Enter a **Computer name** and the **Horology folder** on that computer (for example `~/Horology`).
2. Select **Create connection command**, then **Copy command**. The code in it works once and expires after 10 minutes.
3. Paste it into Terminal on that computer and press Return. It has this shape:

   ```bash
   cd ~/'Horology' && HOROLOGY_WORKER_ENABLE=1 .venv/bin/python scripts/ops/computer-runner/poll.py --pair ABCD-1234 --url '<workspace web app URL>'
   ```

4. It connects to the document graph, which can take up to a minute while the service starts. If the graph sign-in is missing or has lapsed, it prints a sign-in link; open it in a browser. Until the graph is connected, the computer still checks in and reports its agents, but any run it is given is released with a message.
5. Leave the window open.

**Expected result:**
- Terminal prints `Connected this computer as "<name>"` and then `Runner connected. It stays running while this window is open and checks for work every 30 seconds.`.
- Within a minute the computer appears on the Computers page as **Connected**, with a status for each agent (**Ready**, **Not signed in** or **Not found**) and for the document graph (**signed in** or **sign-in needed**).

The connection is saved in `.auth/local-worker.json` (user-only permissions, ignored by git). The workspace keeps only a hash of the computer's token.

## Set where each agent is installed

The runner looks in `PATH` and the usual install folders, and lists what it finds on the Computers page:
- `~/.local/bin`
- `~/.claude/local`
- `/opt/homebrew/bin`
- `/usr/local/bin`
- npm, bun, volta and nvm folders
- `/Applications/Docker.app/Contents/Resources/bin`, for Hermes

Select the agent on the computer's card. To use a found location, select **Use …**. To find one yourself, select **Copy a prompt to find it**, paste the prompt into Claude Code or Codex, and paste the path it gives back. Then select **Save**.

The runner rechecks within about a minute of a change, and every 10 minutes otherwise.

The runner only starts a file that meets all of these:
- the path is absolute, or starts with `~/`;
- the file exists and is executable;
- the file is named `claude` (for Claude Code), `codex` (for Codex) or `docker` (for Hermes).

Hermes runs in Docker, so its location is the `docker` command. The runner reaches Hermes with `docker exec` in the `horology-hermes` container; on each check-in it reports Hermes as **Ready**, **Not running** (Docker or the container is down) or **Not found** (no Docker). A computer without a Hermes container or a saved location shows **Not set up** instead, and doesn't count as needing attention.

If a saved path stops working, runs for that agent fail with a message pointing to the Computers page, and the runner does not fall back to another copy.

## Agent checks and Check now

Selecting an agent on a computer's card opens its panel, with its location and its checklist. For Hermes, the panel also lists Coordinator, Operator and Explorer, with how many connections each has to fix. **Check now** asks the runner for the deeper checks at its next check-in (within 30 seconds); they take about a minute. They only read:

| Agent | Checks |
| --- | --- |
| Claude Code | Signed in; Horology document graph connector in `claude mcp list`, and the gateway if you added it; Horology plugins in `claude plugin list` (a note for now) |
| Codex | Signed in; the same connections in `codex mcp list`; Horology plugins in `~/.codex/plugins/cache` (a note for now) |
| Hermes | Docker and the container; the three profiles and their gateways; the installed `horology-supervisor` skill against this folder's copy; `hermes mcp test` for each enabled connection of Coordinator and Operator; `modal app list` with Explorer's credentials |

A check that fails shows a short fix with a command to copy or a dashboard link. The row then shows **N to fix** until the next Check now. Nothing is set up from the page, and no key or token passes through the workspace.

## Hermes runs

**Request run** on a Hermes item claims the run as Hermes/Local, like any local run, then sends Coordinator one fixed message naming only the Pipeline ID and run ID:

```text
hermes chat -q "<dispatch item N with run R-n>" --oneshot -Q    (inside horology-hermes, default profile)
```

Coordinator creates the Operator Kanban task with that run ID, following the [dispatch adapter](../../../scripts/ops/hermes/horology_supervisor_dispatch.md). The runner checks the task on Hermes's board (`hermes kanban show`), records its ID on the request and closes the ticket. Operator owns the run from there and calls `finish_run`; the item page shows the Kanban task and a link to the Hermes dashboard.

If Hermes isn't running, the run fails before any message is sent. If Coordinator creates no task (for example, one is already open for the item), the runner releases its claim and the request shows **Failed** with the reason.

## Start it again later

After a restart or after closing the window, copy the start command from the computer's card and paste it into Terminal. If Horology is in another folder, select **Change folder** first. The folder is remembered for each computer, in that browser only. It is the same command without `--pair`:

```bash
cd ~/'Horology' && HOROLOGY_WORKER_ENABLE=1 .venv/bin/python scripts/ops/computer-runner/poll.py
```

## Check that the runner is running

The top of the Computers page says whether the runner is running and when it last reported. **Check the runner** waits for a new report, for up to 75 seconds, and says which computers answered.

The browser can't look at a computer directly. The runner reports to the workspace every 30 seconds, and every 60 seconds during a run, and the page reads those reports.

Expected result: **The runner is running on** your computer. If there is no answer, start the runner in Terminal and check again.

## Graph tasks from the Knowledge page

The runner also takes two tasks from the Knowledge page. It runs them with its own document-graph sign-in, so they use no agent and no model tokens.

- **Sync now** (Knowledge → Documents): starts the Document Index sync. The Graph Sync Status column fills in as documents finish; refresh the Documents page after a few minutes.
- **Load relationships** (Entities view): reads the most-mentioned entities and how they relate, and rewrites the Document Index's **Entity links** and **Entity sources** tabs. Don't edit those two tabs by hand; the next load replaces them.

Expected result: the runner window prints `Running graph task: sync…` then `Graph task sync finished.`, and the Knowledge page shows the result. If the computer isn't signed in to the graph, the buttons stay off and the page says so; sign in as described in [Connect a computer](#connect-a-computer). A task that no computer finishes within 15 minutes shows as failed and can be requested again.

## Stop, disconnect, recover

- **Stop taking work:**
  - Ctrl+C in the runner's window stops that computer.
  - This doesn't always end a session that has already started, so review it separately. A stopped runner can't report a result, so the item can stay at *Run claimed* until you select **Release request**.
- **Disconnect** removes the computer. Its next check-in is refused and the runner exits with an error. Connect it again with a new code.
- **Code expired or wrong:** after five wrong tries the code stops working. Create a new command.
- **"Not connected" during a long run:** the runner checks in every 60 seconds while an agent runs. If the computer sleeps, check-ins pause.
- **"Document graph not connected":** stop the runner and run `.venv/bin/python scripts/ops/computer-runner/poll.py --graph-login`, open the printed link, then start the runner again.
- **A run fails or the connection drops:** the runner marks that request *Failed*, prints the reason, and keeps waiting for work. You can request the item again.
- **The runner stopped during a run:** it keeps the run in progress in `.auth/local-worker-run.json`. At its next start:
  - if the run claim is still valid, it keeps it and says so;
  - if the claim has expired, it closes the request and prints `Closed the unfinished run…`;
  - if the graph cannot be reached, it tries again at the following start.
- **Request run is off with "Waiting on #N":** the item's **Depends on** column lists an item that isn't Completed. Wait for it, or clear that cell in the Pipeline sheet to run the item now. The supervisor skips such items the same way.
- **Continue a stopped run:** the item page shows the request as **Stuck**. Select **Release request**, then **Request run**. If this computer still holds a valid claim for the item that no agent started, the runner prints `Continuing run R-…` and starts the agent on that run instead of claiming a new one. A claim lasts two hours.
- **A request stays at *Picked up* or *Run claimed*:** select **Release request** on the item page. This closes only the workspace request. A claim held elsewhere, or one an agent already started, still blocks the item until it finishes or expires; a new request in that time is released with "Another run holds this item".

## Check without starting

```bash
.venv/bin/python scripts/ops/computer-runner/poll.py --check
.venv/bin/python scripts/ops/computer-runner/poll.py --probe
```

`--check` inspects local prerequisites only. `--probe` connects to the graph and reads the queue's health without taking work.

## Tests

```bash
cd scripts/ops/computer-runner && ../../../.venv/bin/python -m unittest discover -s tests
cd google_appscript/pipeline-decisions && npm test
```
