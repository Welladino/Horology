---
title: What stays in your Google account
description: Your queue, decisions and documents live in your own Sheets and Drive. Here is what the site, Google and your AI providers each see.
kind: Understand
---

Horology is built so that the records of your work belong to you. There is no Horology server holding your data, and no account to create with us.

<figure class="fig">
<div class="split">
<div class="mine"><b>In your Google account</b><ul><li>Pipeline, Decision Register, Document Index and Agent Register</li><li>Every document agents write</li><li>The script that runs the workspace, as you</li></ul></div>
<div><b>In your browser</b><ul><li>Your script's address</li><li>A sign-in session that lasts 12 hours</li></ul></div>
<div><b>On this site</b><ul><li>The page files only</li><li>No database, no analytics</li></ul></div>
</div>
<figcaption>Your data stays in your account; the site only delivers the page.</figcaption>
</figure>

## Your own copy of everything

When you set up Horology you copy the Pipeline into your Drive, and its script comes with it. You deploy that script yourself, so it runs as you, inside your Google account. The registers, the folders and every document the agents write are ordinary Google Sheets, Docs and folders that you own and can open, share or delete like any other file.

## How the workspace reaches your data

The workspace page comes from this site, but your data doesn't pass through it. When you sign in, your browser goes to your own script, which checks that you are its owner and gives the browser a session. From then on the page in your browser calls your script directly. The site's server never sees the calls or the answers.

Anyone can reach your script's address, but it answers only you: other visitors get a short refusal, and every call without your session is refused.

## What others see

- **Google** stores your Sheets, Drive and script, as it does for any Google file.
- **Your AI providers** (Anthropic, OpenAI) see what agents read and write while they work, under your own subscription's terms.
- **Your MCP services** keep a searchable copy of the documents you mark for the document graph, and a record of each agent run, in a database. During early testing that database is run for you, with a separate space for each workspace; once you run your own services, it's yours.

## Sharing with others

A small group that trusts each other can share one workspace by sharing the Sheets and Drive folders, as with any Google file. Horology isn't built for unrelated people sharing one installation.

The [privacy page](/privacy/) has the same points in short form.
