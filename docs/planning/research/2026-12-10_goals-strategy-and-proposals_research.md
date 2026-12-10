# Research Brief

## Topic
- goals-strategy-and-proposals

## Question
- Should Horology have its own goals, given that the founder (and most users) already keep goals in a work-management tool such as ClickUp or Notion?
- How should a strategy agent and the existing watchers use those goals to suggest work, without changing the Pipeline on their own?
- Where does the founder see and decide on those suggestions?

## Summary
- **No Goals page or goals register.** Goals stay in the user's own tool. A Pipeline item points to the goal it serves with a plain **Goal link** column, renamed from today's ClickUp Pipeline URL. The app shows it as a link that opens in a new tab. No new API connection.
- A new skill, **`horology-strategist`**, reads the goals behind the Goal links, the Pipeline and the document graph, and **proposes** work. It never adds or changes Pipeline items. It's scheduled like the planner and digest through `horology-watcher-setup`, at a cadence the founder picks.
- **Watchers** keep reporting and may also propose work. A watcher's Goal link is optional:
  - **topic watchers** (no goal) watch an ongoing subject;
  - **goal watchers** serve one goal and offer to stop when it's done.
- Both write to one **Proposals** tab in the Pipeline workbook. The founder approves, edits or rejects each proposal in the app. Approval creates an Inbox item through the existing Add Pipeline item path.
- ClickUp Sync stays as it is, documented as the founder's personal integration rather than something offered to other users.

Mockups: [first layout](mockups/2026-12-10_goals-strategy-and-proposals.html), [placement variations](mockups/2026-12-10_proposals-placement-variations.html), [Goals page](mockups/2026-12-10_goals-page.html), [sub-pages](mockups/2026-12-10_goals-and-proposals-subpages.html), and the chosen design: [Goals landing page with cards](mockups/2026-12-10_goals-landing-cards.html).

## Sources
- Discussion with the founder, 09–10/12/2026: goals live in ClickUp as tasks; items are linked through the ClickUp column; positioning against Paperclip.
- `google_appscript/clickup-sync/src/Eligibility.js`, `Sheets.js`, `Setup.js`: the only code that interprets the ClickUp column as ClickUp.
- `google_appscript/pipeline-decisions/src/WebItems.js`: `getPipelineItem` field list, and `addPipelineItemFromWeb`, which gives out Pipeline IDs under the script lock.
- `frontend/src/components/ItemDetail.vue`: the item's links list.
- `plugins/horology-workflows/skills/horology-watcher-setup/SKILL.md` and `references/prompt.md`: watcher types, the Watchers tab, and the rule that watchers never act.
- `plugins/horology-workflows/skills/horology-planner/`: the pattern of a scheduled skill that only touches its own rows.
- Embedding check on 10/12/2026: ClickUp (`frame-ancestors 'self' https://clickup.com …`), Notion (`X-Frame-Options: SAMEORIGIN`) and Google Docs (`SAMEORIGIN`) all refuse to load inside another site.

## Findings

### Why not a Goals page
- Followed end to end, a Horology goals register repeats what ClickUp or Notion already does: write a goal, link work, watch progress. The agent loop (claims, specialists, decisions, documents) would work exactly the same with or without it, so the only new thing would be a second list to keep in step.
- Goals add value only when agents use them. That needs two things the workspace already has:
  - goals the agents can read, through the harness's own connector (ClickUp for the founder);
  - items linked to goals, through the ClickUp column.
- This matches Horology's position: it coordinates the tools a person already uses rather than replacing them. Paperclip is built around autonomous agents in an org chart; Horology keeps a person deciding at each step that matters.

### Showing the goal in the app
- A split screen with the goal's page embedded isn't possible: the work tools refuse to be framed (see Sources).
- A read-only goal preview would need a separate API connection per tool (ClickUp, Notion, …).
- **Decision:** the link only, opening in a new tab in the same window. That's what the item page's links list already does.

### The Goal link column
| Today | Proposed | Where |
| --- | --- | --- |
| ClickUp Pipeline URL | **Goal link** | Pipeline Master |
| Related ClickUp URL | **Related goal link** | Document Index |

- Code that reads the column by name:
  - `WebItems.js` (field list);
  - `ItemDetail.vue` (label "ClickUp task" becomes "Goal");
  - ClickUp Sync (`Sheets.js`, `Eligibility.js`, `Setup.js`, tests);
  - `tests/support/document_index.py`.
- Skill text that names it:
  - capture-triage `SKILL.md` and `references/records.md`;
  - research `references/linking.md`.
