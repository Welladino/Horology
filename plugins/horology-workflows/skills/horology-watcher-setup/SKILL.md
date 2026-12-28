---
name: horology-watcher-setup
description: Set up, change, pause or remove a scheduled agent — a watcher that checks something on a regular cadence (competitor launches, campaigns, prices, mentions, releases), reports back and proposes follow-up work, or a schedule for the digest, planner, strategist, a periodic security review or the document-graph sync. Offers choices, writes a self-contained prompt, creates the schedule on Claude or Codex after the user agrees, and records it on the Watchers tab of the Agent Register. Use when the user asks to watch, monitor or track something regularly, or to run one of those agents on a schedule.
---

# Watcher setup

## When to use

"Watch what new products our competitors launch every week", "track their ad campaigns monthly", "pause the pricing watcher", "change the launch watcher to Mondays". Not for one-off research (that's a Pipeline item for `horology-research`) or for running Pipeline items on a timer.

Every scheduled agent is a row on the **Watchers** tab plus a scheduled task on Claude or Codex that runs the row's **Prompt**. The row's **Type** says what kind it is:

| Type | What each run does | Prompt |
|---|---|---|
| **Watcher** | Checks something, reports only what's new since its last report, records the report, and may suggest follow-up work as rows on the Pipeline's Proposals tab. Never acts on what it finds. | Built from [the watcher prompt](references/prompt.md) |
| **Digest** | Writes the daily report card | "Use the horology-digest skill to write today's digest." |
| **Planner** | Scopes or splits the Pipeline rows set to Plan | "Use the horology-planner skill to plan the Pipeline items set to Plan." |
| **Strategy** | Compares the goals with the Pipeline and adds proposals for the user to approve on the Goals page | "Use the horology-strategist skill to review my goals and propose what's missing, at most <Proposal cap> proposals." |
| **Security review** | A read-only review of one named repository, compared with the last review | "Use the horology-security-review skill for a periodic security review of <repository>, branch <branch>; save it as the skill describes." |
| **Graph sync** | Starts the Document Index sync into the document graph | "Use the horology-document-graph skill to start the Document Index sync with sync_graph, then report what it started." |

Running the supervisor on Ready items is deliberately not a type: Pipeline work starts only when the user asks.

## Required context and locations

- Read [domains, folders and templates](../horology-capture-triage/references/locations.md). A watcher reads the domain's **Agent reference** folders when its job needs them, and saves to an **Agent output** folder.
- The Agent Register is linked on the Pipeline's **Registers** tab. Its **Watchers** tab has: ID, Name, Type, Domain, Entity, Goal link, What to watch, Agent reference, Report folder, Proposal cap, Connectors, Schedule, Timezone, Platform, Status, Prompt, Schedule reference. Goal link is optional: a **goal watcher** serves one goal (the goal's link in the user's own tool); a **topic watcher** leaves it blank and watches a subject that outlives any one goal. Proposal cap is the most proposals one run may add (10 if blank). If either column is missing, add it to the right of Entity and Report folder respectively, and say so. Map columns by header name. For types other than Watcher, What to watch, Agent reference and Report folder may stay blank; the skill the prompt names knows where to read and save.
- The prompt is built from [the watcher prompt](references/prompt.md).
- Scheduling:
  - **Claude:** a routine, in Anthropic's cloud, at most hourly. Create it with `/schedule` in a Claude Code session, the Routines page at claude.ai/code/routines, or the desktop app's Routines.
  - **Codex:** a standalone scheduled task, created by asking Codex in a chat, or in the Scheduled view of the ChatGPT desktop app or web. A task created on the web runs without the computer on; a project-scoped one needs it on.

## Ask with choices

Ask one question at a time, with short numbered choices built from the sheets (domains, entities, folders) and the likely answer first:

1. **Set up a new scheduled agent**, change one, pause or resume one, or remove one.
2. **Type:** Watcher, Digest, Planner, Strategy, Security review or Graph sync. For anything but a watcher, skip to connectors (8), schedule (9) and platform (10); a security review also needs the repository and branch, and Strategy a Proposal cap (10 is the default; weekly is a good schedule).
3. **What to watch** (watchers), in one or two sentences: the question each run answers. Offer examples from the domain: new product launches, ad and email campaigns, price changes, press and social mentions, app or product releases.
4. **Domain and entity**, from the Domains tab. Then **goal or topic:** does it serve one goal? Offer the Goal links on Pipeline Master (named from the Pipeline's Goals tab), or none for a topic watcher.
5. **Proposals:** may it suggest follow-up work on the Proposals tab (the likely answer), and at most how many per run (10)? A watcher that only reports gets Proposal cap 0.
6. **What it reads:** the domain's Agent reference folders that matter (a competitor list, brand notes), or none. If the targets aren't written down anywhere, offer to put the list in the prompt instead.
7. **Report folder:** an Agent output folder for the domain. If none fits, offer `horology-workspace-setup` to add one.
8. **Connectors it may use:** Google Drive, Docs and Sheets (always, to read and save), the Horology gateway for any watcher that searches the web, whenever it's connected (see [Web search](#web-search)), the document-graph connector for the digest, planner, strategist, graph sync and any watcher that adds a Document Index row or proposals (for their IDs), the goal tool's connector (read-only) for the strategist and goal watchers, GitHub for a security review, and any others the job needs. Fewer is safer: a scheduled run uses every tool of a connector it's given without asking.
9. **Schedule and timezone:** daily, weekdays, weekly on a day, monthly; a time a few minutes past the hour (e.g. 09:07) so it starts on time.
10. **Platform:** Claude (routine) or Codex (scheduled task), and for Claude the model to use.

## Web search

A watcher that searches the web uses the Horology gateway first when it can, because it reads whole pages and covers Shopify and Alibaba products and search trends. The platform's own web search is the fallback.

- **Is it connected?** Call `gateway_status`, which is free. If it answers, offer the gateway as the likely choice and name what it adds for this job.
- **Can the scheduled run reach it?** The run needs the gateway among its own connectors. A Claude routine and a Codex task on the web run in the cloud, so they need a gateway with an `https` address; one on `127.0.0.1` works only for a task that runs on that computer. If the run can't reach it, leave it out and say so.
- **What it costs:** its credits are shared by all the user's agents, 50 a day and 500 a month for each of Tavily and Firecrawl unless its policy says otherwise. A search or a page is 1 credit, a product or trend lookup is 5. Give the watcher a credit limit per run that fits its schedule (10 is the default) and show it in the plan.
- **No gateway:** the watcher uses the platform's own web search. Don't hold up the setup for it.

For an existing watcher, offer to add the gateway as a change: update the prompt, the task's connectors and the row together.

## Workflow

1. Read the Watchers tab, the Domains and Locations tabs, and the chosen folders' links.
2. Gather the choices above.
3. **Show the plan before doing anything:** the Watchers row, the full prompt (a watcher's from [the watcher prompt](references/prompt.md), filled in; another type's from the table above), the schedule and the connectors. Ask: set it up as shown, change something, or cancel.
4. After a yes:
   1. Add the row, as in [adding a row](../horology-capture-triage/references/sheet-rows.md), with Status **Draft** and the next ID, so the prompt can name its own row.
   2. Create the scheduled task with the prompt, the schedule, the connectors and, on Claude, the model. In Claude Code use `/schedule`; in Codex ask to create a standalone scheduled task. If this session can't create it, give the user the prompt and the exact steps, and leave the row as Draft.
   3. Write the task's link or ID to **Schedule reference** and set Status **Active**.
5. Offer a first run now (Run now on the routine, or run the Codex task once) so the user sees a report straight away.
6. For a change, pause or removal: show the row and what changes, then update the task the same way and the row to match (Paused keeps the task but turns it off; removal deletes the task and sets Status Paused with a note, keeping the row as history).

## Decision and permission boundaries

- Create, change or delete a scheduled task only after the user approves the plan shown in this conversation.
- A watcher reports, and suggests. Its prompt must not create Pipeline items, change other rows, send messages or publish anything; if a finding needs action, it adds a proposal (within its cap) or says so in the report, and the user decides on the Goals page. The other types do only what their skill allows.
- Don't schedule the supervisor to run Ready items.
- Don't create folders; use `horology-workspace-setup` for a missing one.

## Output requirements

- The row, its prompt, the schedule and where it runs, the Schedule reference, and whether a first run was started.
- Reminders, as they apply: check the first report; keep the Agent reference material it reads current; remove connectors the task doesn't need on the routine or task page.

## Verification before finishing

- Read back the Watchers row: Status matches the task (Active only when the task exists and is on), Schedule reference opens it, and a watcher's Report folder is an Agent output folder.
- If the watcher uses the gateway, the task lists it among its connectors and the prompt has its web search line and credit limit.
- For a goal watcher, the prompt names its Goal link and the pause check (step 6 of the prompt).
- The prompt in the row is the one the task runs.
