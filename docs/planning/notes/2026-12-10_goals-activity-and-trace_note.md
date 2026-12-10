# Implementation Note

## Topic
- goals-activity-and-trace

## Context
- After the [Goals page](2026-12-10_goals-page-and-proposals_note.md) shipped, a review of the whole app found three gaps:
  - nothing says when a goal's work is finished;
  - Goals and Proposals had no real filters;
  - you can't trace a goal to its items and documents, or see what scheduled agents do.
- The founder chose the revised design in [goals, strategy and proposals](../research/2026-12-10_goals-strategy-and-proposals_research.md) ([mockup](../research/mockups/2026-12-10_activity-and-goal-trace.html)).

## Decision
- **One Goals page with three cards:** Goals, Proposals and Activity. Activity is a sub-page, not its own menu entry.
- **Filters:** the Pipeline's collapsible filter panel on Goals and Proposals, which collapses to the light Filters flag. Goals opens on Open goals.
- **Goal states:** **Done** when every item is finished or the Goals tab Status says so; **Not done** otherwise. These are the quick filters. Closing the goal in its tool is left to the founder. (A first version had a separate "Ready to close" state, banners and Waiting for you and Needs attention sections on the landing page; after trying it on live data the founder dropped them.)
- **Activity** (`Activity.js`, `getGoalsActivity`) reads only the Watchers tab, Document Index reports titled "Agent name — date", the Goals tab and Proposals. "Overdue" compares the schedule with the newest report. Run history stays out, because it is in the database.
- **Trace** (`getGoalTrace`, `GoalTrace.vue`): five coloured lanes across the page width, with bigger cards and brighter shared lane colours (`--lane-*`, `--edge-*` in `style.css`, also used by Knowledge and the entity map), in the Knowledge lane graph's style, with straight right-angled lines and filled arrowheads coloured by link type. A goal's address uses a short hash of its link (`goalId`).
- **Knowledge:** item records carry their goal, and the drawer links to the trace.

## Rationale
- Everything comes from sheets the app already reads, so it works without the document graph's database.

## Impact
- **Release:** needs `clasp push` and a web-app deployment update. Reports show as document cards, twelve at a time; the app lists them but never opens them.
- **Tests:** Apps Script tests cover goal states, Activity (states, reports, the strategist's last run and a missing Agent Register) and the trace.

## Follow-Ups
- The strategist could refresh the Goals tab Status so goals done in their tool show as Done without every item finished.
