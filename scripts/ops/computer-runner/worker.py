"""Outbound, single-consumer prototype. The item session owns its finish_run."""
import asyncio
import json
import os
import re
from pathlib import Path


def ready(item, pipeline_id, agent_type):
    return (str(item.get("ID")) == pipeline_id and item.get("Agent status") == "Ready"
            and item.get("Agent type") == agent_type
            and item.get("Run location") in ("", "Local")
            and item.get("Status") != "Awaiting decision")


HEARTBEAT_SECONDS = 60


async def heartbeat(queue, seconds=HEARTBEAT_SECONDS):
    # Keeps the computer shown as connected while a long run holds the loop.
    while True:
        await asyncio.sleep(seconds)
        try:
            await queue("ping")
        except Exception:  # nosec B110: a missed check-in must not stop the run
            pass


async def process_one(queue, graph, launchers, request=None, programs=None, on_claim=None, resume=""):
    """Handle one ticket. `request` comes from the `next` action; without it the queue is polled.
    `programs` maps each agent to the executable this computer checked; by default the command name.
    `on_claim` is told the run ID as soon as the graph grants it.
    `resume` is a run this computer claimed earlier and never started; if it is still claimed, it is used
    instead of a new claim.
    If anything goes wrong, the run and the ticket are closed as failed and the error is raised."""
    if request is None:
        request = await queue("poll")
    if not request:
        return
    pipeline_id = request["id"]
    if not re.fullmatch(r"[1-9]\d{0,9}", pipeline_id):
        raise ValueError("Invalid item ID")
    ticket = {"id": pipeline_id, "ticket": request["ticket"]}
    # Once the agent has started, its session owns finish_run, so an error after that only closes the ticket.
    state = {"run_id": "", "closed": False, "launched": False}

    async def report(new_state, message, **fields):
        await queue("report", **ticket, state=new_state, message=message, **fields)
        state["closed"] = True

    try:
        await _process(queue, graph, launchers, request, programs, ticket, report, state, on_claim, resume)
    except Exception as error:
        if not state["closed"]:
            message = "The runner hit an error: " + str(error)[:300]
            run_id = state["run_id"]
            for step in ((lambda: graph("finish_run", run_id=run_id, status="failed", notes=message))
                         if run_id and not state["launched"] else None,
                         lambda: queue("report", **ticket, state="failed", message=message,
                                       **({"runId": run_id} if run_id else {}))):
                if step:
                    try:
                        await step()
                    except Exception:  # nosec B110: the original error is raised below
                        pass
        raise


async def _process(queue, graph, launchers, request, programs, ticket, report, state, on_claim, resume):
    pipeline_id = ticket["id"]

    # Tickets from before agent routing was added were only issued for Claude Code.
    agent_type = request.get("agentType", "Claude Code")
    if not isinstance(agent_type, str) or agent_type not in launchers:
        await report("released", "Unsupported local agent type.")
        return
    if not ready(await queue("read", **ticket), pipeline_id, agent_type):
        await report("released", "Readiness or assignment changed.")
        return
    history = await graph("list_runs", pipeline_id=int(pipeline_id), since_hours=24)
    held = [r for r in history if r["status"] in ("claimed", "running") and not r["expired"]]
    if resume and [r["run_id"] for r in held] == [resume] and held[0]["status"] == "claimed":
        claim = {"claimed": True, "run_id": resume}
    elif held:
        await report("released", "Another run holds this item.")
        return
    else:
        claim = await graph("claim_item", pipeline_id=int(pipeline_id), agent_type=agent_type,
                            run_location="Local", kind="run")
    if claim["claimed"] is False:
        await report("released", "Claim declined by the supervisor.", runId=claim.get("run_id", ""))
        return
    run_id = claim["run_id"]
    if claim["claimed"] is True and isinstance(run_id, str) and re.fullmatch(r"R-[1-9]\d*", run_id):
        state["run_id"] = run_id
        if on_claim:
            on_claim(run_id)
    if claim["claimed"] is not True or not re.fullmatch(r"R-[1-9]\d*", run_id):
        raise ValueError("Unexpected claim response")
    if not ready(await queue("read", **ticket), pipeline_id, agent_type):
        await graph("finish_run", run_id=run_id, status="released", notes="Assignment changed before launch.")
        await report("released", "Assignment changed before launch.", runId=run_id)
        return
    program = DEFAULT_PROGRAMS[agent_type] if programs is None else programs.get(agent_type, "")
    if not program:
        message = f"{agent_type} was not found at its saved location on this computer. Check the Computers page."
        await graph("finish_run", run_id=run_id, status="failed", notes=message)
        await report("failed", message, runId=run_id)
        return
    await report("claimed", "Claim obtained.", runId=run_id)
    state["closed"] = False  # "claimed" is not a final state; it still needs an outcome.
    beat = asyncio.create_task(heartbeat(queue))
    state["launched"] = True
    try:
        session = await launchers[agent_type](pipeline_id, run_id, program)
    except (OSError, asyncio.TimeoutError) as error:
        detail = str(error) if agent_type in HANDOFF and isinstance(error, OSError) else ""
        message = f"Could not start the local {agent_type} CLI." + (" " + detail if detail else "")
        await graph("finish_run", run_id=run_id, status="failed", notes=message)
        await report("failed", message, runId=run_id)
        return
    finally:
        beat.cancel()
    if agent_type in HANDOFF:
        if not session:
            message = "Hermes Coordinator did not create a Kanban task. Check the Hermes dashboard, then request the run again."
            await graph("finish_run", run_id=run_id, status="released", notes=message)
            await report("failed", message, runId=run_id)
            return
        await report("review", "Sent to Hermes Coordinator. Operator works on it as Kanban task " + session
                     + "; its run record shows when it finishes.", runId=run_id, kanbanTask=session)
        return
    # A CLI exit cannot certify item completion. Follow the durable record.
    history = await graph("list_runs", pipeline_id=int(pipeline_id), since_hours=24)
    record = next((r for r in history if r["run_id"] == run_id), {})
    await report("failed" if record.get("status") == "failed" else "review",
                 "Run record: " + record.get("status", "unconfirmed") + ". Inspect before requesting more work.",
                 runId=run_id, closed=record.get("status") in ("done", "released"), sessionLink=record.get("session_link") or session or "")


