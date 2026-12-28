---
name: horology-supervisor
description: Start here for any request about Pipeline work unless a specific skill is named — running, planning, scoping or continuing an item, or asking what ran and what it found. Dispatch mode finds Ready rows for this platform, claims them and starts one session per item, locally or in the cloud. Item mode handles one item end to end — reads it, chooses the specialist skills, runs them, checks the results and saves. Status mode reports what is running, what finished and what it found, and answers questions about it. Sends items that need scoping to the planner.
---

# Supervisor

## When to use

- "Run the Ready items": **dispatch** mode.
- "Run item 42", or a session started by dispatch for one item: **item** mode.
- "What's happening?", "what's Ready?", "what did the runs find?", "how did item 42 go?": **status** mode. It only reads; it starts and changes nothing.
- "Plan item 42", "scope this", "split it up": **planning**. With the user's go-ahead in the conversation, set the item's Agent status to Plan and use the `horology-planner` skill on it.
- Any other request to work on or continue a Pipeline item, when no skill is named: read the item, say which of these fits and why, then do it. If it isn't Ready to run, say what it needs (Ready to run, Plan to scope) and ask.

Pipeline **Type** chooses the route. Idea, Research, Direction and Plan items take the **investigation route** (Stage 1 proposal, Stage 2 user decision, Stage 3 deliverable, Stage 4 synthesis, then Completed). Feature, Enhancement, Refactor and Fix items take the **implementation route**: Stage 1 is the implementation plan (a Drive document plus Steps rows), Stage 3 the implementation and its Implementation report, then Completed at Stage 4 with no page unless the user asks for one; Status **In progress** until then, no Stage 2. Every route starts with a Stage 1 specialist document in Drive plus Steps rows.

The user starts investigation, implementation and Stage 3 runs. Within each investigation-route Stage 3 run, the supervisor invokes the `horology-synthesis-artifacts` specialist immediately after the deliverable is saved; no new user prompt, Ready selection or schedule starts Stage 4. On the implementation route the Implementation report is the Stage 4 record and a page is made only on request (decided 04/11/2026, to save cost). The supervisor chooses and coordinates the specialists.

## Required context and locations

- Read [domains, folders and templates](../horology-capture-triage/references/locations.md) before choosing a domain or entity, reading context or saving anything.
- Read [routing rules](references/routing.md) before choosing specialists, and [runs](references/runs.md) before claiming or finishing a run.
- Pipeline field rules are in the capture-triage skill's [records reference](../horology-capture-triage/references/records.md). Map live headers by name; columns move. Read [adding a row](../horology-capture-triage/references/sheet-rows.md) before adding a Steps, Decision Register, Options or Document Index row.
- The document-graph connector is required: claims and run records go through it. If it isn't available, stop and say so. Use the `horology-document-graph` skill to check what already exists.

## Dispatch mode

Read the packaged [dispatch adapter](references/dispatch.md) first. It names the Agent types this harness handles and gives the harness-specific session, monitoring and follow-up instructions. The Pipeline value is the dispatch choice; never infer or change it.

