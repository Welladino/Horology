# Implementation Note

## Topic
- computers-and-mcp-pages

## Context
- The first live local runs showed that the document graph is required for any agent run, and that the old **Agents** page only connects computers.
- Access to the hosted MCP services is approved by the operator: a test user on the Google sign-in app, a workspace and grants in Neon, and folders shared with the sync service account ([access runbook](../../runbook/mcp/access.md)). A non-technical user had no in-app way to ask for it, or to see whether it works.

## Decision
- **Rename Agents to Computers.** Same page, route `#computers`; `#agents` still opens it.
- **New MCP page** (`#mcp`):
  - **Services:** the document graph (required) and the gateway (optional), each with its connector URL and the steps for Claude and Codex.
  - **Service checks:** whether each service is online. The script reads each service's public sign-in metadata (`/.well-known/oauth-protected-resource/mcp`) with `UrlFetchApp`, which adds the `script.external_request` scope; the owner authorises it once. A first version checked from the browser, which did not give a clear answer in the live workspace, so the check moved to the script.
  - Whether Claude or Codex is connected can't be seen from the workspace; the page says so and points to each app's connector settings.
  - **Request access:** opens an email to the admin in the founder's own mail app, with their Google account, workspace name and register IDs filled in. The page remembers the request and lets the founder mark it granted.
- Access stays approval-gated (founder, 07/12/2026). Self-service sign-up was not built: it would need the Google sign-in app published and automatic workspace creation, and would let unknown people make paid embedding calls.
- Requests go to Horology's admin mailbox, a role address in `Mcp.js` (founder, 08/12/2026). An earlier version asked each workspace to enter the admin's email, which made a new user type an address they had already been given.
- **Sharing step:** the page shows the sync service account's address and which access each sheet needs (Document Index Editor, Pipeline and Decision Register Viewer, document folders Viewer). The user ticks that they've shared them, and the request email says so.
- **Sheet IDs:** filled in from the Registers tab and editable, with an optional Agent Register. A pasted sheet link is reduced to its ID. The script refuses a request without the Pipeline, Decision Register and Document Index IDs.
- Each computer's document-graph sign-in, which the runner now sends with its agent checks, is shown on the **Computers** page.
- What *Online* means, and that running the services locally is coming soon, sit in an info card beside **Services online**.
- A local document graph exists for developers, but it needs the database login and API keys, so it isn't offered to users yet.

- **Other workspace changes (08/12/2026):**
  - A decision page links to its Pipeline item.
  - Refresh, New item and Edit item moved from the top bar into the secondary bar as black icon buttons.
  - Knowledge drawer titles stay on one line, and a clipped title shows in full as a tooltip.
  - A new **Pages** page lists published pages from the Document Index's Pages tab.
  - The decision list gained Domain, Entity, Review stage and Status filters. A List/Board switch was tried and removed at the founder's request.

## Impact
- New Apps Script file `Mcp.js`: `getMcpSetup`, `checkMcpServices`, `recordMcpAccessRequest` and `setMcpAccessStatus`. New scope `script.external_request`.
- `LocalRuns.js` stores a computer's `graph` status from `checks`, `next` and `ping`.
- The runner tracks its graph sign-in and resends checks when it changes.
- New Apps Script file `Pages.js`: `getPublishedPages`.
- Tests: `tests/test-mcp.cjs` and `tests/test-pages.cjs` (Apps Script), and the runner suite.

## Follow-Ups
- Done: the starter pack and a Set up page (see the [starter-pack note](2026-12-08_starter-pack_note.md)).
- The Google sign-in app is in Testing mode, where Google limits refresh tokens to 7 days; check whether that is why the graph sign-in lapses.
