# Optional gateway and Cloudflare Pages guides

## Topic

- cloudflare-pages-guide

## Decision

Two optional guides follow Google Cloud: **Add the gateway**, then **Add Cloudflare Pages**, which builds on it. The founder's running gateway stays private. Everyone else runs their own copy with their own keys.

- Runbooks: [the gateway](../../runbook/gcp/own_gateway.md) and [Cloudflare Pages](../../runbook/gcp/cloudflare_pages.md). `ops/gcp/gateway.yaml` builds the image. The site guide and the agent's setup instructions have matching parts.
- Publishing stays with the cloud gateway and its Google sign-in. Publishing from a gateway on the owner's computer was considered and dropped.
- The Cloudflare account was fixed in the gateway's code. It is now the setting `CLOUDFLARE_ACCOUNT_ID`. Without a valid one, publishing returns `needs_admin_setup` and calls nothing.
- Only the synthesis skill (pages) and watcher setup (web search) use the gateway. Watchers use the gateway first whenever the scheduled run can reach it, with a credit limit per run, and fall back to the platform's own web search.
- The Supabase metadata tools, their certificate and their policy settings are removed from the gateway. No skill used them in the workflow, and Supabase has its own connector.
- The empty Pages screen says pages are kept in Drive and links to the Cloudflare guide.

## Open

- The founder's gateway needs `CLOUDFLARE_ACCOUNT_ID` before its next release.
- Neither route has been run in a new account.
- After the founder's next gateway release: detach `SUPABASE_METADATA_DSN` ([deployment](../../runbook/gcp/mcp_deployment.md)).
- Existing watchers keep their old prompt until each is updated.
