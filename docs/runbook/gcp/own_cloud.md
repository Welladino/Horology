# Run the document graph in your own Google Cloud

This moves the document graph from your computer to a Google Cloud project you own. Agents in the cloud can then reach it, and it can read and search your Drive documents. It uses the same Neon database as the [local install](../setup/local_install.md), so your records stay.

The easiest way through is the [Google Cloud page of the setup guide](https://horology.horology-1e6.workers.dev/setup/add-google-cloud/), which gives your agent a prompt that follows this page. It takes about an hour.

**Status:** these steps follow how the maintainers' own copy runs, and the command options were checked against gcloud 576. The whole route has not been run in a new project yet.

## What it creates

| In your project | What it does |
| --- | --- |
| `document-graph` service | The address your agents connect to. Every tool needs Google sign-in, and only people you add can use it |
| `document-graph-sync` job | Reads the documents your Document Index lists, and writes their status back |
| Two service accounts | One for each of the above. The job can open only the files you share with it |
| Four secrets | The database login, the OpenRouter key and the two halves of the Google sign-in client |

The gateway is not part of this. It is optional, and you can [add it to this project](own_gateway.md) afterwards.

## Before you start

- `./horology setup` works on this computer. The cloud copy reuses its database, tables and login.
- A Google Cloud project with billing turned on. Google needs a payment card. One person's use is usually small and nothing runs while it's idle, but it isn't guaranteed to be free. Set a budget alert under **Billing → Budgets & alerts**.
- An [OpenRouter](https://openrouter.ai) key with some credit, saved as `OPENROUTER_API_KEY` in `scripts/ops/local/.env`. It pays for reading and searching documents.
- The [gcloud CLI](https://cloud.google.com/sdk/docs/install), signed in with `gcloud auth login` as the project's owner.

Run everything from the Horology folder, in Terminal on a Mac, or Git Bash on Windows. Replace the capitals:

| Placeholder | Where to find it |
| --- | --- |
| `PROJECT_ID` | The project picker at the top of the Google Cloud console |
| `PROJECT_NUMBER` | `gcloud projects describe PROJECT_ID --format='value(projectNumber)'` |
| `YOUR_EMAIL` | The Google account you will sign in with |
| `WORKSPACE` | Step 6 lists it |

## 1. Prepare the project

```bash
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com iam.googleapis.com sheets.googleapis.com drive.googleapis.com --project=PROJECT_ID
```

```bash
gcloud artifacts repositories create horology --repository-format=docker --location=us-central1 --project=PROJECT_ID
```

```bash
for name in document-graph document-graph-sync; do gcloud iam service-accounts create "$name" --project=PROJECT_ID; done
```

New projects build with the Compute Engine service account, which may lack permission to build:

```bash
gcloud projects add-iam-policy-binding PROJECT_ID --member=serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com --role=roles/cloudbuild.builds.builder --condition=None
```

## 2. Create the Google sign-in

In the console, open **Google Auth Platform**:

1. Choose **Get started**. Name the app Horology, use your own email, and choose **External** as the audience.
2. Under **Audience**, leave it in **Testing** and add `YOUR_EMAIL` as a test user.
3. Under **Clients**, create a client of type **Web application**, with this **Authorized redirect URI**:

   ```text
   https://document-graph-PROJECT_NUMBER.us-central1.run.app/auth/google/callback
   ```
4. Keep the window with the client ID and client secret open for the next step.

## 3. Save the secrets

The database login and OpenRouter key go straight from your settings file to your project's Secret Manager. Nothing is shown:

```bash
sed -n 's/^GRAPH_DATABASE_URL=//p' scripts/ops/local/.env | tr -d '\r\n' | gcloud secrets create horology-graph-db --data-file=- --project=PROJECT_ID
```

```bash
sed -n 's/^OPENROUTER_API_KEY=//p' scripts/ops/local/.env | tr -d '\r\n' | gcloud secrets create horology-graph-openrouter --data-file=- --project=PROJECT_ID
```

Run the next two yourself, in your own terminal rather than through an agent. Each waits for you to paste a value and press Enter. The paste stays hidden:

```bash
echo "Paste the client ID"; read -rs v; printf %s "$v" | gcloud secrets create horology-graph-google-client-id --data-file=- --project=PROJECT_ID; unset v
```

```bash
echo "Paste the client secret"; read -rs v; printf %s "$v" | gcloud secrets create horology-graph-google-client-secret --data-file=- --project=PROJECT_ID; unset v
```

Let the service read all four, and the job only the two it needs:

```bash
for s in horology-graph-db horology-graph-openrouter horology-graph-google-client-id horology-graph-google-client-secret; do gcloud secrets add-iam-policy-binding "$s" --project=PROJECT_ID --member=serviceAccount:document-graph@PROJECT_ID.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor; done
```

```bash
for s in horology-graph-db horology-graph-openrouter; do gcloud secrets add-iam-policy-binding "$s" --project=PROJECT_ID --member=serviceAccount:document-graph-sync@PROJECT_ID.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor; done
```

## 4. Build the image

```bash
gcloud builds submit . --config=scripts/ops/gcp/document-graph.yaml --substitutions=_IMAGE=us-central1-docker.pkg.dev/PROJECT_ID/horology/document-graph:latest --project=PROJECT_ID
```

This uploads the code, without your settings files, and builds it in your project.

## 5. Start the job and the service

The job:

```bash
gcloud run jobs deploy document-graph-sync --project=PROJECT_ID --region=us-central1 --image=us-central1-docker.pkg.dev/PROJECT_ID/horology/document-graph:latest --command=python --args=-m,graph_sync --service-account=document-graph-sync@PROJECT_ID.iam.gserviceaccount.com --set-secrets=DATABASE_URL_POOLED=horology-graph-db:1,OPENROUTER_API_KEY=horology-graph-openrouter:1 --set-env-vars=GRAPH_SYNC_JOB=projects/PROJECT_ID/locations/us-central1/jobs/document-graph-sync --max-retries=0 --task-timeout=3600s
```

Let the service start the job, and the job start its own follow-up runs:

```bash
for sa in document-graph document-graph-sync; do gcloud run jobs add-iam-policy-binding document-graph-sync --project=PROJECT_ID --region=us-central1 --member=serviceAccount:$sa@PROJECT_ID.iam.gserviceaccount.com --role=roles/run.jobsExecutorWithOverrides; done
```

The service. Its address is public, so `DOCUMENT_GRAPH_OAUTH_ENABLED=true` must stay: it is what asks for Google sign-in.

```bash
gcloud run deploy document-graph --project=PROJECT_ID --region=us-central1 --image=us-central1-docker.pkg.dev/PROJECT_ID/horology/document-graph:latest --service-account=document-graph@PROJECT_ID.iam.gserviceaccount.com --set-secrets=DATABASE_URL_POOLED=horology-graph-db:1,OPENROUTER_API_KEY=horology-graph-openrouter:1,GOOGLE_OAUTH_CLIENT_ID=horology-graph-google-client-id:1,GOOGLE_OAUTH_CLIENT_SECRET=horology-graph-google-client-secret:1 --set-env-vars=DOCUMENT_GRAPH_OAUTH_ENABLED=true,DOCUMENT_GRAPH_PUBLIC_URL=https://document-graph-PROJECT_NUMBER.us-central1.run.app,GRAPH_SYNC_JOB=projects/PROJECT_ID/locations/us-central1/jobs/document-graph-sync --cpu=1 --memory=512Mi --concurrency=4 --min-instances=0 --max-instances=1 --timeout=60 --no-invoker-iam-check
```

**Check:** the first prints `200` and the second `401`, which means it is up and refuses anyone who hasn't signed in. **If the second prints anything else, remove the service** with `gcloud run services delete document-graph --project=PROJECT_ID --region=us-central1` and look for what went wrong.

```bash
curl -s -m 60 -o /dev/null -w '%{http_code}\n' https://document-graph-PROJECT_NUMBER.us-central1.run.app/.well-known/oauth-authorization-server
```

```bash
curl -s -m 60 -o /dev/null -w '%{http_code}\n' -X POST -H 'Content-Type: application/json' -d '{}' https://document-graph-PROJECT_NUMBER.us-central1.run.app/mcp
```

## 6. Say who may use it, and which Sheets to read

These change your Neon database, through the container the local install already has. Define a short name for it first, in the same terminal:

```bash
access() { docker compose -p horology-local --env-file scripts/ops/local/.env -f scripts/ops/local/compose.yaml run --rm -T --no-deps migrate sh -c 'DATABASE_URL="$NEON_DATABASE_URL" python - "$@"' sh "$@" < scripts/ops/mcp/access.py; }
```

`access workspace list` shows your workspace's name. Use it as `WORKSPACE`:

```bash
access workspace list
```

```bash
access user add YOUR_EMAIL; access member add YOUR_EMAIL WORKSPACE --role owner; access grant YOUR_EMAIL document-graph
```

A Sheet's ID is the part of its link between `/d/` and `/edit`:

```bash
access workspace set WORKSPACE --index DOCUMENT_INDEX_ID --pipeline PIPELINE_ID --decisions DECISION_REGISTER_ID
```

## 7. Share your files with the sync

In Drive, share these with `document-graph-sync@PROJECT_ID.iam.gserviceaccount.com`:

| File | Access |
| --- | --- |
| Document Index | Editor, because it writes each document's status back |
| Pipeline and Decision Register | Viewer |
| Each folder that holds documents to search | Viewer |

It can read anything you share with it, so share only the folders you want searched.

## 8. Connect your agents

1. On the workspace's **MCP** page, replace the document graph's address with `https://document-graph-PROJECT_NUMBER.us-central1.run.app/mcp` and select **Save**.
2. Remove the old connection, then add the new one:

   ```bash
   claude mcp remove --scope user horology-document-graph
   ```

   ```bash
   claude mcp add --scope user --transport http horology-document-graph https://document-graph-PROJECT_NUMBER.us-central1.run.app/mcp
   ```

   In Codex, run `codex mcp remove horology-document-graph`, then `codex mcp add horology-document-graph --url` with the same address.
3. Start a new session. In Claude Code, type `/mcp`, choose **horology-document-graph** and sign in with `YOUR_EMAIL`. For Codex, use the sign-in command on the **MCP** page.
4. Run the first sync:

   ```bash
   gcloud run jobs execute document-graph-sync --project=PROJECT_ID --region=us-central1 --wait
   ```
5. Stop the copy on this computer with `./horology stop`.

**Expected result:** the MCP page shows the document graph as **Online**, and the Document Index's **Graph Sync Status** column fills in.

## Add teammates

One copy can serve a small team, with a separate workspace for each person. Follow [host Horology for a team](host_a_team.md).

## Update to a new release

Update your database first. That also starts the copy on this computer, so stop it again:

```bash
git pull && ./horology setup && ./horology stop
```

Build the image again with step 4, then point both at it:

```bash
gcloud run jobs update document-graph-sync --project=PROJECT_ID --region=us-central1 --image=us-central1-docker.pkg.dev/PROJECT_ID/horology/document-graph:latest
```

```bash
gcloud run services update document-graph --project=PROJECT_ID --region=us-central1 --image=us-central1-docker.pkg.dev/PROJECT_ID/horology/document-graph:latest
```

## If something fails

| Problem | What to do |
| --- | --- |
| The build is denied permission | Wait two minutes after step 1's last command and build again |
| Google says `redirect_uri_mismatch` | The redirect URI in step 2 must match the address exactly, including the project number |
| Google says access is blocked | Add your email as a test user under **Google Auth Platform → Audience** |
| Sign-in works, but Horology refuses the account | Run step 6 again and check `access user list`. A change takes up to 5 minutes |
| The service won't start | `gcloud run services logs read document-graph --project=PROJECT_ID --region=us-central1 --limit=30`. An unmigrated database is the usual reason: run `./horology setup` |
| A document's status shows an error | The sync can't open it. Share its folder as in step 7 |
| A secret was saved wrong | `gcloud secrets versions add NAME --data-file=- --project=PROJECT_ID`, then deploy step 5 again with `:2` for that secret |

## Go back, or remove it

To go back to your computer, run `./horology setup`, save `http://127.0.0.1:8765/mcp` on the **MCP** page and connect your agents to it again.

Then remove the cloud copy. Your records are in Neon and stay:

```bash
gcloud run services delete document-graph --project=PROJECT_ID --region=us-central1
```

```bash
gcloud run jobs delete document-graph-sync --project=PROJECT_ID --region=us-central1
```

> **Warning:** shutting down the whole Google Cloud project deletes everything in it, including anything else you keep there.
