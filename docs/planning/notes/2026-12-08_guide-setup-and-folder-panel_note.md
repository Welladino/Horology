# Implementation Note

## Topic
- guide-setup-and-folder-panel

## Context
- Horology is meant to be set up by non-technical people from a copy of the Pipeline, which is why it uses Google Sheets rather than a database. The Set up and Guide pages were the first things such a person sees, and both were cramped.
- The Guide sat in the main menu beside working pages, and was one long scrolling page.
- Set up asked people to tick that they had shared their sheets, with nothing confirming it. It had no step for installing the Horology skills, the part that makes the agents work.
- Folders were created from a tree on the Set up page, although the workspace has its own Folders page.

## Decision
- **Onboarding order (founder, 08/12/2026):** people copy only the Pipeline, which carries the script, deploy it as a web app and open the workspace. Set up copies and links the other registers and templates. A later GitHub Pages site will hold the copy link, a demo and the deploy guide, with screenshots of Google's "unverified app" screen; it is the last piece of this work. The web app deployment stays (a dialog was considered and dropped: it would lose links like `#item/41`, and the local runner needs the web app URL).
- **Set up:** opens on an overview for a new workspace, then two phases. *Your workspace:* copy your registers, add your folders. *Connect your agents:* install the Horology skills, share with Horology, request MCP access, connect a computer (optional, not counted). Each step states why, roughly how long and how the page knows it's done, with a numbered side panel and a Next button.
- **Sharing is checked, not ticked.** The script reads each needed file's permissions for the sync account. **Share for me** adds or upgrades them with no email, for files the script made or copied; the Pipeline and folders linked from Drive are reported for sharing by hand, with steps.
- **Skills step:** instructions for Claude (upload the skill zips in Customize → Skills, add the two connectors) and Codex (the four plugins). The owner marks it done, because the workspace can't see inside either app. The download link is a setting (`SETUP_SKILLS_URL`), empty until one is published.
- **Folders page creates folders.** **New folder** and **Add folder inside** turn the Selected folder card into an add-folders table, so a domain, its entities and their folders can be added in one go. Each row picks where it goes (a listed folder or a row above), a type with a line explaining it, an optional purpose and an optional Drive link (empty creates the folder, a link uses an existing one). Entity is typed on a folder straight inside a domain, which makes it that entity's folder (Type Node); "Business" is no longer offered as a Type, because it was a Kind, not a Type. Folders inside carry the entity read-only. Domain, Kind and the resulting Locations row show as a line per row. Rows save one call at a time, parents first, each with its own status; a row whose parent failed is skipped. A batch is capped at 25 rows: each row is a few seconds of Drive and Sheets work, and the cap stops a pasted list from starting hundreds of calls. There is no cap on the total, because Locations is meant to grow. Set up's folder step now shows the checks (domain, example rows, links, dropdowns) and links to Folders. A Locations row without a link can be fixed from the Folders page.
- **Guide:** moved out of the menu to a **Guide** button beside **Set up** in the top bar. It has a fixed left panel like Set up's, with icons, titles and a line each, and one page per topic: how Horology works (the loop, two routes, the pieces), your day to day, one page per workspace page, the agents and watchers.

## Rationale
- A check the script can make is more reliable than a tick, and "Share for me" removes the most error-prone manual step for most files.
- Creating folders where people browse them avoids two folder screens. The type dropdown with explanations replaces jargon (Kind, Entity) that non-technical people don't need.
- Splitting the Guide into pages keeps each explanation short enough to read.

## Impact
- New Apps Script functions: `shareSetupFiles`, `setSetupSkills`, `getFolderBuilder`, `addSetupFolderLink`. `setSetupShared` was removed; `setup.shared` is now written by the check, so the MCP request still knows. `addSetupFolder` and `setSetupFolderLink` return the folder builder instead of the Set up status.
- Unverified in a live workspace: whether `drive.file` lets the bound script share its own Pipeline. The code treats a refusal as "share by hand", so either result works.
- `SetupFolders.vue` was removed. Docs updated: [Apps Script](../../architecture/subscription-agents/apps-script.md), [Set up Horology](../../runbook/setup/setup.md).

## Follow-Ups
- Publish the Claude skill zips somewhere public and set `SETUP_SKILLS_URL`.
- Rewrite the starter pack's "Start here" doc: deploy steps with screenshots, the unverified-app screen, and a public contact line instead of "reply to the email".
- GitHub Pages: Pipeline copy link, demo and deploy guide.
