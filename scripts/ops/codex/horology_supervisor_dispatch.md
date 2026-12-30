# Codex dispatch adapter

Desktop handles Pipeline Agent types **Codex** and **ChatGPT Work**. A Cloud conversation handles only **Codex**. Use the sheet's Agent type as written. Skip Claude Code, Manual and Unassigned rows.

Use **Codex** as `claim_item.agent_type` for every item this adapter dispatches. That field records the claiming supervisor harness; the Pipeline row remains the source of truth for whether the child is Codex or ChatGPT Work.

## Choose one mode before claiming

1. Prefer native desktop threads when `list_projects` and `create_thread` are available. Follow only the desktop section below.
2. Otherwise, in a Cloud conversation with `spawn_agent` and `wait_agent`, follow only the cloud conversation section.
3. If neither mode is available, report the missing tools and claim nothing. Never switch modes after a launch failure.

## Cloud conversation: one item at a time

This conversation is the supervisor for the whole batch. It runs each item itself in item mode and uses subagents only for specialist work inside the current item. Never give a whole item to a subagent, and never have two items claimed at once.

### Choose the order

- Apply the supervisor's Ready and dependency checks. Require Agent type **Codex** and explicit Run location **Cloud**. Skip and report Local and blank locations.
- Take the items in sheet order unless the user gives another. Tell the user the order, then start without waiting for an answer.

### Run each item

1. Reread the item's row. Continue only if it is still Ready, still matches the rules above and isn't waiting on another item. Confirm the connectors it needs are on. For implementation work, confirm its repository and branch are available here and the checkout has no uncommitted changes. Otherwise skip it unclaimed and report why.
2. Call `claim_item` for this item only, with Codex, Cloud and kind `run`. If the claim is unsuccessful, skip it.
3. Run it in item mode in this conversation. Start its specialists with `spawn_agent`. Independent specialists of this item may run side by side. Give each the Pipeline ID, run ID, bounded question and skill to follow; ask it to save its full output and return only a short summary with links.
4. Use `wait_agent` for outstanding specialists. A timeout or request for input is not a failure. Check their results and complete the item's register updates. For code, commit and push to the item's branch before moving on.
5. Call `finish_run` once, with this conversation's link as `session_link` when known, and confirm it was accepted. If the item fails, finish it as failed with the reason. If it needs a user decision, save the proposed decision and finish the run as item mode says; don't wait for the answer.
6. Give the user a short result with links, then move to the next item. Reread Pipeline Master first: a finished item may have cleared another's dependency. Don't run an item twice in one batch.

Stop the batch only if the user asks, if something every item needs is unavailable (such as the document graph), or if `finish_run` can't be confirmed for the current item. In that last case check `list_runs` for its run ID and report the state. Leave the remaining items Ready and unclaimed.

End with one summary: each item's run ID, result and links, then anything failed, skipped, not started or waiting on the user.

## Native desktop threads

### Resolve targets before claiming

- The supervisor may start without a selected project. For a Codex item, use the row's target fields (Link type, URL and GitHub branch) to identify its saved Codex project with `list_projects`; inspect project metadata only, not the repository contents. If there is no unambiguous saved project, report the item and do not claim it.
- ChatGPT Work is projectless and cloud-hosted. It is for non-code work that can use its connected apps and supplied context. A GitHub connection can expose committed repository content, but it does not provide the local checkout, uncommitted changes, local services or repository-only instructions.
- Do not ask a ChatGPT Work child to create a Codex child. The Codex supervisor creates every child session itself.

### Create sessions

Use the Codex desktop thread tools, not the Codex CLI.

| Agent type | Session target | Run location |
|---|---|---|
| Codex | The resolved saved project for Local, or its configured Codex cloud environment for Cloud | Follow the row; blank means Local |
| ChatGPT Work | `chatgptWorkCloud`, projectless | Always Cloud; use Cloud as the effective claim and report location without editing the row |

1. Call `create_thread` once per claimed item with the self-contained item-mode prompt and a short title containing the Pipeline ID. Do not create a worktree unless the item or user explicitly asks for one.
2. Record the returned thread or client-thread ID. Resolve a pending client-thread ID through `list_threads` before using thread coordination tools.
3. Once the real thread exists, send one coordination follow-up with `send_message_to_thread`: give it the thread ID and tell it to pass that value as `session_link` to `finish_run`. Do not send repeated progress prompts.
4. If creation fails, call `finish_run` as failed for a claimed item. Do not fall back to a CLI or a different Agent type.

### Monitor and report

- For Codex threads, use bounded `wait_threads` calls and retain each cursor as `afterCursor`. Leave approval and user-input requests in the item thread for the user. Use `read_thread` only when the compact wait result does not identify the action needed.
- `wait_threads` does not monitor ChatGPT Work. Resolve its thread with `list_threads`, then use bounded `read_thread` checks with backoff until it completes or needs attention. Avoid tight polling.
- `send_message_to_thread` may send a user-authorised correction or follow-up to either kind of child. Never answer an approval or user decision on the user's behalf.
- A child may use its own subagents. The child consolidates their work, checks it and returns one result; this supervisor reports that result and relies on the saved outputs and `finish_run` record for durable status.
