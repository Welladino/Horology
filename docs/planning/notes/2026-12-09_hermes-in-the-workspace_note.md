# Implementation Note

## Topic
- hermes-in-the-workspace

## Context
- [Research brief](../research/2026-12-09_hermes-in-the-workspace_research.md) and mockup. The founder chose a plain Hermes row on the Computers page, its checks in the right-hand panel, the same panel for Claude Code and Codex, runs started through Coordinator, Check now only, and guided fixes that never handle keys. The mockups were removed on 24 Dec 2026 and remain in git history.

## Decision
- **Composio URLs out of Git.** `hermes/coordinator/config.yaml` and `hermes/operator/config.yaml` read `${COMPOSIO_COORDINATOR_URL}` and `${COMPOSIO_OPERATOR_URL}` from the ignored profile `.env` files; the `.env.example` files have the empty names. Coordinator's Composio connection is enabled and `gateway.multiplex_profiles: true` is tracked. Both connections re-tested after the bootstrap (✓ Connected, 3 tools each).
- **Runner** (`scripts/ops/local_worker`):
  - `agents.py`: Hermes with command `docker`. Each check-in reports Docker, the container and the Hermes version. `check_all(paths, deep=True)` adds a `details` list per agent, `{key, group, label, level, message}` with level `ok`, `warn`, `bad` or `note`.
  - `poll.py`: runs the deep checks when the `next` reply has `checkNow`.
  - `worker.py`: `hermes_local` checks Hermes is running, sends Coordinator one fixed one-shot message, accepts a task ID only when `hermes kanban show` lists it for that Pipeline ID, and reports `review` with `kanbanTask`. With no task, the claim is released and the request fails.
- **Apps Script** (`LocalRuns.js`):
  - `LOCAL_AGENTS` adds `Hermes: 'docker'`.
  - `requestLocalCheck` sets the flag; `getLocalCheckDetails` reads the lists.
  - Each agent's list is stored in its own property `local.details.<device>.<command>`: at most 20 lines, known levels, capped text.
  - Each check carries `toFix`, kept until the next Check now.
  - A report stores `kanbanTask` only if it matches `t_<hex>`.
  - Disconnect removes the lists.
- **Frontend**:
  - Computers has a Hermes row and an "… checks" link on every row, which swaps the panel to the checklist with Check now. Fix text and copy-ready commands live in the page, keyed by check.
  - `runState.js` accepts Hermes.
  - The run panel shows the Kanban task and a Hermes dashboard link.
  - Set up step 3 has an optional Hermes column, and step 6 mentions Hermes.
  - The Guide explains Coordinator, Operator and Explorer.
- **Dispatch adapter**: Coordinator passes a run ID it is given to the Operator task and replies with only the task ID or `NONE`.

## Rationale
- The side panel keeps three agents readable; the Item page already uses the same split.
- Fix text in the frontend means the runner sends results, never instructions or links.
- The runner keeps the claim step for every agent, so Request run, stuck detection and release work the same; the dispatch adapter already supported a task with a run ID.
- The Kanban task ID comes from model text, so it is checked on Hermes's own board before it is recorded.

## Impact
- Verified on 09/12/2026:
  - Runner tests: 43 passed. Apps Script tests passed. `tests/unit`: 528 passed. Frontend build passed.
  - The deep checks ran against this Mac in about 50 seconds. They matched the known state: Composio ✓ both, Modal ✓, document graph sign-in needed for Coordinator and Operator, gateway sign-in needed for Operator, GitHub 401.
- Not yet verified:
  - A real Hermes run from Request run. It needs Operator's document-graph sign-in fixed first.
  - The `hermes mcp login` command the panel offers for an expired sign-in, inside the container.
  - The pages in the deployed web app: clasp has not been pushed.

## Follow-Ups
- Replace both Composio sessions in the Composio dashboard and update the two `.env` values. The old URLs remain in Git history.
- After the sign-ins are fixed, run one Hermes item from Request run end to end.
- Skills as Claude Code and Codex plugins, and workspace links from the document graph instead of URLs in skill files. The Claude Code and Codex skill checks are notes until then.
- Whether Operator should extend claims for chains longer than two hours.
