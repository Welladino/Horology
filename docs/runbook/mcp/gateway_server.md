# Restricted gateway (local)

The gateway exposes fixed, policy-controlled Tavily, Firecrawl/Alexandria and private Pages publishing tools. It never receives a general provider API or SQL operation. Architecture and current tool boundaries: [Gateway](../../architecture/mcp/gateway.md).

This page covers the gateway's own settings and troubleshooting. It runs in the same Compose project as the document graph, and only starts when you ask for it. For stopping, logs and the rest, see [run all local services](../docker/running_all_services.md).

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

You also need `scripts/ops/local/.env`, because starting the gateway first creates its database tables: run [`./horology setup`](../setup/local_install.md) once.

## Start

Paste this once per terminal, from the repository root. Without Hermes, leave out `-f scripts/ops/local/compose.hermes.yaml`:

```bash
services() { docker compose -p horology-local --env-file scripts/ops/local/.env -f scripts/ops/local/compose.yaml -f scripts/ops/local/compose.hermes.yaml "$@"; }
```

```bash
services up -d --build gateway
```

The address is `http://127.0.0.1:8767/mcp`. Keep it on `127.0.0.1`: local clients use a bearer credential and do not have the cloud's Google sign-in.

## Add it to your workspace

On the **MCP** page, under **Gateway**, select **Set it up**:

- **On this computer:** select **Use this computer's** for `http://127.0.0.1:8767/mcp`. In the command it shows, put the token the setup script made in place of `YOUR_TOKEN` yourself.
- **In your cloud:** paste its `https://…/mcp` address and select **Save**. Only people with a grant can sign in ([who has access](access.md)). In Codex, if sign-in fails, run `codex mcp login NAME --oauth-client-registration dcr`.

Expected result: a cloud address shows **Online**, and one on this computer shows **On your computer**. An address you saved in an earlier release is already there. After **Check now**, the list under it shows which tools on your connected computers reach it.

## Verify

```bash
services ps gateway
services logs --tail=100 gateway
```

Run the existing-client smoke check, which calls status and does not spend provider credits:

```bash
.venv/bin/python tests/manual/gateway/smoke.py --existing
```

## Stop

```bash
services stop gateway
```

`./horology stop` also stops it, together with the document graph.

## Safety notes

- Never use a Postgres owner login for the gateway.
- A `policy.local.json` made before 28 December 2026 may still name `supabase_` tools. They no longer exist. Remove them from `access.tools`, or `gateway_status` keeps listing them.
- Policy changes require a rebuild. Cloud uses the policy baked into the deployed image; the local one mounts `policy.local.json`.
- Tavily and Firecrawl quotas are shared across clients. Failed or ambiguous calls retain their reservations.
- A local or cloud credential does not automatically authorize Pages publishing; that operation also checks the workspace project and Cloudflare Access configuration.
- Cloud deployment, OAuth and secrets are covered by the [deployment runbook](../gcp/mcp_deployment.md).
