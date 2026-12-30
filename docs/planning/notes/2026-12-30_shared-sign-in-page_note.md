# Shared sign-in page

**Date:** 2026-12-30

## Decision

The gateway and document graph keep one consent page, restyled to match the Horology site. The title names the service being connected, the workspace choice comes before the permissions, and the wording is shorter. The document graph page now also says that a connection can claim and record runs.

Expired, interrupted and refused sign-ins show a page in the same style instead of one line of plain text.

## Boundaries

- Sign-in checks, tokens, scopes and the workspace rules are unchanged. Error responses keep their status codes.
- The pages have no scripts and load no outside files, so they use the device's font instead of DM Sans. When no workspace is chosen, the browser shows its own reminder.
- Text from the connecting app is escaped, and the stylesheet is allowed by its hash.

## Going live

Both services must be redeployed. The document graph redeploy also carries the ChatGPT agent name in its help text and its copy of `workflow.yaml`.
