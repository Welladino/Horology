# Hermes agent architecture

Hermes runs locally in Docker with Coordinator for planning and routing, Operator for trusted non-code work and Explorer for isolated execution. Hermes v0.22's single host-wide gateway serves all three roles. Operator's specialist behavior comes from shared Horology skills; Explorer executes unfamiliar code in ephemeral Modal sandboxes without mounting Operator's repository volume or forwarding host credentials. Setup, verification and daily use of that boundary are centralized in the [Modal sandbox runbook](../../runbook/docker/modal_sandbox.md).

```mermaid
flowchart LR;
  user[User];
  coordinator[Coordinator];
  operator[Operator];
  explorer[Explorer];
  modal[Ephemeral Modal sandbox];
  coordinatorSkill[Hermes coordinator skill];
  skills[Shared Horology skills];
  docGraph[Document graph MCP];
  gateway[Restricted gateway MCP];
  neon[(Neon document history)];
  providers[Permitted provider tools];
  codex[Codex and Claude];
  sheets[Pipeline Sheets and Google Drive];
  sync[Graph sync];
  user --> coordinator;
  coordinator --> coordinatorSkill;
  coordinator -->|Read-only inspection| sheets;
  coordinator --> operator;
  coordinator --> explorer;
  explorer --> modal;
  operator -->|Approved read and write| sheets;
  operator --> skills;
  operator --> docGraph;
  operator --> gateway;
  docGraph --> neon;
  gateway --> providers;
  codex --> sheets;
  sheets --> sync;
  sync --> neon;
```

## Where state lives

| State | Location | Meaning |
|---|---|---|
| Live Pipeline stages, decisions and finished Drive files | Google Sheets and Drive | Authoritative Horology workflow records |
| Searchable documents, links, item history and run claims | Document graph in Neon | Shared history; Sheet-derived changes arrive after sync |
| Reviewed profile identities and rules | `hermes/{coordinator,operator,explorer}/` | Git-tracked source installed by the bootstrap |
| Shared and Hermes-only skills | `plugins/horology-*` | Git-tracked skill source; `horology-hermes` is not distributed to Claude/Codex |
| Hermes preferences, sessions, installed skills, MCP tokens and secrets | `horology-hermes-data` Docker volume mounted at `/opt/data` | Local runtime state; credentials and OAuth state are not restored from Git |
| Approved repository checkouts | `horology-hermes-workspace` Docker volume mounted at `/workspace` | Persistent trusted workspace; not a host-repository bind mount |

Hermes memory is personal continuity, not a replacement for graph documents or Sheet records. Operator uses the deployed document graph and restricted gateway through OAuth, a separate read-only GitHub MCP, and a write-capable Composio session for approved Google Workspace work. Coordinator has its own read-only Composio session for inspecting Pipeline, Locations, registers, Drive and Docs before routing work. Coordinator also needs read-only document-graph access for supervisor status mode. Operator claims Hermes runs and owns their record writes; Coordinator never claims. Explorer receives user-provided GitHub access through its isolated hook when implementation work needs a branch and pull request. The Composio sessions remain bounded by their saved tool policies and connected accounts; setup and permission changes are covered by the [Composio runbook](../../runbook/mcp/composio.md).

## Runtime connections

Open the local Hermes dashboard at **[http://localhost:9119](http://localhost:9119)** when the container is running. The OpenAI-compatible API is at `http://localhost:8642`; both are bound to localhost.

| Container | Local port | Hermes connection |
|---|---:|---|
| `horology-hermes` | 8642 API, 9119 dashboard | One multiplexed gateway serving Coordinator, Operator and Explorer |

Hermes' host ports are bound to localhost. Operator's document graph and gateway addresses come from its ignored `.env` file (`HOROLOGY_GRAPH_URL`, `HOROLOGY_GATEWAY_URL`). Its gateway filter lists all 11 tools, including `publish_synthesis` for Stage 4 pages. Coordinator and Operator also have separate hosted Composio MCP sessions with different Google Workspace permissions. The maintained setup uses services in Google Cloud. A document graph on the same computer is described in the [setup guide](../../runbook/docker/hermes_setup.md#4-add-local-credentials). The old document-graph embedding-sweep cron job is paused.

## Runs from the workspace app

The workspace's local runner treats Hermes as a third local agent beside Claude Code and Codex. Its location is the `docker` command, and the runner reaches Hermes only through `docker exec` in `horology-hermes`. **Request run** on a Hermes item claims the run as Hermes/Local, then sends Coordinator (the default profile) one fixed `hermes chat --oneshot` message with only the Pipeline ID and run ID. Coordinator creates the Operator Kanban task with that run ID, so Operator does not claim again and still owns `finish_run`. The runner confirms the task on the board before it records the task ID and closes its ticket; with no task, it releases the claim.

The Computers page's **Hermes checks** panel shows what the runner reads on **Check now**: Docker and the container, the three profiles and their gateways, whether the installed `horology-supervisor` skill matches the checkout, `hermes mcp test` for each enabled Coordinator and Operator connection, and Explorer's Modal token. The checks only read; Composio and Modal are set up in their own dashboards and in Hermes. Composio session URLs come from the ignored profile `.env` files (`COMPOSIO_COORDINATOR_URL`, `COMPOSIO_OPERATOR_URL`), not from tracked config.

## Skills and update responsibility

Operator's reviewed identity lives in `hermes/operator/SOUL.md` and is installed at `/opt/data/profiles/operator/SOUL.md`. The filename is part of Hermes' identity system; the heading and file contents define the agent's posture. Stable operating rules live beside it in `.hermes.md`, while task-specific workflow rules remain in the relevant skills.

The maintained Horology skill instructions live in the repository's `plugins/horology-*` packages. The bootstrap clears and reinstalls shared workflow, specialist and tool skills for Coordinator and Operator, including the harness-neutral `horology-supervisor` with the Hermes adapter copied to `references/dispatch.md`. It installs `plugins/horology-hermes/skills/horology-coordinator` only for Coordinator. Explorer receives no workflow skill; it gets bounded code tasks through Kanban. Pulling Git does not change the live volume until the bootstrap is rerun.

After any Horology plugin skill change, follow the refresh and verification checklist in [Hermes setup and upkeep](../../runbook/docker/hermes_setup.md#refresh-horology-skills). No Cloud Run deployment is needed to refresh local Hermes skills.
