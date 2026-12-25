# Implementation Note

## Topic
- local-install-command

## Context
- Setting up your own Horology meant a Neon database, two Compose projects, several private files and separate steps for connectors, skills and the script. The [faster install brief](../research/2026-12-25_faster-install_research.md) looked at how to shorten it.

## Decision
- One command, `./horology setup`, for people and agents. It checks each step's real state, so a rerun carries on where it stopped.
- **Database:** local Postgres 16 with pgvector by default, in a Docker volume with no published port. No Neon or Google Cloud account.
- **Passwords:** made on the computer and kept only in `ops/local/.env`, which Git ignores. Never printed or changed.
- **Interface:** a plain command with `--yes` and `--json`, not a full-screen terminal app.
- **OpenRouter key:** optional. The person types it into the file; the command never asks for it.
- **Images:** on GHCR for amd64 and arm64, with a local build when the download fails.
- **Skills:** four plugins from a local marketplace, `horology-local`, built into `plugins/dist/local/`. Not straight from GitHub, because the supervisor's dispatch file is added at build time.
- **Gateway:** optional, with `--with-gateway`.

## Rationale
- A local database removes two accounts and keeps the data on the owner's computer.
- One password file is easy to protect and back up, and keeps service credentials out of the root `.env`.
- A full-screen app is hard for an agent to drive. Plain output and JSON work for both.
- The build fallback means setup doesn't depend on the images being published.
- The published gateway must not carry `policy.cloud.json`. The workflow swaps in the example policy before building, because a layer on top would leave the original readable underneath.

## Impact
- `ops/local/` holds the Compose file and migration image; `scripts/setup/` the command; `scripts/ops/skills/` the skill installer; `.github/workflows/publish-images.yml` the publishing.
- Agents in the cloud can't reach a local install. Google Cloud stays the route for them.
- Hermes still uses the older Compose projects, on the same ports.

## Follow-Ups
- Sync of Drive documents into the local graph still needs a separate Google sign-in. It is the next piece.
- Images are not published yet. The owner must run the workflow, then make each package public by hand: [publish the Docker images](../../runbook/docker/publish_images.md).
- Tested on macOS arm64 only: migrations, a run claimed and finished without an OpenRouter key, data kept across down and up, backup and restore, update, the gateway, the skills installer, and the Google sign-in and script deployment on a fresh Pipeline copy. `scripts/ci/check_install.sh` repeats the local part and runs on GitHub for Linux on amd64 and arm64. Published images, sync and topics are untested.
- Try the whole route on a fresh computer and Google account.
