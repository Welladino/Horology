"""Outbound, single-consumer prototype. The item session owns its finish_run."""
import asyncio
import json
import os
import re
from pathlib import Path


def ready(item, pipeline_id):
    return (str(item.get("ID")) == pipeline_id and item.get("Agent status") == "Ready"
            and item.get("Agent type") == "Claude Code"
            and item.get("Run location") in ("", "Local")
            and item.get("Status") != "Awaiting decision")


async def process_one(queue, graph, launch):
    request = await queue("poll")
    if not request:
        return
    pipeline_id = request["id"]
    if not re.fullmatch(r"[1-9]\d{0,9}", pipeline_id):
        raise ValueError("Invalid item ID")
    ticket = {"id": pipeline_id, "ticket": request["ticket"]}

    async def report(state, message, **fields):
        await queue("report", **ticket, state=state, message=message, **fields)

    if not ready(await queue("read", **ticket), pipeline_id):
        await report("released", "Readiness or assignment changed.")
        return
    history = await graph("list_runs", pipeline_id=int(pipeline_id), since_hours=24)
    if any(r["status"] in ("claimed", "running") and not r["expired"] for r in history):
        await report("released", "Another run holds this item.")
        return
    claim = await graph("claim_item", pipeline_id=int(pipeline_id), agent_type="Claude Code",
                        run_location="Local", kind="run")
    if claim["claimed"] is False:
        await report("released", "Claim declined by the supervisor.", runId=claim.get("run_id", ""))
        return
    run_id = claim["run_id"]
    if claim["claimed"] is not True or not re.fullmatch(r"R-[1-9]\d*", run_id):
        raise ValueError("Unexpected claim response")
    if not ready(await queue("read", **ticket), pipeline_id):
        await graph("finish_run", run_id=run_id, status="released", notes="Assignment changed before launch.")
        await report("released", "Assignment changed before launch.", runId=run_id)
        return
    await report("claimed", "Claim obtained.", runId=run_id)
    try:
        session = await launch(pipeline_id, run_id)
    except OSError:
        await graph("finish_run", run_id=run_id, status="failed", notes="Could not start the local Claude CLI.")
        await report("failed", "Could not start the local Claude CLI.", runId=run_id)
        return
    # A CLI exit cannot certify item completion. Follow the durable record.
    history = await graph("list_runs", pipeline_id=int(pipeline_id), since_hours=24)
    record = next((r for r in history if r["run_id"] == run_id), {})
    await report("failed" if record.get("status") == "failed" else "review",
                 "Run record: " + record.get("status", "unconfirmed") + ". Inspect before requesting more work.",
                 runId=run_id, closed=record.get("status") in ("done", "released"), sessionLink=record.get("session_link") or session or "")


async def claude_local(pipeline_id, run_id):
    # Only supervisor identifiers enter the fixed prompt. The queue cannot choose
    # a working directory, executable, flag, environment variable, or command.
    prompt = f"Use the horology-supervisor skill in item mode for Pipeline item {pipeline_id}, run {run_id}."
    env = {k:v for k,v in os.environ.items() if not k.startswith("HOROLOGY_WORKER_")}
    proc = await asyncio.create_subprocess_exec(
        "claude", "-p", prompt, "--permission-mode", "auto", "--output-format", "json",
        cwd=Path(__file__).resolve().parents[4], env=env,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
    output, _ = await proc.communicate()
    try:
        data = json.loads(output)
        return data.get("session_id", "") if isinstance(data, dict) else ""
    except ValueError:
        return ""
