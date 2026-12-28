# Site bridge

## Purpose

Let the Horology site's `/app/` page (the Cloudflare Worker, or `npm run dev` locally) open your own workspace. This is the only way to open the workspace: the script itself no longer serves it. The site holds no data. Your browser calls your Pipeline's Apps Script web app directly. The script checks that you are its owner, gives the browser a 12-hour session, and answers only the workspace's own functions.

**Extensions → Horology — Pipeline decisions → Open Horology workspace** in the Pipeline, and the script's own web app address, both show an **Open Horology** link to the site's `/app/` with your script's address filled in. The first time on each browser, choose **Sign in with Google** there.

How it works: [Apps Script projects, Site bridge](../../architecture/subscription-agents/apps-script.md#site-bridge). Code: `google_appscript/pipeline-decisions/src/Bridge.js`.

## Prerequisites

- The Pipeline Apps Script project set up with clasp ([clasp runbook](clasp.md)).
- The site running locally (`cd frontend && npm run dev`) or published ([landing page runbook](../setup/landing_page.md)).
- You are signed in to Google with the account that owns the script.

## What changes when access is Anyone

The bridge needs the web app's **Who has access** set to **Anyone**, because a browser on another site can't send your Google sign-in. With that setting:

- Anyone with the `/exec` address can reach the script. Only you get a page from it: other visitors get a short plain-text message, and calls without your session are refused.
- The computer runner keeps working. It already sends its own device token, and pairing codes last 10 minutes with 5 tries.
- The address is not a secret, but keep it private anyway, and don't put it in public documents.

## Steps

For a new copy of the Pipeline, `npm run setup` does steps 1 and 2: it pushes and creates the deployment with access Anyone ([setup runbook](../setup/setup.md#1-copy-the-pipeline-and-publish-its-script)). Continue at step 3. For an existing deployment, `npm run update` pushes and moves it to a new version; change its access in step 2 only if it still says Only myself.

1. Push the code and test it, from `google_appscript/pipeline-decisions`:

   ```sh
   npm test
   npm run clasp:push
   ```

2. In the Apps Script editor: **Deploy → Manage deployments**, select the existing web-app deployment, **Edit** (pencil), then set:
   - **Version**: New version
   - **Execute as**: Me
   - **Who has access**: Anyone

   **Deploy**. Keep the same deployment so its `/exec` address doesn't change.

   The deploy dialog writes this choice into the project's `appsscript.json`. The repository's copy already says `ANYONE_ANONYMOUS`, so later pushes go through. If `npm run clasp:push` prints only "Skipping push.", the live manifest differs from the repository's: compare them before you run `npx clasp push --force`, which overwrites the live one.

3. If the first deployment didn't already ask for access: in the editor, choose `checkBridgeAccount` in the function list and **Run**. Allow the access Google asks for: the owner check needs to read your email address (`userinfo.email`). Expected log: "The script runs as … Owner check passes." Without that permission every visitor, the owner included, gets "This Horology workspace belongs to another Google account".

4. Only when testing locally: in **Project Settings → Script properties**, add `ALLOWED_ORIGIN` with the value `http://localhost:5173`. Several addresses are separated by commas. The published site, `https://horology.horology-1e6.workers.dev`, is allowed in the code. If you publish your own copy of the site, add its address here too. Use the production address, not a version or preview address.

5. Open `http://localhost:5173/app/` (or `/app/` on the site). Paste the web app address and choose **Sign in with Google**. Google opens the script's page, which says **You're signed in**. Choose **Continue to Horology**.

6. On your phone: in the workspace menu choose **Copy link for your phone**, then open that link on the phone. It carries the script address only, never the session, so the phone signs in by itself.

## Expected result

- `/app/` shows your real Pipeline, Decisions and other pages, with no **Preview mode** banner.
- Opening the `/exec` address in a private window without signing in shows plain text that begins with "Google did not say which account is looking".
- **Project Settings → Script properties** now has `OWNER_EMAIL` (your address) and `BRIDGE_SESSION_SECRET`.
- The computer runner's **Computers** page still shows your computer checking in.
- **Executions** in the Apps Script editor lists `doPost` runs for site calls. A refused call logs a line such as "Bridge call refused: expired session".

## Problems

| Message | What to do |
| --- | --- |
| "Couldn't reach your workspace…" | Check that the address ends in `/exec` and that **Who has access** is **Anyone**. |
| "Unknown site address" on the sign-in page | Add the site's address to `ALLOWED_ORIGIN`, as in step 4. |
| "This Horology workspace belongs to another Google account" | Sign in to Google with the owner's account. A private window with only that account avoids mix-ups. |
| "Your workspace script is older than this site" | Push and deploy the latest script, as in steps 1 and 2. |
| "Your session ended" | Sign in again. Sessions last 12 hours. |
| "Too many requests this hour" | Wait. The limits are 3,000 calls and 30 sign-ins an hour. |

## Stop or recover

- **Sign out every device:** delete `BRIDGE_SESSION_SECRET` in Script properties. A new secret is made at the next sign-in.
- **Change owner:** delete `OWNER_EMAIL` only after the script has moved to the new owner. The next owner sign-in pins it again.
- **Turn the site off:** **Manage deployments → Edit**, set **Who has access** back to **Only myself**, **Deploy**. Pushes will then print "Skipping push." until `appsscript.json` in the repository says `MYSELF` again, or you push with `--force`. The workspace can then no longer reach the script from anywhere, and the computer runner can't either; this stops Horology's web workspace for you.
- **Roll back the code:** **Manage deployments → Edit → Version**, choose the previous version, **Deploy**.

No data is deleted or moved by any of these steps. The sheets stay the record, and you can keep working in them directly.
