# Restricted gateway (local)

The gateway exposes fixed, policy-controlled Tavily, Firecrawl/Alexandria and private Pages publishing tools. It never receives a general provider API or SQL operation. Architecture and current tool boundaries: [Gateway](../../architecture/mcp/gateway.md).

This page is the gateway-specific setup and troubleshooting guide. Use [Run all local services](../docker/running_all_services.md) for the normal three-project start/stop sequence; return here when creating gateway credentials, changing policy, applying its database migration or running its smoke test.

## First-time setup

From the repository root:

```bash
.venv/bin/python mcp-servers/mcp-gateway/scripts/setup_local_gateway.py
```

The initializer creates ignored files and refuses to overwrite them:

- `mcp-servers/mcp-gateway/.env.local`;
- `mcp-servers/mcp-gateway/config/policy.local.json`;
- `tests/manual/gateway/fixtures/private/client.local.json`.

Fill the runtime values in `.env.local`. Use the dedicated `horology_gateway` Neon pooled connection for `GATEWAY_DATABASE_URL`; provider keys belong here, not in policy JSON or the root `.env`. `publish_synthesis` needs Google sign-in, so it works only from [a gateway in your cloud](../gcp/own_gateway.md) with [Cloudflare Pages](../gcp/cloudflare_pages.md) set up.

Apply database migrations with the owner `DATABASE_URL`, not the gateway runtime login:

```bash
.venv/bin/alembic upgrade head
```

## Start

With Hermes already running:

```bash
docker compose \
  -f mcp-servers/mcp-gateway/compose.yaml \
  -f mcp-servers/mcp-gateway/compose.hermes-network.yaml \
  up -d --build
```

Without Hermes:

```bash
docker compose -f mcp-servers/mcp-gateway/compose.yaml up -d --build
```

The host endpoint is `http://127.0.0.1:8767/mcp`. Keep the loopback binding: local clients use a bearer credential and do not have the cloud Google sign-in boundary.

## Add it to your workspace

The workspace doesn't list the gateway for everyone. On the **MCP** page, under **Your own services**, select **Add service**:

- **On this computer:** the address is `http://127.0.0.1:8767/mcp`. Tick **It needs a token or key**, then put the token the setup script made in the command yourself.
- **In your cloud:** use its `https://…/mcp` address and leave the box empty. Only people with a grant can sign in ([who has access](access.md)). In Codex, if sign-in fails, run `codex mcp login NAME --oauth-client-registration dcr`.

Expected result: a cloud address shows **Online**. An address saved on the page before this list existed is already there, as **Gateway**.

## Verify

```bash
docker compose -f mcp-servers/mcp-gateway/compose.yaml ps
docker compose -f mcp-servers/mcp-gateway/compose.yaml logs --tail=100 gateway
```

Run the existing-client smoke check, which calls status and does not spend provider credits:

```bash
.venv/bin/python tests/manual/gateway/smoke.py --existing
```

## Stop

```bash
docker compose -f mcp-servers/mcp-gateway/compose.yaml -f mcp-servers/mcp-gateway/compose.hermes-network.yaml down
```

If it was started without the Hermes overlay, use only the base file for `down`.

## Safety notes

- Never use a Postgres owner login for the gateway.
- A `policy.local.json` made before 28 December 2026 may still name `supabase_` tools. They no longer exist. Remove them from `access.tools`, or `gateway_status` keeps listing them.
- Policy changes require a rebuild. Cloud uses the policy baked into the deployed image; local Compose mounts `policy.local.json`.
- Tavily and Firecrawl quotas are shared across clients. Failed or ambiguous calls retain their reservations.
- A local or cloud credential does not automatically authorize Pages publishing; that operation also checks the workspace project and Cloudflare Access configuration.
- Cloud deployment, OAuth and secrets are covered by the [deployment runbook](../gcp/mcp_deployment.md).
