"""Run inside the document-graph container by check_install.sh: use the graph as an agent would.

`claim` claims and finishes a run; `find` checks that run is still there.
"""
import asyncio
import json
import sys

from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

ITEM = 901


async def main(action):
    async with streamable_http_client("http://127.0.0.1:8765/mcp") as (read, write), ClientSession(read, write) as mcp:
        await mcp.initialize()

        async def call(tool, **arguments):
            result = await mcp.call_tool(tool, arguments)
            text = " ".join(getattr(part, "text", "") for part in result.content)
            if result.is_error:
                raise SystemExit(f"{tool} failed: {text}")
            return result.structured_content or json.loads(text)
        if action == "claim":
            claim = await call("claim_item", pipeline_id=ITEM, agent_type="Claude Code")
            await call("finish_run", run_id=claim["run_id"], status="done", notes="Install check")
        runs = await call("list_runs", pipeline_id=ITEM, since_hours=1)
        if "R-" not in json.dumps(runs):
            raise SystemExit("The run is not in the history")
        if (await call("sync_graph")).get("reason") != "needs_cloud":
            raise SystemExit("sync_graph should say it needs the cloud setup")
        print("The run is recorded")


asyncio.run(main(sys.argv[1]))
