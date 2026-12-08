# Implementation Note

## Topic
- superseding-and-dependencies

## Context
- Research: [superseding and dependencies](../research/2026-12-08_superseding-and-dependencies_research.md). The founder agreed the recommendations on 08/12/2026: dependencies are recorded in the sheets (separate from extracted entity relations), the supervisor refuses to run a waiting item, a dependency counts as done when the item it names is **Completed**, change notes are written by the agent that supersedes a document, and search keeps old versions but marks them.
- Mockup of the additions to the existing pages: `docs/planning/research/mockups/2026-12-08_superseding-and-dependencies.html`. The first mockup redesigned the pages; the founder asked for additions only, so the second one uses the app's own stylesheet.

## Decision
- **Pipeline Master: optional Depends on column.** It holds Pipeline IDs, comma-separated. `workflow.yaml` has a new `dependencies` section (done when Status is Completed; set by the founder, planner and capture).
  - The supervisor's dispatch skips a Ready row that is waiting, and item mode releases its claim with "waiting on #N".
  - The planner and capture fill the column.
  - `requestLocalRun` refuses a waiting item, and the item page's run panel gives the reason.
  - The item page has a **Depends on / Needed by** section in the style of Documents and links, and the Pipeline list shows a **Waiting on #N** chip.
- **Document Index: optional Based on and Change note columns.** `workflow.yaml` lists them, with Supersedes document ID, under `document_links`.
  - The sync job adds an `informed_by` link from each row to every listed document in the graph. The links are only ever added: removing an ID keeps the old link, because agents also write `informed_by` and the job can't tell the two apart.
  - The document-graph skill and the research and technical-assessment specialists tell agents to fill these columns.
- **Search marks versions.** `search_documents` results carry `superseded_by`, and replaced documents come after current ones. No migration was needed.
- **Records shows versions and older sources.** These are worked out in `Knowledge.js` from the three sheets; nothing is stored.
  - Records gets `based on` and `depends on` edges.
  - A document or decision built on a replaced document is marked **Older source**, unless it lists the newest version or is itself an older version. A notice under the cards counts these records and offers a **Show them** filter, and the drawer names the newer version and its change note.
  - Documents in a chain get a **Versions** section.

## Rationale
- Sheet columns follow the existing Supersedes document ID pattern: visible, editable, and readable by the app without calling the graph.
- Completed is the one status every route reaches when its work is saved, so the rule stays simple. The founder can clear the cell to override it.
- Agent-written change notes cost nothing and say why a document changed. A model-written comparison was left for later.

## Impact
- GCP: one document-graph release (service and sync job) is needed for Based on links and `superseded_by`. The founder deploys it last, after checking.
- Apps Script: a clasp push and deployment update.
- Skills: the workflows, document-graph and specialists plugins need re-releasing.
- Sheets: the live Pipeline Master needs a **Depends on** column, and the Document Index needs **Based on** and **Change note**. Until they exist, everything behaves as before.

## Follow-Ups
- A model comparison of versions for documents made by people, entity impact queries, and proposing rework automatically (with watchers).
- Integration tests for Based on links and search ordering are written, but they run only where the disposable Postgres is available (Cloud Build during the release).
