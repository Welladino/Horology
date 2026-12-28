# Team hosting, a new README and "user"

## Topic

- team-hosting-and-docs

## Context

The README described an older Horology, several standing pages still described the board from before the Vue site, and the docs called the person using Horology "the founder". Team use also needed a clear answer.

## Decision

- **Team hosting:** one person can host the services for people they trust, with a separate workspace each ([guide](../../runbook/gcp/host_a_team.md)). Self-hosting stays the default, and the maintainer doesn't host for others. This extends the 23 December goals, which offered no shared access.
- **A shared Pipeline is not supported.** It is recorded in the README as something learned, and as a reason a later version might move the records from Sheets to Neon with its own server.
- **README:** says plainly that this is an experiment in how well agents handle real work, and how far Sheets and Apps Script go as a backend.
- **"User" replaces "founder"** in current docs, skills, `workflow.yaml` and the script. Pages people read say "you". Dated notes, the archive and applied migrations keep their wording.

## Rationale

- The access tables, per-workspace graph queries and sync job already support separate workspaces. A shared Pipeline would need the site and script to accept more than their owner.
- The host can read everything in the database, so the guide is for trusted teams only.

## Impact

- The script now writes "User reason for" and "User revised" into the Decision Register. Rows written before keep "Founder".
- Skills need reinstalling, and scripts updating, to pick up the wording.

## Follow-Ups

- Run the team guide with a real second person, including its check that workspaces stay apart.
- Consider a command that deletes one workspace's data.
