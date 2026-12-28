# Document graph MCP server (local)

Running, testing and connecting the local document-graph container. What it does and its tools: [document-graph architecture](https://github.com/Welladino/Horology/blob/main/docs/architecture/mcp/document-graph.md). Cloud deployment: [`../gcp/mcp_deployment.md`](../gcp/mcp_deployment.md).

The local copy has **no sign-in** and serves one workspace (`DOCUMENT_GRAPH_WORKSPACE`, default `welladino`). Its tools write documents and make paid embedding calls, so it must stay bound to `127.0.0.1`.

**Setting up for the first time?** Use `./horology setup`: [local install](../setup/local_install.md). This page covers the container that can join the Hermes network. Both use port 8765, so run one at a time or give one another port.

## Running it

It's its own Compose project, `horology-document-graph-mcp`, configured by the private `mcp-servers/document-graph/.env` (`DATABASE_URL_POOLED` with the `horology_graph` login, `OPENROUTER_API_KEY`). With Hermes connectivity (start Hermes first):

```bash
docker compose -f mcp-servers/document-graph/compose.yaml -f mcp-servers/document-graph/compose.hermes-network.yaml up -d --build
```

Without Hermes:

```bash
docker compose -f mcp-servers/document-graph/compose.yaml up -d --build
```

Logs:

```bash
docker compose -f mcp-servers/document-graph/compose.yaml logs document-graph-mcp
```

## Checking it's reachable only where intended

From the laptop (400 means it's up; it rejects an empty request. Keep `-d '{}'`, because a plain GET can wait forever):

```bash
curl -sS -m 5 -H "Content-Type: application/json" -d "{}" -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8765/mcp
```

From inside Hermes:

```bash
docker exec horology-hermes curl -sS -m 5 -H "Content-Type: application/json" -d "{}" -o /dev/null -w "%{http_code}\n" http://document-graph-mcp:8765/mcp
```

A request that names another site is refused with 421:

```bash
curl -sS -m 5 -H "Host: example.com" -H "Content-Type: application/json" -d "{}" -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8765/mcp
```

The system tests check the exact `127.0.0.1` binding: [running tests](../testing/running_tests_and_audits.md).

## Connecting clients

For the current default Hermes agent, the `printf` answers "requires authentication?" (no) and "enable all tools?" (yes):

```bash
printf "n\ny\n" | docker exec -i horology-hermes hermes mcp add document-graph --url http://document-graph-mcp:8765/mcp
```

```bash
docker exec horology-hermes hermes mcp list
```

A laptop client such as Codex uses `http://127.0.0.1:8765/mcp`.

## Dependency pinning

`requirements.txt` pins exact versions. The MCP SDK's API has changed between versions before (`mcp` 2.0.0 has `mcp.server.mcpserver.MCPServer`, not `FastMCP`); read the release notes before bumping.
