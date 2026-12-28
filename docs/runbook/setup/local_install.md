# Install and run Horology on your computer

`./horology setup` starts Horology's document graph on your computer, keeps its records in your own Neon database, and installs the skills in Claude Code and Codex. The service listens only on `127.0.0.1`.

## What you get, and what needs the cloud

| | On your computer | [Your own Google Cloud](../gcp/own_cloud.md) |
| --- | --- | --- |
| Record runs, reserve IDs, check register changes, look back on past runs | Yes | Yes |
| Save and search notes agents write | Yes, with an OpenRouter key | Yes |
| Search your Drive documents, topics and entities | No | Yes |
| Agents in the cloud can reach it | No | Yes |

Start on your computer. The cloud setup can use the same Neon database later, so your records stay.

## Prerequisites

- Git, and [Node.js](https://nodejs.org) 22 or later.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), or Docker with Compose v2, running.
- A free [Neon](https://console.neon.tech) account.
- Python 3, for the skills.
- Claude Code, Codex, or both.

`./horology check` lists what is missing, all at once, and changes nothing. On Windows, use Git Bash for the commands here, or type `.\horology.cmd` instead of `./horology` in PowerShell.

## Install

1. In the Neon Console, create a project. Choose **Connect** and copy the connection string.
2. Get the code:

   ```bash
   git clone https://github.com/Welladino/Horology.git
   cd Horology
   ```
3. Run `./horology database` in your own terminal and paste the connection string when it asks. It stays hidden. The command signs in to the database to check it, and saves it in `scripts/ops/local/.env` only if that works.
4. Run `./horology setup`. It creates the tables, builds and starts the document graph, and installs the skills. The first build can take a few minutes.
5. Run the connection command it prints for Claude Code or Codex. You do this once.
6. Start a new Claude Code or Codex session.

**Expected result:** setup ends with `The document graph is running at http://127.0.0.1:8765/mcp`. Save that address on the workspace's **MCP** page once your [workspace script](setup.md#1-copy-the-pipeline-and-publish-its-script) is deployed.

| Exit code | Meaning |
| --- | --- |
| 0 | Done |
| 2 | Waiting for you: the connection string isn't saved, or `./horology database` was run without a keyboard, such as by an agent |
| 1 | Something failed. The reason is on the screen |

## Settings

Everything is in `scripts/ops/local/.env`, which only your user account can read and Git ignores. Don't share it or paste it into a chat. Run `./horology setup` after changing it.

| Setting | Use |
| --- | --- |
| `NEON_DATABASE_URL` | Your connection string. Change it with `./horology database`. Only the step that creates the tables uses it |
| `OPENROUTER_API_KEY` | Optional. Lets agents save and search notes |
| `HOROLOGY_WORKSPACE` | Your workspace's name. Choose it before the first setup |
| `HOROLOGY_GRAPH_PORT` | Change it if another program uses 8765 |
| The rest | Made by setup. Keep them, because your database knows these passwords |

## Check it

```bash
curl -s -m 5 -o /dev/null -w '%{http_code}\n' -H 'Content-Type: application/json' -d '{}' http://127.0.0.1:8765/mcp
```

`400` means the document graph is up. It refuses a request that isn't from an MCP client. Don't leave out `-d '{}'`: a plain request can wait forever.

## Stop, start and update

```bash
./horology stop
```

Start it again with `./horology setup`. To update:

```bash
git pull
./horology setup
```

Then update the workspace script: [updating to a new release](setup.md#updating-to-a-new-release).

Your records are in Neon, so there is nothing to back up on this computer except `scripts/ops/local/.env`. Neon keeps a history you can restore from; how far back it goes depends on your plan.

## Uninstall

```bash
docker compose -p horology-local --env-file scripts/ops/local/.env -f scripts/ops/local/compose.yaml --profile gateway down
```

This removes the containers and leaves the data in Neon. Remove the connections with `claude mcp remove horology-document-graph` and `codex mcp remove horology-document-graph`.

> **Warning: deleting the Neon project permanently deletes your run history and saved notes.**

## Troubleshooting

| Problem | What to do |
| --- | --- |
| "This computer still needs" Docker | Open Docker Desktop, wait until it's ready, and run the command again |
| Neon did not accept it, or could not sign in to the database | Copy the connection string from Neon again, with its password shown, and run `./horology database` |
| The database already has a `horology_graph` login with another password | You used this Neon project before. Put the old `GRAPH_DB_PASSWORD` in `scripts/ops/local/.env`, or create a new Neon project |
| The port is in use | Stop the other program, such as an older Horology container, or change `HOROLOGY_GRAPH_PORT` |
| An agent says `needs_cloud` | Importing Drive documents and building topics need [your own Google Cloud](../gcp/own_cloud.md) |
| The skills were not installed | Install Python 3 and run setup again |

To read the log:

```bash
docker compose -p horology-local --env-file scripts/ops/local/.env -f scripts/ops/local/compose.yaml logs --tail 50 migrate document-graph
```
