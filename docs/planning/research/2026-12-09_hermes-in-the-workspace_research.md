# Research Brief

## Topic
- hermes-in-the-workspace

## Question
- How should the workspace app show, check and start Hermes, the optional local Docker runtime with Coordinator, Operator and Explorer, without crowding the Computers page or handling Hermes credentials?
- Should the same deeper checks exist for Claude Code and Codex, in preparation for the later skills change?

## Summary
- Hermes becomes a third local agent on the Computers page, with the same row as Claude Code and Codex. Its Location is the `docker` command, because the runner reaches Hermes only through `docker exec`.
- Each agent row gets a **Checks** link that opens the existing right-hand panel with that agent's checklist and a **Check now** button. The runner runs the deeper checks only when asked; it never sets anything up.
- **Request run** on a Hermes item makes the runner claim the run as today and send Coordinator one fixed message. Coordinator dispatches through Kanban as it already does. The ticket closes as soon as the Kanban task exists, and the panel shows the task.
- Composio and Modal stay set up in their own dashboards and in Hermes. The app gives short guided fixes and links; no key passes through Apps Script or the sheets.

Mockup: Hermes in the workspace. The mockups were removed on 24 Dec 2026 and remain in git history.

## Sources
- `frontend/src/views/Computers.vue`, `frontend/src/features/runState.js`, `frontend/src/components/ItemDetail.vue`
- `google_appscript/pipeline-decisions/src/LocalRuns.js`
- `scripts/ops/local_worker/agents.py`, `worker.py`, `poll.py`
- `scripts/ops/hermes/horology_supervisor_dispatch.md`, `scripts/ops/hermes/bootstrap.sh`
- Hands-on checks on 09/12/2026 against Hermes v0.22.5 in `horology-hermes`, Claude Code and the Codex plugin cache, recorded below.

## Findings

### What the runner can learn, tested on 09/12/2026
| Check | Command | Result seen |
| --- | --- | --- |
| Docker running | `docker info --format '{{.ServerVersion}}'` | `29.8.0` |
| Hermes container up | `docker inspect -f '{{.State.Running}}' horology-hermes` | `true` |
| Hermes version | `hermes --version` in the container | `Hermes Agent v0.22.5` |
| Profiles and gateways | `hermes profile list` | Coordinator, operator, explorer, all gateways `running` |
| Connections per profile | `hermes -p <profile> mcp list`, then `mcp test <name>` for each enabled one | Composio ✓; document graph fails with "requires browser authorization"; GitHub 401 |
| Modal | `modal app list` with Explorer's `.env` loaded | exit 0 |
| Skills current | installed `horology-supervisor/SKILL.md` against the repository copy | both paths found |
| Claude Code connectors | `claude mcp list` | Horology document graph and tools: `✔ Connected` |
| Claude Code skills | `claude plugin list`; run start record | no Horology plugins; runs read skills from the checkout |
| Codex skills | `~/.codex/plugins/cache/*/horology-*` | `horology-specialists` present |

`mcp test` returns exit 0 even when it fails, so the runner reads the `✓ Connected` or `✗` line, and treats "browser authorization" as **sign in again** rather than broken.

### A Terminal `claude` run does not see claude.ai skills
Asked from both the Horology folder and an empty folder, a `claude -p` run listed no Horology skills. Its startup record showed none either. The same run with `--plugin-dir` loaded all seven workflow skills. App-started runs work today only because the runner's fixed prompt tells the agent to read `SKILL.md` from the checkout. Installing the skills as Claude Code plugins is left to the later skills change; the Claude Code checklist reports it as a note, not a failure, until then.

### Starting a Hermes run
The dispatch adapter already has Coordinator create one Operator Kanban task per item, chain Explorer and continuation tasks, and name every task `Pipeline <ID> · …`. Operator claims only when the task has no run ID. So the runner can keep its own claim step and pass the run ID through:

1. The runner claims `R-n` as Hermes/Local, exactly as it does for Claude Code and Codex.
2. It runs `docker exec --user hermes horology-hermes hermes chat -q <fixed prompt> --oneshot -Q` (the default profile is Coordinator). The prompt names only the Pipeline ID and run ID and asks for the Kanban task ID.
3. Coordinator creates the Operator task with "run ID `R-n` is already claimed; use it". It still skips an item that already has an open task.
4. The runner reports the ticket with the Kanban task ID and closes it. Operator owns `finish_run`, as it does now.

The fixed prompt carries no free text from the queue, the same rule as the existing launchers.

### Composio session URLs
Both tracked Hermes configs held the founder's Composio session URLs in a public repository, and every user's bootstrap would have used them. Hermes expands `${VAR}` in every config string, including `url`. The URLs now come from `COMPOSIO_COORDINATOR_URL` and `COMPOSIO_OPERATOR_URL` in the ignored profile `.env` files (done 09/12/2026, both connections re-tested). The old URLs stay in Git history; replacing them with new Composio sessions makes that history harmless.

### Options for the deeper checks
| Option | Verdict |
| --- | --- |
| Expand the checklist under the row | Crowds the page with three agents |
| A sub-page per computer | More navigation than eight to twelve checks need |
| **The existing right-hand panel** | Recommended. The Item page already uses the same split layout |

### Options for Composio and Modal setup
| Option | Verdict |
| --- | --- |
| Docs links only | User has to work out which step failed |
| **Guided fix per failed check** | Recommended: two to four steps, a copy-ready command or a dashboard link, then Check now |
| App creates sessions and tokens | Rejected: keys would pass through Apps Script and Sheets |

## Recommendation
- **Runner** (`agents.py`): add Hermes with command `docker`. Basic checks stay automatic (found, version, running). A `details` list per agent runs only on Check now: `{key, group, label, level: ok|warn|bad|note, message}`. Fix text lives in the frontend by `key`, so the runner sends no instructions or links.
- **Runner** (`worker.py`): a `hermes_local` launcher as above; the report carries `kanbanTask`.
- **Apps Script** (`LocalRuns.js`): accept Hermes with command `docker`; store `details` and `detailsAt`; `requestLocalCheck(deviceId)` sets a flag that the next `next` reply returns as `checkNow`; store `kanbanTask` on the request.
- **Frontend**: a Checks link on each row opens the panel; the panel has Check now and the last-checked time. `runState.js` accepts Hermes. The run panel shows the Kanban task. Set up step 3 gains an optional Hermes column; the Guide explains the three profiles.
- **Dispatch adapter**: accept a run ID from the message and pass it to Operator.
- **Order**: config tidy-up (done), runner and Apps Script, frontend, then one real Hermes run on a test item.

## Open Questions
- How long Coordinator's one-shot dispatch takes in practice; the launcher allows 10 minutes.
- Whether Operator should extend the run claim for chains longer than the two-hour claim window.
- Codex Terminal checks could not be tried here: no `codex` command is on this Mac's PATH. The plugin-cache check works without it.
- Composio session replacement is the user's step in the Composio dashboard.
