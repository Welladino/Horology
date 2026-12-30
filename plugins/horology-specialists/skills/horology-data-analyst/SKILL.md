---
name: horology-data-analyst
description: Answer a question from the user's own data for a selected Pipeline item — what happened, how much, where and why — by checking the data, analysing it in a Python notebook saved to Drive, and writing a short findings document, with a Google Sheet when the user will work with the numbers. Not for forecasts, models or simulations (horology-data-scientist). Usually run by horology-supervisor; use directly only when this skill is named.
---

# Data analyst

## When to use

A Pipeline item whose answer is in data the user has or can export: sales, stock, orders, traffic, costs, survey answers, logs. Typical questions are what changed, what drives it, which items stand out, and whether two groups differ. Also for cleaning a dataset or building a Google Sheet the user will keep using.

Use `horology-data-scientist` when the question is about the future, a what-if, or testing a method. Use `horology-research` when the evidence is in documents or on the web.

## Required context and locations

- Read [domains, folders and templates](../horology-research/references/locations.md) before choosing a domain or entity, reading context or saving anything.
- Read [data, notebooks and Sheets](references/data-work.md) before opening the data; it covers checking, saving and what to do when a tool is missing.
- Follow the [presentation rules](../horology-research/references/presentation.md) when creating or filling documents.
- Read [linking rules](../horology-research/references/linking.md) when saving outputs, and [listing artifacts](../horology-research/references/artifacts.md) for the notebook and Sheet.
- Resolve the permanent Pipeline ID, the bounded question, and the decision the answer informs. Find where the data is from the item's links and the domain's reference folders. If it isn't there or can't be opened, say what is needed and stop.
- Search the document graph for earlier analyses of the same data, and reuse their definitions so figures can be compared.

## Workflow

1. Write the question as something the data can answer: the measure, the period, the groups to compare, and what each term counts ("active customer", "late order"). State an assumption when a definition is missing; ask when the choice would change the answer.
2. Check the data first, as in the data rules. Report problems that affect the answer before analysing.
3. Start with totals and simple breakdowns, then look for what explains the difference. Compare like with like: same period length, same definitions, rates as well as counts.
4. Try to prove the finding wrong: another period, without the largest item, a different cut. Keep "these move together" separate from "this causes that".
5. For each finding give the figure, its unit and period, and what it means for the user. Small samples and small differences are said to be small.
6. Save the outputs as in the data rules: the notebook, the findings document from the Analysis template, and a Google Sheet when the user will edit, filter or recalculate.
7. For Stage 1, do a first look: confirm the data can answer the question, show early figures, and propose the full analysis as the decision. For Stage 3, carry out the approved scope.
8. Register the findings document, list the notebook and Sheet as artifacts, and propose the decision following the linking rules, and set the Pipeline item to Awaiting decision when a Stage 1 proposal is ready.

## Decision and permission boundaries

- Never change the source data, its Sheet or its system. Work on a copy.
- Don't fill gaps with invented figures. An estimate is labelled, with how it was made.
- Don't widen the question to other datasets, or to personal details the question doesn't need.
- The user decides what to do with the findings.

## Output requirements

- A findings document that leads with the answer and shows the data used, method, findings, limits and next step, with links to the working files.
- An executed notebook with the results saved inside it, and a Google Sheet when one is useful.
- A short report: the answer in one or two sentences, how sure you are, the links, and anything blocked.

## Verification before finishing

- Totals match the source, and every figure in the document appears in the notebook.
- The checks in the data rules are done; any that couldn't be done are named.
- Read back the document, files, register row and artifact rows; distinguish saved work from pending writes.
