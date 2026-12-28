# Set up Horology with an agent

These are instructions for an AI coding agent (Claude Code or Codex) that someone has asked to set up Horology on their computer. The person got their workspace in the browser first, with **Get your workspace** in the site's setup guide. They start you with this prompt:

> Set up Horology on this computer. My workspace is already open in the browser. Clone https://github.com/Welladino/Horology into my home folder, then follow `docs/runbook/setup/agent_setup.md` in it, one step at a time. Stop and tell me whenever I need to install, sign in, approve something or make a choice.

The [setup runbook](setup.md) has every detail and recovery path; use it when a step here doesn't go as described.

**Status:** the commands are tested on a Mac. The whole route has not been tried on a fresh Google account or on Windows.

## How to work

- **One step at a time.** Before each step, say in one sentence what you're about to do. After it, check it worked as the step says, then go on.
- **Stop for the person** at every step marked **Their turn**. Tell them exactly what to click, then wait for them to say it's done.
- **Speak plainly.** The person may not be a programmer. Name buttons and menus exactly as they appear.
- **When something fails,** show the error in a sentence, check the [setup runbook](setup.md)'s "If setup stops" list, and try its fix once. If it still fails, stop and say what happened.
- **Pick up where it left off.** Run the checks in [Where are we?](#where-are-we) first, and skip steps that are already done.

**Never:**
- type a password, or approve a Google sign-in or permission screen for the person;
- commit or share `.clasp.json` or `.horology.json` (Git ignores them; keep it that way);
- share a file or folder with anyone the person hasn't named;
- change, clear or overwrite an existing Pipeline or register without asking;
- install software on the computer without asking first;
- print, read or copy `scripts/ops/local/.env` (the two commands named in [Add Google Cloud](#add-google-cloud) are the only exception), or ask for the database connection string in the chat. Both hold passwords. If the person pastes the string into the chat anyway, tell them to reset the password in Neon;
- delete a Neon project. It holds the person's records.

## Where are we?

If `~/Horology` exists, run `./horology check` in it. It changes nothing. Start at the first step that isn't done:

| Check | Done means | Else start at |
|---|---|---|
| `~/Horology/.git` exists | The code is here | 1 |
| `./horology check` shows no **Missing** line | The computer is ready | 1 |
| It shows **Ready** for the connection string | The database is saved | 2 |
| It shows **Ready** for the document graph | Setup has run | 3 |
| You can list the person's Drive files and read a Sheet | Google is connected | 4 |
| The workspace's **Set up** page shows all its steps done | Setup is complete | 5 |

On Windows, run `./horology …` in Git Bash. In PowerShell it is `.\horology.cmd …`.

If the person has no workspace yet, send them to **Get your workspace** (<https://horology.horology-1e6.workers.dev/setup/get-your-workspace/>) and carry on with steps 1 to 3 meanwhile. They don't depend on it.

## 1. Check the computer and get the code

1. Check everything at once, before installing anything: `git --version`, `node -v` (22 or later), Python 3 (`python3 --version`, or `python --version` on Windows) and `docker info`.
2. Tell the person in one list what is missing. **Their turn:** agree to each install, or do it themselves from [git-scm.com](https://git-scm.com/downloads), [nodejs.org](https://nodejs.org/), [python.org](https://www.python.org/downloads/) and [docker.com](https://www.docker.com/products/docker-desktop/). Docker Desktop must also be open. On Windows it may turn on WSL and ask for a restart.
3. If `~/Horology` doesn't exist: `git clone https://github.com/Welladino/Horology.git ~/Horology`. If it does, `git -C ~/Horology pull`.

**Check:** `./horology check` in `~/Horology` shows no **Missing** line.

## 2. Create the database

**Their turn:**
1. Create a free project at [console.neon.tech](https://console.neon.tech), press **Connect** and copy the connection string.
2. Open their own terminal, not this session, and run:

   ```bash
   cd ~/Horology && ./horology database
   ```

   In PowerShell on Windows: `cd ~\Horology; .\horology.cmd database`. They paste the string when it asks. It stays hidden, and it is saved only if it opens the database.

Don't run this yourself. It needs someone at the keyboard, and exits with code 2 without one.

**Check:** `./horology check` shows **Ready** for the connection string.

## 3. Run setup

1. Run `./horology setup` in `~/Horology`. It creates the tables, builds and starts the document graph, and installs the skills in Claude Code and Codex. The first build can take a few minutes.
2. It prints a command to connect each program. Ask before running it, because it changes that program's settings. If a connection with that name already exists, ask whether to replace it.
3. If it exits with code 1, explain the reason it printed and try the matching fix in [local install troubleshooting](local_install.md#troubleshooting) once. If an older Horology container uses the port, don't stop it yourself.

**Check:** it ends with `The document graph is running at http://127.0.0.1:8765/mcp`. Rerunning is safe, and turns any Horology plugin they disabled back on.

## 4. Connect Google

Test whether you can list a file in the person's Drive and read a Sheet. If you can, check it is the account that owns their Pipeline and go on.

**Their turn:** in Claude, open **Settings**, **Connectors** and connect Google Drive and Google Sheets. In Codex, install and connect the Google Drive plugin. Use the account that owns the Pipeline. The connection appears in the next session.

## 5. Finish in the workspace

Walk them through the workspace's **Set up** page. It checks each step itself.

1. If step 1 still shows **Create my workspace**, they press it first. If it lists files that could not be copied, pressing it again copies only what's left.
2. **Add your folders.** Ask what their areas of work are (a product, a shop, a newsletter). Their turn: add each on the **Folders** page, then remove the example rows.
3. **Save the document graph's address.** Their turn: on the **MCP** page, select **Use http://127.0.0.1:8765/mcp**. Cloud sessions can't reach it, and it doesn't search Drive documents. Both need [their own Google Cloud](#add-google-cloud), with billing. Offer it only if they ask.

For the skills in the Claude app rather than Claude Code, see [Claude skills](../subscription-agents/claude_skills.md).

## 6. First run

1. Their turn: on the **Pipeline** page, press **New item** and give it a small research question. Then open it, press **Edit**, set **Agent type** to the program they use (a new item starts as Unassigned) and **Agent status** to **Ready**.
2. Their turn: start a new session, which loads the skills and connections, and say "run the Ready items".

**Check:** the result waits in **Decisions**.

Finish with a short summary: what's done, what's still waiting, and how to update.

## Run agents on this computer

The person asks for this with a prompt naming this section. It lets **Request run** in the workspace start Claude Code, Codex or Hermes on this computer. Details and recovery: [computer runner](../subscription-agents/local_runner.md).

1. In `~/Horology`: `python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`. The runner signs in with clasp: in `google_appscript/pipeline-decisions`, run `npm install`, then `npx clasp show-authorized-user`. If it doesn't name the workspace's owner, run `npx clasp login`. **Their turn:** sign in with that account and press **Allow**.
2. **Their turn:** in the workspace, open **Computers**, enter a name for this computer and `~/Horology` as the Horology folder, and press **Create connection command**, then **Copy command**. The code in it works once, for 10 minutes.
3. **Their turn:** paste it into a **new** Terminal window and leave that window open. Don't run it yourself: the runner must keep running after this session ends. If it prints a document-graph sign-in link, they open it.
4. **Check:** they see `Runner connected. Waiting for runs…`, and within a minute the computer shows as **Connected**.
5. **Their turn:** press **Use** beside each agent it found (or **Copy a prompt to find it** and give you the prompt), **Save**, then turn on the **Local runs** switch.

After a restart, the computer's card has **Command to restart the runner**.

## Add Hermes

The person asks for this with a prompt naming this section. Hermes runs Horology's agents in Docker as three profiles: Coordinator, Operator and Explorer, each limited to its own kind of work. Keep those boundaries; don't widen a profile's access. Details and recovery: [Hermes setup](../docker/hermes_setup.md).

1. **Check:** Docker Desktop is running (`docker info`), and this computer is connected ([Run agents on this computer](#run-agents-on-this-computer)). If Docker isn't installed, say so and point to [docker.com](https://www.docker.com/products/docker-desktop/); install only if they agree.
2. From `~/Horology`: `./scripts/ops/hermes/bootstrap.sh`. The first run creates four private settings files and stops.
3. **Their turn:** fill in the keys each profile needs. Tell them which file and which names, from [`hermes/README.md`](../../../hermes/README.md); open the files for them. Never type or paste a key yourself, and never print one.
4. Run `./scripts/ops/hermes/bootstrap.sh` again. It builds and starts the three profiles.
5. **Check:** [localhost:9119](http://localhost:9119) shows the profiles, and in the workspace **Computers → Hermes checks** passes.

## Add Google Cloud

The person asks for this with a prompt naming this section. It moves the document graph to a Google Cloud project they own, on the same Neon database, so agents in the cloud can reach it and it can search their Drive documents. Every command is in [run the document graph in your own Google Cloud](../gcp/own_cloud.md). Follow it in order, filling in the placeholders.

1. **Check:** `./horology check` in `~/Horology` shows everything **Ready**, and the person has a Google Cloud project with billing and a budget alert. Tell them once that billing means it could cost money, and get a yes before creating anything.
2. If `gcloud --version` fails, ask to install the [gcloud CLI](https://cloud.google.com/sdk/docs/install). **Their turn:** run `gcloud auth login`, or sign in when the browser opens. Ask for the project's ID and check it with `gcloud projects describe`. Pass `--project` on every command, because they may have other projects.
3. Run its step 1. Then give them the exact redirect address for step 2. **Their turn:** create the Google sign-in.
4. **Their turn:** paste an OpenRouter key into `scripts/ops/local/.env` beside `OPENROUTER_API_KEY`. Open the file for them; don't read it. Then you run the first two commands of step 3 exactly as written. They send two values from that file straight to the person's Secret Manager without showing them, and are the only commands that may read it. **Their turn:** run the next two in their own terminal, for the client ID and secret.
5. Run the rest of step 3, then steps 4 to 6. In step 5, both checks must match. If the second isn't `401`, delete the service at once.
6. **Their turn:** share the files in step 7. Give them the service account's address to paste. Don't share anything yourself.
7. **Their turn:** save the new address on the **MCP** page. Ask before changing the connections in step 8, then run the first sync and stop the local copy.

**Check:** the MCP page shows **Online**, and `list_documents` works in a new session.

To go back, follow the runbook's last section. Ask before deleting anything.

## Add the gateway

The person asks for this with a prompt naming this section. The gateway gives agents web search, page reading and private pages without holding any keys. Every command is in [run the gateway in your own Google Cloud](../gcp/own_gateway.md). Follow it in order, filling in the placeholders.

1. **Check:** their document graph runs in their own Google Cloud (`gcloud run services list --project=PROJECT_ID`). If not, do [Add Google Cloud](#add-google-cloud) first. Tell them a second service in the project could add to its cost, and get a yes.
2. **Their turn:** add the redirect address in step 1 to their Google sign-in client.
3. Run steps 2 to 4. Step 2 sends the login straight to Secret Manager without showing it. Don't read `scripts/ops/local/.env` any other way. Both checks in step 3 must match. If the second isn't `401`, delete the service at once.
4. Ask which of Tavily and Firecrawl they want. Neither is fine. **Their turn:** save each key with step 5's first command in their own terminal. Never ask for a key in the chat. Then run the other two.
5. **Their turn:** add the service on the **MCP** page, run its command and sign in.

**Check:** `gateway_status` works in a new session. Try a search only if they added a key, because it spends a credit.

If they want private pages too, go on to [Add Cloudflare Pages](#add-cloudflare-pages).

## Add Cloudflare Pages

The person asks for this with a prompt naming this section. It gives the pages agents make a private web link. Every command is in [publish agents' pages with your own Cloudflare Pages](../gcp/cloudflare_pages.md). Follow it in order, filling in the placeholders.

1. **Check:** `gateway_status` works. If they have no gateway, do [Add the gateway](#add-the-gateway) first. Then ask whether Zero Trust is on in their Cloudflare account.
2. Do step 1. **Their turn:** press **Allow** when Cloudflare opens in the browser. Suggest a project name that is hard to guess, and tell them it.
3. **Their turn:** lock both addresses in step 2, then create the token and save it with step 3's command in their own terminal. Never ask for the token in the chat. Don't go on until both addresses ask for sign-in in a private window.
4. Do steps 4 and 5. Show them the two addresses step 5 lists before you register them.
5. Publish a test page with nothing private in it.

**Check:** the test link asks for sign-in in a private window. If it ever shows the page without asking, run `owner pages disable WORKSPACE` at once.

Never widen an Access policy to make a link work. Ask before deleting anything.

## Updating

When a new release is out, the workspace shows **Update** in the top bar. It gives the person this prompt:

> Update my Horology workspace. If ~/Horology does not exist, clone https://github.com/Welladino/Horology there. Then follow the "Updating" section of docs/runbook/setup/agent_setup.md in it, one step at a time, and stop whenever you need me.

They may have done only the browser part of setup, so they may have no copy of the code. An update doesn't need Docker or a database.

1. Check `git --version` and `node -v` (22 or later). **Their turn:** agree to installing what's missing. Then `git clone https://github.com/Welladino/Horology.git ~/Horology`, or `git -C ~/Horology pull` if it exists.
2. Only if they already use the document graph: `cd ~/Horology && ./horology setup`. If theirs runs in Google Cloud, also follow [update to a new release](../gcp/own_cloud.md#update-to-a-new-release), and [the gateway's](../gcp/own_gateway.md#update-to-a-new-release) if they have one
3. `cd ~/Horology/google_appscript/pipeline-decisions && npm install`
4. If `.horology.json` exists in that folder, run `npm run update`. If not, this is the first update: do [Connect the script](#connect-the-script) instead.
5. Their turn: in the workspace, **Set up → Check your Sheets → Check now**, then **Add missing** if it lists anything.

If `npm run update` says clasp didn't push, run `npm run update -- --force`. If it lists several deployments, ask which one is theirs and run `npm run update -- --deployment` followed by its ID.

### Connect the script

Once, before the first update. It lets this computer send code to the script the person deployed when they got their workspace.

1. Run `npx clasp show-authorized-user`. If it doesn't name the account that owns the Pipeline, run `npx clasp login`. **Their turn:** sign in with that account and press **Allow**.
2. **Their turn:** at [script.google.com/home/usersettings](https://script.google.com/home/usersettings), turn on **Google Apps Script API**.
3. **Their turn:** in the Pipeline, choose **Extensions → Apps Script**, open **Project Settings** (the gear), and copy the **Script ID** into the chat. It isn't a secret.
4. Run `npm run setup -- --script-id SCRIPT_ID`. It finds the deployment they already have and moves it to the new code, so the address stays the same.

**Check:** it prints `Updating the existing deployment…` and the same address the workspace uses. If it says the API is off, wait a minute and run it again. If it says it is creating a deployment, tell the person: they had none, and must open the new address once.
