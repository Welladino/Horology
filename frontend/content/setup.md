---
title: Set up your own Horology
description: From git clone to your first run, one step at a time.
---

Each person runs their own copy of Horology. Your work stays in your own Google account, the script runs as you, and the agents use the AI subscriptions you already have. The first four steps happen on your computer and in Google. After that you continue in your workspace, whose Set up page has the same steps and checks each one for you.

# Before you start
Line: On your computer and in Google, before your workspace exists.

## Get the code
Time: About 5 minutes
Done when: You have a Horology folder and npm install finished without errors.

You need a **Google account** with Drive and Sheets, a **Claude** or **Codex** subscription, and a Mac, Windows or Linux computer with **Git** and **Node.js 22**. You'll type a few commands in Terminal; you don't need to know how to program.

In Terminal:

```
git clone https://github.com/Welladino/Horology.git
cd Horology/google_appscript/pipeline-decisions
npm install
```

This makes a `Horology` folder. Keep it: you'll update from it.

## Copy the Pipeline
Time: About a minute
Done when: Your Drive has your own copy of the Pipeline.

Your **Pipeline** is the Google Sheet that holds your work. Open the Starter Pack's Pipeline and choose **File → Make a copy**. While Horology is in early testing, ask for the Starter Pack link.

The copy brings its own script with it. Keep its name for now.

## Deploy your script
Time: About 10 minutes
Done when: npm run setup prints your workspace's address.

The script is what your workspace talks to. It lives in your copy of the Pipeline, and one command fills it with Horology's code.

