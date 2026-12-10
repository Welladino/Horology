# Implementation Note

## Topic
- goal-link

## Context
- Step 1 of [goals, strategy and proposals](../research/2026-12-10_goals-strategy-and-proposals_research.md). Goals stay in the user's own tool. The Pipeline column that pointed to them was named after ClickUp, which only the founder uses.

## Decision
- **Columns renamed** in the live workbooks and the Starter Pack:

  | Workbook | Was | Now |
  | --- | --- | --- |
  | Pipeline Master | ClickUp Pipeline URL | **Goal link** |
  | Document Index | Related ClickUp URL | **Related goal link** |

  Both Read Me tabs are updated. The starter Read Me no longer describes ClickUp Sync.
- **Item page:** shows the link as **Goal**, opening in a new tab. Horology doesn't fetch or show anything from the goals tool.
- **ClickUp Sync** is the founder's personal integration and isn't part of the standard setup. It reads Goal link, acts only on ClickUp task URLs, and skips any other link instead of blocking it.
- **Duplicate Pipeline IDs:** the overview returns `duplicateIds`, and the Pipeline board shows a warning. Pipeline IDs stay with Apps Script, because the app can't reach the database.
- **Rollout:** the code read both names while the headers were renamed. The old name was then removed from the code, skills and docs.

## Rationale
- A plain link works with any tool and needs no API connection per tool.
- An embedded view isn't possible: ClickUp, Notion and Google Docs refuse to be framed.

## Impact
- **Pipeline workspace:** web-app deployment version 60. ClickUp Sync is pushed too.
- **Skills:** capture-triage (`SKILL.md`, `records.md`) and research (`SKILL.md`, `linking.md`) are updated. The Codex plugins are bumped to horology-workflows 0.6.18 and horology-specialists 0.2.16. The Claude skill zips need re-uploading.
- **Docs:** Apps Script architecture, workspace records, data flow, workflow, the clasp runbook, setup and how Horology works.

## Follow-Ups
- Steps 2–4 of the brief: the Proposals tab and approval flow, the `horology-strategist` skill, and watcher changes.
