---
title: Why MCP is part of Horology
description: The document graph gives agents a memory and the gateway gives them safe tools. Without them, every run starts from scratch.
---

MCP, the Model Context Protocol, is how an AI assistant connects to outside tools. Claude, Codex and ChatGPT can all use MCP services you add to them. Horology needs two of its own.

## The document graph: memory

Without memory, an agent asked about warehouse slotting has no idea you researched carriers last month, or that you rejected one option and why. The **document graph** fixes that.

- It holds a searchable copy of the documents you choose: research, plans and decisions, found by meaning rather than exact words.
- Agents search it before starting, so they build on what's known and link related work.
- It records each run: which agent claimed an item, when, and how it ended. This stops two sessions working on the same item, and lets you ask later what ran and what it found.
- It hands out new document IDs and checks register writes, so records stay consistent.

## The gateway: safe tools

Agents often need the web: a search, a page read, a published summary. Handing them your provider keys would let them do anything those keys allow. The **gateway** offers a few fixed tools instead, such as capped web search or reading one page, with the keys kept inside the service and a limit on each.

## Why every user will run their own

Each person is moving to their own MCP services, with their own database and keys, just as each person runs their own script. Your documents and run records will then stay in a database you control, and nobody else's agents can reach them. During early testing the services are run for you, with a separate space for each workspace.

You can run them on your own computer with Docker, which suits agents that also run on that computer. To use agents in Claude's or Codex's cloud sessions, the services need an address those sessions can reach, such as your own Google Cloud project.

## Adding your own services

The same pattern works for other tools: a small service with fixed operations, its keys kept inside, and access granted per person. A database service such as Supabase can be added this way as an optional custom MCP.

[Set up your own Horology](/setup/#finish-in-your-workspace) covers connecting them.
