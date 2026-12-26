---
title: Set up your own Horology
description: Your agent does the setup. Paste one prompt into Claude Code or Codex, and it runs each step, checks it worked, and stops when only you can act.
---

# Set up Horology
Short: Your agent sets up your Pipeline, your script, your MCP and its own skills.
Lede: Copy this into Claude Code or Codex. It sets everything up and stops each time it needs you.
Prompt: Set up Horology for me. Clone https://github.com/Welladino/Horology into my home folder, then follow docs/runbook/setup/agent_setup.md in it, one step at a time. Stop and tell me whenever I need to sign in, approve something or make a choice.
Expect: ⏱ | About 30 minutes. | Most of it is your agent working, so keep its window open.
Expect: 💻 | On a computer | with Claude Code or Codex. Your subscription covers it.
Expect: 👤 | A Google account and a free Neon account. | Use a browser signed in to only the account you want Horology in.
Expect: 🛡 | Nothing is approved for you. | Your agent never types passwords or clicks Google's permission screens.

- agent | Gets the code | Clones Horology and checks your computer has Git, Node.js, Python and Docker.
- you | Copy the Pipeline | Make your own copy of the starter Sheet and give your agent its Script ID.
- you | Create a free Neon database | It keeps your records. Paste its connection string into the file your agent opens, not into the chat.
- agent | Runs one command | ./horology setup starts your document graph on this computer and installs the skills. Your agent asks before connecting itself.
- you | Sign in to Google | In the browser it opens. Then turn on one switch, the Apps Script API.
- agent | Deploys your script | Sends the code to your Pipeline's script, publishes it and checks it answers.
- you | Allow access and open the workspace | Approve Google's permission screens, then open Horology from your Pipeline Sheet's Extensions menu.
- both | Finish in the workspace | Copy your registers, add a Drive folder for each thing you work on, and save your document graph's address. Your agent tells you which button to press.
- end | A first result | A test item runs and waits in Decisions for you. Searching your Drive documents needs your own Google Cloud, which you can add later.

# Run agents on your computer
Short: Optional. Press Request run in the workspace, and this computer starts the agent.
Prompt: Connect this computer to my Horology workspace so I can start runs from it. Follow the "Run agents on this computer" section of docs/runbook/setup/agent_setup.md in ~/Horology, one step at a time, and stop whenever you need me.
Expect: ⏱ | About 10 minutes. | Needs Python 3, which most computers have.
Expect: 🔒 | It only reaches out. | Nothing on the internet can connect in to your computer.

- agent | Sets up Python | Makes a private Python environment in your Horology folder.
- you | Create a connection command | On the workspace's Computers page, name this computer and press Create connection command.
- you | Start the runner | Paste the command into a new Terminal window and leave it open. Your agent checks it connected.
- you | Choose its agents | Press Use beside each agent it found, then turn on local runs.
- end | Runs start here | Request run on a Ready item starts it on this computer.

# Add Hermes
Short: Optional. Horology's agents in Docker on your computer, each limited to its own kind of work.
Prompt: Add Hermes to my Horology setup. Follow the "Add Hermes" section of docs/runbook/setup/agent_setup.md in ~/Horology, one step at a time, and stop whenever you need me.
Expect: ⏱ | About 30 minutes. | Needs Docker Desktop, and the computer connected first.
Expect: 🔑 | Your own keys. | You add them yourself. Your agent tells you which, but never types them.

- agent | Checks Docker | Makes sure Docker Desktop is running and the computer is connected.
- agent | Prepares the profiles | Creates the private settings files for Coordinator, Operator and Explorer.
- you | Add your keys | Fill in the keys each profile needs, in the files it opens for you.
- agent | Starts Hermes | Builds and starts the three profiles, then runs the Hermes checks.
- end | Hermes is ready | The Computers page shows Hermes as Ready.

# Keep it up to date
Short: When the workspace shows a new release.
Prompt: Update Horology. Follow the "Updating" section of docs/runbook/setup/agent_setup.md in ~/Horology, and stop whenever you need me.
Expect: ⏱ | About 5 minutes. | Same address and sign-in as before.

- agent | Gets the new code | Pulls the release and installs what it needs.
- agent | Publishes it | Sends the new code to your script, at the same address.
- you | Check your Sheets | In the workspace, open Set up and press Check now. Add missing adds any new tab or column.
- end | Up to date | The release banner is gone. The release notes say what changed.
