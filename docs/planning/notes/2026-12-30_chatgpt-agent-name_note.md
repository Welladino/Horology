# ChatGPT agent name

**Date:** 2026-12-30

## Decision

The Pipeline Agent type **ChatGPT Work** is renamed **ChatGPT** in the site, workspace script, workflow definition, skills, adapters and current docs. The old name is not kept as an alias.

## What stays

- `chatgptWorkCloud` in the Codex adapter is the Codex tool's own target name.
- Behaviour is the same: Cloud only, started from the Codex desktop app and claimed as Codex.
- Earlier planning notes and past run history keep the name used at the time.

## Moving a workspace over

Site, script and sheet must change together, because the item form takes its choices from the Pipeline's own drop-down. Publish the site, update the script, then change the drop-down and existing rows on Master and Proposals. Watchers rows that name the platform change too. Upload the rebuilt skills, and redeploy the document graph, which packages its own copy of `workflow.yaml`. Don't edit or select ChatGPT items until the sheet is changed.
