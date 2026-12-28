# Run the gateway in your own Google Cloud

Optional. The gateway is a small service that lets agents use a few outside services without ever holding their keys. It offers a fixed set of tools, asks for Google sign-in, and keeps a spending limit. You choose what to turn on:

| Turn on | What agents get | What you need |
| --- | --- | --- |
| Tavily | Web search and page reading | A [Tavily](https://app.tavily.com) key |
| Firecrawl | Reading single pages, and Shopify, Alibaba and trend searches | A [Firecrawl](https://www.firecrawl.dev/app/api-keys) key |
| Cloudflare Pages | Private links for the pages they make | [Its own setup](cloudflare_pages.md), after this one |

Agents work without any of these. They then search with Claude's or Codex's own web search, and save pages in your Drive.

The easiest way through is the [gateway page of the setup guide](https://horology.horology-1e6.workers.dev/setup/add-the-gateway/), which gives your agent a prompt that follows this page.

**Status:** these commands follow how the maintainers' own copy runs. The whole route has not been run in a new project yet.

## Before you start

[Your own Google Cloud](own_cloud.md) is set up. The gateway uses the same project, sign-in client and database.

Run everything from the Horology folder, in Terminal on a Mac, or Git Bash on Windows. `PROJECT_ID`, `PROJECT_NUMBER` and `YOUR_EMAIL` are the same as in [the Google Cloud runbook](own_cloud.md#before-you-start).

## 1. Allow its sign-in address

In **Google Auth Platform → Clients**, open the client you made for the document graph and add this **Authorized redirect URI**:

```text
https://mcp-gateway-PROJECT_NUMBER.us-central1.run.app/auth/google/callback
```

## 2. Prepare its login

Save the gateway's database login. It goes straight from your settings file to Secret Manager, and nothing is shown:

```bash
awk '/^GATEWAY_DB_PASSWORD=/{p=substr($0,21)} /^GRAPH_DATABASE_URL=/{u=substr($0,20)} END{gsub(/\r/,"",p); gsub(/\r/,"",u); sub(/horology_graph:[^@]*@/,"horology_gateway:" p "@",u); printf "%s",u}' scripts/ops/local/.env | gcloud secrets create horology-gateway-db --data-file=- --project=PROJECT_ID
```

Create its service account and let it read only what it needs:

```bash
gcloud iam service-accounts create mcp-gateway --project=PROJECT_ID
```

```bash
for s in horology-gateway-db horology-graph-google-client-id horology-graph-google-client-secret; do gcloud secrets add-iam-policy-binding "$s" --project=PROJECT_ID --member=serviceAccount:mcp-gateway@PROJECT_ID.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor; done
```

## 3. Build and start it

Build it:

```bash
gcloud builds submit . --config=scripts/ops/gcp/gateway.yaml --substitutions=_IMAGE=us-central1-docker.pkg.dev/PROJECT_ID/horology/mcp-gateway:latest --project=PROJECT_ID
```

Start it. Its address is public, so `GATEWAY_OAUTH_ENABLED=true` must stay: it is what asks for Google sign-in.

```bash
gcloud run deploy mcp-gateway --project=PROJECT_ID --region=us-central1 --image=us-central1-docker.pkg.dev/PROJECT_ID/horology/mcp-gateway:latest --service-account=mcp-gateway@PROJECT_ID.iam.gserviceaccount.com --set-secrets=GATEWAY_DATABASE_URL=horology-gateway-db:1,GOOGLE_OAUTH_CLIENT_ID=horology-graph-google-client-id:1,GOOGLE_OAUTH_CLIENT_SECRET=horology-graph-google-client-secret:1 --set-env-vars=GATEWAY_OAUTH_ENABLED=true,GATEWAY_PUBLIC_URL=https://mcp-gateway-PROJECT_NUMBER.us-central1.run.app --cpu=1 --memory=512Mi --concurrency=4 --min-instances=0 --max-instances=1 --timeout=60 --no-invoker-iam-check
```

**Check:** the first prints `200` and the second `401`. **If the second prints anything else, remove the service** with `gcloud run services delete mcp-gateway --project=PROJECT_ID --region=us-central1`.

```bash
curl -s -m 60 -o /dev/null -w '%{http_code}\n' https://mcp-gateway-PROJECT_NUMBER.us-central1.run.app/.well-known/oauth-authorization-server
```

```bash
curl -s -m 60 -o /dev/null -w '%{http_code}\n' -X POST -H 'Content-Type: application/json' -d '{}' https://mcp-gateway-PROJECT_NUMBER.us-central1.run.app/mcp
```

## 4. Say who may use it

This changes your Neon database, through the container the local install already has. Define a short name for it first:

```bash
owner() { file="$1"; shift; docker compose -p horology-local --env-file scripts/ops/local/.env -f scripts/ops/local/compose.yaml run --rm -T --no-deps migrate sh -c 'DATABASE_URL="$NEON_DATABASE_URL" python - "$@"' sh "$@" < "scripts/ops/mcp/$file.py"; }
```

```bash
owner access grant YOUR_EMAIL gateway
```

## 5. Add your search keys

Skip a service you don't want. Its tools refuse to run without a key.

Run the first command yourself, in your own terminal rather than through an agent. It waits for you to paste the key and press Enter. The paste stays hidden. For Tavily:

```bash
echo "Paste the Tavily key"; read -rs v; printf %s "$v" | gcloud secrets create horology-gateway-tavily --data-file=- --project=PROJECT_ID; unset v
```

```bash
gcloud secrets add-iam-policy-binding horology-gateway-tavily --project=PROJECT_ID --member=serviceAccount:mcp-gateway@PROJECT_ID.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor
```

```bash
gcloud run services update mcp-gateway --project=PROJECT_ID --region=us-central1 --update-secrets=TAVILY_API_KEY=horology-gateway-tavily:1
```

For Firecrawl:

```bash
echo "Paste the Firecrawl key"; read -rs v; printf %s "$v" | gcloud secrets create horology-gateway-firecrawl --data-file=- --project=PROJECT_ID; unset v
```

```bash
gcloud secrets add-iam-policy-binding horology-gateway-firecrawl --project=PROJECT_ID --member=serviceAccount:mcp-gateway@PROJECT_ID.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor
```

```bash
gcloud run services update mcp-gateway --project=PROJECT_ID --region=us-central1 --update-secrets=FIRECRAWL_API_KEY=horology-gateway-firecrawl:1
```

The gateway stops at 50 credits a day and 500 a month for each service, shared by all your agents. Set a limit in the service's own dashboard too.

## 6. Connect your agents

1. On the workspace's **MCP** page, under **Your own services**, select **Add service** and enter `https://mcp-gateway-PROJECT_NUMBER.us-central1.run.app/mcp`. Leave **It needs a token or key** unticked.
2. Run the connection command it shows, start a new session and sign in with `YOUR_EMAIL`.
3. Ask your agent to call `gateway_status`, then try one search if you added a key.

**Expected result:** the MCP page shows the service as **Online**, and `gateway_status` lists its tools. It lists every tool, including those without a key.

## If something fails

| Problem | What to do |
| --- | --- |
| Google says `redirect_uri_mismatch` | Add the address in step 1 to the sign-in client exactly |
| Sign-in works, but Horology refuses the account | Run step 4 again. A change takes up to 5 minutes |
| The service won't start | `gcloud run services logs read mcp-gateway --project=PROJECT_ID --region=us-central1 --limit=30` |
| A search tool is refused | Its key isn't added, or the daily or monthly limit is reached |
| A key was saved wrong | `gcloud secrets versions add NAME --data-file=- --project=PROJECT_ID`, then run its `update` command in step 5 with `:2` |

## Update to a new release

Update your code and database as in [the Google Cloud runbook](own_cloud.md#update-to-a-new-release). Run step 3's build again, then:

```bash
gcloud run services update mcp-gateway --project=PROJECT_ID --region=us-central1 --image=us-central1-docker.pkg.dev/PROJECT_ID/horology/mcp-gateway:latest
```

## Remove it

```bash
gcloud run services delete mcp-gateway --project=PROJECT_ID --region=us-central1
```

Delete the keys in Tavily and Firecrawl, and remove the service on the **MCP** page. Your records aren't affected.
