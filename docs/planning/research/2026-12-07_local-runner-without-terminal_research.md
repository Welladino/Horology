# Research Brief

## Topic
- local-runner-without-terminal

## Question
- How can the founder connect their own computer to the workspace UI, so that **Request run** starts Claude Code or Codex locally, without opening a terminal to set up, start or look after the runner?

## Summary
- The current design is sound: the UI runs on script.google.com, which cannot reach `localhost`, so the computer must poll the Apps Script queue. The friction comes from how the poller is installed, authorised and kept running, not from the protocol.
- Recommended: a double-click installer that registers the existing poller as a per-user login item, and pairs it with a short code shown in the UI. Polling costs no model usage; a model session starts only when a run is queued. That keeps to the reason behind the earlier "no always-on loop" decision.
- Separately, the worker needs a heartbeat during runs, cancellation and a capability report. Without them the UI shows "offline" while an agent is working and cannot stop a run.

## Sources
- `google_appscript/pipeline-decisions/src/LocalRuns.js`: the ticket queue in Script Properties, `doPost` actions `health` / `poll` / `read` / `report`, and the 90-second online window.
- `scripts/ops/claude/local_worker/`:
  - `poll.py`: foreground loop with flags `--check`, `--graph-login`, `--probe` and `--config`;
  - `worker.py`: fixed `claude -p … --permission-mode auto` and `codex exec --sandbox workspace-write` launchers;
  - `google_auth.py`: owner OAuth taken from the clasp credentials;
  - `graph_auth.py`.
- `frontend/README.md` (runner notes) and `docs/architecture/subscription-agents/apps-script.md`.
- Earlier decision (2026-10-15): no launchd or always-on local loop, because the founder does not want to burn usage. This was a usage concern, not a ban on background processes.

## Findings

### What a person has to do today
1. Clone the repo and create the Python virtual environment.
2. Turn on the queue in Script Properties.
3. Copy `LOCAL_WORKER_TOKEN` into `.auth/local-worker.json`.
4. Point the worker at clasp credentials for Google OAuth.
5. Run `--graph-login` for the document graph.
6. Start `poll.py` with `HOROLOGY_WORKER_ENABLE=1` in a terminal and leave that terminal open.

If the laptop sleeps, the terminal closes or the session ends, the runner is gone and the UI only says "Worker offline".

### Gaps that remain after setup
- **No heartbeat while the CLI runs:** `run_cli` waits on the subprocess, so a 20-minute run looks offline after 90 seconds.
- **No cancel:** nothing stops a run from the UI.
- **No progress:** the UI sees only the final report.
- **No capability report:** the UI cannot tell whether `claude` or `codex` is installed. On this machine `claude` is on the PATH as a shell alias and `codex` is not installed.
- **Single worker, single token:** no notion of which computer claimed the run.

### Options for starting the runner

| Option | What the founder does | Model usage while idle | Notes |
| --- | --- | --- | --- |
| A. Login item via a double-click installer (recommended) | Double-click "Install Horology Runner", enter the pairing code from the UI, approve the Google sign-in in the browser | None; an HTTPS poll every 30 s | Uses a per-user `~/Library/LaunchAgents` entry, which restarts on login and after a crash. Uninstall is the same installer with "Remove". Needs no admin rights. |
| B. Small menu-bar app (Swift or Tauri) wrapping the poller | Open the app once; it shows connected or offline, current run, Stop and Quit | None | Best experience, but the most build work. An unsigned build needs "Open" from the context menu once, and distribution to others needs signing and notarisation. Could follow A later. |
| C. Claude Code desktop scheduled task or routine that checks the queue | Create the schedule once in the app | One model session per tick | This is what the earlier decision avoided. Acceptable only with a long interval as a fallback. |
| D. Cloud runs (Claude Code or Codex cloud sessions) started from the UI | Nothing local | Only when a run is requested | Removes the local computer entirely, but needs a supported external trigger API and repo access in the cloud environment. Not verified; see open questions. |

### How other tools do it (checked 2026-12-07, from public docs; not tried hands-on)

| Tool | Where the agent runs | How it is started | How the UI reaches it |
| --- | --- | --- | --- |
| Paperclip | A local server, started with `npx paperclipai onboard`, runs `claude_local` / `codex_local` adapters as child processes | Install and onboard in a terminal once, then the server runs | The UI is served by that local server. Remote access uses an authenticated mode over Tailscale, a VPN or a LAN. Work runs on **heartbeats**: each agent has a timer (for example every 30 minutes), and on each tick the server checks the agent's queue and invokes the CLI. |
| Happy | The `happy` CLI wraps Claude Code or Codex on the computer, with an optional `happy daemon` | `npm install -g happy-coder`, then run `happy` | **Outbound** WebSocket to a relay server, paired with the phone by QR code, end-to-end encrypted |
| Omnara | A headless daemon (now built on the Agent SDK) | Install once | **Outbound** authenticated WebSocket to their server, so no open ports. Can continue in a hosted sandbox when the laptop is offline. |
| Claude Code Remote Control | The `claude remote-control` server mode on the computer | Run the command once; needs Claude Code 2.1.51 or later and a Pro or higher plan | **Outbound** HTTPS to Anthropic, then reached from claude.ai/code or the Claude app. It does not take requests from a third-party UI such as the Apps Script page. |
| Vibe Kanban, Conductor, kandev | Local app or local web server, using git worktrees | `npx vibe-kanban`, or a Mac app (Conductor) | The UI is local, so there is no remote trigger |
| Claude Code scheduled tasks (cloud) | An Anthropic cloud session on the repo | The routine's **API trigger**: `POST …/routines/<id>/fire` with a per-routine bearer token and optional `text` | No local computer at all. The call returns a session ID and URL. Limits are 30 fires per routine per hour and 100 per account. There is no idempotency key, so retries start duplicate sessions. The endpoint is marked experimental. |

