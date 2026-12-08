# Knowledge page: graph sync and entity map

Date: 08/12/2026. Research: [knowledge graph in the app](../research/2026-12-08_knowledge-graph-in-the-app_research.md).

## Decision

Show the document graph in the app without deployment work: no new service route, no scheduler, no sync-job change.

- **Records, Documents and Decisions stay separate pages, joined by one drawer.** Merging Sync into Records was considered and rejected: Records also holds Pipeline items and decisions, whose rows would have empty sync columns, and Sync is bulk admin work while Records is for reading. Instead the Sync page was renamed **Documents**, a document's title opens its Records drawer, the drawer gained a Document graph section with Include or Skip, and Pipeline items and decisions got a **Trace in Knowledge** button rather than moving Records under Decisions.
- **Documents view (was Sync):** the Document Index's Graph Inclusion and Graph Sync Status per document, with multi-select include and skip. A sync still processes every included document whose Drive file changed; it does not take a list of documents.
- **Sync now and Load relationships:** graph tasks queued for the paired computer. The worker calls graph tools with its own graph sign-in, so no agent or model tokens are involved. Without a computer, the Sync view offers a prompt to paste into Claude or Codex.
- **Documents view layout:** the same left filter panel (quick filter plus Type, Domain and Entity), Sync now as a black button in the secondary bar, four metric cards (Included, In the graph, Waiting, Problems), and the run line with Copy prompt as the table's top row, with a line saying the prompt can run the sync from a local agent such as Claude Code or Codex.
- **Entities view:** a type-by-type matrix (cells split by relation) above a draggable, zoomable graph of all entities. Clicking a cell or an entity opens the same right-hand drawer as a Records item, with the cell's pairs or the entity's lens; Load relationships is in the secondary bar; Domain and Entity type filters are in a left filter panel like the Pipeline's, and Knowledge opens on Records, with two cards above the list (live previews of Entities and Documents) leading to those pages, which have a back button like an opened Pipeline item. Tabs, a dropdown in the title and a breadcrumb with a Switch page button were tried and dropped; the card options are in `docs/planning/research/mockups/2026-12-08_knowledge-records-entry-points.html`. The cell drawer uses four quadrants of two relations each in fixed places (swim lanes and a relation compass were tried and dropped; options in `docs/planning/research/mockups/2026-12-08_knowledge-cell-panel-and-navigation.html`). A **How this map is made** drawer explains extraction, name matching and how to read the matrix. It is built from the Entities tab plus two tabs the app writes from the worker's snapshot, Entity links and Entity sources, and covers the 200 most-mentioned entities. Types and relation colours follow the Entity types tab. Mockups (`docs/planning/research/mockups/2026-12-08_knowledge-entities-and-sync.html`) and several rounds of review led here: a relation picker, a hub-and-spoke graph and a fixed side panel were tried and dropped.

## Implementation

- Apps Script: `Graph.js` (`getGraphSync`, `setGraphInclusion`, `requestGraphTask`, `getGraphTask`, `getEntityMap`); `doPost` hands out the task on `next` and accepts `graph-report` and `graph-map`. Tests: `tests/test-graph.cjs`.
- Worker: `scripts/ops/local_worker/graph_tasks.py`, called from the check-in loop. Tests: `tests/test_graph_tasks.py`.
- Frontend: Knowledge tabs (Records, Entities, Sync), `KnowledgeSync.vue`, `EntityMap.vue`, `useGraphTask.js`, preview data in `fixture.js`.

## Later

Deferred backend work from the research brief: let the sync chain run until a large backlog clears, have the sync job write Entity links and Entity sources itself, and optionally a scheduled sync. On 09/12/2026 the founder kept the chain at 10 runs (about 300 documents a sync; another sync carries on from where it stopped) and dropped the sync writing Entity links and sources (Load relationships already does it). Writing the Entities tab once per chain was built then.
