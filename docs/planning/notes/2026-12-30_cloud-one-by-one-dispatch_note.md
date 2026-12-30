# Cloud dispatch, one item at a time

**Date:** 2026-12-30

## Decision

Claude and Codex keep one session per Pipeline item wherever they can start sessions. In a cloud conversation that can't, the supervisor runs the Ready items itself, one at a time: claim, run, finish, then the next. Subagents do the specialist work inside the current item.

This replaces the parallel cloud subagents added for Codex earlier the same day. The user chose it so one supervisor controls the whole batch.

## What was checked

The user ran a capability check in a Claude cloud session (Codex was not part of it) on 2026-12-30:

| Capability | Result |
| --- | --- |
| Tool that directly starts a separate session | None found |
| Scheduled tasks (`create_trigger`) | Described as starting a new cloud session per run; not tested, the call was declined |
| `claude` command | Present (2.1.358), not signed in |
| Two subagents at once | Worked |
| Document-graph tools and supervisor skill in subagents | Visible to both; not used |
| Subagents starting subagents | No tool for it |
| Worktree per subagent | Offered; not tested |

## Consequences

- An item given whole to a Claude subagent couldn't use subagents for its specialists. Running it in the conversation keeps them.
- Items can't collide in a shared checkout, and a later item's 2-hour claim can't run out while it waits.
- A batch takes as long as its items added together. Specialists return short summaries to keep the conversation small.
- If the conversation stops, only the current item is claimed. The rest stay Ready.
- The old Claude fallback, `claude --cloud`, could claim items and then fail to launch them from the web. Both adapters choose their mode before claiming.
- Scheduled tasks are not used to start items. No tool was found for reading another session's reply, and each run would leave a task behind.
- Only rows with Run location Cloud run this way.

## Not yet verified

A real Pipeline batch from Claude or ChatGPT on the web or mobile.
