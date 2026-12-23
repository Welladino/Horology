---
title: Set up your own Horology
description: Everything from getting the code to your first run: your own Pipeline, your own copy of the script, the agents, and optionally your own computer.
---

Each person runs their own copy of Horology. Your work stays in your own Google account, the script runs as you, and the agents use the AI subscriptions you already have. Parts 1 to 7 take about an hour, most of it on one page of the workspace that checks each step for you. Parts 8 and 9 are optional.

## What you need

- A **Google account** with Drive and Sheets.
- A **Claude** or **Codex** subscription, or both.
- A Mac, Windows or Linux computer with **Git** and **Node.js 22**. You'll type a few commands in Terminal; you don't need to know how to program.
- For part 8, **Python 3**; for part 9, **Docker Desktop**.

## 1. Get the code

Everything starts from one copy of the code. In Terminal:

```
git clone https://github.com/Welladino/Horology.git
cd Horology/google_appscript/pipeline-decisions
npm install
```

This makes a `Horology` folder in your home folder. Keep it: you'll use it again to update.

## 2. Copy the Pipeline

Your **Pipeline** is the Google Sheet that holds your work. Open the Starter Pack's Pipeline and choose **File → Make a copy**, in the browser. While Horology is in early testing, ask for the Starter Pack link.

The copy brings its own script with it. Keep the name for now; the workspace tidies it later.

## 3. Deploy your script

The script is what your workspace talks to. It lives in your copy of the Pipeline, and one command fills it with Horology's code.

