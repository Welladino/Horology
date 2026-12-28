# Architecture

Horology combines human-readable workspace records with subscription agents and narrowly scoped backend services. The workflow runs in Claude, ChatGPT, Codex or the optional local Hermes runtime using versioned skills. Hermes routes Pipeline work across Coordinator, Operator and Explorer through Kanban.

```mermaid
flowchart LR
  person["You or your small group<br/>Select work and make decisions"]
  site["Website<br/>Vue workspace on Cloudflare"]
  workspace["Sheets and Apps Script<br/>Work records, and the script that serves them"]
  agents["Subscription agents<br/>Claude, ChatGPT and Codex skills"]
  drive["Google Drive<br/>References, templates and deliverables"]
  services["Restricted MCP services<br/>Gateway and document graph"]
  hermes["Hermes<br/>Optional local runtime"]
  syncjob["Graph sync job<br/>Selected Sheets and Drive content"]
  providers["External providers<br/>Tavily, Firecrawl, Cloudflare"]
  neon[("Neon Postgres<br/>Graph, runs, access, quotas and cache")]

  person --> site --> workspace
  person --> agents
  agents --> workspace
  agents --> drive
  agents --> services
  hermes --> services
  services --> providers
  services --> neon
  workspace --> syncjob
  drive --> syncjob
  syncjob --> neon

  classDef human fill:#e6f4ea,stroke:#137333,color:#137333
  classDef workspaceStyle fill:#e8f0fe,stroke:#1a73e8,color:#174ea6
  classDef runtime fill:#f3e8fd,stroke:#9334e6,color:#681da8
  classDef service fill:#fef7e0,stroke:#f9ab00,color:#7a4f01
  classDef storage fill:#e0f2f1,stroke:#00796b,color:#00695c
  class person human
  class site,workspace,drive workspaceStyle
  class agents,hermes runtime
  class services,syncjob service
  class providers,neon storage
```

The diagram intentionally shows the major path rather than every connection. The tables and linked pages below contain the precise component boundaries.

## Component responsibilities

| Component | Responsibility |
| --- | --- |
| Sheets | Live workflow state and understandable registers. The Pipeline's Locations tab defines each user's Drive structure. |
| Drive | Canonical source material, templates and finished deliverables. |
| Website | The workspace people use: Pipeline, goals, decisions, knowledge, folders, computers and MCP addresses. One static site serves everyone and holds no user data. |
| Apps Script | Each owner's private backend. It reads and writes their Sheets, applies decisions and manages folders. |
| Skills | Reusable instructions that tell a subscription agent how to plan, supervise, research and produce a deliverable. |
| Gateway | Fixed external tools, shared budgets, URL/output limits and protected Pages publishing. |
| Document graph | Workspace discovery, run claims/history and searchable retained knowledge. |
| Postgres | Protected machine-facing persistence; it is not the everyday UI or the canonical Drive file store. It is the owner's Neon database, for a [local install](../runbook/setup/local_install.md) and for cloud services. |
| Hermes | Optional local Pipeline harness. Coordinator dispatches and reports status, Operator owns item-mode records and non-code work, and Explorer performs repository steps through dependent Kanban tasks. |

Agents never receive general database or provider credentials. Sheets and Drive access comes from native platform connectors; those connector permissions are separate from gateway policy. See [Security and trust boundaries](security.md).

## Pages

| Area | What it covers |
| --- | --- |
| [Workspace records](subscription-agents/workspace-records.md) | Every workbook and tab, including user-configurable Locations |
| [Subscription-agent workflow](subscription-agents/workflow.md) | Workflow states, stages, skills and human review |
| [Apps Script](subscription-agents/apps-script.md) | The workspace, its script, and optional ClickUp updates |
| [Workspace data flow](data/workspace-data-flow.md) | When work reaches Sheets, Drive and Neon |
| [MCP request flow](data/mcp-request-flow.md) | Identity, tool calls and service writes to Neon |
| [Data model](data/data-model.md) | Neon schemas, roles and migrations |
| [MCP services](mcp/mcp-services.md) | Shared service behavior, sign-in, logging and errors |
| [Gateway](mcp/gateway.md) | Provider tools, policies, budgets and publishing |
| [Document graph](mcp/document-graph.md) | Search, documents, entities, topics and sync |
| [Hermes](hermes/hermes-agents.md) | Optional local runtime and its current limits |
| [Cloud infrastructure](cloud/cloud-infrastructure.md) | Cloud Run, IAM, secrets and release gates |

## Code map

| Path | Component |
| --- | --- |
| `plugins/` | Workflow, specialist and MCP-access skill sources |
| `frontend/` | Website, setup guide, demo and workspace |
| `google_appscript/` | The workspace script and optional ClickUp sync |
| `mcp-servers/` | Gateway and document-graph entry points |
| `document-graph-core/` | Shared graph domain services and repositories |
| `jobs/document-graph-sync/` | On-demand workbook and document sync |
| `shared-runtime/` | Common database, OAuth, settings, logging and safe errors |
| `alembic/` | Database schema and least-privilege roles |
| `cloudbuild.yaml`, `.github/workflows/` | CI and release gates |
| `scripts/ops/` | Running Horology: local Docker setup, computer runner, Hermes, Google Cloud, access and skill packaging |

Standing pages describe current behavior. Dated reasoning lives in [planning documents](../planning/planning_documents.md), and commands belong in the [runbooks](../runbook/).
