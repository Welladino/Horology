# Your own MCP services, and no built-in identifiers

**Date:** 2026-12-25
**Status:** Implemented, not yet released

## Decisions

- **Share for me is removed**, with the access request it fed. It gave the founder's sync account access to other people's sheets, which doesn't fit self-hosting.
- **Local first.** A new owner starts the document graph on their own computer. Google Cloud is a later upgrade. The trade-off is that cloud agents can't reach a service on a computer.
- **The gateway is optional.** Set up needs only the document graph.
- **No live identifiers in the app, skills or runner.** Each came from the time when there was one workspace.

## What changed

| Area | Change |
| --- | --- |
| MCP page | Keeps the owner's own addresses (`mcp.addresses`), checks the cloud ones, shows the Claude Code and Codex commands |
| Set up page | Four required steps instead of five; the document graph step is done when it has an address |
| Script | No built-in Pipeline ID or web app address; `shareSetupFiles`, `recordMcpAccessRequest` and `setMcpAccessStatus` removed; `saveMcpAddress` added; release 2 |
| Skills | No workbook links; `locations.md` says how to find the workspace |
| Computer runner | Takes the graph address from the MCP page, or `HOROLOGY_GRAPH_URL`; a saved sign-in is used only for the address it was made for |
| Hermes | `HOROLOGY_GRAPH_URL` and `HOROLOGY_GATEWAY_URL` in the profile `.env` files; the bootstrap stops if the graph address is missing |
| ClickUp Sync | Workspace link comes from the optional `WORKSPACE_URL` Script Property |

## Left as they are

The deployment files for the founder's own Google Cloud (`cloudbuild.yaml`, `scripts/ops/gcp/`, `ops/gcp/`, `policy.cloud.json`, `docs/runbook/gcp/`) still name that project. They belong with the later cloud upgrade. Old values also stay in Git history and in dated planning files.

Background: [faster install brief](../research/2026-12-25_faster-install_research.md).