- ClickUp Sync reads **Goal link** and acts only on `app.clickup.com/t/…` links. Any other link (a Notion page) is skipped quietly, instead of being reported as an invalid ClickUp URL.
- Several items can share one goal link, as they already can share one ClickUp task.
- **Order, so nothing breaks while the change rolls out:**
  1. Code accepts both header names. Push, redeploy, and upload the skills.
  2. Rename the headers in the live and starter workbooks.
  3. Remove the old name from the code.

### Three kinds of agent, and where the strategist fits
| Kind | Example | Starts | Writes |
| --- | --- | --- | --- |
| Persona that does the work | Supervisor | Founder request or Request run | Claims, specialist deliverables, registers |
| Scheduled skill with a narrow job | Planner, Digest | A schedule, or the founder asks | Only its own rows or Doc |
| Watcher | Competitor launches | A schedule | A report on one outside subject |

**The strategist is the second kind.**
- It reasons over the founder's own workspace, which needs versioned instructions (how to judge a gap, caps, checking past rejections), not a one-off prompt.
- It never claims items or produces deliverables, so it isn't a supervisor-style persona.
- Its only write is new Proposals rows.

### The strategist
- **Schedule:** a new **Strategy** type in `horology-watcher-setup`. The founder picks the cadence. Weekly is the suggested default, because goals rarely change hour to hour and more frequent runs mostly repeat themselves. Claude routines allow hourly at most.
- **Reads:**
  1. the distinct Goal links on open Pipeline items, opened through the harness's connector for that tool (goal, due date, what done means, status);
  2. the items behind each link (status, stage, waiting on the founder, stuck);
  3. the document graph, for what's already researched or decided;
  4. past Proposals, including rejected ones and their reasons.
- **Proposes, at most the schedule's cap per run** (the founder sets it in watcher-setup; default 10):

  | Kind | Example |
  | --- | --- |
  | **Gap** | The goal is due soon and has nothing in progress. |
  | **Risk** | The goal's items have waited on the founder's decision for N days. |
  | **Missing link** | An open item has no Goal link but clearly serves an open goal. |
  | **New watcher** | The goal depends on something outside that nothing watches. |

- **Never:** adds or changes Pipeline items, changes goals in the work tool, or repeats a proposal the founder rejected unless its evidence has changed (and it says what changed).

### Watchers
- Today a watcher writes a report and must never act. That stays true: a proposal is a suggestion row, not an action. The prompt gains one step: "if a finding needs action, add a Proposals row (at most N) instead of only the 'Needs your attention' line."
- The Watchers tab gets an optional **Goal link** column, and watcher-setup asks: "Is this for a specific goal, or an ongoing topic?"
  - **Topic watcher** (Goal link empty): scoped by What to watch and the domain or entity. It runs until paused. Its proposals have no Goal link.
  - **Goal watcher** (Goal link set): keeps only findings that help that goal, and its proposals carry the link. When it sees the goal task is closed, it proposes "pause this watcher, or keep it as a topic watcher".

### The Proposals tab
One row per proposal, in the Pipeline workbook (so the record stays readable in Sheets):

| Column | Content |
| --- | --- |
| Proposal ID | Permanent number from the document graph; the app shows it as P-<n> |
| Created | Date |
| Source | `strategist` or the watcher's ID and name |
| Kind | Gap, Risk, Missing link, New watcher, New item (watchers), Pause watcher |
| Goal link | Optional |
| Domain, Entity | From the source |
| Title | Short; becomes the item title on approval |
| Why | Two to four lines |
| Evidence | Links (report, documents, items) |
| Suggested type and agent | For new items |
| Pipeline ID | Set on approval, or the existing item a Risk or Missing link refers to |
| Status | Proposed, Approved, Rejected |
| Decided, Reason | Set by the founder's decision |

