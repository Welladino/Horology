---
title: Set up your own Horology
description: Get your workspace in the browser, then let your agent set up your computer. Every step, with what Google shows you along the way.
starter: https://docs.google.com/spreadsheets/d/19ciRikNHLVL4mnOaK3UB_xranGwebFTRYyD-0NSpXFo/copy
---

# Get your workspace
Where: In your browser
Time: About 10 minutes
Expect: 🌐 | In your browser | Nothing to install.
Expect: 👤 | A Google account | Use a browser window signed in to only that account.
Expect: 📱 | Works on your phone afterwards | The workspace opens on any device you sign in on.
Intro: Horology lives in your own Google Drive. You copy one Sheet, publish the script that comes with it, and press one button.

## Copy the Pipeline
Who: you
Short: Make your own copy of the starter Sheet. Its script comes with it.
Visual: copy
Time: 1 minute
1. Press **Copy the Pipeline**. Google opens a page asking whether to make a copy.
2. Press **Make a copy**. Google mentions an attached Apps Script file. That is Horology's script, and you need it.

Button: starter

Warn: Use a browser window signed in to **only one** Google account. With two, Google's script pages often open the wrong one. A private window works well.

## Publish the script
Who: you
Short: Turn that script into your workspace's own web address.
Visual: deploy
Time: 3 minutes
1. In your copy, choose **Extensions**, then **Apps Script**. A new tab opens.
2. Press **Deploy**, then **New deployment**.
3. If no type is chosen, press the gear and pick **Web app**.
4. Set **Execute as** to **Me** and **Who has access** to **Anyone**, then press **Deploy**.

Note: Anyone lets the Horology site reach the script. The script itself still answers only you, after you sign in.

## Allow access
Who: you
Short: Let your copy work with your Sheets and Drive.
Visual: allow
Time: 2 minutes
1. Press **Authorize access** and choose your account.
2. Google says it hasn't verified this app. Press **Advanced**, then the **Go to** link under it.
3. Tick **Select all** if Google shows boxes, then press **Continue** or **Allow**.

Note: Google shows this for any script that isn't a published app. This one is your own copy, running in your own account.

## Open Horology and sign in
Who: you
Short: Open the workspace from your Sheet, with the same account.
Visual: open
Time: 1 minute
1. Go back to your Pipeline Sheet and reload it. After a few seconds, choose **Extensions**, **Horology**, **Open Horology workspace**.
2. Press **Open workspace**. Horology opens with your script's address filled in.
3. Press **Sign in with Google** and use the same account.

Link: Open Horology | /app/

Note: No Horology menu? Copy the **Web app** address from the deployment window and paste it on the [workspace page](/app/).

## Create your workspace
Who: you
Short: One button copies the registers and templates into your Drive.
Visual: create
Time: 3 minutes
1. Press **Set up** at the top, then **Create my workspace**, and keep the page open. It copies the registers and templates into a Horology folder in your Drive and points your Pipeline at them.
2. When step 1 says **Done**, press **Open Folders** under step 2 and add one area you work on, such as a product or a shop.

Link: Open Set up | /app/#setup

Done: You have a working workspace. You can add items and make decisions now, on your phone too.

# If you get stuck

## Google opens the wrong account, or says I need permission
You're probably signed in to more than one Google account. Open a private window, sign in to only the account that owns your copy, and carry on there.

## Google says the app isn't verified
That's expected. The script is your own copy, so nobody has published it as an app. Press **Advanced**, then the **Go to** link.

## There's no Horology menu in my Sheet
Reload the Sheet and wait a few seconds. The menu is under **Extensions**. If it still isn't there, check you opened your copy and that it came with its script (**Extensions**, then **Apps Script** should show files).

## Horology can't reach my workspace
In Apps Script, press **Deploy**, then **Manage deployments**. The type must be **Web app** and access must be **Anyone**. The address ends in **/exec**.

## Create my workspace says some files could not be copied
Press **Create my workspace** again. It copies only what's left. If the same file fails each time, the message says why.

## I closed everything halfway
Nothing is lost. Open your Pipeline Sheet and carry on from the step you were on.

# Connect your agent
Where: On your computer
Time: About 30 minutes
Expect: 💻 | A Mac or Windows computer | With Claude Code or Codex.
Expect: 🗄 | A free Neon account | It holds the record of what your agents did.
Expect: 🛡 | Nothing is approved for you | Your agent never types passwords or presses Google's permission buttons.
Intro: Your agent checks the rest, installs what's missing with your permission, and stops when it needs you.

## Give your agent access to your Drive
Who: you
Short: Connect Google Drive and Sheets in Claude or Codex.
Visual: connect
Time: 3 minutes
1. In Claude, open **Settings**, then **Connectors**. In Codex, open **Plugins**.
2. Connect **Google Drive**, and **Google Sheets** if it's listed separately. Use the same Google account as your workspace.

Note: Agents read your Pipeline and save their work through this connection. Doing it first means one restart later, not two.

## Paste the prompt
Who: both
Short: Your agent gets the code and checks what your computer needs.
Visual: prompt
Time: 10 minutes
1. Open Claude Code or Codex, paste this and send it.
2. Your agent checks for Git, Node.js, Python and Docker together, and tells you what's missing. Agree to each install, or do it yourself.

Prompt: Set up Horology on this computer. My workspace is already open in the browser. Clone https://github.com/Welladino/Horology into my home folder, then follow docs/runbook/setup/agent_setup.md in it, one step at a time. Stop and tell me whenever I need to install, sign in, approve something or make a choice.

## Create your database
Who: you
Short: A free Neon project, saved through a hidden prompt.
Visual: database
Time: 5 minutes
1. Create a free project at [console.neon.tech](https://console.neon.tech). It keeps the record of what your agents did.
2. Press **Connect** and copy the connection string.
3. Open your own terminal, run the command below and paste the string when it asks. What you paste stays hidden.

Link: Open Neon | https://console.neon.tech

Command: Mac | cd ~/Horology && ./horology database
Command: Windows PowerShell | cd ~\Horology; .\horology.cmd database

Warn: The connection string holds a password. Don't paste it into the chat with your agent or anywhere else.

## Let your agent finish
Who: both
Short: It starts your document graph and installs the skills.
Visual: finish
Time: 10 minutes
1. Tell your agent the database is saved. It runs **./horology setup**, which starts the document graph and installs the skills. The first time is the slowest.
2. In Horology, open **MCP** and press **Use http://127.0.0.1:8765/mcp**.
3. Start a new session in Claude Code or Codex, so it sees the new skills.

Link: Open MCP | /app/#mcp

## Run your first item
Who: both
Short: Give your agent one small question and see the result.
Visual: first
Time: 5 minutes
1. On **Pipeline**, press **New item** and give it a small research question.
2. Open the item and press **Edit**. Set **Agent type** to Claude Code or Codex, and **Agent status** to **Ready**.
3. In the new session, say **run the Ready items**.

Link: Open New item | /app/#add

Done: The result waits for you in Decisions. That's Horology working.

# If you get stuck

## Neon did not accept my connection string
In Neon, press **Connect**, show the password, and copy the whole line again. It starts with **postgresql://**. Then run the command again. Nothing is saved until it works.

## My agent says Docker isn't running
Open Docker Desktop and wait until it says it's running. On Windows it may ask to turn on WSL and restart.

## My agent doesn't know Horology's skills
Skills load when a session starts. Close the session and start a new one. If they're still missing, ask your agent to run **./horology setup** again.

## I closed everything halfway
Nothing is lost. Paste the prompt again and your agent works out what's already done.
