# Install and run Horology on your computer

`./horology setup` starts Horology's services on your computer, connects Claude Code and Codex to them, installs the skills and guides you through deploying the workspace script. Everything runs in Docker and listens only on `127.0.0.1`. You don't need a Neon or Google Cloud account.

It sets up:

| Part | What it is |
| --- | --- |
| Postgres 16 with pgvector | Your database, in a Docker volume. It has no port on your computer |
| Migrate | Creates or updates the tables, then exits |
| Document graph | Records runs, and finds what has been researched and decided. `http://127.0.0.1:8765/mcp` |
| Gateway, optional | Capped web search, page reading and private pages. `http://127.0.0.1:8767/mcp` |

**Tested so far:** macOS on Apple silicon only: the migrations, recording a run, keeping data across a restart, backup, restore, update, the gateway and the skills installer. The `script` step signed in to Google and deployed to a fresh copy of the Pipeline. Linux, Intel and AMD computers, downloading published images, the document sync and topics are untested.

Agents in the cloud can't reach your computer. For those, use [your own Google Cloud](../gcp/mcp_deployment.md).

## Prerequisites

- Git, and Node.js 22 or later. The command itself runs on Node.js 20, but the workspace script needs 22.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), or Docker with Compose v2, running.
- Python 3, for the skills step.
- Claude Code, Codex, or both.
- A copy of the starter Pipeline and its Script ID, for the workspace script: steps 1 to 3 of [Copy the Pipeline](setup.md#1-copy-the-pipeline-and-open-your-workspace).

## Install

```bash
git clone https://github.com/Welladino/Horology.git
cd Horology
./horology setup
```

To include the gateway, run `./horology setup --with-gateway`.

| Step | What it does |
| --- | --- |
| `check` | Checks Node.js, Docker, Compose and the ports |
| `env` | Creates `ops/local/.env` with new random passwords, and asks for a workspace name. The name starts with a letter and uses lowercase letters, digits and hyphens. Existing passwords are never changed or printed |
| `services` | Downloads the images, or builds them if it can't, then starts the services |
| `connect` | Adds the document graph to Claude Code and Codex. If one already has it at another address, it's left alone and you get the commands to switch. You add the gateway yourself, because its command holds a private token |
| `skills` | Installs four Horology plugins in each program you have |
| `script` | Asks for your Script ID, then deploys the workspace script. You sign in to Google. With `--yes` it only prints the commands to run |
| `finish` | Says what to do on the workspace's MCP and Set up pages |

The images aren't published yet, so the first install builds them on your computer. That takes longer than a download.

**Expected result:** every step is done or waiting on you, with what to do next. Run `./horology setup` again after a waiting step. It checks what is already done and carries on from there.

| Exit code | Meaning |
| --- | --- |
| 0 | Everything is done |
| 2 | A step is waiting for you |
| 1 | A step failed |

### Options

| Option | Use |
| --- | --- |
| `--yes` | Ask nothing. Steps that need a person are reported as waiting |
| `--json` | Print one JSON object on stdout, for an agent or script |
| `--with-gateway` | Start the gateway too |
| `--skip a,b` and `--only a,b` | Leave out, or run only, the named steps |
| `--graph-port N` and `--gateway-port N` | Use other ports |
| `--project NAME` | Use another Docker project name. The default is `horology-local` |
| `--env-file PATH` and `--state-file PATH` | Keep the settings or progress file elsewhere |

### Skills

The plugins are built into `plugins/dist/local/` and installed from there, as a local marketplace named `horology-local`. They can't be installed straight from GitHub, because the supervisor's dispatch file is added when they are built.

- Start a new Claude Code or Codex session after installing.
- After `git pull`, refresh them with `./horology setup --only skills`.
- Rerunning turns a Horology plugin you had disabled back on.
- Skills you also uploaded to claude.ai or ChatGPT may appear twice.

### Passwords and keys

All passwords are in `ops/local/.env`, which only your user account can read and Git ignores. Don't share it or paste it into a chat. Keep a copy with your backups: if this file is lost, new passwords won't open the existing database.

`OPENROUTER_API_KEY` is optional. Without it, agents can still claim and finish runs, but searching the graph returns an error. To add it, type it into `ops/local/.env` yourself and run `./horology setup --only services`.

## Check it

```bash
./horology status
```

```bash
curl -s -m 5 -o /dev/null -w '%{http_code}\n' -H 'Content-Type: application/json' -d '{}' http://127.0.0.1:8765/mcp
```

`400` means the document graph is up; it refuses a request that isn't from an MCP client. Don't leave out `-d '{}'`: a plain request can wait forever.

## Sync your documents

The command doesn't set up the sync that reads your Document Index and Drive documents into the graph. It needs a separate Google sign-in, and is the next piece to build. The [existing sync steps](../mcp/document_graph_server.md#running-the-sync-job-locally) are written for the older manual setup and haven't been tried with this database.

## Stop and start

```bash
./horology stop
```

This stops the services and keeps your data. Start them again with `./horology setup`.

## Update

```bash
./horology backup
git pull
./horology update
./horology setup --only skills
```

`update` gets the newest images, or builds them, then updates the database and restarts. The backup needs the services running.

Then update the workspace script: [updating to a new release](setup.md#updating-to-a-new-release).

## Back up and restore

```bash
./horology backup
```

It saves a `.sql` file in `ops/local/backups/`, which Git ignores, and prints its name. The services must be running. The file holds your private data. Copy it somewhere safe outside this folder, with a copy of `ops/local/.env`.

There is no restore command. These steps were tested on macOS, on a running install and on a fresh one.

On a new computer, run `./horology setup` first. The backup needs the database logins setup makes. New passwords are fine here, because the backup doesn't hold them.

> **Warning: restoring replaces the data in your database** with the backup. Make a new backup first.

With your own file name in place of `FILE`:

```bash
docker compose -p horology-local --env-file ops/local/.env -f ops/local/compose.yaml --profile gateway stop document-graph gateway
docker compose -p horology-local --env-file ops/local/.env -f ops/local/compose.yaml exec -T postgres psql -U horology_owner -d horology -v ON_ERROR_STOP=1 --single-transaction < ops/local/backups/FILE.sql
./horology setup --only services
```

The restore is one transaction, so an error leaves the database as it was.

## Uninstall

`./horology stop` is enough if you may come back. To remove the services but keep the data:

```bash
docker compose -p horology-local --env-file ops/local/.env -f ops/local/compose.yaml --profile gateway down
```

> **Warning: this permanently deletes your database**, including run history and saved documents. Make a backup first and check the file exists. It can't be undone.

```bash
docker compose -p horology-local --env-file ops/local/.env -f ops/local/compose.yaml --profile gateway down --volumes
```

Only delete `ops/local/.env` after deleting the volume. Then remove the connections with `claude mcp remove horology-document-graph` and `codex mcp remove horology-document-graph`, and the same for `horology` if you added the gateway. Your Google Sheets, Drive files and workspace script are not touched.

## Move from an older manual install

An older install uses the Compose projects `horology-document-graph-mcp` and `horology-mcp-gateway` on the same ports, 8765 and 8767. The command doesn't stop them or copy their data.

- **Try the new one beside it:** `./horology setup --graph-port 18765 --gateway-port 18767`. Claude Code and Codex stay connected to the old install, and setup prints the commands to switch them.
- **Replace it:** stop the old containers with the same Compose files you started them with, without `--volumes`, then run `./horology setup`:

  ```bash
  docker compose -f mcp-servers/document-graph/compose.yaml down
  docker compose -f mcp-servers/mcp-gateway/compose.yaml down
  ```

The new database starts empty. If your old install uses Neon, its data stays in Neon. Hermes joins the older containers' network, so keep the older install if you use Hermes.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| Docker isn't running | Open Docker Desktop, wait until it's ready, and run setup again |
| A port is in use | Stop the program using it, or choose another with `--graph-port` or `--gateway-port` |
| Images can't be downloaded | Expected until they are published. Setup builds them instead |
| The settings file is missing but a database exists, or password authentication failed | Put back the original `ops/local/.env`. If it's lost, `--project NAME` starts a separate, empty install |
| Python 3 is missing | Install it, then run `./horology setup --only skills` |
| The graph doesn't answer | Read its log with the command below |
| Google sign-in or script problems | [If setup stops](setup.md#1-copy-the-pipeline-and-open-your-workspace) |

```bash
docker compose -p horology-local --env-file ops/local/.env -f ops/local/compose.yaml logs --tail 50 migrate document-graph
```
