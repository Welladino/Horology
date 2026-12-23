---
title: What agents do and don't do
description: You talk to one agent, the supervisor. It brings in the specialists, gives them a memory, and keeps them inside clear lines.
---

Horology's agents are the AI assistants you already use, given a set of Horology *skills*. A skill is a written set of instructions that says what to read first, which template to fill in, where to save, and when to stop and ask you.

<figure class="fig dg">
<div class="team" role="img" aria-label="You ask the supervisor. It runs specialists. They work with your Drive, the document graph and the gateway.">
<div class="tm-row"><div class="tm is-you"><b>You</b><span>"Run item 42"</span></div></div>
<div class="tm-row"><div class="tm is-lead"><b>Supervisor</b><span>Claims the item, picks the specialists, checks their work</span></div></div>
<div class="tm-row tm-many">
<div class="tm"><b>Research</b></div><div class="tm"><b>Technical assessment</b></div><div class="tm"><b>Security review</b></div><div class="tm"><b>Go-to-market</b></div><div class="tm"><b>Marketing</b></div><div class="tm"><b>Content</b></div>
</div>
<div class="tm-row tm-reach">
<div class="tm is-store"><b>Your Drive</b><span>Reads reference folders, writes to output folders</span></div>
<div class="tm is-store"><b>Document graph</b><span>Memory of earlier research, decisions and runs</span></div>
<div class="tm is-store"><b>Gateway</b><span>A few fixed tools, such as capped web search</span></div>
</div>
</div>
<figcaption>One request, one supervisor, the right specialists, and only the access they need.</figcaption>
</figure>

## The team

- The **supervisor** runs an item end to end and checks the result.
- The **planner** turns a vague item into a sharp question or numbered steps.
- **Specialists** do research, technical assessment, security review, go-to-market, marketing and content.
- The **strategist** compares your goals with the Pipeline and proposes what's missing.
- The **digest and watchers** are scheduled agents that report daily, or check something regularly, such as competitors' launches.

## A memory, and safe tools

Horology connects agents to two services through MCP, the standard way AI assistants reach outside tools.

The **document graph** is their memory. Asked about warehouse slotting, an agent finds that you researched carriers last month and rejected one option, and why. It also records each run, so two sessions never take the same item and you can ask later what ran and what it found.

The **gateway** gives them safe tools. Rather than your provider keys, which would let an agent do anything those keys allow, it offers a few fixed operations, such as a capped web search or reading one page, with the keys kept inside.

You run both yourself, on your computer or your own Google Cloud. Your agent asks which when you set up.

## The lines they don't cross

<figure class="fig dg">
<div class="rules">
<div class="rl is-yes"><b>They do</b><ul><li>Start from what's already known</li><li>Read your reference folders</li><li>Write Google Docs from your templates</li><li>Record every run</li></ul></div>
<div class="rl is-no"><b>They don't</b><ul><li>Run Pipeline work unless you ask</li><li>Approve their own proposals</li><li>Save outside folders marked for them</li><li>Get raw database access or your keys</li></ul></div>
</div>
</figure>

Scheduled agents you set up, such as the digest, run on their own, but they only report and propose. Only the workspace-setup skill creates folders, and only after you agree to the folder tree it shows.

## Where they run

Claude Code, Codex and the optional Hermes runtime can run on your computer, started from the workspace's **Request run** button. Claude and Codex can also run in their cloud sessions. Either way, the work lands in the same Pipeline, Drive and registers.
