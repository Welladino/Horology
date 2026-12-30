---
title: Set up your own Horology
description: Get your workspace in the browser, then let your agent set up your computer. Every step, with what you'll see along the way.
starter: https://docs.google.com/spreadsheets/d/19ciRikNHLVL4mnOaK3UB_xranGwebFTRYyD-0NSpXFo/copy
---

# Get your workspace
Label: Do this first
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
2. When step 1 says **Done**, press **Open Folders** under step 2 and add one area you work on, such as a product or a shop. Leave the suggested folders ticked, so your agents have somewhere to save their work.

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
Label: Then this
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
2. In Horology, open **MCP**. Under **Document graph**, press **Set it up**, then **Use this computer's**.
3. Start a new session in Claude Code or Codex, so it sees the new skills.

Link: Open MCP | /app/#mcp

## Run your first item
Who: both
Short: Give your agent one small question and see the result.
Visual: first
Time: 5 minutes
1. On **Pipeline**, press **New item** and give it a small research question.
2. Open the item and press **Edit**. Set **Agent** to Claude Code or Codex, and **Agent status** to **Ready**.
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

# Run agents on your computer
Label: Optional
Where: On your computer
Time: About 10 minutes
Expect: 🐍 | Needs Python 3 | Your agent checks it.
Expect: 🔒 | It only reaches out | Nothing on the internet can connect in to your computer.
Intro: Press **Request run** in the workspace, even from your phone, and this computer starts the agent.

## Prepare this computer
Who: both
Short: Your agent sets up Python.
Visual: runner
Time: 3 minutes
1. Open Claude Code or Codex, paste this and send it.

Prompt: Connect this computer to my Horology workspace so I can start runs from it. Follow the "Run agents on this computer" section of docs/runbook/setup/agent_setup.md in ~/Horology, one step at a time, and stop whenever you need me.

## Create a connection command
Who: you
Short: Name this computer in the workspace and copy its command.
Visual: computer
Time: 2 minutes
1. In Horology, open **Computers** and press **Connect a computer**. Enter a name for this computer and the folder Horology is in, usually **~/Horology**.
2. Press **Create connection command**, then **Copy command**.

Link: Open Computers | /app/#computers

Note: The command works once, for 10 minutes. If it runs out, create another.

## Start the runner
Who: you
Short: Paste the command into Terminal and leave it open.
Visual: runs
Time: 2 minutes
1. Open a **new** Terminal window and paste the command. Leave that window open.
2. Wait for **Runner connected.** Within a minute, Computers shows it as **Connected**.

Note: Start it yourself instead of asking your agent. It has to keep running after your agent's session ends.

## Choose its agents
Who: you
Short: Pick which agents may start here.
Visual: agents
Time: 2 minutes
1. On **Computers**, open each agent you want to use here and press **Use** beside the location it found.
2. Check that the top of the page says **The runner is running**. If not, press **Check the runner**.

Done: Request run on a Ready item now starts it on this computer.

# If you get stuck

## I restarted my computer
The runner stops with its Terminal window. On **Computers**, copy the start command from this computer's card and paste it into Terminal. If Horology is in another folder, press **Change folder** first.

## It never says connected
The command may have run out. Create a new one and paste it into a new Terminal window.

# Add Hermes
Label: Optional
Where: On your computer
Time: About 30 minutes
Expect: 🐳 | Needs Docker Desktop | And this computer connected first.
Expect: 🔑 | Your own keys | You add them yourself. Your agent tells you which, but never types them.
Intro: Horology's own agents, running in Docker on your computer. There are three, each limited to its own kind of work.

## Prepare Hermes
Who: both
Short: Your agent checks Docker and creates the settings files.
Visual: hermes
Time: 10 minutes
1. [Run agents on your computer](/setup/run-agents-on-your-computer/) first, if you haven't. Hermes starts through it.
2. Open Claude Code or Codex, paste this and send it.

Prompt: Add Hermes to my Horology setup. Follow the "Add Hermes" section of docs/runbook/setup/agent_setup.md in ~/Horology, one step at a time, and stop whenever you need me.

