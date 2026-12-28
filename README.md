# Horology

**A work queue for AI agents, with a set process and a memory of what you've decided.**

You write down a question or a piece of work. Claude or Codex researches it, saves the result in your Google Drive and proposes what to do next. You accept it, ask for changes, park it or reject it, and the next piece of work can start from what you already know.

[Open the site](https://horology.horology-1e6.workers.dev/) · [Try the demo](https://horology.horology-1e6.workers.dev/demo/) with sample data · [Set up your own](https://horology.horology-1e6.workers.dev/setup/)

## Why this exists

Horology is an experiment in using AI better at work. It tests two things:

1. **How well agents handle real work** such as research, planning and code changes when they have a clear process to follow, records to keep and a person who makes the decisions.
2. **How far everyday tools can go as the backend.** Google Sheets and Apps Script do the job a server and its database would normally do.

It uses the Claude and Codex subscriptions you may already have. It is not a hosted service. Everyone runs their own copy, in their own accounts.

## How it fits together

```mermaid
flowchart LR
  person["<b>You</b><br/>Add work and make decisions"]
  site["<b>Website</b><br/>Vue, on Cloudflare"]
  script["<b>Apps Script</b><br/>In your Google account"]
  sheets["<b>Google Sheets</b><br/>Pipeline, decisions and documents"]
  agents["<b>Your agents</b><br/>Claude, ChatGPT, Codex or Hermes, with Horology's skills"]
  drive["<b>Google Drive</b><br/>Your material and finished work"]
  graphmcp["<b>Document graph</b><br/>MCP service for runs and past research"]
  neon[("<b>Neon Postgres</b>")]
  gateway["<b>Gateway, optional</b><br/>MCP service for web search and private pages"]

  person --> site --> script --> sheets
  person --> agents
  agents --> sheets
  agents --> drive
  agents --> graphmcp --> neon
  agents -.-> gateway
```

A piece of work moves like this:

1. **Add it** to the Pipeline, and choose which agent should take it.
2. **Start it** by asking the supervisor to run what's ready. It claims the item, picks the right specialists and checks their work.
3. **Read the result** in your Drive, with the evidence and a proposed decision.
4. **Decide.** Accepting it lets the agent write the full piece. Asking for changes sends it back with your instructions.
5. **Keep it.** Documents you choose go into the document graph, so later work can find them.

Agents never accept their own proposals. You can also link work to your goals, and set up watchers that check something on a schedule and report what's new. [How Horology works](docs/runbook/setup/how-horology-works.md) explains it all with diagrams.

## What has been learnt so far

- **Sheets make a good first backend.** They were quick to build on, and you can open one and see or fix anything. The limits come later, with more code, more columns and more agents writing at the same time.
- **Agents need a real database for some things.** Two runs working at once took the same record numbers, and one overwrote the other's rows. Claiming work and handing out numbers now happen in Neon.
- **Apps Script makes setup harder.** It can't be installed with one command like the rest. Each person copies a Sheet, publishes its script, gets past Google's warnings and updates their own copy later.
- **The website outgrew Apps Script.** It used to be served from there. As the project grew, it moved to a Cloudflare Worker, and the script now only looks after your Sheets and Drive.
- **A team can't share one Pipeline yet.** One person can [host the services for a team](docs/runbook/gcp/host_a_team.md), but everyone has their own Pipeline, so teammates don't see each other's work or research.

**Where it might go next.** Horology already uses Neon and Google Cloud, so a later version may move the records from Sheets to Neon, with a proper server in place of Apps Script. That would mean fewer parts to set up, and it would make a shared team workspace possible. Nothing is planned in detail yet.

## Set it up

You need a Google account, a free [Neon](https://neon.tech) account, Docker, and Claude Code or Codex.

| Step | Where | Time |
| --- | --- | --- |
| [Get your workspace](https://horology.horology-1e6.workers.dev/setup/get-your-workspace/) | In your browser | About 10 minutes |
| [Connect your agent](https://horology.horology-1e6.workers.dev/setup/connect-your-agent/) | On your computer | About 30 minutes |

The [setup guide](https://horology.horology-1e6.workers.dev/setup/) shows every step with drawings, and gives your agent prompts for the technical parts. The [setup runbook](docs/runbook/setup/setup.md) has the same steps in more detail.

Add these later, if you want them:

- [Your own Google Cloud](docs/runbook/gcp/own_cloud.md), so agents can search your Drive documents and run in the cloud
- [Your own gateway](docs/runbook/gcp/own_gateway.md), for web search with a spending limit
- [Cloudflare Pages](docs/runbook/gcp/cloudflare_pages.md), for private links to pages agents make
- [Hosting for a team](docs/runbook/gcp/host_a_team.md), so teammates don't need their own database or cloud
- [The computer runner](docs/runbook/subscription-agents/local_runner.md), to start agents from the website
- [Hermes](docs/runbook/docker/hermes_setup.md), a local agent that runs in Docker

## Who it's for

Horology suits one person, or a small team that trusts each other, who are comfortable following technical steps. It is not built for unrelated customers sharing one installation. [Security and trust boundaries](docs/architecture/security.md) says what is protected and what isn't.

Agents never get a database login or your service keys. They use a fixed set of tools, and secrets stay in Secret Manager or private files on your computer. Access to your Sheets and Drive comes from Claude's or Codex's own Google connection, which you control.

## Find your way around

| Path | What's in it |
| --- | --- |
| `frontend/` | The website, setup guide, demo and workspace ([runbook](docs/runbook/setup/landing_page.md)) |
| `google_appscript/` | The workspace script, and an optional ClickUp sync |
| `plugins/` | The skills agents follow |
| `mcp-servers/` | The document graph and the gateway |
| `document-graph-core/` | Search, topics, entities and run records |
| `jobs/document-graph-sync/` | Copies chosen documents and Sheet records into Neon |
| `shared-runtime/` | Sign-in, database, logging and error code the services share |
| `alembic/` | Database migrations |
| `docs/` | [Architecture](docs/architecture/overview.md), [runbooks](docs/runbook/) and [planning notes](docs/planning/planning_documents.md) |

Changing the code? Start with the [repository rules](CLAUDE.md) and [tests and audits](docs/runbook/testing/running_tests_and_audits.md). What changed in each release is in [RELEASES.md](docs/RELEASES.md).