**What approval does, by kind:**
- **Gap and New item:** create an Inbox item with `addPipelineItemFromWeb`, carrying the title, domain, entity and Goal link. The new Pipeline ID is written back.
- **Missing link:** writes the Goal link onto the named item.
- **Risk:** only marks the proposal Approved (it's a reminder); the founder acts on the item.
- **New watcher and Pause watcher:** marked Approved, and the app shows the watcher-setup prompt to paste into Claude or Codex. The app can't create schedules.

**Proposal IDs:** proposals are written by agents, like Decision and Document rows, so they're numbered the same way: the document graph's `reserve_id` gains a `proposal` register (a counter per workspace in Neon; concurrent calls queue on it, so two agents never get the same ID), and agents call `check_register_write` before adding the row. Pipeline IDs stay with Apps Script: the app can't reach the database, and items are created one at a time by the founder's Add Pipeline item form, approval, or an agent in a chat the founder is in. The one gap, an agent capturing an item in the same seconds as the form, gets a guard: Apps Script warns about duplicate Pipeline IDs (step 1). This needs a document-graph migration and the GCP release, so agents can write proposals only after that release; the app side can be built and tested on sample data before it.

### In the app (chosen 10/12/2026)
- **A Goals page** in the menu, between Pipeline and Decisions, showing the number of proposals waiting. It's laid out like Knowledge:
  - **Landing page:** two cards lead into the sub-pages, with a one-line summary each (a progress bar for Goals, the waiting count for Proposals). Below the cards:
    - **Waiting for you:** proposals, with Approve, Edit and Reject on each row;
    - **Goals needing attention:** nothing in progress, or items waiting on the founder's decision.
  - **Goals sub-page:** a table of every distinct Goal link on the Pipeline, showing due date, progress from its items, item count, proposals waiting and **Open ↗** (the goal's own tool, in a new tab). A "No goal" row collects topic-watcher proposals and unlinked items. The selected goal opens in the right-hand panel with its items and proposals.
  - **Proposals sub-page:** a table of proposals with kind, goal, source, date and quick actions, filtered by status, goal and source. The selected proposal opens in the panel with Why, Evidence, the goal's work so far, and what it becomes.
  - **Cross-links:** a goal's "N waiting →" opens Proposals filtered to that goal, and a proposal's goal name opens that goal.
- **Goal names without a connection to the goals tool:** the strategist writes what it read to a **Goals** tab in the Pipeline workbook: Goal link, Name, Due, Status, Read on. It's a read-only snapshot; goals are still edited in their own tool. Before its first run, a goal shows the title of its first linked item. The tool label (ClickUp task, Notion page, Google Doc) comes from the link's address.
- **Item page:** shows **Goal** in its links list.

### Goals page, revised (chosen 10/12/2026)

After the first Goals page shipped, a review of the whole app found three gaps: nothing says when a goal's work is finished, goals and proposals can't be traced to their items and documents, and what scheduled agents do is invisible ([mockup](mockups/2026-12-10_activity-and-goal-trace.html)). The founder chose:

- **One Goals page with three cards:** Goals, Proposals and **Activity**. Activity is a sub-page, not its own menu entry.
- **Filters** on Goals and Proposals, in the same collapsible panel as Pipeline and Decisions. Open goals is the default view, so goals done in their tool drop out.
- **Ready to close:** every linked item is Completed or Rejected and the goal isn't done in its tool. It shows on the landing page and as a quick filter and banner. Horology still never changes the goal.
- **Activity** reads only sheets: the Agent Register's Watchers tab, reports in the Document Index titled "Agent name — date", and Proposals by Source. "Overdue" compares the schedule with the newest report. Run history is left out, because the app can't reach the database.
- **Goal trace:** a full-width lane view (Goal, Proposals, Pipeline, Decisions, Documents) in the style of Knowledge's lane graph, with straight right-angled lines, filled arrowheads and colours by link type. Knowledge shows each record's goal, linking to the trace.

## Recommendation
Build in this order, each its own commit:
Decided on 10/12/2026: approved proposals go to **Inbox**; the cap per run is set per schedule (default 10); proposals stay out of the digest for now; Proposal IDs come from the document graph's `reserve_id`, so agents write proposals only after the document-graph GCP release; proposals and goals get their own Goals page (landing page with cards, Goals and Proposals sub-pages); a rejected proposal comes back only when its evidence changes.

1. **Goal link rename,** plus a duplicate Pipeline ID warning in the Pipeline Apps Script (the item page and board show it, as the Knowledge sync does for duplicate Document IDs).
   **Rename:** both names accepted, then headers renamed, then the old name dropped. Update the skills and docs. Mark ClickUp Sync as the founder's personal integration in the Apps Script architecture doc, the clasp runbook and setup.
2. **The Goals page** with its Goals and Proposals sub-pages, the Proposals and Goals tabs, and the approve, edit and reject flow.
   - Add the `proposal` register to `reserve_id` (migration, tests), released to GCP with the founder signing in and checking.
3. **The `horology-strategist` skill** and the Strategy type in watcher-setup.
4. **Watcher changes:** the optional Goal link on the Watchers tab, the watcher-setup question, the proposal step in the watcher prompt, and goal-done handling.

Then the usual: workflow and Read Me updates, standing architecture docs, a Codex plugin version bump and Claude skill upload, and an implementation note.

## Open Questions
- None at the time of writing; layout details are settled in the mockup.
