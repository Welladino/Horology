# Set up Horology with an agent

These are instructions for an AI coding agent (Claude Code or Codex) that someone has asked to set up Horology for them. The person starts it with this prompt:

> Set up Horology for me. Clone https://github.com/Welladino/Horology into my home folder, then follow `docs/runbook/setup/agent_setup.md` in it, one step at a time. Stop and tell me whenever I need to sign in, approve something or make a choice.

People can read the same steps on the site's setup page, under **What your agent will do**. The [setup runbook](setup.md) has every detail and recovery path; use it when a step here doesn't go as described.

**Status:** not yet tried end to end on a fresh account.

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
- print, read or copy `ops/local/.env`. It holds passwords. Opening it in an editor for the person is fine;
- delete a Neon project. It holds the person's records.

## Where are we?

From the `Horology` folder, check in order, and start at the first step that isn't done:

| Check | Done means | Else start at |
|---|---|---|
| `~/Horology/.git` exists | The code is here | 1 |
| `google_appscript/pipeline-decisions/node_modules` exists | Packages installed | 1 |
| `npx clasp show-authorized-user` names an account | clasp is signed in | 3 |
| `google_appscript/pipeline-decisions/.horology.json` exists | The script is deployed | 2 |
| The person says the workspace opened and they signed in | The workspace works | 5 |
| The workspace's **Set up** page shows all its steps done | Setup is complete | 6 |

## Main route: the setup command

