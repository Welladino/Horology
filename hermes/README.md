# Hermes configuration

This folder contains the reviewed, Git-tracked configuration for the Coordinator, Operator and Explorer profiles. The live Coordinator is Hermes' protected `default` profile with a presentation-only display name. Real `.env` files live beside the examples but are ignored by Git.

- **Coordinator** — user-facing planning, approval, Kanban routing and synthesis.
- **Operator** — non-code research, browser, documents and connected-service work.
- **Explorer** — code execution and dependency experiments in ephemeral Modal sandboxes.

See the [Modal sandbox runbook](../docs/runbook/docker/modal_sandbox.md) for
Explorer's isolation model, setup, verification and artifact handling.

Live sessions, databases, logs, caches and generated gateway files stay in the Docker volume `horology-hermes-data`.

## Set up on a new machine

You need Git and Docker Desktop with Docker Compose v2. You do **not** need to
clone the upstream Hermes source: Docker builds the local image from the pinned
`nousresearch/hermes-agent` base image.

From the repository root, run:

```bash
./scripts/ops/hermes/bootstrap.sh
```

On its first run, the script creates ignored local `.env` files from the
tracked examples and stops. Fill the required values, then run the same command
again. The script will:

1. build and start the pinned Hermes image;
2. create Operator and Explorer if they are missing;
3. install the tracked profile identities, descriptions and configuration;
4. install the shared Horology skills for Coordinator and Operator, with the
   supervisor's Hermes instructions, install the Hermes-only
   Coordinator and read-only Composio skills for Coordinator, and install the
   write-capable Composio guide for Operator;
5. copy the local ignored credentials into the appropriate profiles; and
6. select Coordinator and restart Hermes.

The script is safe to rerun. It updates reviewed files and skill contents but
does not delete sessions, memories, workspace files, OAuth tokens or other
runtime state.

After it finishes, open <http://127.0.0.1:9119>. OAuth-based MCP servers still
require an interactive login on the new machine. PATs, API keys, Modal tokens,
dashboard credentials, sessions and OAuth tokens are never restored from Git.

## Local credential files

| File | Value | Needed? |
| --- | --- | --- |
| `.env` (repository root) | `DASHBOARD_PASSWORD` | Yes. Choose a long one |
| | `PUID`, `PGID` | On a Mac, from `id -u` and `id -g` |
| | `CRON_SWEEP_RO_DATABASE_URL` | Leave the example value. The job that reads it is paused, but Compose needs it to be set |
| All three profile files | `OPENROUTER_API_KEY` | Yes. It pays for the models |
| `hermes/.env` and `hermes/operator/.env` | `HOROLOGY_GRAPH_URL` | Yes. [Which address to use](../docs/runbook/docker/hermes_setup.md#4-add-local-credentials) |
| | `COMPOSIO_HOROLOGY` | Yes, for Google Sheets and Drive ([Composio](../docs/runbook/mcp/composio.md)) |
| `hermes/.env` (Coordinator) | `COMPOSIO_COORDINATOR_URL` | Yes, the read-only session |
| `hermes/operator/.env` (Operator) | `COMPOSIO_OPERATOR_URL` | Yes, the session that can write |
| | `TAVILY_API_KEY` | For Operator's web search |
| | `HOROLOGY_GATEWAY_URL` | Only if you run [the gateway](../docs/runbook/gcp/own_gateway.md) |
| | `GITHUB_MCP_TOKEN` | Only for reading GitHub. Use a read-only token |
| `hermes/explorer/.env` (Explorer) | `MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET` | Yes, to run code ([Modal](../docs/runbook/docker/modal_sandbox.md)) |

All four real files are ignored. Only their `.env.example` templates are
tracked.

After intentionally changing a tracked profile file, rerun the bootstrap to
apply it. Coordinator maps to `/opt/data`; named profiles map below
`/opt/data/profiles/`.

The shared skill sources remain under `plugins/horology-*`. Hermes-only
profile skills are maintained under `plugins/horology-hermes/skills/`:
`horology-coordinator` and `horology-composio-reader` are installed for
Coordinator, while `horology-composio-guide` is installed for Operator. They
are excluded from the Claude and Codex subscription-agent distributions.
