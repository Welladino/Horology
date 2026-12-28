# Implementation Note

## Topic
- two-part-setup

## Context
- Setting up a new person took a private starter link, clasp, the Apps Script API switch, a Script ID, two functions run by hand in the editor and a connection string pasted into a file, before they saw anything work.
- The guides disagreed on the time it takes, mentioned an operator who no longer exists, and used Singapore's time zone for everyone.
- IronPulse gets people started with a copied Sheet that already holds its script, and a page that draws each Google screen.

## Decision
- **Part 1 is in the browser, part 2 on the computer.** A person can stop after part 1 with a working workspace.
- **The starter Pipeline carries its script.** The person deploys it in Google, which also asks for the script's access. clasp is needed only from the first update, when `npm run setup` finds and reuses that deployment.
- **Create my workspace is step 1 of the workspace's Set up page.** It was first built as a page that blocked everything else. That was dropped the same day, because Set up already covers it. Until every register is the owner's own, a bar under the page title points there, and can be dismissed. The order is copy, relink, time zone, move, then triggers.
- **`./horology database` takes the connection string** through a hidden prompt in the person's own terminal, and saves it only if it opens the database. It refuses to run without a keyboard, so an agent can't be the one to handle it. The string never goes through the workspace page or the chat.
- **`./horology check` reports everything at once**, and `setup` starts with the same check.
- **The document graph stays required.** Making it optional was considered and turned down.
- **The site's `/setup/` is the one guide, with a page for each part.** Steps are rows that open, marked as your turn, your agent's or together. It doesn't track progress, because it can't see the reader's Sheets. The workspace's Set up page does.
- **The workspace's Set up page is not a second checklist.** It shows the three results it can check in the Sheets (your files, your folders, your agent's address), in the guide's style, each with a button to where it is done and a **Check** button. Repairs appear only when needed. It stays because the site can't see anyone's Sheets.
- **Updating is a prompt too.** A script one release behind puts **Update** in the top bar, in place of the old banner. Its prompt works for someone with no clone, because clasp is connected during the first update. A script two behind still gets the full page, with the same steps.
- **Every guide has one format.** The optional guides open step by step with drawings, like the main two. Cards are grouped as **Start here** and **Add later, if you want** instead of being numbered parts. `content/setup.md` is gone.
- **Google Cloud has a guide.** It puts only the document graph in the owner's project, reusing the local install's database and login. The commands follow the maintainers' deployment, but no one has run the whole route in a new project.
- **Windows is supported** through `horology.cmd` and one shared way of finding programs (`scripts/setup/programs.mjs`).

## Rationale
- Seeing a working workspace in ten minutes is worth more than finishing everything in one sitting.
- Triggers attached before the copy would have pointed at the starter's Decision Register.
- Dates now follow the Pipeline Sheet's own time zone, so one script works anywhere without editing `appsscript.json`.

## Impact
- `createWorkspace` and `turnOnDecisionTriggers` join the bridge's function list. The script's Google permissions are unchanged. A script without them still works, because the site offers it only when the script reports `created: false`.
- The starter Pipeline's own script must be updated with every release.
- The existing Starter Pack was cleaned in place: private names, an old research note, the author's sync account and time zone are gone, and its Start here document follows this guide. Its links did not change.
- The Starter Pack folder is shared with anyone who has the link, as viewers, and `starter:` in `frontend/content/setup-guide.md` holds the Pipeline's copy link. The starter's script was replaced with this branch's code the same day, and holds no live identifiers.

## Verified
- Script, site, installer and unit tests.
- On a Mac with Docker: a full `./horology setup`, and `./horology database` with a wrong and a right password against a disposable Postgres. The password was not shown.

## Follow-Ups
- Try the whole route on a fresh Google account. Still unproven: that deploying asks for all of the script's permissions, that Google lets the script move the Pipeline, and that a public view-only starter can be copied by the script.
- Try it on a Windows computer with Docker Desktop, and with a real Neon project.
- Merge to `main` and publish the site. A clone of `main` does not have the setup command yet, and the live site is older than the starter's script.
