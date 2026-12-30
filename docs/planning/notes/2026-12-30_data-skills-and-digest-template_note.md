# Data skills and digest template

**Date:** 2026-12-30

## Decision

Add two specialists, `horology-data-analyst` (what happened and why) and `horology-data-scientist` (forecasts, experiments, optimisation and simulations). They share one set of data rules, kept in the analyst's `references/data-work.md`.

The digest follows a Digest template from the Templates tab instead of choosing its own layout. Data work writes its findings from a new Analysis template.

## How data work is saved

- A short findings Google Doc is always written, because the document graph reads Google Docs, Markdown and text, not notebooks or Sheets.
- The notebook is an `.ipynb` file in Drive, run with its results saved inside. It opens in Colab. It is saved in the Synthesis folder with the Pipeline ID in its name; the synthesis skill treats it as source material, not as a finished page.
- A Google Sheet is added when the user will edit, filter or recalculate. It keeps live formulas. It was first registered as a document; since [the artifacts change](2026-12-30_artifacts-and-folder-set_note.md) it is an artifact.
- Research Links takes the findings document. The register check would let a notebook link through if it looks like a Drive file, so this part is a rule in the skill.

## Digest

- Sections: At a glance, Needs you, Finished, Decided, Problems to fix.
- Without a template, the skill builds the same sections and says so.
- Charts were dropped from the digest, because the presentation rules keep agent documents to text and tables.

## Evidence and gaps

- An executed notebook uploaded through the Drive connector from a local Claude session kept its type, and the user opened it in Colab.
- Notebook upload from Claude cloud sessions and from ChatGPT or Codex is not tested. The skill says what to do when it fails.
- Neither data skill has run on a real Pipeline item yet.

## Moving a workspace over

Add the two templates to the workspace's templates folder and Templates tab, add a digests folder marked Agent output in Locations if wanted, then upload the changed skills. New workspaces copy every template listed on the starter Templates tab.
