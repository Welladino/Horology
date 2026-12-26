# Implementation Note

## Topic
- pages-in-the-browser

## Context
- The Apps Script held a lot of logic that only read and reshaped Sheet rows. Every fix to it needed a script update.
- Knowledge was moved first as a trial, then the other pages the same day.

## Decision
- One script function, `getRows` in `Rows.js`, sends rows from a fixed list of tabs and columns. It replaces nine page functions.
- The browser works out the Pipeline list and its search, Goals, proposals, Activity, the goal trace, Knowledge, evidence names, the entity map, the folder tree and Pages (`frontend/src/features/`).
- The script keeps every write and the rules a save is checked against, so the Decisions list and opened items and decisions stay there. Moving them would mean two copies of the same rules.
- Set up, Computers, MCP, the Drive check and graph sync controls stay, because they use Drive, script settings or a paired computer.
- The site falls back to an older script's own page functions, so no extra release number is needed.

## Rationale
- Fixes to these pages go live with the site.
- One reader with a fixed list is easier to check than one function per page.

## Impact
- The script went from 3,383 lines to about 2,740. The browser gained about 580.
- Pages still wait for the same Sheet reads, so they aren't expected to load faster. Pipeline search no longer calls the script.
- The Pipeline list now sends each item's long text, so its reply is larger.
- Goals and Activity load even when an unrelated Pipeline column is missing. The old code stopped.
- Activity's "today" follows the browser's time zone, not the script's.
- Checked against the old code on 2,000 generated workspaces with malformed rows, missing tabs and missing columns. Apart from the Goals difference above, results were identical.

## Follow-Ups
- Publish the site before updating a script the published site uses. The release 1 site calls functions this script no longer has.
- Try it on a real workspace.
- Remove the fallback (`old` in `loadPage`) once release 1 scripts are no longer supported.
