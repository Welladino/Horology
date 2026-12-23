# Implementation Note

## Topic
- retire-script-page

## Context
- Step 3 of the [self-hosted Horology brief](../research/2026-12-23_self-hosted-horology_research.md): the Apps Script web address no longer serves a front end. The workspace runs only on the site, which reaches the script through the [site bridge](2026-12-23_site-bridge_note.md).

## Decision
- **`doGet` keeps sign-in only.** For the verified owner it returns the sign-in page (`?mode=signin`) or an **Open Horology** page linking to `<site>/app/#horology_script=<this script's /exec address>`. Everyone else still gets plain text. A `/dev` address is not put in the link.
- **The Sheets menu** **Open Horology workspace** shows the same link. Its not-deployed message now says access *Anyone*.
- **Removed:** `src/Workspace.html`, `workspacePage_()`, `frontend/build.mjs`, the `google.script.run` transport in `api.js`, and the `google.script.history` code in `Workspace.vue`. `npm test` in `frontend/` no longer checks the bundle.
- **Back button on the site.** Navigation now writes the view to the address with `history.pushState`, and the `hashchange` listener follows Back and Forward. Before, only the Apps Script page did this; on the site the address never changed.

## Rationale
- One front end, built and size-checked from GitHub, instead of a second copy inside the script that had to be rebuilt and pushed with every UI change.
- The site needs no new permission: the owner's script already serves sign-in to the same account.

## Impact
- The script has no HTML files. `clasp push` replaces the whole project, so it removes `Workspace.html` from Apps Script too. The deployment must be updated for the new `doGet`.
- Checks: `npm run ci` in `frontend/` passes (9 tests, `/app/` 87.9 kB). The bridge tests check the owner's link, including the `/dev` case, and fail if `HtmlService.createHtmlOutputFromFile` is called. The other script test files pass, except the date-dependent overdue count in `test-decisions.cjs`, which failed before this change too.
- Pushed and deployed as version 68. The owner checked the Sheets menu link, the script's own address (Open Horology page) and Back on the site; all three work.
- Runbooks: [site bridge](../../runbook/subscription-agents/site_bridge.md), [clasp](../../runbook/subscription-agents/clasp.md), [landing page](../../runbook/setup/landing_page.md).