What this shows:
- Every tool that reaches a local agent from elsewhere uses **outbound connections from the computer**, as Horology does. None opens a port. This confirms the current queue design.
- None avoids a one-time install. They reduce it to one command, or to a QR or code pairing. A double-click installer would go one step further than any of them.
- Paperclip's heartbeat is a timer that starts the CLI. Polling the queue is cheap; the cost is starting the CLI. Horology's 30-second queue poll starts nothing unless a ticket is queued, so it is cheaper than a heartbeat.
- Option D is now concrete for Claude: Apps Script can call a routine's fire endpoint with `UrlFetchApp`, keeping the token in Script Properties, and pass the Pipeline ID as `text`. The run happens in the cloud against the GitHub repo, with no local runner. Codex has no equivalent documented trigger: its app-server is a local, experimental protocol.

### Pairing instead of token copying
1. The UI's **Connect this computer** button creates a single-use code, for example six characters, valid for 10 minutes. Apps Script stores only a hash of it.
2. The installer asks for the code in a native dialog and exchanges it through a new `pair` action for a per-device worker token.
3. The token is stored in the macOS Keychain, not a file. Script Properties keep `{deviceId, tokenHash, name, pairedAt}`, so each computer can be named and revoked from the UI.
4. The document-graph sign-in (`--graph-login`) already uses a browser flow. The installer can open it directly.

Google auth today borrows clasp's owner credentials. That only works on a machine where clasp is logged in, and it couples the runner to the deploy tooling. The pairing token could become the only credential, but only if the web app accepts unauthenticated requests guarded by the token. That changes the deployment's access setting and needs a security decision.

### Run lifecycle additions
- **Heartbeat:** while the CLI is running, the worker sends `report` with state `claimed`, about every 60 seconds. This refreshes the seen time, and the UI shows "Running · 12 min".
- **Cancel:** the UI sets `cancelRequested` on the ticket. The worker sees it on the next heartbeat, stops the process group, finishes the run in the graph as cancelled and reports `released`.
- **Capabilities:** `health` reports which CLIs were found and their versions. The UI disables **Request run** with a clear reason when the assigned agent is not available on the paired computer.
- **Progress:** optional. A short last line from the CLI's JSON stream can be relayed in the heartbeat for "what it's doing now".

### Constraints kept
- No inbound port. Everything stays outbound HTTPS from the computer, and no local MCP port is opened beyond `127.0.0.1`.
- The fixed command lines stay fixed. The UI picks an item, never a command.
- Unattended permission modes (`--permission-mode auto`, Codex `workspace-write` with `approval_policy="never"`) stay as they are now. Pairing makes this computer able to run them on request, so revoking a device must be easy.
- No private identifiers in docs or the distributable installer. The web-app URL is entered or pasted at pairing time, or fetched from the code exchange.

## Recommendation
1. **Phase 1, runner lifecycle (small, low risk):** heartbeat, cancel and capability report in `worker.py`, `LocalRuns.js` and the Agent run panel. This is useful whichever start method is chosen.
2. **Phase 2, pairing:**
   - a `pair` action with per-device tokens in Script Properties;
   - Keychain storage;
   - a **Connect this computer** panel in the UI that shows the code, the paired devices and Revoke.
3. **Phase 3, installer (option A):**
   - a double-clickable installer that checks for Python, Claude Code and Codex, installs the worker into `~/Library/Application Support/Horology Runner`, writes the per-user LaunchAgent and runs pairing;
   - a matching uninstaller;
   - a runbook page for it.
4. Revisit option B (menu-bar app) only if the founder wants an always-visible status and Stop button outside the browser.
5. Treat option D (cloud) as a separate investigation. It would remove the local runner, but it depends on trigger APIs that have not been verified.

## Open Questions
- Does the founder accept a per-user login item, given the earlier "no always-on local loop" decision? It costs no model usage, but it is a background process.
- Should the runner keep borrowing clasp credentials, or should the web app accept token-only worker calls? The second removes clasp from the runner but changes the deployment's access setting.
- Which computers should be able to run work: only the founder's, or also trusted group members with their own pairing?
- Should a run be allowed to start while the laptop is on battery or the lid is closed? macOS may suspend the process. A `caffeinate` wrapper during runs is possible.
- Option D:
  - Claude routines have a documented API trigger, but it hasn't been tried hands-on.
  - Can a cloud session reach the document-graph connector and Drive, which the supervisor needs to claim and finish runs and to save deliverables?
  - How should the queue avoid duplicate sessions, given the endpoint has no idempotency key?
  - Codex has no equivalent trigger.
