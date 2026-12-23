---
title: Set up your own Horology
description: Your agent does the setup. Paste one prompt into Claude Code or Codex, and it runs each step, checks it worked, and stops when only you can act.
prompt: Set up Horology for me. Clone https://github.com/Welladino/Horology into my home folder, then follow docs/runbook/setup/agent_setup.md in it, one step at a time. Stop and tell me whenever I need to sign in, approve something or make a choice.
---

## Get the code
Short: Horology, on your computer
Time: 5 min
Visual: terminal-clone

You need **Git** and **Node.js 22**. You'll type a few commands; you don't need to know how to program.

1. Open **Terminal** (on Windows, **PowerShell**).
2. Paste these three lines and press Return:

```
git clone https://github.com/Welladino/Horology.git
cd Horology/google_appscript/pipeline-decisions
npm install
```

Keep the `Horology` folder it makes: you update from it.

## Copy the Pipeline
Short: Your own Sheet, in your Drive
Time: 1 min
Visual: sheet-copy

Your **Pipeline** is the Google Sheet that holds your work. Its script comes with it.

1. Open the Starter Pack's Pipeline. While Horology is in early testing, ask for the link.
2. Choose **File → Make a copy**, then **Make a copy** again.

Use a browser signed in to only the Google account you want Horology in. With several accounts signed in, Google may pick the wrong one.

## Deploy your script
Short: One command sends the code
Time: 10 min
Visual: script-id

1. In your copy, choose **Extensions → Apps Script**. Open **Project Settings** (the gear) and copy the **Script ID**.
2. Turn on the **Apps Script API** at [script.google.com/home/usersettings](https://script.google.com/home/usersettings).
3. Back in Terminal, run these and paste the Script ID when asked:

```
npx clasp login
npm run setup
```

Setup checks the code, sends it to your script and prints a link to the script editor. If it stops, it says why: most often the API was only just turned on, so wait a minute and run it again.

## Open your workspace
Short: Allow access, then sign in
Time: 5 min
Visual: editor-run

1. Open the editor link setup printed. Choose **checkBridgeAccount** in the function list and press **Run**. Allow the access Google asks for.
2. Choose **installTriggers** and press **Run**.
3. Reload your Pipeline and choose **Extensions → Horology → Open Horology workspace**, then **Sign in with Google**.

If Google says the app isn't verified, it's your own script: choose **Advanced**, then go to the project.

## Finish in your workspace
Short: The Set up page checks the rest
Time: 20 min
Visual: workspace-setup

Your workspace's **Set up** page, at the top right, has the last few steps and ticks each one off for you.

1. **Copy your registers** and **add your folders**: a button each.
2. **Install the Horology skills** in Claude or Codex, and **share** the files the document graph reads.
3. **Request MCP access**, so agents can remember what's been researched and decided. ([Why MCP?](/blog/why-mcp/))

Then add an item to the Pipeline, set it to **Ready** and ask your agent to "run the Ready items".

# When you're set up

## Keep it up to date
Short: Ask your agent, or run four commands

Ask your agent: "Update Horology: follow `docs/runbook/setup/agent_setup.md`, Updating." Or, from the `Horology` folder:

```
git pull
cd google_appscript/pipeline-decisions
npm install
npm run update
```

It publishes the new code at the same address. Then open **Set up → Check Sheets** in the workspace, which adds any new tab or column. What changed is in the [release notes](https://github.com/Welladino/Horology/blob/main/RELEASES.md).

## Run agents on your computer
Short: Optional: start runs from the workspace

A small runner on your computer starts Claude Code, Codex or Hermes when you press **Request run**. Set up Python once from the `Horology` folder with `python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`, then open **Computers** in the workspace and follow it. The [runner runbook](https://github.com/Welladino/Horology/blob/main/docs/runbook/subscription-agents/local_runner.md) has the details.

## Add Hermes
Short: Optional: agents in Docker on your computer

Hermes runs Horology's agents in Docker as three profiles, each limited to its own kind of work. With Docker Desktop running, run `./scripts/ops/hermes/bootstrap.sh` from the `Horology` folder, fill in the settings files it makes, and run it again. The [Hermes runbook](https://github.com/Welladino/Horology/blob/main/docs/runbook/docker/hermes_setup.md) has the details.
