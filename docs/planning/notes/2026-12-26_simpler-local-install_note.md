# Implementation Note

## Topic
- simpler-local-install

## Context
- The [local install command](2026-12-25_local-install-command_note.md) had grown to its own Postgres, backup and restore, published images, a dozen options and a resume file. The workspace explained and installed Horology a second time, on its Guide and Set up pages.

## Decision
- **Two levels.** On a computer, Horology keeps records: run claims and outcomes, IDs, register checks and agents' notes. In the owner's Google Cloud, it adds the document graph: Drive documents, topics and entities.
- **Neon for both levels**, instead of a local Postgres. The person pastes the connection string into `ops/local/.env` themselves.
- **Images are built from the repository.** Nothing is published.
- **`./horology` has two commands**, `setup` and `stop`. Setup prints the commands that connect Claude Code and Codex and doesn't change those connections itself.
- **No local Drive sync.** `sync_graph` and `rebuild_topics` answer `needs_cloud` on a server with no sync job.
- **The Guide page is gone.** The site's blog explains Horology. **Set up** is one checklist of what the Sheets still need, and the site's `/setup/` page has the install steps.

## Rationale
- Neon does the backups, and moving to the cloud keeps the records.
- A build takes minutes once. Publishing needed a workflow, public packages and two processor types.
- Reading Drive from a computer needed either a second Google sign-in or more logic in Apps Script.

## Impact
- The owner's connection string reaches only the one-shot `migrate` service. The document graph uses the `horology_graph` login on Neon's pooled address.
- Setup never resets a `horology_graph` password it doesn't know, because a cloud install may be using it.
- The gateway is no longer part of the local install. Its own container still works: [gateway server](../../runbook/mcp/gateway_server.md).
- The script function `setSetupSkills` is removed. Set up counts three steps.

## Follow-Ups
- `scripts/ci/check_install.sh` tests a real install with a disposable Postgres standing in for Neon. Try it once against a real Neon project.
- Try the whole route on a fresh computer and Google account.
