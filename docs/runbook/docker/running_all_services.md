# Run all local services

Two Docker Compose projects run on your computer. Run every command here from the repository root.

| Project | What it holds | Files | Private settings |
| --- | --- | --- | --- |
| `horology-local` | The document graph, and the gateway if you want it | `scripts/ops/local/compose.yaml`, with `scripts/ops/local/compose.hermes.yaml` added for Hermes | `scripts/ops/local/.env`, and `mcp-servers/mcp-gateway/.env.local` for the gateway |
| `horology-hermes` | Hermes, if you want it | `docker-compose.yml` | root `.env`, `hermes/.env`, `hermes/operator/.env` and `hermes/explorer/.env` |

First-time setup for each part: [document graph](../setup/local_install.md), [gateway](../mcp/gateway_server.md) and [Hermes](hermes_setup.md).

## Start

You need Docker Desktop, or Docker with Compose 2.24 or later, running.

**The document graph:**

```bash
./horology setup
```

**With Hermes:** write `HOROLOGY_HERMES=yes` in `scripts/ops/local/.env` before running setup. Setup then joins the services to Hermes's Docker network and keeps them joined each time it runs. Start Hermes itself with:

```bash
docker compose up -d
```

**The gateway** has no short command. Paste this once per terminal, so the commands below work:

```bash
services() { docker compose -p horology-local --env-file scripts/ops/local/.env -f scripts/ops/local/compose.yaml -f scripts/ops/local/compose.hermes.yaml "$@"; }
```

Without Hermes, leave out `-f scripts/ops/local/compose.hermes.yaml`. Then start it:

```bash
services up -d --build gateway
```

## Check that they are healthy

```bash
services ps
docker compose ps
```

| Service | Address on this computer | Address for Hermes |
| --- | --- | --- |
| Hermes dashboard | `http://127.0.0.1:9119` | — |
| Document graph MCP | `http://127.0.0.1:8765/mcp` | `http://document-graph-mcp:8765/mcp` |
| Gateway MCP | `http://127.0.0.1:8767/mcp` | `http://horology-mcp-gateway:8767/mcp` |

All ports are published on this computer only. Do not change them to a public interface.

## Read logs

```bash
services logs --tail=100 document-graph
services logs --tail=100 gateway
docker compose logs --tail=100 hermes
```

Add `-f` after `logs` to follow the output. Ctrl-C stops following without stopping the service.

## Restart or rebuild

- **Document graph:** run `./horology setup` again.
- **Gateway:** run `services up -d --build gateway` again.
- **Hermes:** run `docker compose restart hermes`.

## Stop

```bash
./horology stop
docker compose stop
```

The first command stops the document graph and the gateway, and the second stops Hermes. Start them again with the commands above.

To remove the containers as well:

```bash
services --profile gateway down
docker compose down
```

This keeps the `horology_default` network, your settings files and everything in Neon. Once both are down, you can remove the network with `docker network rm horology_default`.

> **Warning:** don't add `--volumes`. Hermes keeps its sessions, sign-ins and trusted checkouts in the Docker volumes `horology-hermes-data` and `horology-hermes-workspace`, and deleting them removes all of that.

## Troubleshooting

- **External network not found:** run `docker network create horology_default`, then try again.
- **Port already in use:** run `docker ps` to find the container using it, and stop that one.
- **Hermes cannot reach the document graph:** check that `scripts/ops/local/.env` has `HOROLOGY_HERMES=yes`, then run `./horology setup`.
- **Hermes cannot reach the gateway:** start it again with both Compose files, as above.
- **The gateway says its policy file does not exist:** create its settings first ([gateway setup](../mcp/gateway_server.md#first-time-setup)).
- **A Hermes setting changed but nothing happened:** edit the tracked files under `hermes/` and run `./scripts/ops/hermes/bootstrap.sh`.
- **A service exits immediately:** read its logs and check its own settings file. Do not move service credentials into the root `.env`.