def item_prompt(pipeline_id, run_id):
    # Only supervisor identifiers enter the fixed prompt. The queue cannot choose
    # a working directory, executable, flag, environment variable, or command.
    return (f"Read plugins/horology-workflows/skills/horology-supervisor/SKILL.md and use it in item mode "
            f"for Pipeline item {pipeline_id}, run {run_id}. The worker already obtained this run claim; "
            "use that run ID and do not dispatch other items. Read the referenced workflow and specialist skills from this checkout.")


async def run_cli(*args):
    env = {k:v for k,v in os.environ.items() if not k.startswith("HOROLOGY_WORKER_")}
    proc = await asyncio.create_subprocess_exec(
        *args, cwd=Path(__file__).resolve().parents[3], env=env, stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
    output, _ = await proc.communicate()
    return output


async def claude_local(pipeline_id, run_id, program="claude"):
    output = await run_cli(
        program, "-p", item_prompt(pipeline_id, run_id), "--permission-mode", "auto", "--output-format", "json")
    try:
        data = json.loads(output)
        return data.get("session_id", "") if isinstance(data, dict) else ""
    except ValueError:
        return ""


async def codex_local(pipeline_id, run_id, program="codex"):
    output = await run_cli(
        program, "exec", "--json", "--sandbox", "workspace-write", "-c", 'approval_policy="never"',
        item_prompt(pipeline_id, run_id))
    for line in output.splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if isinstance(event, dict) and event.get("type") == "thread.started":
            thread_id = event.get("thread_id")
            if isinstance(thread_id, str) and thread_id:
                return thread_id
    return ""


def hermes_prompt(pipeline_id, run_id):
    # Only identifiers enter the message, as for the other launchers. Coordinator dispatches;
    # Operator does the work under the run this runner already claimed.
    return (f"Use the horology-supervisor skill in dispatch mode for Pipeline item {pipeline_id} only. "
            f"The workspace's local runner already claimed run {run_id} for it as Hermes/Local. "
            f"Create the Operator Kanban task with that run ID, telling Operator it is already claimed "
            "and not to claim again, unless an open task for this item already exists. "
            "Reply with only the Kanban task ID, or NONE and the reason.")


async def hermes_local(pipeline_id, run_id, program="docker"):
    """Send Coordinator one fixed message. Returns the Kanban task ID once Hermes's own board
    confirms a task for this item, or "" if Coordinator created none."""
    from agents import HERMES_BIN, HERMES_CONTAINER, hermes_status
    running, _, problem = await asyncio.to_thread(hermes_status, program)
    if not running:
        raise OSError(problem + " Check Hermes on the Computers page.")
    hermes = [program, "exec", "--user", "hermes", HERMES_CONTAINER, HERMES_BIN]
    reply = (await asyncio.wait_for(run_cli(*hermes, "chat", "-q", hermes_prompt(pipeline_id, run_id),
                                            "--oneshot", "-Q"), timeout=600)).decode(errors="replace")
    match = re.search(r"\bt_[0-9a-f]{6,}\b", reply)
    if not match or re.search(r"\bNONE\b", reply):
        return ""
    # The reply is model text, so the task is checked on the board before it is reported.
    shown = (await run_cli(*hermes, "kanban", "show", match.group(0))).decode(errors="replace")
    return match.group(0) if f"Pipeline {pipeline_id} " in shown else ""


LOCAL_LAUNCHERS = {"Claude Code": claude_local, "Codex": codex_local, "Hermes": hermes_local}
DEFAULT_PROGRAMS = {"Claude Code": "claude", "Codex": "codex", "Hermes": "docker"}
# Agents whose launcher only hands the item on. The run carries on elsewhere and its own
# session calls finish_run, so the ticket closes once the hand-off is confirmed.
HANDOFF = {"Hermes"}
