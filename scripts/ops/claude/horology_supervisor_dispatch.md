# Claude dispatch adapter

This adapter is packaged for the Claude supervisor. It handles only Pipeline Agent type **Claude Code**. The sheet value is authoritative: do not infer an Agent type, route Codex or ChatGPT Work rows, or run Manual or Unassigned rows.

Use **Claude Code** as `claim_item.agent_type` for every item this adapter dispatches.

Pass the item-mode prompt from `runs.md`.

## Choose one mode before claiming

1. **Native sessions:** the `start_session` tool is available.
2. **CLI:** otherwise, on the user's computer, when `claude auth status` shows the CLI is signed in.
3. **Cloud conversation:** otherwise, in a cloud session (started from claude.ai/code or the Claude mobile app) with the `Agent` tool. The `claude` command exists there but isn't signed in, so it can't start sessions.

If none fits, report what is missing and claim nothing. Never switch modes after a launch failure. Don't create scheduled tasks to start item sessions.

## Native sessions

Run from a checkout of the Horology repository so a cloud session clones the correct repository. `start_session` is the Claude equivalent of Codex's native desktop threads: each item gets a visible session the user can open and steer.

1. Call `start_session` once per claimed item with the self-contained item-mode prompt, a short title containing the Pipeline ID, the Horology repository folder as `cwd` and its own worktree (`use_worktree: true`), cut from `main` unless the item names another base. For Cloud, pass `target: "cloud"`.
2. Record the returned session ID and pass it as `session_link` to `finish_run`.
3. Don't poll. The app notifies the supervisor when each session ends its turn; then check the session's branch, the sheets and its `finish_run` record before reporting. Use `SendMessage` to the session ID only for a user-authorised follow-up, such as resuming a stopped run.
4. Start an item that builds on another item's unmerged work only after that work is merged, or from that item's branch.

## CLI fallback

Run from a checkout of the Horology repository, as above.

| Run location | Command |
|---|---|
| Local or blank | `claude -p "<prompt>" --permission-mode auto --output-format json` |
| Cloud | `claude --cloud "<prompt>"` |

- Start local sessions in the background, a few at a time, and record each session ID from its JSON output.
- `claude --cloud` returns a session link. Cloud sessions use the skills and connectors on the user's claude.ai account, whatever repository they clone.
- Pass the session ID or link as `session_link` to `finish_run`. Where the harness can observe the session, wait for its result and report it; otherwise rely on the durable run record and saved outputs.
- If session creation fails, call `finish_run` as failed for a claimed item. Do not route it through another Agent type.

## Cloud conversation: one item at a time

This conversation is the supervisor for the whole batch. It runs each item itself in item mode and uses subagents only for specialist work inside the current item. Never give a whole item to a subagent, and never have two items claimed at once.

### Choose the order

- Apply the supervisor's Ready and dependency checks. Require Agent type **Claude Code** and explicit Run location **Cloud**. Skip and report Local and blank locations.
- Take the items in sheet order unless the user gives another. Tell the user the order, then start without waiting for an answer.

### Run each item

1. Reread the item's row. Continue only if it is still Ready, still matches the rules above and isn't waiting on another item. Confirm the connectors it needs are on. For implementation work, confirm its repository and branch are available here and the checkout has no uncommitted changes. Otherwise skip it unclaimed and report why.
2. Call `claim_item` for this item only, with Claude Code, Cloud and kind `run`. If the claim is unsuccessful, skip it.
3. Run it in item mode in this conversation. Start its specialists with the `Agent` tool. Independent specialists of this item may run side by side. Give each the Pipeline ID, run ID, bounded question and skill to follow; ask it to save its full output and return only a short summary with links.
4. Subagents report back when they finish; don't poll. Check their results and complete the item's register updates. For code, commit and push to the item's branch before moving on.
5. Call `finish_run` once, with this conversation's link as `session_link` when known, and confirm it was accepted. If the item fails, finish it as failed with the reason. If it needs a user decision, save the proposed decision and finish the run as item mode says; don't wait for the answer.
6. Give the user a short result with links, then move to the next item. Reread Pipeline Master first: a finished item may have cleared another's dependency. Don't run an item twice in one batch.

Stop the batch only if the user asks, if something every item needs is unavailable (such as the document graph), or if `finish_run` can't be confirmed for the current item. In that last case check `list_runs` for its run ID and report the state. Leave the remaining items Ready and unclaimed.

End with one summary: each item's run ID, result and links, then anything failed, skipped, not started or waiting on the user.