## Add your keys
Who: you
Short: Fill in the keys each agent needs, in the files it opens for you.
Visual: keys
Time: 10 minutes
1. Your agent opens each settings file and names the keys it needs. Paste them in and save.
2. Tell your agent the keys are in.

Warn: Keys go in the files, never in the chat with your agent.

## Let your agent start it
Who: both
Short: It builds the three agents and checks them.
Visual: hermesready
Time: 10 minutes
1. Your agent builds and starts Coordinator, Operator and Explorer. The first time is the slowest.
2. In Horology, open **Computers** and check that Hermes shows as **Ready**.

Link: Open Computers | /app/#computers

Done: Hermes can take Ready items from your Pipeline.

# If you get stuck

## Hermes isn't ready
Open Docker Desktop and check that it's running. Then ask your agent to run the Add Hermes steps again. Your keys stay as they are.

# Add Google Cloud
Label: Optional
Where: In your browser and on your computer
Time: About an hour
Expect: 💳 | Needs a payment card | Google asks for one. One person's use is usually small, but it isn't guaranteed to be free.
Expect: 🗄 | Your records stay | It uses the same Neon database.
Expect: 🔒 | Only people you add | Everyone signs in with Google.
Intro: Put your document graph in your own Google Cloud. Agents in the cloud can then reach it, and it can search your Drive documents.

## Create a Google Cloud project
Who: you
Short: A project of your own, with billing and a budget alert.
Visual: gcproject
Time: 10 minutes
1. In the Google Cloud console, open the project picker and press **New project**. Name it Horology.
2. Open **Billing** and link a billing account.
3. In **Budgets & alerts**, create a budget, so Google emails you before a cost surprises you.

Link: Open Google Cloud | https://console.cloud.google.com

## Paste the prompt
Who: both
Short: Your agent prepares the project and tells you what it needs.
Visual: gcprompt
Time: 10 minutes
1. Open Claude Code or Codex, paste this and send it.
2. When your browser opens, sign in to Google as the project's owner.

Prompt: Move my Horology document graph to my own Google Cloud. Pull the latest code in ~/Horology, then follow the "Add Google Cloud" section of docs/runbook/setup/agent_setup.md in it, one step at a time. Stop whenever you need me, and before anything that costs money.

## Create the Google sign-in
Who: you
Short: It lets your service check who is connecting.
Visual: gcsignin
Time: 10 minutes
1. In **Google Auth Platform**, press **Get started**. Choose **External** and leave it in **Testing**.
2. Under **Audience**, add your own email as a test user.
3. Under **Clients**, create a **Web application** client. Paste the redirect address your agent gives you.
4. Keep the client ID and client secret on screen for the next step.

Link: Open Google Auth Platform | https://console.cloud.google.com/auth/overview

