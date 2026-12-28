# Operations

Everything used to run and look after Horology, grouped by what it works on:

| Folder | What it holds |
| --- | --- |
| `local/` | The Docker setup for the document graph and the gateway on this computer. `./horology setup` uses it, and keeps its private settings here in `.env`. |
| `computer-runner/` | The program that starts agents from the website |
| `hermes/` | Sets up Hermes in Docker and applies its profiles. The image and profiles are in the top-level `hermes/` folder. |
| `gcp/` | Releases the MCP services to Cloud Run (`docs/runbook/gcp/mcp_deployment.md`), with the Google Cloud build, permission, monitoring and cleanup settings |
| `mcp/` | Manages who can use the MCP services, registers protected pages and checks the live services |
| `claude/` | Builds the Claude skill packages, and holds the Claude supervisor's dispatch adapter |
| `codex/` | Builds the Codex plugins from each plugin's settings in `codex/plugins/<plugin>/`, and holds the Codex supervisor's dispatch adapter |
| `skills/` | Installs the skills in Claude Code and Codex on this computer. `./horology setup` uses it. |

The code behind `./horology setup` is in `scripts/setup/`. Checks run before a release are in `scripts/ci/`, `scripts/security/` and `scripts/testing/`. Each MCP service's own code and `Dockerfile` are in `mcp-servers/`.
