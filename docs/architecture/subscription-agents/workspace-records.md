# Workspace records

Horology uses four Google Sheets workbooks as its human-readable operating record. They are intentionally ordinary Sheets: a non-developer can inspect and correct them, filters work normally, and a workspace can be copied without deploying a new application.

The workbook links are private workspace configuration. Public documentation describes their shape but does not point to a person's live copies.

## Pipeline workbook

The Pipeline is the main control surface. Work is selected here, but a row never starts an agent by itself.

| Tab | Purpose |
| --- | --- |
| **Master** | One row per work item. It holds the permanent Pipeline ID, title, domain and optional entity, Type (which chooses the investigation or implementation route), lifecycle status and stage, review state, agent platform, a one-line next question, linked repository, a **Goal link** to the goal the item serves in the user's own goals tool, and document/decision references. An optional **Depends on** column lists the Pipeline IDs that must be Completed before the item runs; agents skip it until then. |
| **Steps** | One row per planned step of an item: Pipeline ID, Step, Task, Specialist and Status (Planned, Done or Skipped). The planner writes them, or the item's own Stage 1 run on either route writes its steps when none are open, beside its Stage 1 Drive document; the item's run marks each one Done. Rows join Master by Pipeline ID, never by position. Older items may still keep a numbered list in Next step, which the run and the decision page read the same way. |
| **Proposals** | Work agents suggest: one row per proposal with a permanent Proposal ID (shown as P-n, reserved with the document graph's `reserve_id`), Created, Source (the strategist or a watcher), Kind (Gap, New item, Risk, Missing link, New watcher, Pause watcher), Goal link, Domain, Entity, Title, Why, Evidence, Suggested type and agent, Pipeline ID, Status (Proposed, Approved, Rejected), Decided and Reason. Agents only add rows; the user decides on the workspace's Goals page, which sets the rest. |
| **Goals** | A read-only snapshot of each goal (Goal link, Name, Due, Status, Read on), written by the strategist when it reads the goal from the user's own tool. The Goals page uses it for names and due dates. |
| **Locations** | The workspace's Drive folder directory. This is the source of truth for where agents read and write; the repository does not prescribe folder names or a fixed tree. |
| **Domains** | A derived view of the root folders and entity folders in Locations. Agents use it as the valid list of domains and entities. Add or change the corresponding Locations row instead of editing this tab directly. |
| **Templates** | Links to document templates and a short description of when each is appropriate. Agents copy templates; they do not modify the originals. Stage 1 documents use the Research, Direction, Plan, Analysis or Technical Assessment template; an implementation-route item's Stage 3 record uses the Implementation report template. The digest uses the Digest template. Data work uses the Analysis template for its findings document, which links the notebook and any Google Sheet; only the document can sync to the document graph. |
| **Registers** | Links to the Pipeline and the other three workbooks, with a short statement of each register's role. |
| **Read Me** | Field definitions and operating rules for the workbook. |
| **_ClickUp Sync** | Internal state for the maintainer's personal ClickUp integration; absent in other workspaces. It is not the everyday editing surface. |

### Locations controls Drive

Users may choose their own Drive layout. Each folder occupies one Locations row:

| Field | Meaning |
| --- | --- |
| Domain | Any stable name for a business, product or area of work |
| Entity | An optional named business within a domain |
| Kind | Root folder, Entity folder or Subfolder |
| Parent | The parent folder's Name within the same domain/entity; blank for a root |
| Name | The visible Drive folder name |
| Type | Hub, Node, Agent reference, Agent output or Others |
| Location | The actual Drive folder URL that agents use |
| Purpose | Optional guidance about what belongs there |

**Agent reference** folders contain source material an agent may read. **Agent output** folders are approved destinations for deliverables. **Hub** and **Node** define structure, while **Others** is outside agent work. Agents use the Location URL rather than guessing from a folder name. Only the workspace-setup skill creates folders, and it asks for approval before doing so.

This means examples such as Strategy, Research or Brand are suggestions, not schema. A user can add different domains, entities and subfolders without changing code or rebuilding a skill.

## Decision Register

The Decision Register preserves the human review trail. Each row has its own permanent Decision ID and points back to a Pipeline ID. Agents get new Decision and Document IDs from the document graph's `reserve_id` and check ownership before every write; they never count up from the sheet, because parallel runs share these registers ([register IDs](../mcp/document-graph.md#register-ids)).

It records the question under review, a one-line proposed or accepted choice, the reason and key figures, status, evidence links, rework instructions and any decision it supersedes. Agents may draft proposals; a human accepts, requests rework, parks or rejects them. A later review creates a new row instead of overwriting the earlier decision.

Research Links holds Drive files only: Google Docs, Sheets or Slides, or an HTML file saved in Drive, one per line. A GitHub compare, commit, branch or repository-file link, a Drive folder or a web page does not go there. Evidence that lives in a repository gets a Drive document that copies or summarises it, indexed in the Document Index with the GitHub link in Related Repo Document, the same Drive-first rule as for deliverables. `check_register_write` refuses non-Drive links when an agent passes them as `research_links`.

| Tab | Purpose |
| --- | --- |
| **Master** | One row per decision, keyed by Decision ID. |
| **Options** | One row per option of a decision: Decision ID, Code (A, B, C), Summary, Recommended (`Yes` on one option) and optional Key figures, one per line. The agent that drafts a proposal writes them; the decision page shows them as cards. A decision without Options rows falls back to the option codes written in its Decision text. |

The user can **revise** an item's current decision after it was applied, for example Approved to Parked, from the decision page while no run or review is open on the item. The row keeps its Decision ID; Status becomes the new outcome, the reason is appended to Reason and the Pipeline item moves as that outcome would have moved it from review (`revise` in `workflow.yaml`).

## Document Index

The Document Index is a catalog, not the file store. Drive remains the source file location; one index row records its permanent Document ID, title, Pipeline relationship, Drive URL, domain/entity, document type, approval state and optional predecessor (**Supersedes document ID**), with a **Change note** on what changed from it and **Based on**, the Document IDs it was built from. The last two are optional columns: the sync turns Based on into `informed_by` links, and the workspace flags documents and decisions built on a replaced document. Every deliverable lives in Drive, in the Agent output folder and template that fit, so Drive URL is always a Drive link; the ClickUp sync skips any other link with a log line instead of stopping.

A target repository gets a repo doc as well only when it already keeps its own docs, in that repository's own structure and style. The doc goes on the item's GitHub branch, or the run's working branch when that field is blank, never `main` by assumption. It names the Drive document by Document ID, and the Drive document wins on conflict. Related Repo Document holds its GitHub link on that branch, and is blank when there is no repo doc. Horology asks nothing of the target repository: its `CLAUDE.md`, `AGENTS.md` and similar files are not changed to record this workflow.

The graph columns are explicit controls:

- **Graph Inclusion** chooses whether the document may enter searchable memory. It is the user's choice: agents add rows with it FALSE and never change it.
- **Graph Sync Status** reports pending, synced, not shared, too long or another error.
- **Graph Document ID** and **Last Synced Revision** show what was imported.

The workbook separates documents from artifacts:

| | Document | Artifact |
| --- | --- | --- |
| What it is | Something agents search and decisions rest on | Something the user opens or uses |
| Kinds | Google Doc, Markdown, text | Page, Notebook, Sheet, Slides, Image, Data file |
| Where it is listed | A Document Index row with a permanent Document ID | A row on the **Pages** tab, with no ID of its own |
| Document graph | Can be synced | Never synced; its source document carries the findings |

The **Pages** tab lists every artifact, and the workspace shows it as **Artifacts**. The tab keeps its first name so older scripts and workspaces still read it. Its columns are Pipeline ID, Document ID, Title, Description, URL, Published, Run ID and Type. Document ID is the source document: the findings document, the Stage 3 deliverable, or the Implementation report on the implementation route (blank when there is no indexed source). URL is the published address, or the Drive link of a file that isn't published. A row with no Type gets one from its link: a Google Sheet, Google Slides, another Drive file, or a page. The skill that makes the artifact writes the row after saving and checking it; an update to the same artifact updates its row.

A Stage 4 page's HTML is kept in the Synthesis folder so it can be republished. Documents 24, 33, 40 and 45 were such HTML rows and were removed on 04/11/2026; their IDs stay retired. Google Sheets that got a Document ID before 30/12/2026 keep it.

The workbook also contains controlled entity-type definitions and a reviewable list of extracted entities. Sync is on demand, so Drive and the Sheet may be newer than Neon's searchable copy.

## Agent Register

The Agent Register describes automation and access rather than ordinary work items.

- **Watchers** records scheduled agents: type, what to watch, an optional **Goal link** (a goal watcher serves one goal; a topic watcher leaves it blank), reference and report locations, **Proposal cap** (the most proposals one run may add), allowed connectors, schedule, platform, prompt and scheduler reference. A watcher reports and may add proposals; it does not act on its findings.
- **MCP** is the readable catalog of restricted tools: what each tool does, its boundary, prohibited behavior, cost/budget and sign-in requirements.

The register documents expected access, while service policy and code enforce the actual boundary.

## Which system is authoritative?

| Information | Authoritative place |
| --- | --- |
| Current work status and scope | Pipeline Master |
| Planned steps of an item | Pipeline Steps |
| Options of a decision | Decision Register Options |
| Drive folder routing | Pipeline Locations |
| Human review and rework | Decision Register |
| Deliverable identity and graph eligibility | Document Index |
| Published page addresses | Document Index Pages |
| Source material and finished files | Google Drive |
| Scheduled-agent specification | Agent Register |
| Agent run claims and outcomes | Neon run history |
| Searchable passages and derived graph | Neon document graph |
| Provider credentials | Secret Manager or private environment |

The website is the everyday interface over these records, through the owner's own Apps Script. Only the owner can open it, so people who share a Pipeline work in the Sheets directly. It does not turn the Sheets into a multi-tenant application.
