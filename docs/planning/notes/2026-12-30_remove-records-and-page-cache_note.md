# Records removed, and pages open with their last data

**Date:** 2026-12-30

## Decision

1. The Records screen is removed. It listed the same items, decisions and documents as their own pages. What it added is kept: the trace panel, and the warning about work built on an older document.
2. Documents is grouped by the Pipeline item each document was written for, not by sync state. Sync state stays as a column and a filter.
3. Every page shows its last data at once and refreshes behind it.

## Details

- The warning is on the Overview under Fix. Work on a finished item is left out, because it could never be cleared. The Documents row and the trace panel still say it.
- Documents the sync could not read come first, so a closed group can't hide them.
- The lists did keep a copy before, but every save dropped it, and an opened item kept none. Goals, Documents, Entities, Computers and MCP kept nothing.
- The copy is in memory only. Nothing from the registers is written to the browser's storage, and signing out reloads the page.
- The item form now saves against the version its fields were read at. Before, a refresh behind an open form could have let older text pass the version check.
- The folder form's parent list is not kept, because it refers to sheet rows that may have moved.

## Considered

Records as Stories (one card per item with its decisions and documents) or as a timeline. Neither was built. Stories may return later as a view of Decisions.

## Evidence and gaps

- Tests cover the groups, the Overview rows, and coming back to a list or item before and after a save, during a save and after a failed refresh.
- The pages were rendered with sample data outside a browser. They have not been checked in a browser or against the live Sheets.
