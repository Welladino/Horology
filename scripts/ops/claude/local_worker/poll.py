"""Run in the foreground. All connections originate from the worker."""
import asyncio
import argparse
import json
import os
import re
from urllib.parse import urlparse

from worker import LOCAL_LAUNCHERS, process_one

GRAPH = "https://document-graph-366292507424.us-central1.run.app/mcp"


async def main(google_clasp_auth=None, probe=False):
    if not probe and os.getenv("HOROLOGY_WORKER_ENABLE") != "1":
        raise SystemExit("Local dispatch disabled.")
    import httpx
    import httpx2
    from mcp import ClientSession
    from mcp.client.streamable_http import streamable_http_client

    url = os.environ["HOROLOGY_WORKER_WEB_URL"]
    if not re.fullmatch(r"https://script\.google\.com/(?:a/macros/[\w.-]+|macros)/s/[\w-]+/exec", url):
        raise ValueError("Expected an Apps Script execution URL")
    if google_clasp_auth:
        from google_auth import ClaspGoogleAuth
        google_auth = ClaspGoogleAuth(google_clasp_auth)
    else:
        google_auth = None
    graph_token = os.getenv("HOROLOGY_WORKER_GRAPH_OAUTH")
    if graph_token:
        http = httpx2.AsyncClient(headers={"Authorization": "Bearer " + graph_token})
    else:
        from graph_auth import provider
        http = httpx2.AsyncClient(auth=provider())
    async with httpx.AsyncClient(timeout=45) as web, http, streamable_http_client(GRAPH, http_client=http) as (read, write), ClientSession(read, write) as mcp:
        await mcp.initialize()

        async def graph(name, **args):
            result = await mcp.call_tool(name, args)
            if result.is_error or result.structured_content is None:
                raise RuntimeError("Graph operation could not be confirmed: " + name)
            data = result.structured_content
            return data.get("result", data)

        async def queue(action, **args):
            google_token = (await google_auth.access_token(web) if google_auth
                            else os.environ["HOROLOGY_WORKER_GOOGLE_OAUTH"])
            response = await web.post(url, headers={
                "Authorization":"Bearer " + google_token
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

        if probe:
            result = await queue("health")
            print("Graph connected; queue health:", json.dumps({key: result.get(key) for key in ("enabled", "queued", "active")}))
            return

        while True:
            await process_one(queue, graph, LOCAL_LAUNCHERS)
            await asyncio.sleep(30)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run or inspect the local worker")
    parser.add_argument("--check", action="store_true", help="check local prerequisites without contacting the queue")
    parser.add_argument("--graph-login", action="store_true", help="authorize the graph client without polling")
    parser.add_argument("--probe", action="store_true", help="check graph and queue health without polling")
    parser.add_argument("--config", metavar="PATH", help="load private local worker configuration")
    parser.add_argument("--google-clasp-auth", metavar="PATH", help="refresh Google credentials from the explicitly selected clasp file")
    args = parser.parse_args()
    if args.config:
        with open(os.path.expanduser(args.config)) as file:
            config = json.load(file)
        for name in ("HOROLOGY_WORKER_WEB_URL", "HOROLOGY_WORKER_TOKEN"):
            if name in config:
                os.environ.setdefault(name, config[name])
    if args.check:
        from check import main as check
        raise SystemExit(check(args.google_clasp_auth))
    if args.graph_login:
        from graph_auth import login
        asyncio.run(login())
    else:
        asyncio.run(main(args.google_clasp_auth, probe=args.probe))
