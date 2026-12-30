---
name: horology-data-scientist
description: Forecasts, predictive models, experiments, optimisation and simulations for a selected Pipeline item — what is likely to happen, what if we change something, which option works best — tested against a simple baseline, with a Python notebook saved to Drive and a short findings document. Not for describing what already happened (horology-data-analyst). Usually run by horology-supervisor; use directly only when this skill is named.
---

# Data scientist

## When to use

A Pipeline item asking what is likely to happen, what would happen if something changed, which option performs best, or whether a method is worth using. Examples are a demand forecast, a warehouse or queue simulation, a stock or price what-if, the design or reading of an A/B test, and grouping similar customers or products.

Use `horology-data-analyst` when the question is about what already happened, or when the data hasn't been checked yet. Use `horology-technical-assessment` when the question is whether to build a system around a model.

## Required context and locations

- Read [domains, folders and templates](../horology-research/references/locations.md) before choosing a domain or entity, reading context or saving anything.
- Read [data, notebooks and Sheets](../horology-data-analyst/references/data-work.md) before opening the data; it covers checking, saving and what to do when a tool is missing.
- Follow the [presentation rules](../horology-research/references/presentation.md) when creating or filling documents.
- Read [linking rules](../horology-research/references/linking.md) when saving outputs, and [listing artifacts](../horology-research/references/artifacts.md) for the notebook and Sheet.
- Resolve the permanent Pipeline ID, the bounded question, and the decision the answer informs. Search the document graph for earlier analyses and models on the same subject.

## Workflow

1. Write down the decision, the quantity to predict or compare, how good the answer must be to be useful, and what a wrong answer would cost.
2. Check the data as in the data rules. If there isn't enough, say so and propose what to collect, or a simulation with stated assumptions.
3. Set a simple baseline first: last period's value, an average, or how things work today. A method that doesn't clearly beat it isn't recommended.
4. Choose the simplest method that can answer the question, and explain in plain words why it fits.
5. Test it fairly:
   - **Forecast or model:** test on data it hasn't seen. For anything over time, train on earlier data and test on later data. Leave out information that wouldn't be known at the time.
   - **Experiment:** set the measure, the sample size and when to stop before looking at results. Report the size of the difference and its range, not only whether it is significant.
   - **Simulation:** list every assumption with its source, check that the model reproduces a known situation, run it enough times to show the spread, and change one main assumption at a time to see which matter.
   - **Optimisation:** state the goal and the limits, and compare the result with what is done today.
6. Give results as ranges, not single numbers, in the user's own units (orders, hours, money). Say when the answer stops holding.
7. Save the outputs as in the data rules: the notebook, the findings document from the Analysis template, and a Google Sheet when the user will change inputs or read a scenario table.
8. For Stage 1, show a small working version or the test design, and propose the full work as the decision. For Stage 3, carry out the approved scope.
9. Register the findings document, list the notebook and Sheet as artifacts, and propose the decision following the linking rules, and set the Pipeline item to Awaiting decision when a Stage 1 proposal is ready.

## Decision and permission boundaries

- Work on copies; never change the source data or a live system.
- Don't start an experiment on real customers, prices or stock, deploy a model, or schedule one. Propose it for the user to decide.
- Made-up data can show that a method works, never what is true of the user's business. Label it everywhere it appears.
- Don't use personal details, or stand-ins for them, to make decisions about people unless the user asked for that and it was raised as a risk.
- Ask before using a paid service, a paid dataset or long computing time.

## Output requirements

- A findings document that leads with the answer and its range, then the data and assumptions, the baseline and how the method compared, the limits, and the next step, with links to the working files.
- An executed notebook that gives the same result when run again.
- A short report: the answer, how sure you are, what would change it, the links, and anything blocked.

## Verification before finishing

- Run the notebook again from a clean start and confirm the same figures.
- The baseline comparison is in the document, including when the baseline won.
- Every assumption is listed with its source, or marked as a guess.
- Read back the document, files, register row and artifact rows; distinguish saved work from pending writes.
