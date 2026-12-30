# MCP services

Two MCP services connect agents to anything outside them. Each exposes a fixed set of narrow tools; neither accepts SQL, an arbitrary API endpoint or provider credentials from a caller. Each owner runs their own copies and saves their addresses on the workspace's MCP page. The gateway is optional. The page also shows which tools on connected computers reach each service, from the runner's checks. It can't see connections in the Claude or ChatGPT apps.

| Service | Purpose | Cloud URL |
|---|---|---|
| [Gateway](gateway.md) | Capped reads from Tavily and Firecrawl, and private Cloudflare Pages publishing | `https://YOUR_GATEWAY_HOST/mcp` |
| [Document graph](document-graph.md) | What has been researched, planned and decided | `https://YOUR_DOCUMENT_GRAPH_HOST/mcp` |

## Local and cloud copies

The same images run in the cloud and on a computer:

- **Cloud Run** for subscription agents. Public HTTPS; every MCP tool needs Google sign-in. See [Cloud](../cloud/cloud-infrastructure.md).
- **Local install** for agents on the owner's computer, started by `./horology setup`, with the connection string saved by `./horology database` through a hidden prompt. One Compose project (`scripts/ops/local/compose.yaml`) holds a one-shot migration, the document graph and an optional gateway, built from the repository. Data is in the owner's Neon database. Only the migration holds the owner's connection string; the document graph uses the restricted `horology_graph` login and listens on `127.0.0.1`. Secrets are kept only in `scripts/ops/local/.env`. It has no sync job, so `sync_graph` and `rebuild_topics` answer `needs_cloud`. See [local install](../../runbook/setup/local_install.md).
- **Hermes on the same computer** uses that local install. With `HOROLOGY_HERMES=yes`, `scripts/ops/local/compose.hermes.yaml` joins the services to Hermes's Docker network. The gateway uses a local bearer credential; the document graph has no sign-in and serves the configured local workspace. See [Hermes runtime connections](../hermes/hermes-agents.md#runtime-connections).

## Sign-in

```mermaid
flowchart TB
  add["<b>Add the connector</b><br/>A Claude, ChatGPT or Codex client is given the gateway or document-graph /mcp URL"]
  reg["<b>Discover and register</b><br/>The client reads the OAuth metadata and registers itself dynamically"]
  google["<b>Google sign-in</b><br/>openid and email only. Only Google Auth Platform Audience test users can finish it."]
  consent["<b>Horology consent page</b><br/>Shows the client, the signed-in account and what the connection can do. Allow access issues a code."]
  token["<b>Token exchange with PKCE</b><br/>Access and refresh tokens, stored hashed in gateway_auth.records or graph_auth.records"]
  add --> reg --> google --> consent --> token
  subgraph toolcall["Every tool call"]
    gw["<b>Gateway</b><br/>Token → shared policy → atomic credit reservation → provider call → bounded result"]
    dg["<b>Document graph</b><br/>Token → the workspace picked at sign-in, re-checked against the users tables → every query filtered by it"]
  end
  token --> toolcall
```

Both cloud services use the shared Google sign-in in `shared-runtime/horology_runtime/oauth/`, each with its own token table, scope and consent wording:

| | Gateway | Document graph |
|---|---|---|
| Token table | `gateway_auth.records` | `graph_auth.records` |
| Scope | `gateway` | `graph` |
| Who may connect | Granted `gateway` in `user_mcp_access` | Granted `document-graph`, and a member of the chosen workspace |
| After sign-in | One shared policy for every account | The workspace picked at sign-in, stored on the tokens |

Both use one consent page in the site's dark style, with the service's name, what the connection can do and its tool names. Expired, interrupted and refused sign-ins get a short page in the same style. These pages have no scripts and load nothing from other sites. The wording comes from `mcp-servers/mcp-gateway/shared/consent.py` and `mcp-servers/document-graph/server.py`, and the layout from `oauth/consent_page.py` and `oauth/consent.css`.

Google is asked only for `openid email`, so sign-in grants no Gmail or Drive access. Who can sign in is the Audience test-user list in Google Auth Platform; the app stays in Testing, because publishing it would let any Google account in. Clients register themselves, and codes are exchanged with PKCE. Tokens are stored hashed and rotate on refresh. A token issued by one service is refused by the other. Removing an Audience user blocks new sign-ins; an existing client keeps working until its refresh token lapses after 7 days unused or its grant is revoked. For the gateway, `mcp-servers/mcp-gateway/scripts/revoke_email.py` revokes every token issued to one email; the document graph has no equivalent script yet.

**Access.** On top of Google's list, each server checks the users tables in Neon at sign-in, on refresh and on every request: the person is active, holds this server in `user_mcp_access`, and (document graph) belongs to the token's workspace. A person in several workspaces picks one on the consent page. Lookups are cached per instance for 5 minutes (LRU, 10,000 entries; unknown emails 60 seconds), so a change made with the [access script](https://github.com/Welladino/Horology/blob/main/docs/runbook/mcp/access.md) applies everywhere within 5 minutes without a redeploy.

## Shared runtime

`shared-runtime/horology_runtime/` is installed into both images:

| Module | Does |
|---|---|
| `database.py` | Psycopg 3 async connection pool |
| `access.py` | Who may use which MCP server and workspace, from the users tables, with the 5-minute cache |
| `oauth/` | Google sign-in, consent page, token storage |
| `settings.py` | Timeouts and token lifetimes, as code constants |
| `operations.py`, `logging.py`, `error_handling.py` | Structured operation logs and safe error categories |
| `urls.py` | Public-address checks for URLs agents supply |

For native development, install the shared packages from the repository root:

```bash
.venv/bin/python -m pip install --no-deps -e shared-runtime -e document-graph-core
```

Both MCP Dockerfiles install these packages from the repository-root build context. Rebuild both consuming images after changing shared runtime behavior.

## Logs and errors

Each tool call is logged to stdout as JSON with the operation, integration, duration, outcome and a correlation ID. Arguments, documents, credentials and raw exception messages are never logged. Callers get only an error category and a request ID. Neon calls time out after 5 seconds to connect, 10 seconds per statement and 3 seconds per lock. The services don't retry automatically; the document graph's AI calls are the exception (up to two retries on timeouts, 429s and 5xx). Uvicorn access logs are off, and a logging-sink exclusion keeps OAuth callback codes out of retained request URLs.

For local operation, deployment links and the checklist for adding another restricted server, see [Operate and extend the MCP servers](../../runbook/mcp/mcp_servers.md).
