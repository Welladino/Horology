# Assessment output and linking

Copy the Technical Assessment template from the Templates tab into the Agent output folder for technical research (see the domains, folders and templates rules linked from SKILL.md). Never fill the template original during an assessment.

## Ratings table

Rate each material option Low, Medium, High or Unknown for implementation effort and for uncertainty, and fill the template's ratings table: Option, Effort, Uncertainty, Recommended, Reason. Ratings are ordinal, not measured precision; Unknown is never treated as Low. Mark one option recommended when you recommend one.

Generate the top summary and the ratings table from the same evidence and written reasons. Direct and ongoing costs remain separate, with assumptions and units. Don't insert a chart or image; a visual quadrant, if useful, belongs in the Stage 4 synthesis artifact.

## Shared records

Read live sheet metadata and headers before saving. Pipeline Master is the editable record. Find each row by its permanent numeric ID immediately before writing it, never by row position, a row number read earlier or External ID. Agent type includes Manual; automated selection skips Manual. Link type/URL/GitHub branch identify the work target, while Document Index associates documents with Pipeline ID.

When writing Pipeline Summary / Why, Next step / Research question or Revisit trigger, or Decision Register Question, Reason or Rework instructions, use actual cell line breaks between distinct points. Put numbered steps on separate lines rather than in a run-on paragraph or literal `\n` text. Keep a short single thought on one line, preserve founder-written formatting, and read back multiline cells to verify the breaks.

In [Document Index](https://docs.google.com/spreadsheets/d/1kObhQNjsFhziS-wRzjaEIzr9j8jjbfvd-ZgvzuwQ-Jc/edit), find an existing row by Drive file ID/URL and keep its document ID. Never take the next number from the sheet: reserve each new Document ID with the document-graph tool `reserve_id` (register `document`, the Pipeline ID, your run ID and the highest ID you read), and call `check_register_write` before every write; if it returns `ok: false`, stop and report the clash instead of overwriting. Match dropdowns. Record the assessment as research, Draft, with Related Pipeline URL. Domain and Entity come from the Domains tab; set Entity only when the domain lists entities. Graph Inclusion is the founder's choice; rows set TRUE are copied into the document graph by the sync job.

In [Pipeline](https://docs.google.com/spreadsheets/d/1aL678ACs97YpLIGrGU5LbpXHc7jQBxl64ED-sLyehvI/edit), update the specific next decision/question; record document links in Document Index. Set Awaiting decision when ready for founder review, not when evidence still blocks the assessment.

If included in the requested workflow, reserve a Decision ID with `reserve_id` (register `decision`), check it with `check_register_write`, and draft a proposed record in [Decision Register](https://docs.google.com/spreadsheets/d/1_megp_hD4gwRuF4wmk4g2vQGAWbLl4uNUpho-oLoygE/edit) Master, linking evidence and the Pipeline item. Research Links holds Drive files only (the assessment and other Docs, Sheets, Slides or Drive HTML), never a GitHub or web link; pass them to `check_register_write` as `research_links`; a repository file stays in the repository, reached through the Drive document's Related Repo Document. Do not accept a recommendation on the founder's behalf.

Keep the Decision cell to one line (`Proposed: Option C, …`) and write one row per rated option on the Decision Register's **Options** tab: Decision ID, Code (the option's letter), Summary (one line), Recommended (`Yes` on the recommended option only) and Key figures (effort, uncertainty and cost, one per line). These are the same options and ratings as the document's ratings table. Find rows by Decision ID and Code, never by position; the Decision ID's `check_register_write` covers them. Without an Options tab, list the options in the Decision cell and report the missing tab.

For substantive rework retain the prior document, link the new version and superseded document in metadata, and associate the latest revision with the same Pipeline ID in Document Index. Use the live revision/sequence, Supersedes document ID and Change note (what changed and why) fields in Document Index, Based on for the documents the assessment built on, and Rework instructions in Decision Register. An assessment of an existing plan shares its Pipeline association without automatically superseding that plan. Verify exact headers and preserve document history.
