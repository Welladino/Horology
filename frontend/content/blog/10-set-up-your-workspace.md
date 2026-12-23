---
title: Set up your workspace
description: Copy the Pipeline, deploy your own copy of the script with one command, and finish the rest on the workspace's Set up page.
kind: Set up
---

This is the first and largest part of setting up Horology. It takes about half an hour. At the end you have your own Pipeline and registers in Google Sheets, your own copy of the script, and the workspace open on your laptop and phone.

## What you need

- A Google account with Drive and Sheets.
- A Claude or Codex subscription, or both.
- A computer with **Git** and **Node.js 22**, for one command. You don't need to know how to program.

## 1. Copy the Pipeline

Open the Starter Pack's **Pipeline** sheet and choose **File → Make a copy**, in the browser. While Horology is in early testing, ask for the Starter Pack link.

The copy brings its script with it. Keep the name for now; the workspace tidies it later.

## 2. Find your Script ID

In your copy, choose **Extensions → Apps Script**. In the editor, open **Project Settings** (the gear) and copy the **Script ID**.

Then turn on the **Apps Script API** for your account at [script.google.com/home/usersettings](https://script.google.com/home/usersettings). The setup command needs it to send the code.

## 3. Run setup

In Terminal:

```
git clone https://github.com/Welladino/Horology.git
cd Horology/google_appscript/pipeline-decisions
npm install
npx clasp login
npm run setup
```

`npx clasp login` opens a browser: sign in with the Google account that owns your copy. `npm run setup` asks for the Script ID, checks the code, sends it to your script and publishes it. It ends by printing your workspace's address and a link to the script editor.

If it stops, it says why: most often the Apps Script API isn't on yet (wait a minute after turning it on) or clasp is signed in to a different account.

## 4. Two clicks in the script editor

Open the editor link setup printed. In the function list at the top, choose **checkBridgeAccount** and press **Run**, and allow the access Google asks for. Then choose **installTriggers** and **Run**.

Google may say the app isn't verified. It's your own script: choose **Advanced**, then go to the project.

## 5. Open your workspace

Reload your Pipeline sheet and choose **Extensions**, then the Horology menu, then **Open Horology workspace**. Its button opens the workspace on this site, where you sign in once with Google. From then on, **Open workspace** on any device takes you straight there.

## 6. Finish on the Set up page

**Set up**, at the top right of the workspace, walks you through the rest and checks each step for you:

1. **Copy your registers.** One button copies the Decision Register, Document Index, Agent Register and templates into a new folder in your Drive.
2. **Add your folders.** Name your areas of work (a product, a shop, a newsletter) and the folders agents read from and save to.
3. **Install the skills** in Claude or Codex. The page lists the steps for each.
4. **Share** the files the document graph needs to read. **Share for me** does most of it.
5. **Connect MCP.** See [Set up MCP](/blog/set-up-mcp/).

Then add your first item, mark it Ready and ask your agent to "run the Ready items".

Full technical detail, with every option and recovery step, is in the [setup runbook](https://github.com/Welladino/Horology/blob/main/docs/runbook/setup/setup.md) on GitHub.
