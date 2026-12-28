---
title: Set up your own Horology
description: Prompts for after setup. Each one is pasted into Claude Code or Codex.
---

# Run agents on your computer
Short: Optional. Press Request run in the workspace, and this computer starts the agent.
Prompt: Connect this computer to my Horology workspace so I can start runs from it. Follow the "Run agents on this computer" section of docs/runbook/setup/agent_setup.md in ~/Horology, one step at a time, and stop whenever you need me.
Expect: ⏱ | About 10 minutes. | Needs Python 3, which most computers have.
Expect: 🔒 | It only reaches out. | Nothing on the internet can connect in to your computer.

- agent | Sets up Python | Makes a private Python environment in your Horology folder.
- you | Sign in to Google | In the browser it opens, if you haven't before. The runner reaches your workspace with it.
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
Short: When Update appears in the workspace's top bar.
Prompt: Update my Horology workspace. If ~/Horology does not exist, clone https://github.com/Welladino/Horology there. Then follow the "Updating" section of docs/runbook/setup/agent_setup.md in it, one step at a time, and stop whenever you need me.
Expect: ⏱ | About 5 minutes. | A little longer the first time. Your address and sign-in stay the same.

- agent | Gets the new code | Pulls the release and installs what it needs.
- you | Connect your script | The first time only. Sign in to Google, turn on the Apps Script API and give your agent the Script ID.
- agent | Publishes it | Sends the new code to your script, at the same address.
- you | Check your Sheets | In the workspace, open Set up and press Check now. Add missing adds any new tab or column.
- end | Up to date | Update is gone from the top bar. The release notes say what changed.
