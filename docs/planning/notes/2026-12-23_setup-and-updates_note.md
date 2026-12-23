# Implementation Note

## Topic
- setup-and-updates

## Context
- Step 4 of the [self-hosted Horology brief](../research/2026-12-23_self-hosted-horology_research.md): each user deploys their own copy of the Pipeline's script from a clone of this repository, and later releases reach them without hand steps in the Apps Script editor.

## Decision
- **One release number.** `release.json` at the repository root holds it (Release 1). The script reports it as `HOROLOGY_RELEASE` in `app.ping`; the site gets it at build time. The site accepts the same release or the one before it: one behind shows a banner with the update steps, older shows only the update screen. A test fails if `Bridge.js`, `RELEASES.md` and `release.json` disagree. Notes for each release are in `RELEASES.md`.
- **`npm run setup`** (`google_appscript/pipeline-decisions/scripts/deploy.mjs`): checks clasp is signed in, asks for the Script ID, writes `.clasp.json`, runs the tests, pushes with `--force` (a fresh copy carries the Starter Pack's manifest), then creates the web app deployment, or updates the one the script already has, so a rerun never makes a second address. The deployment ID goes in `.horology.json`, ignored by Git like `.clasp.json`. It prints the `/exec` address, the site link and the two editor steps (`checkBridgeAccount`, `installTriggers`). It refuses to switch a folder to another script without `--force`.
- **`npm run update`**: tests, pushes without `--force`, and runs `clasp update-deployment` on the saved deployment (or the script's only versioned one), described as "Horology release N". A skipped push, caused by a changed live manifest, stops with an explanation and the `--force` option rather than deploying old code.
- **Sheet check** (`SheetCheck.js`, Set up page → **Check Sheets**): the tabs and columns this release reads in the Pipeline and in each register that is the user's own copy, built from the column lists the code already uses. **Add missing** creates missing tabs with their header row and appends missing columns after the last one, widening the sheet if needed. It never renames, moves or deletes. Starter files and files the user can't open are listed as not checked.

## Rationale
- clasp is already the tool for code. Wrapping it in two commands removes the editor's deploy dialog, which is where a new deployment (and a new address) gets made by mistake.
- Checking columns rather than migrating data keeps updates safe: the script reads by header name, so adding a column at the end is all an older workbook needs.

## Impact
- Checks: `npm test` in `pipeline-decisions` passes, including `test-deploy.mjs` (7 tests with a fake clasp, nothing reaches Apps Script) and `test-sheet-check.cjs`. The Sheet check's schema was compared with the header rows of the founder's workspace, read through the Sheets connector; the test holds those header rows and expects nothing missing. `npm run ci` in `frontend/` passes; `/app/` is 88.7 kB.
- First live run: `npm run update` on the founder's script moved its existing deployment to Apps Script version 69, "Horology release 1", at the same address, and saved its ID. The script's `app.ping` returns release 1. The founder checked the site: no update banner, and **Check Sheets** reports nothing missing across 4 workbooks.
- The test found one bug before it shipped: clasp's "Not logged in" output also contains "logged in", so the sign-in check now looks for "You are logged in".
- Bringing the Starter Pack's Pipeline up to date with `npm run setup` moved to step 8, with removing the live identifiers.
- Runbooks: [setup, step 1 and Updating](../../runbook/setup/setup.md), [clasp](../../runbook/subscription-agents/clasp.md), [site bridge](../../runbook/subscription-agents/site_bridge.md).
