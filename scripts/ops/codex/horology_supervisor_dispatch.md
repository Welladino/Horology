# Codex dispatch adapter

Desktop handles Pipeline Agent types **Codex** and **ChatGPT Work**. Cloud subagents handle only **Codex**. Use the sheet's Agent type as written. Skip Claude Code, Manual and Unassigned rows.

Use **Codex** as `claim_item.agent_type` for every item this adapter dispatches. That field records the claiming supervisor harness; the Pipeline row remains the source of truth for whether the child is Codex or ChatGPT Work.

## Choose one mode before claiming

1. Prefer native desktop threads when `list_projects` and `create_thread` are available. Follow only the desktop section below.
2. Otherwise, in a Cloud conversation with `spawn_agent` and `wait_agent`, follow only the cloud subagent section.
3. If neither mode is available, report the missing tools and claim nothing. Never switch modes after a launch failure.

## Cloud subagents

### Select a batch

- Apply the supervisor's Ready and dependency checks. Require Agent type **Codex** and explicit Run location **Cloud**. Skip Local, blank locations and ChatGPT Work.
- Check each target against the current environment, including repository and branch when required. Skip and report unavailable or ambiguous targets. Never switch the shared checkout to accommodate a row.
- Use available agent slots for independent items. Serialize conflicting writes, including implementation work in the same checkout unless isolated. Leave deferred items unclaimed and recheck eligibility before the next batch.

### Launch and track each item

1. Call `claim_item` separately per item with Codex, Cloud and kind `run`. Skip unsuccessful claims.
2. For each successful claim, call `spawn_agent` with a self-contained prompt. Start all independent agents in the batch before waiting. Track Pipeline ID, run ID and returned agent ID together.

   > Use horology-supervisor in item mode for Pipeline item <ID>, run <RUN-ID>. Work only on this item. Do not claim again or dispatch other rows. Verify required connector and skill access before making changes. Follow the existing register safeguards. Call finish_run once for this run, confirm acceptance and return the outcome and output links. Use your agent ID as session_link when known and include the parent conversation reference in notes when available. Report any access or recording failure.

3. Use `wait_agent` for outstanding agents and `list_agents` when available to check status. A timeout or request for input is not a failure. Keep monitoring other agents and surface user decisions separately.
4. If launch fails or an agent terminates without confirming completion, check `list_runs` for that Pipeline ID and exact run ID. Only if that claim is still active and no worker can continue, call `finish_run` as failed with the reason and known agent ID. Preserve recorded outcomes. If the state is uncertain, report it without closing the run.
5. Report each item's run ID, agent ID when available, result and outputs separately. Agent IDs belong to the parent conversation and may not be reopenable links.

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