1. In your copy, choose **Extensions → Apps Script**. Open **Project Settings** (the gear) and copy the **Script ID**.
2. Turn on the **Apps Script API** at [script.google.com/home/usersettings](https://script.google.com/home/usersettings).
3. In Terminal, in the same folder as before:

```
npx clasp login
npm run setup
```

`npx clasp login` opens your browser: sign in with the Google account that owns your copy. `npm run setup` asks for the Script ID, checks the code, sends it to your script and publishes it. It ends by printing your workspace's address and a link to the script editor.

If it stops, it says why. Most often the Apps Script API was only just turned on (wait a minute and run it again), or clasp is signed in to another account (run `npx clasp login` again).

## Open your workspace
Time: About 5 minutes
Done when: The workspace opens and its Set up page shows the first four steps done.

Open the editor link that setup printed. In the function list at the top:

1. Choose **checkBridgeAccount** and press **Run**. Allow the access Google asks for. If Google says the app isn't verified, it's your own script: choose **Advanced**, then go to the project.
2. Choose **installTriggers** and press **Run**.

Reload your Pipeline and choose **Extensions**, then the Horology menu, then **Open Horology workspace**. Sign in once with Google. From then on, **Open workspace** on this site takes you straight there. For your phone, choose **Copy link for your phone** in the workspace menu.

Then open **Set up** at the top right of the workspace. The rest of the steps are there too.

# Your workspace
Line: In your Google account. Horology does most of it for you.

## Copy your registers
Time: About a minute
Done when: Every link on the Registers and Templates tabs points at a file in your Drive.
Where: workspace

One button copies the Decision Register, Document Index, Agent Register and the document templates into a new folder in your Drive, and links them to your Pipeline.

## Add your folders
Time: About 5 minutes
Done when: You have an area of work of your own, every folder has a link and the dropdowns match.
Where: workspace

Name your areas of work, such as a product, a shop or a newsletter, and the folders agents read from and save to. Agents only read and save in folders listed on the Pipeline's Locations tab. The **Folders** page builds them in Drive for you.

# Connect your agents
Line: So agents in Claude or Codex can work on your Pipeline.

## Install the Horology skills
Time: About 10 minutes
Done when: You mark it on the Set up page. Horology can't see inside Claude or Codex to check.
Where: workspace

The agents are skills you add to Claude or Codex. The Set up page lists the steps for each:

- **Claude:** add the two MCP connectors under **Settings → Connectors → Add custom connector**, then upload the Horology skills under **Customize → Skills**. To build the skill files, run `python3 scripts/ops/claude/build_skill_zips.py` from the `Horology` folder; they appear in `plugins/dist/claude/`.
- **Codex:** install the Horology plugins and sign in to the two MCP connections.
- **Both:** connect Google Drive and Sheets in the app's own connector settings.

## Share with Horology
Time: About a minute
Done when: Horology finds the sync account on every file it needs to read.
Where: workspace

Your sheets stay in your own Google account. The document graph reads them as its sync account, so it needs access to a few files. **Share for me** does most of it.

## Request MCP access
Time: A few minutes, then wait for the admin
Done when: The admin has granted your access and the MCP page shows it.
Where: workspace

Agents need two MCP services: the **document graph**, which remembers what's been researched and decided and records every run, and the **gateway**, which gives them a few safe tools such as capped web search. ([Why MCP is part of Horology](/blog/why-mcp/).)

While Horology is in early testing, these are run for you: open the **MCP** page, check the details it filled in and select **Email the request**. When access is granted, the MCP page shows the two connector addresses. Running your own copy of both services is coming.

## Connect a computer
Time: About 5 minutes
Done when: A computer has connected at least once.
Where: workspace
Optional: yes

A small **runner** on your computer starts Claude Code, Codex or Hermes when you press **Request run** on a Pipeline item. Without it, you start runs by asking your agent to "run the Ready items". It only reaches out; nothing connects in.

1. Set up Python once, from the `Horology` folder: `python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`
2. On the **Computers** page, name the computer, say where the `Horology` folder is and select **Create connection command**.
3. Paste the command into Terminal and leave the window open. Within a minute the computer shows as **Connected**.
4. Choose which agents it runs and **Turn on** local runs.

# When you're set up

## Your first run
Time: A few minutes, then the agent's run
Done when: The result waits in Decisions for you.

On the **Pipeline** page, select **New item**. Give it a title, an area of work and a question, choose the agent, and set it to **Ready**. Then ask that agent to "run the Ready items", or press **Request run** if a computer is connected. When the result is ready, it waits in **Decisions** for you to accept, rework, park or reject. ([How a piece of work moves](/blog/how-work-moves/).)

## Add Hermes
Time: About 30 minutes
Done when: The Computers page shows Hermes as Ready.
Optional: yes

**Hermes** runs Horology's agents on your computer in Docker, split into three profiles that can each do only their own kind of work:

| Profile | Does | Can reach |
| --- | --- | --- |
| **Coordinator** | Talks with you, plans and routes work | Reads your Google workspace; hands work to the others |
| **Operator** | Research, documents and connected services | Approved Google writes, the document graph and the gateway |
| **Explorer** | Runs code and tries unfamiliar repositories | A throwaway sandbox, away from your files |

With Docker Desktop running and a computer connected, from the `Horology` folder:

```
./scripts/ops/hermes/bootstrap.sh
```

The first run creates four private settings files and stops. Fill in the keys each profile needs (`hermes/README.md` says which), then run it again. Open [localhost:9119](http://localhost:9119) to see the profiles.

## Keep it up to date
Time: About 5 minutes each release
Done when: The update banner is gone and Check Sheets finds nothing missing.

When a new release comes out, the workspace shows a banner. From the `Horology` folder:

```
git pull
cd google_appscript/pipeline-decisions
npm install
npm run update
```

`npm run update` publishes the new code at the same address, so you don't sign in again. Then open **Set up → Check Sheets → Check now**; **Add missing** adds any new tab or column at the end of the sheet, without moving or deleting anything. What changed is in the [release notes](https://github.com/Welladino/Horology/blob/main/RELEASES.md).

If it stops: **"clasp did not push"** means the script's settings were changed in the editor, so run `npm run update -- --force`. **"Several deployments"** lists them; run `npm run update -- --deployment` followed by yours. If **the tests failed**, nothing was changed: run `git pull` again, and if it still fails, [open an issue](https://github.com/Welladino/Horology/issues).
