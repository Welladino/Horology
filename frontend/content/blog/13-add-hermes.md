---
title: Add Hermes
description: An optional agent runtime that runs on your computer in Docker, with three profiles that each have their own limits.
kind: Set up
---

**Hermes** is an optional way to run Horology's agents on your own computer instead of, or as well as, Claude Code and Codex. It runs in Docker and is split into three profiles, each allowed to do only its own kind of work:

| Profile | Does | Can reach |
| --- | --- | --- |
| **Coordinator** | Talks with you, plans, routes work and pulls results together | Reads your Google workspace; hands work to the others |
| **Operator** | Research, documents and connected services | Approved Google writes, the document graph and the gateway |
| **Explorer** | Runs code and tries unfamiliar repositories | A throwaway sandbox, away from your files |

Keeping the jobs apart means the profile that runs unfamiliar code can't touch your Google files, and the one that writes to them never runs untrusted code.

## Install

You need Git and **Docker Desktop**, running. From your Horology folder:

```
./scripts/ops/hermes/bootstrap.sh
```

The first run creates four private settings files and stops. Fill in the keys each profile needs (the repository's Hermes README says which), then run the same command again. It builds Hermes, sets up the three profiles and starts them. It's safe to run again at any time.

Open [localhost:9119](http://localhost:9119) to see the three profiles.

## Use it from the workspace

[Connect your computer](/blog/connect-your-computer/), and the Computers page shows Hermes as **Ready** when Docker and Hermes are running. Its **Hermes checks** button tests everything at once and suggests a fix for each problem. Items set to Hermes then run on this computer.

Full detail: the [Hermes runbook](https://github.com/Welladino/Horology/blob/main/docs/runbook/docker/hermes_setup.md) on GitHub.