## Save your keys
Who: you
Short: They go straight into your project's Secret Manager.
Visual: gckeys
Time: 5 minutes
1. Create a key at [openrouter.ai](https://openrouter.ai/keys) and add some credit. It pays for reading and searching your documents.
2. Open the settings file your agent names, paste the key beside **OPENROUTER_API_KEY** and save.
3. Run the two commands your agent gives you in your own terminal. Paste the client ID, then the client secret. Both stay hidden.

Warn: Don't paste any of these into the chat with your agent.

## Let your agent build it
Who: both
Short: It builds the service, starts it and checks the sign-in.
Visual: gcbuild
Time: 15 minutes
1. Tell your agent the keys are saved. It builds and starts the service.
2. It checks that the address refuses anyone who hasn't signed in, then gives you the address.

## Share your files and connect
Who: you
Short: Choose what it may read, then switch your agents over.
Visual: gcshare
Time: 10 minutes
1. In Drive, share your Document Index with the address your agent gives you, as **Editor**.
2. Share the Pipeline, the Decision Register and each folder you want searched as **Viewer**.
3. In Horology, open **MCP**, paste the new address and press **Save**.
4. Start a new session, connect with the command on that page and sign in with Google.

Link: Open MCP | /app/#mcp

Done: Your agents can search your documents, from this computer or the cloud.

# If you get stuck

## Google says redirect_uri_mismatch
The redirect address in your client must match exactly. Copy it from your agent again and save the client.

## Google says access is blocked
Add your email as a test user under **Audience** in Google Auth Platform.

## I want to go back
Ask your agent to move the document graph back to this computer. Your records are in Neon, so nothing is lost. It can then remove the cloud copy, so it stops costing anything.

# Add the gateway
Label: Optional
Where: In your browser and on your computer
Time: About 30 minutes
Expect: ☁️ | Needs Google Cloud first | It uses the project from **Add Google Cloud**.
Expect: 🔑 | Agents never see your keys | They stay in your own Secret Manager.
Expect: 🛑 | A spending limit | It stops at 50 credits a day for each search service.
Intro: A small service of your own that lets agents search the web and read pages without holding any keys. Private pages with Cloudflare need it too.

## Paste the prompt
Who: both
Short: Your agent checks your project and tells you what it needs.
Visual: gwprompt
Time: 2 minutes
1. Open Claude Code or Codex, paste this and send it.

Prompt: Add the gateway to my Horology. Pull the latest code in ~/Horology, then follow the "Add the gateway" section of docs/runbook/setup/agent_setup.md in it, one step at a time. Stop whenever you need me, and before anything that costs money.

## Allow its sign-in address
Who: both
Short: The same Google sign-in as your document graph, with one more address.
Visual: gwsignin
Time: 15 minutes
1. In **Google Auth Platform**, open **Clients** and choose the client you made for Horology.
2. Add the redirect address your agent gives you and press **Save**.
3. Tell your agent it's added. It builds the service and checks that it refuses anyone who hasn't signed in.

Link: Open Google Auth Platform | https://console.cloud.google.com/auth/clients

## Choose your search services
Who: you
Short: Add one, both or neither. Agents can still use their own web search.
Visual: gwkeys
Time: 5 minutes
1. Create a key at [Tavily](https://app.tavily.com) for web search, or at [Firecrawl](https://www.firecrawl.dev/app/api-keys) for reading pages and product searches.
2. Run the command your agent gives you in your own terminal and paste the key. It stays hidden.

Warn: Don't paste a key into the chat with your agent.

Note: You can skip this if you only want private pages.

## Connect your agents
Who: you
Short: Add it to your workspace and sign in.
Visual: gwconnect
Time: 5 minutes
1. In Horology, open **MCP**. Under **Gateway**, press **Set it up**, paste the address your agent gives you and press **Save**.
2. Run the command it shows, start a new session and sign in with Google.

Link: Open MCP | /app/#mcp

Done: Your agents can use the gateway. For private links to their pages, go on to Add Cloudflare Pages.

# If you get stuck

## Google says redirect_uri_mismatch
The redirect address in your client must match exactly. Copy it from your agent again and save the client.

## A tool says it isn't configured
Every tool is listed, even without a key. Add that service's key, or ignore the tool.

## I want to remove it
Ask your agent to remove the gateway. Your records aren't affected, and agents go back to their own web search.

# Add Cloudflare Pages
Label: Optional
Where: In your browser and on your computer
Time: About 30 minutes
Expect: 🔌 | Needs the gateway first | It publishes the pages. Set it up with **Add the gateway**.
Expect: 💳 | Free, but asks for a card | Cloudflare's free plan asks for payment details and doesn't charge them.
Expect: 🔒 | Only you can open them | Every page asks for your email.
Intro: Give the pages your agents make a private web link, listed on the **Artifacts** screen. Without this, they are saved as files in your Drive.

## Turn on Zero Trust
Who: you
Short: The part of Cloudflare that asks visitors to sign in.
Visual: cfaccount
Time: 5 minutes
1. Sign in to Cloudflare, or create an account with the email you use for Horology.
2. Open **Zero Trust** and choose a team name. Any name works.
3. Choose the **Free** plan and finish.

Link: Open Cloudflare | https://dash.cloudflare.com

## Paste the prompt
Who: both
Short: Your agent creates an empty project for your pages.
Visual: cfprompt
Time: 5 minutes
1. Open Claude Code or Codex, paste this and send it.
2. When Cloudflare opens in your browser, press **Allow**.

Prompt: Set up Cloudflare Pages for my Horology. Pull the latest code in ~/Horology, then follow the "Add Cloudflare Pages" section of docs/runbook/setup/agent_setup.md in it, one step at a time. Stop whenever you need me, and before anything that costs money.

## Lock the pages to you
Who: you
Short: A new project is public until you do this.
Visual: cflock
Time: 10 minutes
1. In **Workers & Pages**, open your project's **Settings** and press **Enable access policy**.
2. Press **Manage**, choose your project and press **Configure**. Delete the * from **Subdomain** and save.
3. Go back to the project's **Settings** and press **Enable access policy** again. You now have two applications.
4. In both, keep one **Allow** policy that includes only your own email.
5. Open the two addresses your agent gives you in a private window. Both must ask you to sign in.

Link: Open Workers & Pages | https://dash.cloudflare.com/?to=/:account/workers-and-pages

Warn: Don't go on until both addresses ask you to sign in.

## Create a token
Who: you
Short: It lets your own service publish, and nothing else.
Visual: cftoken
Time: 5 minutes
1. In **API Tokens**, press **Create Token**, then choose **Custom Token**.
2. Add **Cloudflare Pages** with **Edit**, and **Access: Apps and Policies** with **Read**.
3. Run the command your agent gives you in your own terminal and paste the token. It stays hidden.

Link: Open API Tokens | https://dash.cloudflare.com/?to=/:account/api-tokens

Warn: Don't paste the token into the chat with your agent.

## Let your agent finish
Who: both
Short: It connects your gateway to your Cloudflare project.
Visual: cfbuild
Time: 5 minutes
1. Tell your agent the token is saved.
2. It shows you the two addresses it found. Check that they are your project's, and tell it to go on.

## Try it
Who: you
Short: Publish a test page and open it.
Visual: cftest
Time: 5 minutes
1. Ask your agent to publish a test page.
2. Open its link in a private window. It must ask you to sign in.

Done: New pages get a private link, on the Artifacts screen.

# If you get stuck

## My agent says needs_admin_setup
The service couldn't confirm that your pages are private, so it published nothing. Check that both applications allow only your own email, then ask your agent to compare them with its instructions.

## Cloudflare won't let me sign in to my page
Use the email you allowed. If it isn't your Cloudflare account's email, add **One-time PIN** in Zero Trust under **Integrations**, then **Identity providers**.

## I want to stop
Ask your agent to turn off publishing. Your pages are also in your Drive, so nothing is lost.

# Keep it up to date
Label: When you see Update
Where: On your computer
Time: About 5 minutes
Expect: 🔗 | Nothing moves | Your address, sign-in and Sheets stay the same.
Expect: ⏳ | Longer the first time | Your agent connects to your script once.
Intro: When **Update** appears in the workspace's top bar, your agent can bring everything up to date.

## Paste the prompt
Who: both
Short: Your agent gets the new release and installs what it needs.
Visual: update
Time: 2 minutes
1. In the workspace, press **Update** and copy the prompt, or copy it here.
2. Open Claude Code or Codex, paste it and send it.

Prompt: Update my Horology workspace. If ~/Horology does not exist, clone https://github.com/Welladino/Horology there. Then follow the "Updating" section of docs/runbook/setup/agent_setup.md in it, one step at a time, and stop whenever you need me.

## Connect your script
Who: you
Short: The first time only. It lets your agent send the new code.
Visual: script
Time: 3 minutes
1. When your browser opens, sign in with your workspace's Google account and press **Allow**.
2. Open Apps Script's settings and turn on **Google Apps Script API**.
3. In your Pipeline, choose **Extensions**, then **Apps Script**. Open **Project Settings** and copy the **Script ID** into the chat.

Link: Open Apps Script settings | https://script.google.com/home/usersettings

Note: The Script ID isn't a secret. Your agent remembers it, so later updates skip this step.

## Check your Sheets
Who: you
Short: A release may need a new tab or column.
Visual: sheets
Time: 1 minute
1. Reload the workspace and open **Set up**. Under **Check your Sheets**, press **Check now**.
2. If it lists anything, press **Add missing**. It only adds, and never moves or deletes.

Link: Open Set up | /app/#setup

Done: You're up to date, and Update is gone from the top bar.

# If you get stuck

## Update is still there
Reload the page. If it stays, ask your agent whether the last command finished, and to run the Updating steps again.