1. In your copy, choose **Extensions → Apps Script**. In the editor, open **Project Settings** (the gear) and copy the **Script ID**.
2. Turn on the **Apps Script API** for your account at [script.google.com/home/usersettings](https://script.google.com/home/usersettings).
3. Back in Terminal, in the same folder as part 1, sign in and run setup:

```
npx clasp login
npm run setup
```

`npx clasp login` opens your browser: sign in with the Google account that owns your copy. `npm run setup` asks for the Script ID, checks the code, sends it to your script and publishes it. It ends by printing your workspace's address and a link to the script editor.

If it stops, it says why. Most often the Apps Script API was only just turned on (wait a minute and run it again), or clasp is signed in to a different account (run `npx clasp login` again).

## 4. Two clicks in the script editor

Open the editor link that setup printed. In the function list at the top:

1. Choose **checkBridgeAccount** and press **Run**. Allow the access Google asks for.
2. Choose **installTriggers** and press **Run**.

Google may say the app isn't verified. It's your own script: choose **Advanced**, then go to the project.

## 5. Open your workspace

Reload your Pipeline and choose **Extensions**, then the Horology menu, then **Open Horology workspace**. Its button opens your workspace on this site. Sign in once with Google.

From then on, **Open workspace** on this site takes you straight there, on your laptop or your phone. To use it on your phone, choose **Copy link for your phone** in the workspace menu and open that link there.

## 6. Finish on the Set up page

**Set up**, at the top right of the workspace, lists what's left and checks each step for you:

1. **Copy your registers.** One button copies the Decision Register, Document Index, Agent Register and the document templates into a new folder in your Drive, and links them to your Pipeline.
2. **Add your folders.** Name your areas of work, such as a product, a shop or a newsletter, and the folders agents read from and save to. The Folders page builds them in Drive for you.
3. **Share** the files the document graph needs to read. **Share for me** does most of it.

## 7. Connect your agents

**MCP.** Agents need two MCP services: the **document graph**, which remembers what's been researched and decided, and the **gateway**, which gives them a few safe tools such as capped web search. ([Why MCP is part of Horology](/blog/why-mcp/).) While Horology is in early testing, these are run for you: open the workspace's **MCP** page, check the details it filled in and select **Email the request**. When access is confirmed, the MCP page shows the two connector addresses. Running your own copy of both services, on your computer or your own Google Cloud, is coming.

**Skills.** The agents are skills you add to Claude or Codex. Step 3 of the Set up page lists the steps for each:

- **Claude:** add the two connectors from the MCP page under **Settings → Connectors → Add custom connector**, then upload the Horology skills under **Customize → Skills**. To build the skill files from your copy of the code, run `python3 scripts/ops/claude/build_skill_zips.py` from the `Horology` folder; they appear in `plugins/dist/claude/`.
- **Codex:** install the Horology plugins and sign in to the two MCP connections.
- **Both:** connect Google Drive and Sheets in the app's own connector settings.

Then mark the step done on the Set up page; Horology can't see inside Claude or Codex to check.

**Your first run.** On the Pipeline page, select **New item**. Give it a title, an area of work and a question, choose the agent, and set it to **Ready**. Then ask that agent to "run the Ready items". When the result is ready, it waits in **Decisions** for you to accept, rework, park or reject it.

## 8. Optional: run agents on your computer

A web page can't start programs on your computer, so Horology uses a small **runner** that you start in Terminal. It checks your workspace for work and starts Claude Code, Codex or Hermes. It only reaches out; nothing connects in. Without it, you start runs by asking your agent.

1. Set up Python for it once, from the `Horology` folder: `python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`
2. In the workspace, open **Computers**. Give the computer a name and say where the `Horology` folder is, for example `~/Horology`.
3. Select **Create connection command**, copy it, paste it into Terminal and press Return. The code in it works once, for 10 minutes. If the document graph asks you to sign in, it prints a link.
4. Leave the window open. Within a minute the computer shows as **Connected**, with a status for each agent.
5. Select **Use** beside each agent it found, or **Copy a prompt to find it** if it didn't, then **Save**, and **Turn on** local runs.

Now **Request run** on a Ready item set to run locally starts it on this computer. After a restart, copy **Command to restart the runner** from the computer's card.

## 9. Optional: add Hermes

**Hermes** runs Horology's agents on your computer in Docker, split into three profiles that can each do only their own kind of work:

| Profile | Does | Can reach |
| --- | --- | --- |
| **Coordinator** | Talks with you, plans and routes work | Reads your Google workspace; hands work to the others |
| **Operator** | Research, documents and connected services | Approved Google writes, the document graph and the gateway |
| **Explorer** | Runs code and tries unfamiliar repositories | A throwaway sandbox, away from your files |

With Docker Desktop running, from the `Horology` folder:

```
./scripts/ops/hermes/bootstrap.sh
```

The first run creates four private settings files and stops. Fill in the keys each profile needs (the `hermes/README.md` file says which), then run the same command again. It builds Hermes and starts the three profiles; open [localhost:9119](http://localhost:9119) to see them. With your computer connected (part 8), the Computers page shows Hermes as **Ready**, and **Hermes checks** tests everything at once.

## Keep it up to date

When a new release comes out, the workspace shows a banner. To update, from the `Horology` folder:

```
git pull
cd google_appscript/pipeline-decisions
npm install
npm run update
```

`npm run update` publishes the new code at the same address, so you don't sign in again. Then open **Set up → Check Sheets → Check now**: if the release needs a new tab or column, **Add missing** adds it at the end of the sheet, without moving or deleting anything. What changed is in the [release notes](https://github.com/Welladino/Horology/blob/main/RELEASES.md).

If the update stops:

- **"clasp did not push"**: the script's settings were changed in the Apps Script editor. Run `npm run update -- --force`.
- **"several deployments"**: it lists them. Run `npm run update -- --deployment` followed by yours.
- **The tests failed**: nothing was changed. Run `git pull` again; if it still fails, [open an issue](https://github.com/Welladino/Horology/issues).

## More detail

The runbooks on GitHub cover every option and how to recover from problems: [setup](https://github.com/Welladino/Horology/blob/main/docs/runbook/setup/setup.md), [the computer runner](https://github.com/Welladino/Horology/blob/main/docs/runbook/subscription-agents/local_runner.md), [Hermes](https://github.com/Welladino/Horology/blob/main/docs/runbook/docker/hermes_setup.md) and [the site bridge](https://github.com/Welladino/Horology/blob/main/docs/runbook/subscription-agents/site_bridge.md).
