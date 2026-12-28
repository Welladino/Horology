# Implementation Note

## Topic
- specialist-skill-and-sheet-rows (Pipeline item 94; plan is Document 111, Implementation report is Document 112)

## Context
- Run R-113 (item 93, a headless local run) wrote its Stage 1 document and proposed decision without opening `horology-research`. It copied the Stage 4 decision pattern, so the decision's Review stage was Specialist deliverable while the item's was Investigation proposal, and the workspace hid the decision.
- Its new Document Index and Decision Register rows were appended. Those tabs are Sheets tables of about 996 rows, so both rows landed at row 997. No skill said how to add a row.

## Decision
- **The supervisor always follows the specialist skill.** Where subagents aren't available it opens the skill and its linking rules and does the work itself. Steps rows come first.
- **A check before Stage 2.** The proposed decision's Review stage must be Investigation proposal and its options the document's own, or the supervisor corrects its own proposal before moving the item.
- **One rule for adding a row**, in `references/sheet-rows.md`: the first empty row under the last ID, by exact range, never an append call; read back by ID, and write again lower down if a parallel run took the row. Every skill that adds a sheet row links it or states it.

## Rationale
- Capture-triage and research each keep a copy because Codex packages the plugins separately; a test keeps the copies identical. The watcher prompt states the rule in full because a scheduled agent has only its prompt.
- Shrinking the tables would also stop the stray rows, but every user's workbook would need changing, and a table grows again.

## Impact
- Skill text, tests and standing docs only. No service, Apps Script or `workflow.yaml` change.
- Nothing stops an agent from ignoring the text. Two runs can still pick the same empty row at the same moment; the read-back finds it.

## Follow-Ups
- Upload the changed skills to claude.ai, rebuild the Codex plugins with new version numbers and rerun the Hermes bootstrap. Existing watchers keep their old prompt until it is updated.
- Not done, optional in the item: the Decisions list could show a proposed decision that doesn't match its item under Needs attention.
