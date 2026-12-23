---
title: Connect your computer
description: Start Claude Code, Codex or Hermes on your own computer from the workspace's Request run button.
kind: Set up
---

A web page can't start programs on your computer. So Horology uses a small **runner**: a program you start once in Terminal, which checks your workspace for work and starts the right agent. Everything goes out from your computer; it opens no port and nothing can connect in.

This is optional. Without it you start runs yourself by asking your agent to "run the Ready items".

## What you need

- The Horology folder from [setting up your workspace](/blog/set-up-your-workspace/), with its Python environment set up.
- Claude Code or Codex installed and signed in, or [Hermes](/blog/add-hermes/) running.
- Access to the document graph ([Set up MCP](/blog/set-up-mcp/)).

## Connect

1. In the workspace, open **Computers**. Give the computer a name and say where your Horology folder is, for example `~/Horology`.
2. Select **Create connection command** and copy it. The code in it works once, for 10 minutes.
3. Paste it into Terminal on that computer and press Return. If the document graph asks you to sign in, it prints a link; open it.
4. Leave the window open. It says **Runner connected. Waiting for runs…**

Within a minute the computer shows as **Connected** on the Computers page, with a status for each agent: **Ready**, **Not signed in** or **Not found**.

## Tell it where your agents are

The runner looks in the usual places and lists what it finds. Select **Use** beside each one, or **Copy a prompt to find it** and paste the prompt into Claude Code or Codex, which tells you the path. Then select **Save**, and **Turn on** local runs.

Now **Request run** on any Ready item set to run locally starts it on this computer.

## After a restart

Copy **Command to restart the runner** from the computer's card and paste it into Terminal. To stop, close the window; to remove a computer, select **Disconnect** on its card.

Full detail: the [local runner runbook](https://github.com/Welladino/Horology/blob/main/docs/runbook/subscription-agents/local_runner.md) on GitHub.
