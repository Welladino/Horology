# Artifacts and the usual folders

**Date:** 2026-12-30

## Decision

1. Work is saved as a document or as an artifact. A document is something agents search and decisions rest on, and has a Document ID. An artifact is something the user opens or uses, such as a page, notebook, Google Sheet, slides, image or data file. It has no ID and points at its source document.
2. The workspace's Pages screen becomes Artifacts, with a type for each row.
3. A new domain or entity offers a ready-made set of folders: Strategy, Research, Synthesis, Assets and Brand, and one Digests folder for the whole workspace.

## Artifacts

- The Sheet tab keeps the name Pages. Renaming it would break a script that hasn't been updated and sites from the release before.
- A new Type column sits at the end of the tab. The site works a missing Type out from the link, so older rows need no change.
- The rules live in one file, `horology-research/references/artifacts.md`, which the data, synthesis and other specialist skills share.
- A page that isn't published is listed by its Drive link. Publishing it later updates the same row.
- Sheets that already have a Document ID keep it.
- Dashboards, simulations, prototypes, PDFs and audio or video were left for later.

## Folders

- **Create my workspace** still makes only `01_Registers` and `02_Templates`, because folders for work belong to a domain and the user hasn't named one yet.
- The offer appears where the user adds a domain or entity, all ticked. It is hidden for a linked Drive folder, where the script can't create folders, and for a domain that is given entities in the same form.
- `horology-workspace-setup` offers the same set. The digest skill now looks for the digests folder under any domain.

## Evidence and gaps

- Unit tests cover the types, the links between records, the Set up check for the new column and the folder set. The form's logic was run outside the browser: ticks, the entity case, no duplicate names, one Digests folder.
- Not tested: creating the ticked folders in a real Drive, and a data skill writing its first artifact row.

## Moving a workspace over

Publish the site, update the script, then select **Check your Sheets** on the Set up page to add Type. Upload the changed skills last. An existing domain without a Synthesis folder needs one added on the Folders page.
