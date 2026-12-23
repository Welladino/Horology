# Implementation Note

## Topic
- vite-site

## Context
- Phase 1 of the [Pages front end and bridge brief](../research/2026-12-23_pages-frontend-and-bridge_research.md): the user wants every page to go through Vite. The first landing page (see the [landing page note](2026-12-23_landing-page_note.md)) was a plain HTML file in `site/` with its own copy script.

## Decision
- **One Vite project in `frontend/`** builds the public site:
  - `index.html` is the landing page;
  - `demo/index.html` is the workspace page, which runs on `fixture.js` outside Apps Script.

  `npm run dev` serves both, `npm run build:site` writes `frontend/dist/`, and `npm run preview:site` serves the build.
- **The Apps Script bundle is unchanged.** `build.mjs` reads its template from `demo/index.html` and sets `HOROLOGY_APPS_SCRIPT_BUNDLE`, so `vite.config.js` leaves the site's pages out of that build. `npm test` still checks that `Workspace.html` rebuilds byte for byte.
- **`site/` and `site/build.mjs` are removed.**
- **No `/app/` yet.** Outside Apps Script the workspace can only show sample data until the bridge exists (phase 2).

## Rationale
- One toolchain for every page, and the demo is the real workspace source, not a copy of the Apps Script bundle.
- Turning off the config file for the Apps Script build changed the minified output, so the bundle build keeps the config file and only drops the site inputs.

## Impact
- Runbook, front-end README, README map and the Apps Script architecture page updated. No change to Apps Script code, skills or services.

## Follow-Ups
- Phase 2: the bridge, the script's own sign-in and `/app/`.
- The workspace chunk is about 600 kB (175 kB compressed). Splitting it is optional.
