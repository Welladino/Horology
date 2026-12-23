# Research Brief

## Topic
- agent-tools-comparison

## Question
- What other kinds of tool do people use to run AI agents on their work in December 2026, and how does Horology differ from each? This feeds a public blog post, "Why Horology", so every claim about another product must be checkable.

## Summary
- The market splits into six kinds of tool. Horology overlaps with each in part, but none combines a visible work record the person owns, agents on subscriptions they already pay for, a human decision on every result, and a shared memory of past work.
- The post should compare kinds of tool, name products only as examples, and avoid prices, benchmark figures and version numbers, which change quickly and which the sources disagree on.
- Horology's honest weaknesses belong in the post: it takes setup, it suits one person or a small trusted group, it depends on Google Workspace, and runs start when asked rather than reacting to events.

## Sources
Searched on 24 Dec 2026. Most are secondary comparison articles; vendor pages are noted.
- Agent harnesses in general: [Maarten Grootendorst, a visual guide to agent harnesses](https://newsletter.maartengrootendorst.com/p/a-visual-guide-to-agent-harnesses); [framework vs harness vs platform](https://danielraab.at/blog/ai-agent-harnesses/); [best-of agent harnesses list](https://github.com/ryanalberts/best-of-agent-harnesses); [AGNT comparison](https://agnt.gg/compare/agentic-operating-systems).
- Hosted work agents: [DataCamp, ChatGPT Work vs Claude Cowork](https://www.datacamp.com/blog/chatgpt-work-vs-claude-cowork); [TechRepublic](https://www.techrepublic.com/article/news-chatgpt-work-vs-claude-ai-agent/); [eWeek](https://www.eweek.com/news/claude-cowork-vs-chatgpt-work/).
- Workflow automation: [Zapier, Zapier Agents is now AI by Zapier](https://zapier.com/blog/zapier-agents-is-now-ai-by-zapier/) (vendor); [DataCamp, n8n vs Zapier](https://www.datacamp.com/blog/n8n-vs-zapier); [n8n review with AI agents and MCP](https://beginnersinai.org/?p=20937).
- Agent frameworks: [LangChain, AI agent frameworks](https://www.langchain.com/resources/ai-agent-frameworks) (vendor); [Speakeasy comparison](https://www.speakeasy.com/blog/ai-agent-framework-comparison); [Rework, LangGraph vs CrewAI vs OpenAI Agents SDK](https://resources.rework.com/tools/ai-data-infra/langgraph-vs-crewai-vs-openai-agents-sdk).
- Self-hosted personal agents: [OpenClaw](https://openclaw.ai/index.md) (project page); [Tom's Guide on OpenClaw](https://www.tomsguide.com/ai/openclaw-is-the-viral-ai-assistant-that-lives-on-your-device-what-you-need-to-know); [Hermes Agent docs](https://hermes-agent.nousresearch.com/docs) (project page).

## Findings

| Kind of tool | Examples | Good at | Where Horology differs |
| --- | --- | --- | --- |
| Hosted work agents in the AI apps | Claude Cowork, ChatGPT Work, with Projects, memory and scheduled tasks | Doing a task now, with little setup; per-project memory | The record of work and decisions lives in the person's Sheets, across tools and agents, not inside one app's project. Every result waits for a decision. Horology runs on these same subscriptions rather than replacing them. |
| Workflow automation | n8n, Zapier (AI steps, MCP) | Triggered, repeatable flows between apps | Horology's work is open-ended research and planning, not a fixed flow; the agent chooses the steps and a person decides on the result. |
| Agent frameworks | LangGraph, CrewAI, OpenAI Agents SDK, Claude Agent SDK | Building an agent product in code, with control over state and steps | Horology needs no code to use and no API billing: skills are written instructions run by subscription agents. |
| Self-hosted personal agents | OpenClaw, Hermes Agent | An always-on assistant on your own machine, reached from chat apps, with its own memory | Horology is built around a work queue and decisions rather than a chat assistant; its memory is a shared, searchable record of documents and runs. Hermes can run inside Horology as one of its runtimes. |
| Agent company platforms (meta harness) | Paperclip | Running many agents as an organisation, with goals, budgets, approvals and an audit trail, in its own dashboard | Closest to Horology. Paperclip links tasks to goals and records tickets and run history in its own Postgres and UI, aiming at agents that run much of the work themselves. Horology keeps the record in the person's own Sheets and Drive, keeps a searchable graph of documents and decisions, and makes every result wait for the person's decision by design. |
| Coding meta harnesses | Omnigent (Databricks) | Composing and governing coding agents such as Claude Code, Codex and Pi, with an orchestrator, budgets and permissions | Focused on code. Horology covers research, planning and business work as well, tied to goals. |
| Coding agents | Claude Code, Codex | Changing code in a repository | Horology uses them as runtimes, adding the queue, records and review around them. |

Points from the sources that the post can use without risk:
- Hosted work agents have per-project memory and scheduled tasks (several sources agree).
- Zapier folded Zapier Agents into "AI by Zapier" (Zapier's own blog). n8n has AI agent nodes and MCP support (several sources).
- Frameworks differ in control versus speed of start: LangGraph is explicit graphs and state, CrewAI is roles and crews, the OpenAI SDK is handoffs (several sources).
- OpenClaw runs on your machine, works from chat apps and keeps memory across sessions (project page); reviewers advise running it in a sandbox, away from sensitive accounts.
- Hermes Agent is MIT-licensed, self-hosted, with its own memory, skills and scheduling (project docs).

Claims left out because sources disagree or can't be checked: prices, failure rates, download and star counts, version numbers, and which model each product uses.

### Meta harnesses, added at the author's request (24 Dec 2026)
- Paperclip, from its [README](https://raw.githubusercontent.com/paperclipai/paperclip/HEAD/README.md) (project page), is MIT-licensed, self-hosted Node.js with a React dashboard and its own Postgres. Tasks and projects carry goal ancestry, and costs can be tracked per goal. It supports Claude Code, Codex, OpenClaw, Hermes and others, with API keys or local subscription sign-in. It has review and approval stages, budgets with hard stops, and an audit record of actions. Its roadmap marks memory and knowledge as in progress. It describes itself as for building autonomous AI organisations. Reviews such as [MindStudio's](https://www.mindstudio.ai/blog/what-is-paperclip-zero-human-ai-company-framework) call its "zero-human company" framing aspirational.
- Omnigent, from [Databricks' announcement](https://www.databricks.com/blog/introducing-omnigent-meta-harness-combine-control-and-share-your-agents) (vendor), is an Apache 2.0 meta harness that wraps coding agents such as Claude Code, Codex and Pi, with an orchestrator that delegates to them and policies for budgets and permissions.

## Recommendation
- Write "Why Horology" as: why it was built (the problem with scattered chat work), the five kinds of tool with a fair line on what each is good at, a comparison diagram, where Horology is the weaker choice, and how it uses several of these tools rather than competing with them.
- Name products only as examples of a kind, link nothing that would read as an endorsement, and date the post's comparison ("as of December 2026").
- The author should check the "why I built it" section: it states the author's own reasons, in their own words.

## Open Questions
- Whether to name products at all, or describe kinds only. The draft names a few as examples.
- How often to revisit the comparison. Suggest checking it at each Horology release.