1. Read Pipeline Master. Select rows with Agent status **Ready** whose Agent type is handled by this adapter. Skip Manual, Unassigned and every type the adapter does not handle. Also skip a row whose **Depends on** lists a Pipeline ID whose Status isn't **Completed**, and report it as waiting on that item; never change its Agent status or Depends on.
2. Resolve any project or environment the adapter requires without loading the target repository into this supervisor's context.
3. Claim each selected item with `claim_item` (kind `run`, the adapter's claiming harness and its effective Run location) as described in [runs](references/runs.md). Skip items another run holds. Agent type still chooses the child target; the claim records the supervisor harness. Normally the effective location is the row value (blank means Local), but an adapter may define an Agent type as cloud-only.
4. Start one session per item using the adapter. Pass the Pipeline ID and run ID; blank Run location means Local unless the adapter says that Agent type supports only one location.
5. Coordinate the child sessions using the adapter. Item sessions may use their own subagents; their checked final result returns to this supervisor and their durable outputs and run result go through `finish_run` and the registers.
6. Report the items started, their run IDs, Agent types, locations and session links or IDs, plus anything skipped or needing user attention.

## Item mode

For exactly one Pipeline ID:

1. If you were started without a run ID, claim the item first with `claim_item`. If another run holds it, stop and report it. If the item's **Depends on** lists a Pipeline ID whose Status isn't **Completed**, finish the run as released with the note "waiting on #N" and stop; the user clears Depends on to run it anyway.
2. Find the item's Pipeline row by its ID (never by row position; other runs write the same sheet). Read the row: Title, Domain, Type, Status, Stage, Next step / Research question, Current decision ID and the target (Link type, URL, GitHub branch). Choose the route from Type and set Status to **Researching** (investigation route) or **In progress** (implementation route; then follow [Implementation route](#implementation-route) instead of steps 5–9). If the live Status dropdown has no In progress yet, stop and report it.
3. If Current decision ID is set, read that Decision Register row, including rework instructions, and its rows on the Decision Register's Options tab. Read the item's planned steps: its rows on the Pipeline's Steps tab (by Pipeline ID, in Step order, skipping Done and Skipped), or else a numbered list in Next step. Follow them in order. At Stage 1 with no open steps, write the steps this run will take as Steps rows first (see [runs](references/runs.md#steps)), on either route. Don't start step 5 without them.
4. Search the document graph for earlier research, decisions, topics and entities on the subject. Note what is already answered. Read the outputs of the items in Depends on first: this item builds on them.
5. Choose the specialist skill(s) for the question, or for each step (see routing rules). If the question is too vague or broad for one run, finish the run as failed, say so, and recommend Plan. If nothing fits, finish the run as failed with the reason and report it.
6. Run every specialist you chose; never write its document, Document Index row or proposed decision from your own knowledge of the workflow. Run each as a subagent with the Pipeline ID, the run ID (specialists pass it to `reserve_id` for new Decision and Document IDs), the bounded question and the instruction to follow its skill. Run independent ones side by side, dependent ones in order. Where subagents aren't available (a headless run, for example), do the work yourself, one skill after another: open the specialist's `SKILL.md` and the references it names, including its linking rules, and follow them before writing anything.
7. Check each result (see routing rules). Send weak work back once with specific gaps, then report what remains.
8. Confirm the specialists saved their Drive outputs, Document Index rows and proposed decision, and that each register row's Pipeline ID is this item (`get_item_history` lists the IDs this run reserved). Set Current decision ID only to a decision reserved for this item. For Stage 1, confirm the specialist document is in Drive from the template that fits (Research, Direction, Plan or Technical Assessment), then check the proposed decision before the item moves: its Review stage is **Investigation proposal**, the same as the item is about to get, and its Options rows are the document's own choices with `Yes` on the recommended one only. The accept, rework and park options and Review stage Specialist deliverable belong to step 9, never to Stage 1. Correct your own run's proposed decision if it differs: the workspace hides a decision whose Review stage doesn't match its item's. Then set Status **Awaiting decision**, Stage **Stage 2** and Review stage **Investigation proposal**.
9. For Stage 3, invoke `horology-synthesis-artifacts` in this same run after the specialist output is verified. Pass the Pipeline ID, run ID and source links. Verify the visual artifact in the Synthesis folder; a Stage 4 HTML page has no Document Index row (the Pages tab lists it once published). Then propose a **Specialist deliverable** decision for the deliverable: reserve a Decision ID with `reserve_id`, call `check_register_write`, write a one-line Decision cell (for example "Proposed: accept the Stage 3 deliverable and its Stage 4 briefing"), Review stage **Specialist deliverable**, and one Options row per option (accept, rework, park; the deliverable's own choices where it recommends one), with one Recommended. Set Current decision ID to it. Then set Status **Completed**, Stage **Stage 4** and Review stage **Specialist deliverable** (`synthesize-stage-3`). The item is finished; the user can accept the decision, or reopen the item from it with rework, park or reject on the decision page. Return the Stage 3 output and Stage 4 visual briefing together. If synthesis fails, leave the Stage at **Stage 3**, report the error and finish the run as failed; do not silently present Stage 3 as the finished result.
10. Mark each completed step's Steps row **Done** (found by Pipeline ID and Step). Set Agent status back to **No action** when the run ends. Then call `finish_run`: done or failed, skills used including synthesis when run, steps done and notes. Status changes and outputs are recorded from the sheets.

## Implementation route

For Feature, Enhancement, Refactor and Fix items, after steps 1–4 of item mode:

1. **Stage 1, plan.** Write the Stage 1 document to Drive: copy the template that fits (usually Plan; Technical Assessment when the change needs options compared first, through `horology-technical-assessment`) into the matching Agent output folder, fill it and add its Document Index row under a reserved Document ID. Skip this only when the item already has a current Stage 1 document, for example on a resumed or reworked run. If the item has no open Steps rows, write the implementation plan as Steps rows (Pipeline ID, Step, Task with what "done" looks like, Specialist blank or a fitting skill, Status Planned), following the planner's Steps rules; the last step is the Implementation report. Keep Next step a one-line summary. Add a repo doc only if the repository already keeps its own docs: in its style, on the item's GitHub branch (never `main` by assumption), naming the Drive document by Document ID, with its link in Related Repo Document. Then set Stage **Stage 3** yourself in the same run; no Stage 2 review.
2. **Stage 3, implement.** Work through the open Steps rows in order. For code, follow the repository's CLAUDE.md or AGENTS.md: a branch, tests, commits, a pushed branch and a pull request; never merge or deploy unless the item says so. Use a specialist skill only for a step that asks for its kind of output. Mark each finished step **Done** as you go (by Pipeline ID and Step), or **Skipped** with the reason in the notes.
3. **Stage 3, report.** When every step is Done or Skipped and nothing needs the user, copy the **Implementation report** template from the Templates tab and fill it: what changed and why, commits and pull request, tests and checks, changes from the plan, and what's left for the user. Save it in the same Agent output folder as the item's Stage 1 document, unless a folder's Purpose names implementation reports, and add its Document Index row (Document Type report, Draft) under a reserved Document ID.
4. **Stage 4, decision.** Don't invoke `horology-synthesis-artifacts` or make a page by default (decided 04/11/2026, to save cost); the Implementation report is the record. Propose a **Specialist deliverable** decision as in item-mode step 9 (Decision cell, for example "Proposed: accept the implementation and its report"; Options accept, rework, park, one Recommended; Research Links the report and the Stage 1 document) and set Current decision ID to it. Then set Status **Completed**, Stage **Stage 4** and Review stage **Specialist deliverable** (`complete-implementation`). Record what was done in `finish_run` notes: branch, commits, pull request, the report link, and anything left for the user (deploy steps, manual checks). If the report or decision fails, leave Status **In progress** and Stage **Stage 3**, report the error and finish the run as failed; the work stays pushed and the next run makes only what is missing.
   **Page on request.** When the user asks for a page for an implementation item, invoke `horology-synthesis-artifacts` with the Pipeline ID, the run ID (if any) and the Implementation report and Stage 1 document links. It makes the page from the report, saves the HTML in the Synthesis folder (no Document Index row), publishes it and adds or updates the Pages tab row with the Implementation report's Document ID. It changes no Status, Stage or decision.
5. **Implementation question.** When a step needs a user choice you can't make from the item, its decision or the repository, stop: commit and push the work so far, save the findings to a Drive document (or add them to the Stage 1 document), then draft a proposed decision (reserve a Decision ID with `reserve_id`; `check_register_write`, passing the Research Links; a one-line Decision cell; Research Links holding the item's Stage 1 document and any findings document, Drive files only, never a commit, compare, branch or repository-file link; Review stage **Implementation question**; one Options row per option with one Recommended), set Current decision ID to it, Status **Awaiting decision**, Stage **Stage 3** and Review stage **Implementation question**, and finish the run as done. The user answers on the decision page; the item comes back at Stage 3, In progress and Ready, and the next run reads the answer and continues the open steps.
6. If the run fails, leave Status In progress and Stage as they are, set Agent status No action and finish the run as failed with the reason; the user can select it again.

The allowed moves are defined in [workflow.yaml](../horology-capture-triage/references/workflow.yaml); don't make others.

## Status mode

The user talks to you instead of each session. Answer from what the runs recorded and saved:

1. Call `list_runs` for the period asked about (default the last 24 hours), or for one `pipeline_id`.
2. Sort the runs into:
   - **Running:** status claimed and not expired. Execution history can't see progress inside a running session; give its start time, location and session link, and use the packaged adapter when this dispatcher still holds a native child-thread ID.
   - **Finished:** status done. `list_runs` gives only an output count; get the outputs from `get_item_history` for that item, open them (Drive documents from their Document Index rows; agent documents with `get_document`) and give the key finding and recommendation in a sentence or two each.
   - **Failed or died:** status failed (give its notes), or a claim that expired without finishing (the session stopped; the item can be run again).
3. Add what's waiting on the user: Ready rows not yet claimed (grouped by Agent type and Run location; name any waiting on an item in Depends on), Plan rows, and items Awaiting decision. In a harness-specific supervisor, distinguish types this adapter can dispatch from types that need their own harness.
4. For one item, use `get_item_history` for its full timeline. Flag changes marked `expected: false`.
5. Answer follow-up questions from the saved outputs, and say when something isn't in them. A session's conversation isn't recorded; only what it saved, its `finish_run` notes and the status changes are. To see or steer a running session, give its session link.

Skills used, steps done and notes are reported by the session itself; outputs and status changes come from the sheets. Say which you are relying on when it matters.

## Decision and permission boundaries

- The user decides. Never accept, reject or park a proposal, and never record a decision as accepted.
- Only run rows that are Ready. Never set an item to Ready, and never change Agent type or Run location. Always return a run item to No action when its run ends.
- Stage 4 synthesis is the final specialist in a Stage 3 run. It does not make an item Ready or change a user decision. Completed at Stage 4 is set by the run; the Specialist deliverable decision it proposes stays **proposed** for the user.
- Ready selects work; it doesn't authorise anything beyond the stated next step. Only implementation-route items (Feature, Enhancement, Refactor, Fix) are implemented; an investigation-route item never is, whatever its question says.
- An Implementation question is a proposal like any other: never answer it yourself.
- Don't edit the Agent Register.
- Graph Inclusion on the Document Index is the user's: add new rows with it FALSE and never change it.

## Output requirements

- Dispatch: the items started, their run IDs, Agent type, run location and session links or IDs, their completion or attention state when the adapter can observe it, and any skipped with the reason.
- Item: the specialists used, where outputs were saved, the result of your check, and anything blocked or pending. Implementation route: steps done, branch, commits, pull request, the Stage 1 document and Implementation report links (and the page link if one was requested), and anything left for the user.
- Status: running, finished (with findings and links), failed or died (with the reason), and waiting on the user, in that order. Keep it short; offer detail on request.

## Verification before finishing

- Confirm `finish_run` was accepted. Read back any Pipeline cells and Steps rows you wrote and confirm unrelated cells were preserved.
- A proposed decision has a one-line Decision cell and one Options row per option, with one Recommended (see the specialists' linking rules), and the same Review stage as its item.
- On the investigation route, `skills_used` names at least one specialist whose skill was opened and followed, and the item has Steps rows (or an older numbered list in Next step).
- Confirm every specialist skill you named is installed. Report any that aren't.
- Distinguish saved changes from pending work.
