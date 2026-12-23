# Research Brief

## Topic
- pages-frontend-and-bridge

## Question
- Can the whole Horology front end (landing page, demo and workspace) move from Apps Script's HTML service to Cloudflare Pages, with each user's own Apps Script as the backend? What does sign-in look like, and in what order should it be built?

## Summary
- Yes. A static site on Cloudflare Pages that calls each user's own Apps Script directly holds no user data and runs on Pages' free plan. The earlier objection, in the [landing page note](../notes/2026-12-23_landing-page_note.md), assumed a Cloudflare backend between the browser and Apps Script. This design doesn't have one.
- IronPulse already runs this pattern: a Vite app on Cloudflare and a per-user Apps Script "bridge" deployed as *Anyone*, with the script's own sign-in page, a signed 12-hour session, an owner pin, allowed origins, rate limits and an access log.
- Recommended: build the bridge with the script's own sign-in first. Then add Google sign-in, with a Cloudflare D1 lookup of each account's script address, as a later layer. A Google sign-in problem then never blocks the move to Pages.

## Sources
- IronPulse repository (sibling project): `apps-script/Code.gs` (bridge, `BRIDGE_VERSION`, sign-in page, `OWNER_EMAIL`, `ALLOWED_ORIGIN`, rate limits, Access tab); `wrangler.jsonc` (static assets plus a Worker only for `/api/*`); `docs/archive/2026-12-22_google-signin_note.md` (Google sign-in with D1 built, then dropped); `docs/runbook/07-operations/troubleshooting.md` (wrong-account sign-in).
- Horology: `frontend/src/features/api.js` (the only `google.script.run` caller; falls back to `fixture.js` outside Apps Script); `google_appscript/pipeline-decisions/src/WebApp.js` (`doGet` serves `Workspace.html`); `LocalRuns.js` (`doPost` for the computer runner, device tokens in the body); `appsscript.json` (`webapp.access: MYSELF`, `executeAs: USER_DEPLOYING`); `scripts/ops/local_worker/google_auth.py` (the runner calls the web app with the owner's clasp OAuth token).

## Findings

### Architecture
- **Static hosting only.** Pages serves `/` (landing), `/demo/` (the workspace on sample data) and `/app/` (the workspace). One Vite build produces all three. No Worker is needed until Google sign-in (below).
- **Direct calls.** The browser sends `fetch` POST requests with a `text/plain` body to the user's `/exec` URL, which avoids a CORS preflight. Apps Script answers through a redirect to `script.googleusercontent.com`, which allows any origin. Requests can't carry an `Authorization` header (Apps Script has no `OPTIONS` handler), so the session goes in the body, as in IronPulse.
- **One transport switch.** `api.js` is the only place that calls the server (about 77 functions, judging by `fixture.js`). It would use `google.script.run` inside Apps Script, the bridge outside it, and the fixture in the demo.

### What changes in the script
- **Deployment access.** The bridge needs *Who has access: Anyone*. Today the manifest is `MYSELF`, and the runner reaches the web app with the owner's OAuth token. Opening access means either:
  - (a) one *Anyone* deployment, with the runner moving to its device token alone, which it already sends; or
  - (b) two deployments: the existing owner-only one for the runner and the classic page, plus a bridge deployment.

  Apps Script reads web-app access from the manifest at deploy time, so (b) needs care. To be decided in phase 2.
- **Allowed actions.** `doPost` dispatches by `action` to a fixed list of handlers. It never calls a function named in the request. Bridge actions sit beside the runner's (`pair`, `ping`, `checks`, `next`…) under their own prefix.
- **Sign-in (phase 2).** As in IronPulse:
  - a `?mode=signin` page that the user opens in a top-level window, so Google's own cookies identify them;
  - it accepts only `OWNER_EMAIL`, pinned on first sign-in;
  - it sends an HMAC-signed session (`SESSION_SECRET` in Script Properties) back only to an allowed origin (the Horology site plus `ALLOWED_ORIGIN`).
- **Every request** checks the session, then a per-hour limit, and logs refusals to an Access tab.
- **Versioning.** The script reports `BRIDGE_VERSION`. The site updates instantly while each user's script lags, so the app must say "update your script" instead of failing.

### What the app gains
- **One front end for every user, updated centrally.** Users redeploy their script only for backend changes, which also helps distribution.
- **A full-screen mobile web app** on Horology's domain, installable to the home screen, without Apps Script's frame.
- **The demo and the app are the same build,** so they can't drift.

### Costs and risks
- **Public endpoint.** Anyone with the script's address can send requests. Each one must fail without a valid session, and the bridge needs a security review before it's the default.
- **First screen.** `doGet` currently embeds the first Decisions list. The bridge adds a round trip; show cached data first (`viewCache.js`).
- **Unchanged.** Speed (every call still runs in Apps Script), each user's quotas, and the "unverified app" screen when they deploy their copy.
- **Wrong Google account.** A phone signed in to another account first is refused by the script's sign-in page. IronPulse documents the fix: an account chooser, or a browser profile with only the owner's account.

### Google sign-in with D1 (later phase)
- **Flow.**
  1. The user signs in with Google's button on the Horology site.
  2. A Worker checks the token with Google's `tokeninfo` endpoint and looks up `HMAC(Google sub) → script address` in D1.
  3. The app sends the token to that script, which checks it itself and returns the usual session.
  4. On a device with no saved address, the user pastes it once and the Worker saves it.
- **The script never trusts the Worker.** It checks Horology's client ID, Google as issuer, expiry, a verified email and `OWNER_EMAIL`.
- **Replay protection from the start.** One-time codes go in the token's nonce: a single-use code from the user's own script, and an HMAC-signed code from the site. Without them, a genuine token sent to someone else's script through a fake link could be replayed at yours. IronPulse found and closed this gap.
- **Costs.**
  - A Google Cloud project with an OAuth web client and a published consent screen. Basic scopes need no verification.
  - A privacy policy and terms.
  - A Worker, a D1 table and a signing secret, all within the free limits for a few requests per sign-in.
  - Self-hosters on their own domain need their own client.
- **Data held by Horology:** only the hashed account ID and the script address. The address alone grants nothing.
- **History.** IronPulse built this and dropped it: the D1 save wasn't finished, there was more to maintain, and a new browser took two taps. For Horology, phone access matters more and the script address is harder to find, so the balance may differ.
- **Simpler fallback:** an "Open on your phone" link or QR code that carries the script address to a new device.

## Recommendation
1. **Phase 1, one Vite site.** Build the landing page, demo and app (still calling through `google.script.run` when served by Apps Script) as one Vite build deployed to Pages. Retire `site/build.mjs`. Low risk, with no backend change.
2. **Phase 2, the bridge.**
   - The script's own sign-in, the session, allowed actions, rate limits, the Access tab and `BRIDGE_VERSION`.
   - `api.js` chooses its transport.
   - A "Connect your workspace" screen, and an "Open on your phone" link.
   - Settle the deployment-access question for the runner.
   - Security review.
3. **Phase 3, the default.** Make the Pages app the default and keep the Apps Script page as a fallback for one release.
4. **Phase 4, Google sign-in with D1,** on top of the bridge with replay codes from day one, if phone sign-in in phase 2 proves awkward.

## Open Questions
- One *Anyone* deployment for both runner and app, or two deployments?
- Which functions belong on the bridge, and do any (Drive folder creation, sharing) stay owner-page only?
- Domain: `horology.pages.dev` or a custom domain? This also fixes the OAuth client's authorized origin in phase 4.
- How a user's script gets updated when `BRIDGE_VERSION` changes. This is part of the distribution question.
