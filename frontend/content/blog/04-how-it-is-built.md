---
title: How Horology is built
description: The parts, how they connect, what one agent run touches, and the design choices behind them.
---

Horology is small on purpose. There's no Horology server and no app to host: it's a set of ordinary tools, each doing one job, joined by narrow connections. This post walks through them from the top. The detailed pages are on [GitHub](https://github.com/Welladino/Horology/blob/main/docs/architecture/overview.md).

<figure class="fig dg">
<div class="stack" role="img" aria-label="Four layers. You and your browser, your Google account, your agents, and your MCP services and database.">
<div class="lyr is-you"><span class="lyr-k">You</span><div class="lyr-b">
<div class="bx"><b>The workspace</b><span>A page from this site, in your browser or on your phone</span></div>
<div class="bx"><b>Your agent's chat</b><span>Claude Code, Codex or ChatGPT</span></div>
</div></div>
<div class="lyr-link"><span>calls your own script directly</span><span>asks the supervisor</span></div>
<div class="lyr is-mine"><span class="lyr-k">Your Google account</span><div class="lyr-b">
<div class="bx"><b>Apps Script</b><span>Your copy, running as you. Answers the workspace page.</span></div>
<div class="bx"><b>Sheets</b><span>Pipeline, Decision Register, Document Index, Agent Register</span></div>
<div class="bx"><b>Drive</b><span>Reference folders, templates and every document agents write</span></div>
</div></div>
<div class="lyr-link"><span>native Drive and Sheets connectors</span></div>
<div class="lyr is-agent"><span class="lyr-k">Agents</span><div class="lyr-b">
<div class="bx"><b>Skills</b><span>Supervisor, planner and specialists, as written instructions</span></div>
<div class="bx"><b>Computer runner</b><span>Optional. Starts a run on your computer when you press Request run.</span></div>
<div class="bx"><b>Hermes</b><span>Optional. Three bounded profiles in Docker.</span></div>
</div></div>
<div class="lyr-link"><span>MCP: a few fixed tools, after Google sign-in</span></div>
<div class="lyr is-mine"><span class="lyr-k">Your services</span><div class="lyr-b">
<div class="bx"><b>Document graph</b><span>Search, documents, run claims and history</span></div>
<div class="bx"><b>Gateway</b><span>Capped web search, page reads, private publishing</span></div>
<div class="bx"><b>Postgres</b><span>The graph, runs, access and budgets</span></div>
</div></div>
</div>
<figcaption>Each layer only talks to the one next to it, through a narrow connection. Green is in your own accounts.</figcaption>
</figure>

## The parts

**Google Sheets is the record.** The Pipeline holds every piece of work, and the registers hold decisions, documents and agents. People can read and fix them without special tools, and every agent can reach them through the connectors Claude and ChatGPT already have. The Pipeline's Locations tab says where each kind of document lives in your Drive, so nothing is hard-coded to one person's folders.

**Apps Script is the back end.** A copy of the script comes with your Pipeline, and you deploy it yourself. It serves the workspace's data, checks that the caller is you, and writes to your Sheets. The workspace page itself is static: this site sends the files, and your browser does the rest. [Apps Script details](https://github.com/Welladino/Horology/blob/main/docs/architecture/subscription-agents/apps-script.md).

**Skills are the agents.** Each skill is a folder of instructions and templates, versioned in the repository and installed into Claude or Codex. The supervisor reads an item, picks the specialists and checks their output. [The workflow](https://github.com/Welladino/Horology/blob/main/docs/architecture/subscription-agents/workflow.md).

**Two MCP services do what a chat can't.** The document graph gives agents a memory and records each run. The gateway gives them a few safe tools without handing over provider keys. Both sit on one Postgres database with a separate, least-privilege role for each service. [MCP services](https://github.com/Welladino/Horology/blob/main/docs/architecture/mcp/mcp-services.md).

## One run, end to end

<figure class="fig dg">
<ol class="seq">
<li><i>1</i><span><b>Claim the item</b>so no other session takes it</span><em class="at-graph">Document graph</em></li>
<li><i>2</i><span><b>Search what's known</b>earlier research and decisions on the topic</span><em class="at-graph">Document graph</em></li>
<li><i>3</i><span><b>Read the references</b>from the folders Locations points to</span><em class="at-drive">Drive</em></li>
<li><i>4</i><span><b>Do the work</b>the specialist fills in a template, using the gateway for the web</span><em class="at-agent">Agent</em></li>
<li><i>5</i><span><b>Save the document</b>in the item's output folder, and index it</span><em class="at-drive">Drive and graph</em></li>
<li><i>6</i><span><b>Propose a decision</b>a checked row in the Decision Register</span><em class="at-sheet">Sheets</em></li>
<li><i>7</i><span><b>Finish the run</b>with how it ended, for the record</span><em class="at-graph">Document graph</em></li>
</ol>
<figcaption>Every run leaves the same trail of a claim, a document, a proposed decision and a finish.</figcaption>
</figure>

The [workspace data flow](https://github.com/Welladino/Horology/blob/main/docs/architecture/data/workspace-data-flow.md) follows an item through each store in more detail.

## Design choices

<figure class="fig dg">
<div class="whys">
<div><b>Sheets, not a database, as the record</b><span>People can read and fix it, and every agent can reach it.</span><em>The trade-off is that it's slower and looser than a database, so the graph checks register writes.</em></div>
<div><b>Skills, not an agent framework</b><span>Plain instructions run on subscriptions you already pay for, in tools you already use.</span><em>The trade-off is that each run depends on the agent following them, so the supervisor checks the output.</em></div>
<div><b>Fixed tools, not raw access</b><span>An agent can search the web or read a page, but never run SQL or use a provider key.</span><em>The trade-off is that a new ability needs a new tool, written and reviewed.</em></div>
<div><b>Your own copy, not a service</b><span>Your records stay in your accounts, and nobody else's agents can reach them.</span><em>The trade-off is that each person sets it up, which is why setup is led by an agent.</em></div>
</div>
</figure>

## Security

Secrets live in a secret store or ignored private files, never in skills or Sheets. Local services listen only on your own computer. Web tools refuse private addresses and cap what they return, and spending limits fail closed. The full list, including the boundaries that remain, is in [security and trust boundaries](https://github.com/Welladino/Horology/blob/main/docs/architecture/security.md).
