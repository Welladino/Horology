# Implementation Note

## Topic
- site-bridge

## Context
- Phase 2 of the [Pages front end and bridge brief](../research/2026-12-23_pages-frontend-and-bridge_research.md): the workspace on the Horology site should reach each owner's own Apps Script, with the script's own sign-in first and Google sign-in with D1 later.

## Decision
- **One deployment, option (a) in the brief.** The existing web-app deployment becomes *Anyone*. No second deployment, because Apps Script takes web-app access from the manifest when it deploys, and two would drift.
- **`doGet` is owner-only.** It serves HTML only to the account the script runs as, also checked against a pinned `OWNER_EMAIL`. Any HTML page from the script could call its public functions, so other visitors get plain text.
- **The script's own sign-in.** `?mode=signin&return=…` returns a 12-hour HMAC session in the URL hash, only to `https://horology-98s.pages.dev` or an `ALLOWED_ORIGIN` address.
- **An explicit allowlist.** `BRIDGE_FUNCTIONS` names the 48 functions the workspace calls, by reference. A test checks it matches `fixture.js`. The brief's estimate of about 77 counted more than the workspace uses.
- **The runner is unchanged.** Non-bridge POSTs go to `localDoPost_` (the old `doPost`), which checks device tokens.
- **Site side.** `api.js` picks `google.script.run`, the bridge or sample data. `/app/` asks for the script address on `Connect.vue`. The workspace menu has **Copy link for your phone** (the address only) and **Sign out**.
- **`appsscript.json` says `ANYONE_ANONYMOUS`.** It was first left at `MYSELF`, but choosing *Anyone* in the deploy dialog rewrites the live manifest, and clasp then refuses to push over it without a prompt. The dialog's choice still wins at each deploy, so a new user who picks *Only myself* keeps a private web app.

- **The manifest asks for `userinfo.email`.** Without it `Session.getEffectiveUser()` gives no address on an *Anyone* deployment, so the owner check refused the owner too. Found on the first live test; IronPulse's manifest has the same scope. `checkBridgeAccount` lets the owner grant it from the editor.
- **The trusted site is `https://horology-98s.pages.dev`.** The first version trusted `https://horology.pages.dev`, which belongs to someone else, so a crafted sign-in link could have sent the owner's session there. Found when the site was first published; the code, tests and docs now use the real address.

## Rationale
- This is the IronPulse pattern, already working there, and it keeps a later Google sign-in layer separate: D1 would only look up the script address and hand over to the same sign-in.
- An owner check in `doGet` is what keeps one *Anyone* deployment safe. The tests fail if it is removed, if the allowlist check becomes a plain `in`, or if the site check is skipped.

## Impact
- New: `Bridge.js`, `features/bridge.js`, `views/Connect.vue`, `frontend/app/index.html`, `tests/test-bridge.cjs`, `frontend/tests/site-bridge.test.mjs`, the site bridge runbook.
- Changed: `WebApp.js` (`workspacePage_`, `listCache_`), `LocalRuns.js` (`localDoPost_`), `api.js`, `main.js`, `WorkspaceMenu.vue`, `vite.config.js`, the Apps Script architecture page and the clasp and landing page runbooks.
- Not yet checked live: Google returning the owner's address to an *Anyone* deployment, and `fetch` following the `/exec` redirect from the site. Both work in IronPulse. They are the runbook's expected results.

## Follow-Ups
- Deploy with access *Anyone* and run the runbook's checks.
- Phase 3: the site becomes the default and the Apps Script page the fallback.
- `test-decisions.cjs` has a date-dependent failure in the Activity "overdue" count, present before this change.
- A mobile pass of the workspace.
