---
title: How a piece of work moves
description: One queue in your own Google Sheets, agents on the subscriptions you already pay for, and you making every decision.
---

Most AI work happens in a chat. You ask, the assistant answers, and when the chat ends the work is scattered, with half a plan in one window, research in another, and no record of what you decided or why.

Horology gives that work a home. Every piece of work is a row in your **Pipeline**, a Google Sheet in your own account. Agents (Claude, Codex or ChatGPT, on plans you already pay for) do the research and planning. You make every decision.

<figure class="fig dg">
<div class="tl" role="img" aria-label="Six stages. You capture and select, agents investigate, you decide, and agents deliver and summarise.">
<div class="tl-r tl-head"><span class="tl-l">You</span><span class="tl-rr">Agents</span></div>
<div class="tl-r is-you"><i>0</i><div><b>Capture</b><span>Add an idea or a question</span></div></div>
<div class="tl-r is-you"><i>1</i><div><b>Select</b><span>Choose the agent, mark it Ready</span></div></div>
<div class="tl-r is-agent"><i>1</i><div><b>Investigate</b><span>Research or plan, then propose a decision</span></div></div>
<div class="tl-r is-you is-key"><i>2</i><div><b>Decide</b><span>Accept, rework, park or reject</span><em>↺ Rework sends it back to Select, with your instructions</em></div></div>
<div class="tl-r is-agent"><i>3</i><div><b>Deliver</b><span>The detailed work</span></div></div>
<div class="tl-r is-agent is-done"><i>✓</i><div><b>Summarise</b><span>A short visual summary, then Completed</span></div></div>
</div>
<figcaption>Every item moves through the same stages. Nothing moves on by itself. Either you act, or an agent runs because you asked.</figcaption>
</figure>

## Capture

Add work from the workspace's **New item** button, by typing a row into the sheet, or by asking an agent. An item needs a title and a question. If it's still vague, set its agent status to **Plan**: the planner rewrites it as one sharp question, or splits it into numbered steps.

## Select and run

Choose which agent should take the item and where it should run, on your computer or in the cloud, and mark it **Ready**. Ready only says what should happen next. Work starts when you ask, for example "run item 42", or press **Request run** in the workspace.

The supervisor claims the item so two sessions never work on it at once, finds what's already been researched and decided, and runs the right specialist. The result is a document in your Drive and a **proposed decision**.

## Decide

Proposed decisions wait in the workspace's **Decisions** inbox. Read the evidence and the recommendation, then **accept** it, send it back to **rework** with instructions, **park** it or **reject** it. Every round is kept, so later you can see what was proposed, what you chose and why.

## Deliver

An accepted proposal becomes the detailed work, such as a go-to-market plan, a marketing plan, content drafts or a technical plan. In the same run the supervisor writes a short visual summary and the item is **Completed**.

Features and fixes take a shorter route. The agent plans, builds, opens a pull request and reports, stopping only when it needs a choice from you. Approving research never approves building something.

## Goals and proposals

A list of work tells you what's being done, not whether it adds up to what you're trying to achieve. So each item can link to a goal, kept wherever you keep goals already: ClickUp, Notion or a Google Doc.

<figure class="fig dg">
<ol class="chain" aria-label="From goals to new work">
<li><b>Your goals</b><span>In the tool you already use</span></li>
<li class="is-agent"><b>Strategist</b><span>Compares them with the Pipeline</span></li>
<li class="is-agent"><b>Proposals</b><span>Gaps, risks and missing links</span></li>
<li class="is-you"><b>You approve</b><span>Or reject, with a reason</span></li>
<li class="is-done"><b>New item</b><span>In the Inbox, linked to its goal</span></li>
</ol>
<figcaption>The strategist suggests what's missing. Nothing changes until you answer.</figcaption>
</figure>

The workspace's **Goals** page shows each goal's items, how far they've got and what's waiting on you. When every item for a goal is finished, the goal shows as done.

You can [try the workspace on sample data](/demo/) before setting anything up.
