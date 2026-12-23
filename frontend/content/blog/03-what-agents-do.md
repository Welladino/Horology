---
title: What agents do and don't do
description: The specialists, the rules they follow, and the lines they don't cross without you.
kind: Understand
---

Horology's agents are the AI assistants you already use, given a set of Horology *skills*. A skill is a written set of instructions: what to read first, which template to fill in, where to save and when to stop and ask. You talk to one agent, the supervisor, and it brings in the others.

## The team

| Agent | What it does |
| --- | --- |
| Supervisor | Runs Ready items, one session each, chooses the specialists and checks their work |
| Planner | Turns a vague item into a sharp question or a list of steps |
| Research | Answers a bounded question with sources, options and a recommendation |
| Technical assessment | Decides whether and how to build a software change |
| Security review | Reviews a repository or system without changing anything |
| Go-to-market, marketing, content | Customers and positioning, a marketing plan, then a content calendar and drafts |
| Strategist | Compares your goals with the Pipeline and proposes the work that's missing |
| Digest | A daily report: what finished and what's waiting on you |
| Watchers | Scheduled agents that check something regularly, such as competitors' launches |

## What they do

- **Start from what's known.** Before starting, an agent searches the document graph for earlier research and decisions on the topic, so it builds on them instead of starting over.
- **Read your material.** Each area of work has *reference* folders in your Drive. Agents read them for context.
- **Write real documents.** Results are Google Docs, made from your templates and saved in the item's *output* folder, then listed in the Document Index.
- **Report back.** Each run is recorded: who claimed the item, when, and how it ended.

## What they don't do

- **They don't run by themselves.** Pipeline work starts only when you ask. The exceptions are scheduled agents you set up yourself, such as the daily digest or a watcher, and they only report and propose.
- **They don't decide.** An agent never accepts its own proposal. The strategist's suggestions wait on the Goals page until you approve them.
- **They don't save just anywhere.** Agents write only into folders marked for agent output, and ask you when none fits. Only the workspace-setup skill creates folders, and only after you agree to the folder tree it shows.
- **They don't get open-ended access.** Through Horology's MCP services they get a few fixed tools, such as capped web search, rather than raw database access or your provider keys.

## Where they run

Claude Code, Codex and the optional Hermes runtime can run on your own computer, started from the workspace's **Request run** button once you connect the computer. Claude and Codex can also run in their cloud sessions. Either way the work lands in the same Pipeline, Drive and registers.
