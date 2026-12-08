# Research Brief

## Topic
- knowledge-graph-in-the-app

## Question
- How should the Apps Script app show the document graph: which documents sync, starting a sync, and a map of the entities found in documents? Can it be done without new deployment work, and does it hold up for a workspace with about 1,000 documents?

## Summary
- Choosing what syncs already exists: the Document Index **Graph Inclusion** column. The sync job writes Graph Sync Status, Graph Document ID and Last Synced Revision back to the sheet, so a Knowledge-page table can work from the sheet alone.
- The paired local worker already holds its own sign-in to the document graph MCP. It can call `sync_graph`, `list_entities` and `entity_documents` directly, without Claude or Codex and without spending model tokens. That gives an in-app "Sync now" and an entity snapshot with no Cloud Run or scheduler change.
- A 1,000-document workspace works on the database side, but three things need later backend work: the run chain stops after about 300 documents, the Entities tab is rewritten on every chained run, and the sheet has no entity relationships for the app to draw.

## Sources
- [Document graph architecture](../../architecture/mcp/document-graph.md): tools, sync job, run claims and chain limits.
- `jobs/document-graph-sync/graph_sync/` (`__main__.py`, `sync.py`, `review_tab.py`): modes, `RUN_LIMIT = 30`, Entities tab columns.
- `document-graph-core/graph_core/runs/service.py`: `MAX_CHAIN = 10`.
- `document-graph-core/graph_core/entities/repository.py`: entity cards with relationships and evidence counts; `listing` ordered by document count.
- `alembic/versions/20261014_005_entities.py`: entity tables and indexes (HNSW on entity embeddings).
- `scripts/ops/local_worker/graph_auth.py`: the worker's private OAuth client for the graph MCP.
- `google_appscript/pipeline-decisions/src/LocalRuns.js`: the worker's `doPost` protocol (`next`, `report`).

## Findings
- **Triggering a sync.** Four ways were compared:
  - *Scheduled* (Cloud Scheduler starting the `document-graph-sync` job for every active workspace) works with the existing job and is safe alongside agent requests, because one run per workspace holds a claim. It is deployment work, deferred.
  - *Direct signed request* from Apps Script needs a new service route and a per-workspace key, because each user's script copy is a different OAuth client and its Google identity token cannot be tied to Horology. About one to two days of work. Deferred.
  - *Agent via MCP* (a copied prompt) costs one small tool call; the sync itself runs in Cloud Run either way.
  - *Local worker* calls `sync_graph` with its own graph sign-in. No model tokens, no deployment, only while the computer is connected.
- **Choosing documents.** The sync imports rows with Graph Inclusion TRUE whose Drive revision changed and removes rows set to FALSE. It does not take a list of document IDs. Selecting several rows and including or skipping them together, then syncing, covers the need; unchanged rows cost nothing.
- **Entities in the sheet.** The Entities tab has Entity ID, Name, Bucket, Aliases, Documents (a count), Status and review columns. It has no relationships and no document list per entity, so a map cannot be drawn from it alone.
- **Entities through the MCP.** `list_entities` returns up to 200 entities, most documents first; `entity_documents(id, limit)` returns relationships (relation, direction, other entity, passage count) and the passages that name it. Two hundred cards take a minute or two from a local script.
- **Scale at about 1,000 documents.**
  - The first import needs about 34 runs of 30 documents. A request chains at most 10, so the user would have to ask about four times. Later syncs only touch changed files.
  - Each run rewrites the whole Entities tab: around 10,000 rows of 9 columns, 34 times over during a first import.
  - Postgres is comfortable with tens of thousands of entities, mentions and relations at this size.
  - Drawing thousands of entities at once is unreadable. The map needs a trimmed overview (the most-mentioned entities and their links) with drill-down by entity or bucket.
  - AI cost per new document is embeddings, one extraction call and judge calls in batches of 20 on Gemini Flash models. The first import is an estimated few dollars, not measured.

## Recommendation
- Now, with no deployment work:
  1. A **Sync** view on the Knowledge page: every Document Index row with its Graph Inclusion, Graph Sync Status and last synced revision; multi-select to include or skip; writes find rows by Document ID.
  2. **Sync now**: when a computer is connected, queue a graph task that the local worker runs itself (`sync_graph`, then an entity snapshot). Without a computer, show a prompt to paste into Claude or Codex.
  3. An **Entities** view: the worker's snapshot (the 200 most-mentioned entities, their relationships and the top documents naming each) is written by Apps Script to two Document Index tabs, **Entity links** and **Entity sources**. The app draws the map from those tabs plus the Entities tab, with bucket filters and a details panel.
- Later, backend work: let the chain run until the backlog clears under a daily cap; write the Entities tab once per chain; have the sync job write Entity links and Entity sources itself; optionally a nightly Cloud Scheduler run.

## Open Questions
- Real cost and time of a first import at about 1,000 documents (measure on a large workspace).
- Whether 200 entities is the right size for the overview, or whether the map should load per bucket.
- Whether the direct signed request is still wanted once the worker path is in use.
