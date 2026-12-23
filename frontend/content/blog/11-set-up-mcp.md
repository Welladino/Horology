---
title: Set up MCP
description: Connect your agents to the document graph and the gateway, so every run starts from what you already know.
kind: Set up
---

Agents need two MCP services to work on your Pipeline: the **document graph**, which remembers what has been researched and decided and records each run, and the **gateway**, which gives them a few safe tools such as capped web search. [Why MCP is part of Horology](/blog/why-mcp/) explains what each one does.

## Today: request access

While Horology is in early testing, the services are run for you, and each workspace gets its own space in them.

1. **Share your files.** On the workspace's **Set up** page, the sharing step lists what the document graph needs to read (your Document Index as editor; your Pipeline, Decision Register and domain folders as viewer). **Share for me** shares everything Horology made; share the rest yourself.
2. **Ask for access.** Open the workspace's **MCP** page, check the details it filled in, and select **Email the request**. It opens an email in your own mail app.
3. **Connect your agents.** When access is confirmed, the MCP page shows the two connector addresses and the steps to add them in Claude and Codex.

## Soon: run your own

Each person will run their own copy of both services, with their own database and keys: on your own computer with Docker, or on your own Google Cloud project if you want agents in Claude's or Codex's cloud sessions to reach them. This post will cover it step by step when it's ready.

The current technical runbooks are on GitHub: [document graph](https://github.com/Welladino/Horology/blob/main/docs/runbook/mcp/document_graph_server.md) and [gateway](https://github.com/Welladino/Horology/blob/main/docs/runbook/mcp/gateway_server.md).
