# Implementation Note

## Topic
- starter-pack

## Context
- Setup step 1 said no starter pack was published. The `06_Starter_Pack` Drive folder had an empty registers folder and October template copies that no longer matched the live templates.

## Decision
- Rebuilt by copying the live registers and templates, then clearing every row of private data (founder, 08/12/2026: copy live, then clean).
- Registers start empty, with three example domains in the Pipeline's Locations tab and Location links left blank: `Software (Example)` with `My app (Example)`, `E-commerce (Example)` with `My shop (Example)`, and `Newsletter (Example)` with no entity (founder, 08/12/2026: one per kind of business, marked Example).
- Domain and Entity dropdowns in the three tables offer only the example values. The Document Index Workspace dropdown offers `example`.
- Kept: the Document Index's Entity types tab and the Agent Register's MCP tool catalogue, with the Supabase project ID removed.
- Removed: the Pipeline's `_ClickUp Sync` tab. The October template copies were trashed (recoverable from Drive trash).
- The Pipeline copy was made in the browser so its bound Apps Script project came with it.

## Impact
- `docs/runbook/setup/setup.md` step 1 describes the pack, and step 3 tells users to update the dropdowns, which no script keeps in step with Locations.
- The pack is not public. The operator shares the folder link with each new user.

## Follow-Ups
- Done the same day: the Set up page below.

## Setup page (08/12/2026)
- The user copies only the Pipeline, from the **Start here** document in the starter pack. Copy links for the other files live nowhere public: the starter Pipeline's Registers and Templates tabs already point at them.
- A **Set up** page, opened from a button at the right of the top bar, checks six steps and fixes what it can: **Copy to my Drive** copies every starter file the tabs point at into a new My Drive folder and relinks the rows, and **Update dropdowns** sets Domain and Entity from Locations. Chosen over putting copy links on the MCP page, which is about service access.
- The "Share your sheets with Horology" step moved from MCP to Set up. The MCP request reads its tick.
- `Config.js` no longer requires editing in a copy: the script records its Pipeline ID from the sheet as a Script Property, and the menu uses the deployment's own URL. The original project's IDs stay as a fallback for that project only.
- New scope `drive.file` and the advanced Sheets service. Copying with `drive.readonly` plus `drive.file`, and table updates through the advanced Sheets service, are not yet checked in a live project.
- Replaces the **Set up Horology** menu item follow-up.

## Folder builder, layout and Guide (08/12/2026)
- The example domains are named Software (Example), E-commerce (Example) and Newsletter (Example), so they are easy to spot and remove.
- The folders step no longer lists registers. It is a folder tree where the user adds domains, businesses and subfolders, gets each folder's link and removes the example rows. Nothing on the page deletes a folder.
- Drive access stays `drive.file`, chosen over full `drive`: the page can create folders only inside folders it made, starting from the folder **Copy to my Drive** made. Folders made elsewhere are linked by pasting their address.
- Layout A from the mockups (`docs/planning/research/mockups/2026-12-08_setup-page-options.html`): steps on the left, the selected step on the right, to remove the empty space of the stacked list.
- The top-bar button shows a ring and "2/5" while steps are left, and a tick with "Set up" when all are done.
- A separate **Guide** page, in the menu and linked from Set up. Its sheet pictures are built from example data instead of screenshots, so they hold no private data and stay current.
- Still unchecked in a live project: creating folders and listing children with `drive.file`, and appending Locations rows into the Sheets table.

