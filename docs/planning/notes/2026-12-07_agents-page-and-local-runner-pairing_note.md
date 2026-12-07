# Implementation Note

## Topic
- agents-page-and-local-runner-pairing

## Context
- Setting up the local runner meant copying a shared token into a private file, starting a foreground process by hand, and hoping `claude` or `codex` was on its PATH. On the founder's Mac, `claude` is a shell alias, which a background process cannot see.
- The options were compared in [the local runner research brief](../research/2026-12-07_local-runner-without-terminal_research.md).

## Decision
- **Version 1 is an Agents page in the workspace**, with a copy-and-run connection command. No Mac app, login item or Docker sandbox for now; the founder ruled out the sandbox.
- **Pairing:**
  - The page creates a single-use code, valid for 10 minutes and ending after five wrong tries.
  - The runner exchanges the code through a new `pair` action for its own token.
  - Script Properties keep only a hash of the code and of each computer's token, so **Disconnect** revokes one computer.
  - Google access still comes from the owner's clasp sign-in, and the web app stays owner-only.
- **Agent locations:**
  - Saved per computer on the Agents page.
  - The runner also reports what it finds in PATH and the usual install folders, with a copyable prompt for finding a path by hand.
  - The runner only starts an existing executable named `claude` or `codex`. A bad saved path fails the run rather than falling back.
- **Runner loop:**
  - One `next` call per 30 seconds both checks in and asks for work.
  - Agent checks go back with `checks` when the paths change, and every 10 minutes.
  - While an agent runs, the runner sends a `ping` every 60 seconds, so the computer no longer shows as offline during long runs.
- The older shared `LOCAL_WORKER_TOKEN` still works, so an existing setup keeps running.

## Rationale
- This keeps the outbound queue and the fixed CLI command lines, which the research showed is how comparable tools reach local agents.
- It removes token copying and PATH guessing without new local infrastructure.
- An idle runner makes no model calls, in line with the October decision against an always-on loop that uses plan quota.

## Impact
- New UI-callable Apps Script functions:
  - `getLocalAgents`
  - `setLocalRunsEnabled`
  - `createLocalPairingCode`
  - `saveLocalAgentPath`
  - `disconnectLocalDevice`
- New `doPost` actions: `pair`, `next`, `checks` and `ping`.
- New and changed runner code:
  - `scripts/ops/local_worker/agents.py` (new);
  - `poll.py` gains `--pair` / `--url` and loads `.auth/local-worker.json` by default;
  - the launchers take the checked program path.
- The setup guide is [the local runner runbook](../../runbook/subscription-agents/local_runner.md).

## Live test fix
- The first live run (Pipeline item 92) claimed run R-111, then the runner stopped: `claim_item` returns its answer as JSON text, not structured content, and the runner treated that as a failure. The request was left *Picked up* and the claim open.
- The runner now reads text answers, marks a request *Failed* and keeps going when a run errors, and closes a run left open at its next start. The item page has **Release request** for a request the runner no longer holds.

## Follow-Ups
- Verify end to end against a disposable owner-only deployment: pair, check in, run one throwaway item, then confirm that Disconnect stops new work.
- Not built yet:
  - a Mac app so you don't need Terminal;
  - optional start at login;
  - cancelling a run;
  - progress updates;
  - token and session usage.
