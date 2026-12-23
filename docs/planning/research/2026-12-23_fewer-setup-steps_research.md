# Research Brief

## Topic
- fewer-setup-steps

## Question
- Setting up your own Horology takes nine required steps. Which of them can be removed or done automatically, and what would that cost?

## Summary
- About five required steps are realistic:
  1. get the code;
  2. run `npm run setup`;
  3. open your workspace and sign in;
  4. connect your agents;
  5. add your folders.
- The biggest change is to stop copying a Starter Pack. `npm run setup` would create a new Pipeline with its script (`clasp create --type sheets`), and the workspace would build the tabs and registers itself.
  - This removes the copy step and the Script ID hunt.
  - It also removes the job of keeping a Starter Pack up to date, which [step 8](2026-12-23_self-hosted-horology_research.md) of the main plan still lists.
- Two script-editor clicks (`checkBridgeAccount` and `installTriggers`) can probably go. Google should ask for permission on the owner's first visit to the script's address, and the workspace can install the triggers itself.
- **Share with Horology** disappears as a separate step once each user runs their own MCP (step 7 of the main plan). **Request MCP access** becomes **Run your own MCP**, which is no shorter.
- Every "probably" below needs a hands-on test on a test Google account before it is built or documented.

## Sources
- `clasp` 3.4.1 help, 23 Dec 2026:
  - `create-script --type <type>` "Creates a new Apps Script project attached to a new Document, Spreadsheet, …";
  - `--parentId` attaches a new script to an existing file;
  - there is no command that finds the script bound to an existing Sheet.
- Repository, 23 Dec 2026:
  - `google_appscript/pipeline-decisions/src/Config.js`: the script learns its Pipeline ID only when it first runs from the Sheet (the menu or a trigger). That is why setup asks you to open the workspace from the Sheets menu once.
  - `src/Bridge.js`: `doGet` refuses anyone who isn't the owner. `checkBridgeAccount` exists only to make Google ask for the `userinfo.email` permission, and to log the result.
  - `src/Triggers.js`: `installTriggers` makes a 10-minute timer and an edit trigger on the Decision Register. It needs the Decision Register to exist.
  - `src/SheetCheck.js`: `sheetSchema_()` already lists every tab and column of the Pipeline and the registers. **Add missing** already creates a missing tab with its header row.
  - `src/Setup.js`:
    - `copySetupFiles` copies the registers and templates from the Starter Pack links on the Registers and Templates tabs;
    - `updateSetupDropdowns` writes the dropdowns;
    - `addSetupFolder` makes folders and their Locations rows;
    - `shareSetupFiles` shares the files with the sync account.
  - `appsscript.json`: the script already has the `spreadsheets`, `drive.file`, `drive.readonly` and `script.scriptapp` permissions. It has no Google Docs permission.
  - [Setup runbook](../../runbook/setup/setup.md): the starter Pipeline also has a Domains tab that fills itself, a Read Me tab, example Locations rows and dropdowns.

## Findings

### Step by step

| Today | Can it go? | How | To test |
|---|---|---|---|
| 1 Get the code | No | It serves the script, the runner, the skills and MCP | — |
| 2 Copy the Pipeline | Yes | `npm run setup` runs `clasp create --type sheets --title "Horology Pipeline"`, which makes a new Sheet and its script in one go. Setup then knows both IDs. | That clasp 3.4.1 creates a Sheet-bound script and reports the Sheet's ID |
| 3 Deploy your script | Stays, and grows | Setup also writes the Pipeline ID into a small generated file it pushes (Git ignores it), so the script never has to learn it from the menu | Nothing new |
| 4 Open your workspace (two editor clicks, then the Sheets menu) | Mostly | The owner's first visit to the `/exec` address should show Google's permission screen for every permission in `appsscript.json`, `userinfo.email` included, so `checkBridgeAccount` isn't needed. The workspace installs the triggers itself once the registers exist. With the Pipeline ID already known, the Sheets menu visit isn't needed either. What's left: open the address setup prints, allow access, sign in. | That the first visit asks for permission; that triggers can be made from a site call |
| 5 Copy your registers | Yes | On first open, the workspace creates the Pipeline's tabs and the three registers from `sheetSchema_()` (**Add missing** already does half of this), adds the dropdowns, the Domains formula and the example rows. Templates are Google Docs: copy them from a public templates folder (the `drive.readonly` and `drive.file` permissions cover that), or create them, which needs a new Google Docs permission. | That the built Pipeline works like a Starter Pack copy: dropdowns, Domains, the graph sync and the agents |
| 6 Add your folders | Stays, shorter | The workspace makes one area of work with an output and a reference folder, so agents can run straight away; adding more is optional | Nothing new |
| 7 Install skills | No | Only you can add skills to Claude or Codex | — |
| 8 Share with Horology | Yes, once MCP is yours | With your own MCP running locally, the sync reads your Sheets as you, so no sharing. On your own Google Cloud it reads them as your service account. **Share for me** would run as part of connecting MCP, not as its own step. | Part of step 7 of the main plan |
| 9 Request MCP access | Changes | Becomes **Run your own MCP** (Docker on your computer, or your Google Cloud). This is more work than sending a request. | Part of step 7 of the main plan |

### What the new setup would look like
1. **Get the code:** `git clone`, then `npm install`.
2. **Run setup:** `npx clasp login`, then `npm run setup`. It creates your Pipeline and script, sends the code and prints your workspace's address.
3. **Open your workspace:** open that address, allow access, sign in. The workspace builds your Pipeline's tabs and registers and installs its triggers.
4. **Connect your agents:** run your own MCP, then add the skills and connectors to Claude or Codex.
5. **Add your folders:** optional at first, since one area of work is ready.

The computer runner and Hermes stay optional.

### Costs and risks
- **Building the Pipeline in code** replaces "copy the Starter Pack". The Sheet's layout then lives in the repository, where tests can check it. Today it lives in a Sheet that has to be kept in step by hand. Column widths, colours and frozen rows would need writing too, though Sheet colours are already planned for last.
- **Templates** need either a public templates folder (which stays to maintain, but is small) or a new Google Docs permission, which shows as one more line on Google's permission screen.
- **Google's "unverified app" screen** still appears on first visit, as it does today in the editor.
- **Existing users** keep their copied Pipelines. This changes only new setups.
- **Step 8 of the main plan** becomes smaller: no Starter Pack to update, only the live identifiers to remove.

## Recommendation
- Test the three unknowns on a test Google account before building anything:
  1. `clasp create --type sheets` with clasp 3.4.1;
  2. the permission screen on the owner's first visit to `/exec`, without running anything in the editor;
  3. installing the triggers from a site call.
- If all three pass, build it in this order:
  1. setup creates the Pipeline and records its ID;
  2. the workspace builds the tabs and registers on first open;
  3. the workspace installs its triggers;
  4. the default area of work.
- Then redesign the setup page and the workspace's Set up page around the five steps.
- Fold **Share with Horology** and **Request MCP access** into **Connect your agents** as part of step 7 of the main plan.

## Open Questions
- Should templates come from a public folder, or be created by the script with a Google Docs permission?
- Should the built Pipeline keep the example Locations rows, or start with one real area of work only?
- Which Google account to test with: a spare personal account keeps the test away from the founder's workspace.
