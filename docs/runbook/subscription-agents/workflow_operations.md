# Operate the subscription-agent workflow

Read the [subscription-agent workflow](../../architecture/subscription-agents/workflow.md) for responsibilities and stages. This runbook covers routine operation and workflow maintenance; it does not deploy Hermes or the MCP services.

## Live records and instructions

Use the current workspace's **Registers** tab to open its Pipeline, Decision Register, Document Index and Agent Register. Use **Locations** in that Pipeline for Drive routing. Public documentation deliberately does not link a person's live workbooks. Their responsibilities are described in [Workspace records](../../architecture/subscription-agents/workspace-records.md).

## Change the workflow

Edit [`workflow.yaml`](https://github.com/Welladino/Horology/blob/main/plugins/horology-workflows/skills/horology-capture-triage/references/workflow.yaml) first, then the skills or Apps Script code that apply the changed rule, and the Mermaid diagrams in the [subscription-agent workflow](../../architecture/subscription-agents/workflow.md). Then check:

```bash
.venv/bin/python -m pytest tests/unit/workflow -q
```

The tests fail if a move or status in `workflow.yaml` is missing from the diagrams.

## Run Ready items

Set the item's Agent status to Ready and choose an executable Agent type. Claude Code and Codex may use Local or Cloud; ChatGPT Work uses Cloud only; Hermes uses Local only. Then ask the matching supervisor entry point:

> Use horology-supervisor to run the Ready items.

or for one item:

> Use horology-supervisor to run Pipeline item 42.

Claude and Codex supervisors claim each item through the document graph and start one session per item. Hermes Coordinator creates one Operator Kanban task per item without claiming; Operator claims it as Hermes/Local, and Coordinator chains Explorer and continuation tasks when implementation needs code. Check progress with `list_runs` or `get_item_history`, and with Kanban for live Hermes tasks. Every run needs the document-graph connector. Claude cloud runs need the skills and the document graph and Google connectors on your claude.ai account. Codex uses native desktop threads. Hermes status mode needs Coordinator's read-only document-graph connection, and its implementation path needs Explorer's user-provided GitHub hook.

Feature, Enhancement, Refactor and Fix items take the implementation route: one run writes the plan document to Drive and the steps on the Steps tab, moves the item to Stage 3 and implements it, with Status In progress until it finishes. It ends Completed at Stage 4 with an **Implementation report** Google Doc (what changed and why, commits and pull request, tests, changes from the plan and what's left for you, including deploy steps) in the Document Index. No page is made by default; ask a session for one ("make the Stage 4 page for item N") and it builds it from the report, saves the HTML in the Synthesis folder and lists it on the Document Index workbook's Pages tab. If the run needs your choice, it stops at Awaiting decision with an Implementation question for you to answer below. If an implementation run fails, the item stays In progress with Agent status No action; set it Ready again to retry.

## Decide on an item

Open **Decisions** in the workspace and choose one that needs your review. Read the options, the reason and the evidence, then choose an outcome under **Your review**:

- **Accept** an option. You can edit the decision wording, or choose **Another option** and write your own. Anything but the recommended option needs a short reason.
- **Rework**, with instructions for the agent.
- **Park** or **Reject**, with a note.

**Save decision** writes to the Decision Register and moves the Pipeline item at once. The page says so if the item's update is still pending.

```mermaid
flowchart LR
  open["<b>Open Decisions</b><br/>Choose the item waiting<br/>for your review"]
  read["<b>Read the evidence</b><br/>Compare the deliverable,<br/>synthesis and recommendation"]
  choose{"<b>Choose an outcome</b>"}
  accepted{"<b>Accepted</b><br/>What was reviewed?"}
  proposal["<b>Investigation proposal</b><br/>Approved · Stage 3 · Ready<br/>for the detailed deliverable"]
  complete["<b>Specialist deliverable</b><br/>Stays Completed · Stage 4<br/>No action"]
  resume["<b>Implementation question</b><br/>In progress · Stage 3 · Ready<br/>implementation resumes"]
  rework["<b>Rework</b><br/>Add clear instructions<br/>Item returns to Ready"]
  parked["<b>Parked</b><br/>No action until its<br/>revisit trigger applies"]
  rejected["<b>Rejected</b><br/>No further action"]
  saved["<b>Saved</b><br/>Decision Register keeps the review;<br/>Pipeline receives the transition"]

  open --> read --> choose
  choose -->|Accept| accepted
  accepted --> proposal
  accepted --> complete
  accepted --> resume
  choose -->|Request changes| rework
  choose -->|Later| parked
  choose -->|Stop| rejected
  proposal --> saved
  complete --> saved
  resume --> saved
  rework --> saved
  parked --> saved
  rejected --> saved

  classDef action fill:#e8f0fe,stroke:#1a73e8,color:#174ea6
  classDef decision fill:#fef7e0,stroke:#f9ab00,color:#7a4f01
  classDef success fill:#e6f4ea,stroke:#137333,color:#137333
  classDef revise fill:#fce8e6,stroke:#c5221f,color:#a50e0e
  classDef neutral fill:#f1f3f4,stroke:#5f6368,color:#202124
  class open,read,saved action
  class choose,accepted decision
  class proposal,complete,resume success
  class rework revise
  class parked,rejected neutral
```

The **Pipeline** page lists every item by status. Search it, or open the filters for Domain, Type, Status, Entity, agent settings and Stage. Open an item to see its brief, steps, links and latest run. **Edit** changes its text, domain and agent settings. Status and Stage change only through the workflow. If another writer changed the item, refresh it before saving.

An item is **Completed** as soon as its Stage 3 run saves the deliverable and the Stage 4 synthesis, or on the implementation route the Implementation report. Its Specialist deliverable decision still needs your review. Accepting it changes nothing. Rework, park or reject reopen the item; rework sends an implementation back to Stage 3 with your instructions.

To change a decision that was already applied, open it and choose **Revise decision**. The button shows when it is the item's current decision and no run or review is open (the item is Approved, Rework, Parked, Rejected or Completed). Choose the new outcome, give a reason (for rework, the instructions) and select **Save revision**. The decision keeps its ID, your reason is added to it, and the Pipeline item moves straight away. If the item is Researching or In progress, wait for the run to finish.

To capture new work, choose **New item** on the Pipeline page. Only a title and a domain are needed. Ready items also need an agent and a Next step.

The existing sheet route also works: in the Decision Register, set the current decision's Status to accepted, rework (with Rework instructions), parked or rejected. The script applies it after your edit, or within 10 minutes. Apps Script and API writes wait for that check unless they call `applyDecisions`. To check, look at the item's Status, or run `previewDecisions` in the Apps Script editor.

## Scheduled jobs

Create the oversight jobs below on a platform scheduler. Investigation and Stage 3 runs remain user-started. During a Stage 3 run, the supervisor invokes Horology Synthesis Artifacts immediately after saving the deliverable, proposes a Specialist deliverable decision and sets the item Completed at Stage 4. No Stage 4 schedule or second user prompt is needed.

| Job | When | Prompt |
|---|---|---|
| Digest | Daily | `Use horology-digest to write today's Horology digest.` |
| Planner | Daily, or on request | `Use horology-planner to plan the Pipeline items set to Plan.` |
| Strategy | Weekly, or on request | `Use horology-strategist to review my goals and propose what's missing, at most 10 proposals.` |

The scheduled session needs the skills (claude.ai skills for Claude, the installed plugin for Codex) and Drive, Docs and Sheets access. An empty Plan list means the planner run ends quickly. The strategist also needs the document-graph connector (for Proposal IDs) and, read-only, the connector for the tool your goals live in.

## Maintain ClickUp integration

Use the [Apps Script runbook](clasp.md) to connect, compare and publish the Apps Script projects and set up ClickUp Sync. The [Apps Script architecture](https://github.com/Welladino/Horology/blob/main/docs/architecture/subscription-agents/apps-script.md) describes decision rules, the Drive check, and one-way ClickUp status and milestone comments.
