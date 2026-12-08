# Research Brief

## Topic
- superseding-and-dependencies

## Question
- How should Horology show what changed when a document is replaced by a newer version, and how should agents and the founder know what depends on what: Pipeline items on other items, and documents on other documents? Do we need dependencies when the entity graph already has relation types?

## Summary
- **Entity relations and dependencies are different layers.** Entity relations ("My app uses Stripe") are extracted by a model from document text and describe the world the documents talk about. Dependencies ("the pricing plan was built on the payments assessment", "item 43 can't start until item 42 is done") describe Horology's own work. A model can't reliably infer them from text; they're facts recorded when the work happens. Both are useful, and they meet in one question: "this changed, what is affected?"
- **Superseding is half built.** The Document Index has **Supersedes document ID**, the sync job turns it into the graph's `supersedes_id` and a `supersedes` link, and Records draws a "supersedes" edge. Nothing records *what* changed, and `search_documents` returns old versions with no marker, so an agent can cite a replaced conclusion.
- **Dependencies don't exist yet.** The Pipeline has no "depends on" field, the supervisor dispatches any Ready row, and documents record what they replaced but not what they were based on. The graph already supports named document links (`informed_by` through `link_documents`), but no skill or sync step writes them.
- **Recommendation:** build b and c together, recorded in the sheets like superseding already is:
  1. a **Depends on** column on Pipeline Master, which the supervisor respects;
  2. a **Based on** column on the Document Index, which the sync turns into `informed_by` links;
  3. a **Change note** column on the Document Index, written by the agent that supersedes a document;
  4. **staleness**, computed from those columns: a document, decision or item built on a document that now has a newer version is flagged for a look.
- Entity impact ("Stripe's pricing changed, what's affected?") and a model-written comparison of two versions are worth doing later, on top of these.

## Sources
- `jobs/document-graph-sync/graph_sync/index.py`, `sync.py` (`_link_supersedes`): Supersedes document ID becomes `supersedes_id` and a `supersedes` link; a changed Drive revision replaces the document's text, keeping no history.
- `document-graph-core/graph_core/sections/repository.py` (`nearest_sections`): search has no filter or marker for superseded documents.
- `mcp-servers/document-graph/document_graph/graph.py`: `write_document(supersedes_id)`, `link_documents(relation)`, `get_related_documents`.
- `plugins/horology-document-graph/skills/horology-document-graph/SKILL.md`: agents set `supersedes_id`; nothing asks them to record what a document was based on.
- `plugins/horology-workflows/skills/horology-supervisor/SKILL.md` (dispatch mode): selects every Ready row of the adapter's type, with no ordering between items.
- `plugins/horology-workflows/skills/horology-capture-triage/references/workflow.yaml`: the canonical Master columns and Steps and Options tabs; any new column changes this file, the skills, tests and diagrams together.
- `google_appscript/pipeline-decisions/src/Knowledge.js`: Records already builds item, decision and document nodes from the three sheets, including `supersedes` edges and decision evidence from Research Links.

## Options Considered

### Superseding: what changed
- **Option A: Change note written by the agent.** When an agent supersedes a document, it fills a one-to-three-line **Change note** on the Document Index ("Recommends Stripe instead of Paddle; fees updated to 2026 rates"). The app shows it in the drawer and on the newer document's card.
  - Pros: cheap, accurate (the agent knows why it replaced the document), visible in the sheet, no new infrastructure.
  - Cons: depends on agent discipline; human-made versions have no note unless the founder writes one.
- **Option B: Model comparison at sync time.** When the sync imports a document that supersedes another, a model compares the two and stores a short summary of what changed.
  - Pros: works for every version, including human-made ones.
  - Cons: a model call per new version, a new column or table to write back, and summaries of long documents can miss the point.
- **Option C: Section diff without a model.** Match sections of the two versions by embedding and list added, removed and changed sections.
  - Pros: deterministic, no model cost.
  - Cons: noisy for rewritten documents; shows that text changed, not what conclusion changed.
- **Also: search should know about versions.** Return `superseded_by` with each search result, rank the newest version first, and tell agents (in the document-graph skill) to cite the newest. This applies whichever option is chosen.

### Dependencies between Pipeline items
- **Option A: Depends on column on Master.** Pipeline IDs, comma-separated. The supervisor skips a Ready item until each dependency is Completed and reports "waiting on #42". The planner fills it when it splits work. The app shows "Depends on" and "Needed by" on the item and a Waiting badge in the list.
  - Pros: visible and editable in the sheet like every other workflow field; simple rule for the supervisor.
  - Cons: a workflow change (workflow.yaml, supervisor, planner, capture-triage, tests, diagrams).
- **Option B: Steps tab only.** Use the existing Steps tab ordering within an item.
  - Cons: Steps are inside one item; they can't express "item 43 waits for item 42".

### Dependencies between documents
- **Option A: Based on column on the Document Index.** Document IDs the document was built from. Agents already search the graph before writing, so they know what they used. The sync turns each into an `informed_by` link; Records draws them from the sheet directly.
  - Pros: same pattern as Supersedes document ID; works for Drive documents, which is how agents save business outputs.
  - Cons: agents must be told to fill it; older documents won't have it.
- **Option B: `link_documents` calls only.** Agents call the graph tool after writing.
  - Cons: invisible in the sheet, easy to skip, and Records can't show it without reading the graph.

### Staleness (where superseding meets dependencies)
- A document is **built on an older version** when something in its Based on column has a newer version. A decision is flagged when its evidence does. An item is flagged when its documents or current decision are.
- Computed in `Knowledge.js` from the sheets, so it needs no graph call. Shown as a flag in the Records drawer and a "need a look" count on Records, and listed in the digest.
- Acting on it (proposing a rework item) belongs with watchers and approvals, later on the roadmap.

## Recommendation
- Build, in this order:
  1. **Document Index columns** Based on and Change note, with sync support (`informed_by` links) and the document-graph skill telling agents to fill them and Supersedes document ID.
  2. **Pipeline Depends on**, with supervisor dispatch respecting it and the planner filling it.
  3. **Records and drawers:** "Based on", "Used by", "Depends on" and "Needed by" lanes; a version strip on documents (older ← this → newer) with the change note; staleness flags and a count on Records.
  4. **Search marks versions:** `superseded_by` on search results, newest ranked first.
- Leave for later: model comparison of versions (superseding Option B), entity impact queries, and proposing rework automatically.

## Open Questions
- Should the supervisor **refuse** to run an item whose dependency isn't Completed, or run it and warn? (Recommended: refuse and show "waiting on #N"; the founder can clear the field to override.)
- What counts as done for a dependency: only **Completed**, or also an investigation item whose decision was Approved?
- For change notes, is an agent-written note enough to start, or should the sync also write a model summary for human-made versions from day one?
- Should search **hide** superseded documents by default, or keep them but mark them? (Recommended: keep and mark; old versions are still useful history.)

## Next Step
- Decided 08/12/2026: see the [implementation note](../notes/2026-12-08_superseding-and-dependencies_note.md).
