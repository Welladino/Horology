---
name: horology-digest
description: Daily report card for the user as a Google Doc — Pipeline counts by status, what finished since the last digest with key findings and recommendations, what's waiting on the user, and health and knowledge-graph checks. Use on a daily schedule or when asked for a digest or status report. Reports only; changes no work.
---

# Digest

## When to use

A scheduled daily run, or when the user asks "what happened?", "give me the digest" or a status report. The digest reads and reports; it doesn't run, plan or decide anything.

## Required context and locations

- Read [domains, folders and templates](../horology-capture-triage/references/locations.md) before choosing a domain or entity, reading context or saving anything.
- Follow the [presentation rules](references/presentation.md) when creating or filling documents.
- Read [what to check](references/checks.md) for the data each section needs.
- Sources: the Pipeline (Master), and the Document Index and Decision Register linked on its Registers tab. Map columns by header name.
- Runs and item history come from the document-graph connector (`list_runs`, `get_item_history`); use the `horology-document-graph` skill for the graph checks. Say which checks were skipped when the connector isn't available.

## Workflow

1. Find the previous digest in the Document Index (Document Type report, title starting "Horology digest"). The period runs from its date to now; if there is none, use the last 24 hours.
2. Gather the data for each section in [what to check](references/checks.md).
3. For each item finished in the period, open its output documents and pull the key finding and the recommendation in a sentence or two each. Don't copy whole sections; the user should be able to skip opening most reports.
4. Copy the Digest template from the Templates tab, title the copy "Horology digest — YYYY-MM-DD", and save it in the Agent output folder for digests in Locations, whichever domain it is under. If there is no such folder, use the root folder of the domain that holds the registers, or of the first domain in Locations when none does, and say in the digest that a digests folder should be added; this is the one exception to asking first, because digests run unattended.
5. Fill every section of the template, keeping its headings and order. If the user changed the template, follow their version. If the Templates tab has no digest template, or it can't be copied, build a new Google Doc with these sections and say so in the reply:
   - **At a glance:** the number of items Ready, In progress, Awaiting decision and finished this period, then one sentence on the most important thing to know.
   - **Needs you:** a numbered list of what to decide or do, oldest or most urgent first, each linked: items Awaiting decision (with days waiting), proposed decisions, and Plan rows not yet planned.
   - **Finished:** one row per finished item: item, main finding or result, recommendation, link to the output. A failed run goes under Problems to fix.
   - **Decided:** decisions the user made in the period and what happens to the item now.
   - **Problems to fix:** failed or stalled runs, missing records and graph errors, each with what to do, then anything that couldn't be checked. One line when nothing is wrong.
6. Aim for one page. A request or schedule may ask for less or for a focus: shorten the other sections, but keep their headings. When a section has nothing, say so in one line. For a long list, show the most important and give the total.
7. Keep it to text, native tables and lists, with no charts or images, as in the presentation rules.
8. Register the Doc in the Document Index under a Document ID from the document-graph tool `reserve_id` (register `document`, no Pipeline ID), after `check_register_write` confirms it; never take the next number from the sheet. Document Type report, Graph Inclusion FALSE, with the Domain of the folder it was saved in, so digests don't fill the knowledge graph with near-duplicates.

## Decision and permission boundaries

- Report only. Don't change Pipeline rows, claims, decisions or Graph Inclusion; recommend the action instead.
- Don't send email or messages unless the user's request includes it; a scheduled send belongs to code (Apps Script or the GCP API), not this skill.
- Don't invent findings. If an output can't be opened, say so and link it.

## Output requirements

- One Google Doc per digest, linked in the reply, with every section of the Digest template, in its order.
- A short reply: the link, the three numbers that matter most (Ready, Awaiting decision, problems), and anything you couldn't check.

## Verification before finishing

- Re-read the Doc: every section present, tables readable, links working, no placeholder text.
- Check the At a glance numbers against a second read of Pipeline Master.
- Confirm the Document Index row exists with Graph Inclusion FALSE.
