# Implementation Note

## Topic
- goals-page-and-proposals

## Context
- Steps 2–4 of [goals, strategy and proposals](../research/2026-12-10_goals-strategy-and-proposals_research.md), after the [Goal link](2026-12-10_goal-link_note.md). The founder chose a Goals page with landing cards like Knowledge's and two sub-pages ([mockup](../research/mockups/2026-12-10_goals-landing-cards.html)).

## Decision
- **Proposal IDs:** a third `reserve_id` register, `proposal`, with no Pipeline ID or run ID. `check_register_write` refuses it: proposals are only added, never overwritten. Migration `20261210_011` allows the value in `register_ids` and `register_reservations`.
- **Pipeline workbook:** new **Proposals** and **Goals** tabs, added to the live and starter Pipelines with Read Me rows. Kind and Status have dropdowns.
- **Agent Register:** the Watchers tab gains **Goal link** (after Entity) and **Proposal cap** (after Report folder), live and starter.
- **Apps Script** (`Goals.js`): `getGoalsOverview` and `decideProposal`. Approving a Gap or New item adds an Inbox item through `appendPipelineItem`, the same path as the Add Pipeline item form, with the proposal's Goal link. Missing link never overwrites a different Goal link. Watcher kinds return a prompt to copy. Rejecting needs a reason. Items' Goal link can be set on the form and the editor, https only.
- **App:** a Goals menu entry with the waiting count; landing cards, Goals and Proposals tables, cross-links between them, and right-hand panels.
- **Skills:** new `horology-strategist` (workflows plugin). `horology-watcher-setup` gains the Strategy type, goal or topic watchers, a Proposal cap and a proposal step in the watcher prompt, including a Pause watcher proposal when a goal watcher's goal is done.
- **workflow.yaml:** `strategist` and `watcher` actors, the `proposal` register and a `goals` section, tested against `Goals.js`.

## Rationale
- Proposals keep agents from writing the Pipeline directly: every new item still starts with the founder.
- The Goals tab snapshot lets the app name goals without calling any goals tool.

## Impact
- **Not live until released:** `reserve_id("proposal")` needs the document-graph Cloud Run release and migration. The web app needs `clasp push` and a deployment update.
- **Codex:** horology-workflows 0.6.19. **Claude:** new `horology-strategist` zip and an updated `horology-watcher-setup` zip. **Hermes:** run `./scripts/ops/hermes/bootstrap.sh`.
- Existing Watchers prompts don't propose until they're rebuilt with watcher-setup.

## Follow-Ups
- Release the document graph with the migration, then try one strategist run on the live goals.
