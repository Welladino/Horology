# Implementation Note

## Topic
- site-size

## Context
- Step 1 of the [self-hosted Horology brief](../research/2026-12-23_self-hosted-horology_research.md): the site will be built from GitHub and the build fails above a size budget. Measured gzip-compressed per page, the workspace's first download was 202 kB against a limit of 150 kB.
- Measured one chunk per source file: the icon package was the largest part (188 kB raw, 41 kB compressed for about 60 icons), then the views not shown at first and the sample data.

## Decision
- **Slim icons.** `frontend/icons.mjs` is a Vite plugin that answers `@phosphor-icons/vue` imports with a generated module: one small component per icon the source imports, built from the official SVGs in `@phosphor-icons/core`, in the regular, bold and fill weights only. It keeps the `size` and `weight` props. `@phosphor-icons/vue` was removed; a missing SVG fails the build.
- **Pages load on demand.** In `Workspace.vue`, Knowledge, Goals, Folders, Computers, MCP, Pages, Setup, Guide and the new-item and edit forms use `defineAsyncComponent`. Pipeline and Decisions load first. `api.js` imports `fixture.js` only in preview, so `/app/` never downloads the sample data.
- **Size budget.** `frontend/size-budget.mjs` adds the HTML and its referenced scripts and stylesheets for each page, gzip-compressed: 50 kB for `/` and any other page, 150 kB for `/demo/` and `/app/`, and 500 kB for any single file before compression. `npm run ci` runs the tests, the site build and this check; it will be the hosted build command.

## Rationale
- Compressed size is what a phone downloads; counting per page keeps the landing page and articles from carrying the workspace.
- The plugin keeps every `import {PhX} from '@phosphor-icons/vue'` line unchanged, so no component changed for the icons.

## Impact
- First download: `/app/` and `/demo/` 88 kB (was 202 kB), `/` 4 kB. The largest file is 213 kB before compression.
- The Apps Script single-file bundle still builds: Vite inlines the on-demand pages into its IIFE. It is retired in step 3.
- Checks: `npm run ci` in `frontend/` (9 tests and the budget) passes. The Apps Script test files pass except the date-dependent overdue count in `test-decisions.cjs`, which also fails without this change.
- Runbook: [landing page](../../runbook/setup/landing_page.md).
