# Host Horology for a team

One person, the host, runs the document graph and optional gateway in Google Cloud, with one Neon database. Teammates connect to them with their Google accounts. They don't need Docker, Neon or Google Cloud.

**Status:** these steps follow how the services and access commands work. The whole route has not been run with a real team yet.

## What is shared, and what isn't

| | Each person has their own | The team shares |
| --- | --- | --- |
| Pipeline, registers, folders and script | Yes, in their own Google Drive | |
| The workspace on the website | Yes. It only answers its owner | |
| Search, run history and saved notes | Yes, in their own workspace | |
| Services, database and the bill | | Yes, run by the host |
| Gateway credits | | Yes, one limit for everyone |

**Teammates can't share a Pipeline or see each other's research this way.** The website opens only for the person who owns the Pipeline, and searches stay inside each person's workspace.

## Before you offer this

- **The host can read everything in the database.** That includes the text of every document a teammate chooses to include. Workspaces are kept apart by the services' code, not by separate databases, so host only for people who trust you.
- **The host pays** for Google Cloud, Neon, and the OpenRouter credit that reading and searching use.
- **Google allows up to 100 test users** while the sign-in app is in **Testing**.
- **One email belongs to one workspace.**

## Prerequisites

- The host has finished [your own Google Cloud](own_cloud.md), and [the gateway](own_gateway.md) if the team wants it.
- Each teammate has a Google account, Git, Node.js 22 or later, Python 3, and Claude Code or Codex.

`PROJECT_ID` and `PROJECT_NUMBER` are the host's, as in [the Google Cloud runbook](own_cloud.md#before-you-start).

## 1. Teammate: get a workspace

1. Follow [Get your workspace](https://horology.horology-1e6.workers.dev/setup/get-your-workspace/). It happens in the browser and takes about 10 minutes.
2. Send the host the email you signed in with, and the links to your Pipeline, Decision Register and Document Index.

## 2. Host: add the teammate

1. In **Google Auth Platform → Audience**, add their email as a test user.
2. From the Horology folder, define the `access` command from [step 6 of the Google Cloud runbook](own_cloud.md#6-say-who-may-use-it-and-which-sheets-to-read).
3. Choose a workspace name in lowercase letters, digits and hyphens, such as `alex`. A Sheet's ID is the part of its link between `/d/` and `/edit`. Add the workspace:

   ```bash
   access workspace add WORKSPACE "Display name" --index DOCUMENT_INDEX_ID --pipeline PIPELINE_ID --decisions DECISION_REGISTER_ID
   ```
4. Add the person and let them use the document graph:

   ```bash
   access user add THEIR_EMAIL; access member add THEIR_EMAIL WORKSPACE --role owner; access grant THEIR_EMAIL document-graph
   ```
5. If they should use the gateway too:

   ```bash
   access grant THEIR_EMAIL gateway
   ```
6. Check it. The list should show their email with exactly one workspace:

   ```bash
   access user show THEIR_EMAIL
   ```
7. Send them the workspace name, the document graph's address, the gateway's address if they use it, and the sync's email, `document-graph-sync@PROJECT_ID.iam.gserviceaccount.com`.

A change can take 5 minutes to reach the services.

## 3. Teammate: share your files with the sync

In Drive, share these with the sync's email:

| File | Access |
| --- | --- |
| Document Index | Editor, because it writes each document's status back |
| Pipeline and Decision Register | Viewer |
| Each folder that holds documents to search | Viewer |

Share only the folders you want searched. In the Document Index, set the **Workspace** dropdown to the workspace name the host gave you.

## 4. Teammate: connect your agent

1. On the workspace's **MCP** page, paste the document graph's address and select **Save**. If you use the gateway, save its address under **Gateway**.
2. Get the skills. You don't need `./horology setup`, which would start a copy of your own:

   ```bash
   git clone https://github.com/Welladino/Horology.git
   ```

   ```bash
   cd Horology && node scripts/ops/skills/install.mjs --agent claude
   ```

   For Codex, use `--agent codex`.
3. Run the connection command the **MCP** page shows for Claude Code or Codex.
4. Connect Google Drive and Sheets in Claude's or Codex's own connector settings.
5. Start a new session and sign in with the email you gave the host. In Claude Code, type `/mcp` and choose **horology-document-graph**.

**Expected result:** the MCP page shows the document graph as **Online**, and your agent can list documents. A new workspace has none yet.

## 5. Host: sync and check

One sync covers every active workspace:

```bash
gcloud run jobs execute document-graph-sync --project=PROJECT_ID --region=us-central1 --wait
```

Before anyone relies on it, check that workspaces stay apart. Have two people each include a document in their Document Index, run the sync, then ask their own agent to search for the other person's document. Neither should find it.

## Private pages

Publishing pages needs a separate Cloudflare Pages project and access rule for each workspace, because each person's pages open only for them. See [Cloudflare Pages](cloudflare_pages.md). Without one, their pages stay in Drive.

## Remove someone

```bash
access user disable THEIR_EMAIL; access workspace disable WORKSPACE
```

Both services refuse them within 5 minutes. Also remove their email under **Google Auth Platform → Audience**. They should stop sharing their files with the sync's email.

This keeps their data in the host's Neon database. There is no command to delete one workspace's data yet. To let them back in, use `enable` in place of `disable`.

## If something fails

| Problem | What to do |
| --- | --- |
| Google says access is blocked | Add their email as a test user |
| Sign-in works, but Horology refuses the account | Check `access user show THEIR_EMAIL`, then wait 5 minutes |
| `That already exists` | The workspace or person was added before. Use `access workspace set` to change its Sheets |
| A document's status says `not_shared` | They need to share its folder with the sync's email |
| Gateway searches stop working for everyone | The shared limit is used up. It resets by itself, daily and monthly |
