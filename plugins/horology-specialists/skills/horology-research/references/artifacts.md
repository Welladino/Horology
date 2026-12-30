# Listing artifacts

The Document Index workbook's **Pages** tab lists every artifact, so the user can find it without asking an agent. The workspace shows the tab as **Artifacts**. Save the file to Drive first and check it opens, then map the tab's columns by header name and write one row per artifact:

| Column | Value |
| --- | --- |
| Pipeline ID | The item the artifact was made for |
| Document ID | The artifact's source document: the findings document, the Stage 3 deliverable, or the Implementation report on the implementation route; blank if it has no indexed source |
| Title | A short name, such as the page's or notebook's title |
| Description | One or two sentences on what it shows or is for |
| URL | The link the user opens: the exact published address for a published page, otherwise the file's Drive link |
| Published | Date it was made or last updated, `DD/MM/YYYY` |
| Run ID | This run's ID; blank outside a run |
| Type | **Page**, **Notebook**, **Sheet**, **Slides**, **Image** or **Data file**. If the tab has no Type column, leave it out and tell the user that **Check now** on the Set up page adds it |

- Find an existing row by URL, never by position; compare Drive links by file ID. An update to the same artifact updates its row. A page listed by its Drive link and published later keeps its row, with the published address in URL.
- A new version saved as a new file gets a new row. Say in its Description which one it replaces.
- List what the user would open. A chart or style file that a page uses isn't listed. A data file is listed only when the user would use it on its own.
- Never write a row for a file that wasn't saved or a publish that failed, and leave other rows alone.
- `reserve_id` and `check_register_write` are not used for this tab, because an artifact has no ID.