Do [step 1](#1-get-the-code) and [step 2](#2-copy-the-pipeline) first, and check Docker is running with `docker info`. Then, from `~/Horology`:

```bash
./horology setup
```

1. The first run creates `ops/local/.env` and exits with code 2. **Their turn:** create a project at [console.neon.tech](https://console.neon.tech), choose **Connect**, copy the connection string, and paste it after `NEON_DATABASE_URL=` in that file. Open the file for them. Never ask for the connection string in the chat, and never read the file.
2. Run `./horology setup` again. It creates the tables, builds and starts the document graph, and installs the skills in Claude Code and Codex. The first build can take a few minutes.
3. It prints a command to connect each program. Ask before running it, because it changes that program's settings. If a connection with that name already exists, ask whether to replace it.
4. If it exits with code 1, explain the reason it printed and try the matching fix in [local install troubleshooting](local_install.md#troubleshooting) once. If an older Horology container uses the port, don't stop it yourself.

Skills load in a new session, so tell the person to start one at the end. Rerunning turns any Horology plugin they disabled back on.

**Then** go to [step 3](#3-sign-clasp-in-and-turn-on-the-api).

## 1. Get the code

1. Check the tools: `git --version` and `node -v`. Node must be version 22 or later. If either is missing, say so and point to [git-scm.com](https://git-scm.com/downloads) and [nodejs.org](https://nodejs.org/); install only if the person agrees.
2. If `~/Horology` doesn't exist: `git clone https://github.com/Welladino/Horology.git ~/Horology`. If it does, `git -C ~/Horology pull`.
3. `cd ~/Horology/google_appscript/pipeline-decisions && npm install`

**Check:** `npm install` ends without errors.

## 2. Copy the Pipeline

**Their turn:**
1. Open the Starter Pack's Pipeline. While Horology is in early testing, they get the link from whoever invited them. Ask for it if they don't have it.
2. Choose **File → Make a copy**, then **Make a copy**.
3. In the copy, choose **Extensions → Apps Script**, open **Project Settings** (the gear), and copy the **Script ID** into the chat.

Suggest a browser signed in to only the Google account they want Horology in.

**Check:** the Script ID is a long string of letters, digits, `-` and `_`, with no spaces.

## 3. Sign clasp in and turn on the API

1. Run `npx clasp show-authorized-user`. If it names the account that owns the copy, skip to item 3.
2. Run `npx clasp login`. **Their turn:** a browser opens; sign in with the account that owns the copy and press **Allow**.
3. Open [script.google.com/home/usersettings](https://script.google.com/home/usersettings) (`open` on a Mac, `start` on Windows). **Their turn:** turn on **Google Apps Script API**.

**Check:** `npx clasp show-authorized-user` names the right account.

## 4. Deploy the script

Run, with the Script ID from step 2:

```
npm run setup -- --script-id SCRIPT_ID
```

It runs the tests, sends the code, publishes the web app and prints its `/exec` address and an editor link.

**Check:** ping the address. It should answer `{"ok":true,"bridge":…,"release":…}`:

```
curl -sL -H 'Content-Type: text/plain' -d '{"action":"app.ping"}' 'EXEC_ADDRESS'
```

If setup says the API is off, wait a minute (Google takes a moment) and run it again.

## 5. Open the workspace

**Their turn:**
1. Open the editor link setup printed. Choose **checkBridgeAccount** in the function list and press **Run**, then allow the access Google asks for. If Google says the app isn't verified, it's their own script: **Advanced**, then go to the project.
2. Choose **installTriggers** and press **Run**.
3. Reload the Pipeline and choose **Extensions → Horology → Open Horology workspace**, then the button there, then **Sign in with Google**.

**Check:** they see the workspace, with **Set up** at the top right.

## 6. Finish on the Set up page

Walk them through the workspace's **Set up** page, one step at a time. The page checks each step itself.

1. **Copy your registers.** Their turn: press **Copy to my Drive**.
2. **Add your folders.** Ask what their areas of work are (a product, a shop, a newsletter). Their turn: add each on the **Folders** page, then remove the example rows.
3. **Install the Horology skills.** The setup command already did this for Claude Code and Codex on this computer. By hand, or for the Claude app:
   - Claude: from `~/Horology`, run `python3 scripts/ops/claude/build_skill_zips.py`, then open `plugins/dist/claude/`. Their turn: upload each zip under **Customize → Skills**, and connect Google Drive and Sheets in the app.
   - Codex: follow [Codex setup](../subscription-agents/codex_setup.md).
4. **Save the document graph's address.** Their turn: on the **MCP** page, select **Use http://127.0.0.1:8765/mcp**. The setup command already started it. Cloud sessions can't reach it, and it doesn't search Drive documents. Both need [their own Google Cloud](../gcp/mcp_deployment.md), with billing. Offer it only if they ask, and ask before anything that costs money.

## 7. First run

Once the document graph is running and the skills are installed:
1. Their turn: on the **Pipeline** page, press **New item**, give it a small research question, and set it to **Ready**.
2. Ask them to start a new session and say "run the Ready items", or press **Request run** if a computer is connected.

**Check:** the result waits in **Decisions**.

Finish with a short summary: what's done, what's still waiting, and how to update.

## Run agents on this computer

The person asks for this with a prompt naming this section. It lets **Request run** in the workspace start Claude Code, Codex or Hermes on this computer. Details and recovery: [computer runner](../subscription-agents/local_runner.md).

1. In `~/Horology`: `python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`. Check `npx clasp show-authorized-user` still names the workspace's owner; the runner signs in with it.
2. **Their turn:** in the workspace, open **Computers**, enter a name for this computer and `~/Horology` as the Horology folder, and press **Create connection command**, then **Copy command**. The code in it works once, for 10 minutes.
3. **Their turn:** paste it into a **new** Terminal window and leave that window open. Don't run it yourself: the runner must keep running after this session ends. If it prints a document-graph sign-in link, they open it.
4. **Check:** they see `Runner connected. Waiting for runs…`, and within a minute the computer shows as **Connected**.
5. **Their turn:** press **Use** beside each agent it found (or **Copy a prompt to find it** and give you the prompt), **Save**, then **Turn on** local runs.

After a restart, the computer's card has **Command to restart the runner**.

## Add Hermes

The person asks for this with a prompt naming this section. Hermes runs Horology's agents in Docker as three profiles: Coordinator, Operator and Explorer, each limited to its own kind of work. Keep those boundaries; don't widen a profile's access. Details and recovery: [Hermes setup](../docker/hermes_setup.md).

1. **Check:** Docker Desktop is running (`docker info`), and this computer is connected ([Run agents on this computer](#run-agents-on-this-computer)). If Docker isn't installed, say so and point to [docker.com](https://www.docker.com/products/docker-desktop/); install only if they agree.
2. From `~/Horology`: `./scripts/ops/hermes/bootstrap.sh`. The first run creates four private settings files and stops.
3. **Their turn:** fill in the keys each profile needs. Tell them which file and which names, from [`hermes/README.md`](../../../hermes/README.md); open the files for them. Never type or paste a key yourself, and never print one.
4. Run `./scripts/ops/hermes/bootstrap.sh` again. It builds and starts the three profiles.
5. **Check:** [localhost:9119](http://localhost:9119) shows the profiles, and in the workspace **Computers → Hermes checks** passes.

## Updating

When the workspace shows a new release, the person can ask: "Update Horology: follow `docs/runbook/setup/agent_setup.md`, Updating."

1. `git -C ~/Horology pull`
2. If they use the document graph on this computer: `cd ~/Horology && ./horology setup`
3. `cd ~/Horology/google_appscript/pipeline-decisions && npm install && npm run update`
4. Their turn: in the workspace, **Set up → Check your Sheets → Check now**, then **Add missing** if it lists anything.

If `npm run update` says clasp didn't push, run `npm run update -- --force`. If it lists several deployments, ask which one is theirs and run `npm run update -- --deployment` followed by its ID.
