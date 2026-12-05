"""Run in the foreground. All connections originate from the worker."""
import asyncio
import os
import re
from urllib.parse import urlparse

from worker import LOCAL_LAUNCHERS, process_one

GRAPH = "https://document-graph-366292507424.us-central1.run.app/mcp"


async def main():
    if os.getenv("HOROLOGY_WORKER_ENABLE") != "1":
        raise SystemExit("Local dispatch disabled.")
    import httpx
    import httpx2
    from mcp import ClientSession
    from mcp.client.streamable_http import streamable_http_client

    url = os.environ["HOROLOGY_WORKER_WEB_URL"]
    if not re.fullmatch(r"https://script\.google\.com/(?:a/macros/[\w.-]+|macros)/s/[\w-]+/exec", url):
        raise ValueError("Expected an Apps Script execution URL")
    async with httpx.AsyncClient(timeout=45) as web, httpx2.AsyncClient(headers={
        "Authorization": "Bearer " + os.environ["HOROLOGY_WORKER_GRAPH_OAUTH"]
    }) as http, streamable_http_client(GRAPH, http_client=http) as (read, write), ClientSession(read, write) as mcp:
        await mcp.initialize()

        async def graph(name, **args):
            result = await mcp.call_tool(name, args)
            if result.is_error or result.structured_content is None:
                raise RuntimeError("Graph operation could not be confirmed: " + name)
            data = result.structured_content
            return data.get("result", data)

        async def queue(action, **args):
            response = await web.post(url, headers={
                "Authorization":"Bearer " + os.environ["HOROLOGY_WORKER_GOOGLE_OAUTH"]
            }, json={**args, "action":action, "token":os.environ["HOROLOGY_WORKER_TOKEN"]})
            if response.status_code in (302, 303):
                redirect = response.headers["location"]
                parsed = urlparse(redirect)
                if parsed.scheme != "https" or parsed.netloc != "script.googleusercontent.com":
                    raise RuntimeError("Owner authentication or redirect failed")
                response = await web.get(redirect)
            response.raise_for_status()
            data = response.json()
            if not data["ok"]:
                raise RuntimeError(data["error"])
            return data["result"]

        while True:
            await process_one(queue, graph, LOCAL_LAUNCHERS)
            await asyncio.sleep(30)


if __name__ == "__main__":
    asyncio.run(main())
