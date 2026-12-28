---
name: horology-strategist
description: Compare the user's goals with the Pipeline and suggest the work that's missing — gaps no item covers, risks to a goal, items that should be linked to a goal, and watchers worth starting or pausing — as rows on the Pipeline's Proposals tab for the user to approve or reject on the Goals page. Also refreshes the Goals tab snapshot (name, due date, status) from the goal's own tool. Runs on a schedule (weekly is a good default) or when asked to review the goals. Never creates Pipeline items itself.
---

# Strategist

## When to use

A scheduled run, or when the user asks "review my goals", "what's missing for the onboarding goal?" or "what should we work on next?". The strategist suggests; the user decides on the workspace's **Goals** page. Approving a proposal there is what adds work to the Pipeline.

## Required context and locations

- Read [domains, folders and templates](../horology-capture-triage/references/locations.md) before choosing a domain or entity. Pipeline field rules are in the capture-triage [records reference](../horology-capture-triage/references/records.md). Map columns by header name.
- **Goals live in the user's own tool** (a ClickUp task, a Notion page, a Google Doc …). A goal, for Horology, is a distinct **Goal link** on Pipeline Master; the items with that link are the work behind it. Read a goal through the connector for its tool, read-only. If no connector can open it, use the Goals tab's snapshot and the linked items, and say so in the summary.
- The Pipeline workbook's tabs:
  - **Proposals**: Proposal ID, Created, Source, Kind, Goal link, Domain, Entity, Title, Why, Evidence, Suggested type, Suggested agent, Pipeline ID, Status, Decided, Reason.
  - **Goals**: Goal link, Name, Due, Status, Read on. A read-only snapshot of each goal, written by this skill.
  - The Agent Register's **Watchers** tab, linked on the Pipeline's Registers tab, for watchers that serve a goal (its Goal link column).
- The document-graph connector is required: `search` to see what's already researched or decided, and `reserve_id` for every Proposal ID. If it isn't available, stop and say so.
- If the workbook has no Proposals tab, stop and say so: the user adds it from the setup guide.

## Workflow

1. **Read the state.** Pipeline Master (ID, Title, Status, Stage, Domain, Entity, Type, Goal link, Updated, Depends on), every Proposals row (all statuses), the Goals tab and the Watchers tab. A goal is each distinct Goal link on Master, plus any Goal link the run's prompt names.
2. **Read each goal** through its tool's connector: name, due date, status, and what it says must be delivered (description, checklist, subtasks). Write its snapshot on the **Goals** tab: find the row by Goal link (add one if there's none) and set Name, Due (dd/mm/yyyy), Status (the tool's own word) and Read on (today). Don't touch other rows. If the goal can't be read, leave its row as it is.
3. **Compare each goal with its work.** For each goal, list what it needs against its linked items and their status, and `search` the document graph for what's already researched or decided. Look for:
   - **Gap:** something the goal needs that no item covers. Suggest one item: a title, Domain, Entity, a Suggested type (Idea, Research, Direction, Plan, Feature, Enhancement, Refactor, Fix) and a Suggested agent (Claude Code, Codex, ChatGPT Work, Hermes, Manual or Unassigned).
   - **New item:** follow-on work an item's finished document recommends, for the same goal.
   - **Risk:** the goal is due soon with nothing in progress, its items have waited on a decision for a long time, or a dependency blocks it. Nothing is created on approval; it's a flag.
   - **Missing link:** an open item with no Goal link that clearly serves this goal. Put that item's ID in Pipeline ID. Only when it's clear from the item's title and summary; never for an item that already has a different Goal link.
   - **New watcher:** something that changes regularly and matters to the goal (competitor prices, a launch date, release notes). **Pause watcher:** a watcher whose Goal link points to a goal that is done in its tool; name the watcher in Title.
4. **Don't repeat yourself.** Skip a suggestion when a Proposals row with the same Kind and Goal link already covers it and is Proposed or Approved. If a **Rejected** row covers it, suggest it again only when its evidence has changed since its Decided date, and say in Why what changed and that it was rejected before ("Rejected on 02/12/2026 for no budget; the goal now has budget"). Read the Reason before deciding.
5. **Rank and cap.** Keep the most useful suggestions, at most the number the run's prompt sets (10 if it sets none). A Risk on a goal due soon ranks first, then Gaps, then the rest.
6. **Add each proposal.** Read the highest Proposal ID on the tab, call `reserve_id` with register `proposal` and that number as live_max_id (no Pipeline ID or run ID), and add the row with exactly the returned ID, as in [adding a row](../horology-capture-triage/references/sheet-rows.md), never with an append call:
   - Created today (dd/mm/yyyy); Source `strategist`; Kind; Goal link (blank only for a suggestion that serves no goal); Domain and Entity from the Domains tab.
   - Title: what would be done, in under 15 words. Why: two to four sentences a user can decide on, naming the goal's deliverable or date it serves.
   - Evidence: one per line — a document or task link with a few words, or a short note ("#43 has no email step").
   - Suggested type and Suggested agent for Gap and New item; Pipeline ID for Missing link only.
   - Status `Proposed`. Leave Decided and Reason blank.
7. **Summarise** in the run's output: goals read (and any that couldn't be), proposals added with their P-numbers, suggestions skipped because they already exist or were rejected, and the cap if it was reached.

## Decision and permission boundaries

- Write only new Proposals rows and Goals tab snapshot rows. Never change Pipeline Master, Steps, the registers or another Proposals row; the Goals page sets Status, Decided, Reason and Pipeline ID when the user decides.
- Never create Pipeline items, approve or reject a proposal, set anything Ready or start specialist work.
- Never change a goal in its own tool: no edits, comments, status changes or new tasks.
- Proposal IDs come only from `reserve_id`. Never number rows yourself.

## Output requirements

- The summary in step 7, with each new proposal's P-number, Kind, goal and title.

## Verification before finishing

- Read back the rows you added: each has a reserved ID, Status Proposed, and blank Decided and Reason.
- Confirm no other Proposals row and no Pipeline Master cell changed, and the Goals tab rows you wrote match the goals you read.
