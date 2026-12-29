"""Run in the foreground. All connections originate from the worker."""
import asyncio
import argparse
import json
import logging
import os
import re
import sys
import time
from contextlib import AsyncExitStack, asynccontextmanager
from pathlib import Path
from urllib.parse import urlparse

from worker import LOCAL_LAUNCHERS, process_one

CONFIG = Path(__file__).resolve().parents[3] / ".auth" / "local-worker.json"
# The run in progress, so a runner that stops mid-run can close it when it starts again.
CURRENT = CONFIG.with_name("local-worker-run.json")
URL = re.compile(r"https://script\.google\.com/(?:a/macros/[\w.-]+|a/[\w.-]+/macros|macros)/s/[\w-]+/exec")
CHECK_EVERY = 600
GRAPH_TIMEOUT = 60
# The MCP client logs a lapsed sign-in as an error; the runner reports it in plain words instead.
logging.getLogger("mcp.client.auth").setLevel(logging.CRITICAL)
# Whether this computer can reach the document graph, as last found. Sent with the agent checks
# so the workspace's MCP page can show it.
GRAPH_STATE = {"connected": False, "message": "Not checked yet."}
GRAPH_HELP = ("To sign in, stop the runner with Ctrl+C and run: "
              ".venv/bin/python scripts/ops/computer-runner/poll.py --graph-login")


async def post(web, url, google_auth, payload):
    # The web app's access is Anyone and it checks this computer's own token, so a Google sign-in is
    # sent only when one is asked for.
    google_token = (await google_auth.access_token(web) if google_auth
                    else os.environ.get("HOROLOGY_WORKER_GOOGLE_OAUTH", ""))
    headers = {"Authorization": "Bearer " + google_token} if google_token else {}
    response = await web.post(url, headers=headers, json=payload)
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


def google_auth_for(google_clasp_auth):
    if not google_clasp_auth:
        return None
    from google_auth import ClaspGoogleAuth
    return ClaspGoogleAuth(google_clasp_auth)


def save_config(path, config):
    """Write the connection privately; the token never leaves this file and the workspace keeps only its hash."""
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC | os.O_NOFOLLOW, 0o600)
    try:
        with os.fdopen(fd, "w") as file:
            json.dump(config, file, indent=2)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


async def pair(code, url, google_clasp_auth, config_path):
    import httpx
    if not URL.fullmatch(url or ""):
        raise SystemExit("Expected the workspace's Apps Script address, as shown on the Computers page.")
    async with httpx.AsyncClient(timeout=45) as web:
        result = await post(web, url, google_auth_for(google_clasp_auth), {"action": "pair", "code": code})
    save_config(config_path, {"HOROLOGY_WORKER_WEB_URL": url, "HOROLOGY_WORKER_TOKEN": result["token"],
                              "device_id": result["deviceId"], "name": result["name"]})
    os.environ["HOROLOGY_WORKER_WEB_URL"] = url
    os.environ["HOROLOGY_WORKER_TOKEN"] = result["token"]
    print(f"Connected this computer as \"{result['name']}\".")


def graph_result(name, result):
    """The tool's answer. Some graph tools return it as structured content, others only as JSON text."""
    text = " ".join(getattr(part, "text", "") for part in result.content or []).strip()
    if result.is_error:
        raise RuntimeError("Graph operation failed: " + name + (": " + text[:300] if text else ""))
    data = result.structured_content
    if data is None:
        try:
            data = json.loads(text)
        except ValueError:
            raise RuntimeError("Graph operation could not be confirmed: " + name) from None
    return data.get("result", data) if isinstance(data, dict) else data


def remember_run(path, request, run_id=""):
    save_config(path, {"id": request["id"], "ticket": request["ticket"], "run_id": run_id})


def unfinished_run(path):
    return json.loads(path.read_text()) if path.exists() else {}


async def recover_run(path, queue, graph_session, quiet=False):
    """Deal with a run left open when the runner last stopped. A claim that is still valid is kept, so
    requesting the item again continues it; an expired one is closed. A run the agent session owns is left to it."""
    current = unfinished_run(path)
    if not current:
        return
    message = "The runner stopped during this run. Request it again when ready."
    run_id = current.get("run_id", "")
    if run_id:
        try:
            async with graph_session() as graph:
                runs = await graph("list_runs", pipeline_id=int(current["id"]), since_hours=48)
                run = next((r for r in runs if r.get("run_id") == run_id), {})
                if run.get("status") == "claimed" and not run.get("expired"):
                    say("Run " + run_id + " for Pipeline item " + str(current["id"]) + " is still claimed. "
                        "Release its request on the item page and request the run again to continue it.")
                    return
        except Exception as error:
            say("Could not check run " + run_id + " in the document graph: " + str(error)[:200])
            return
    try:
        await queue("report", id=current["id"], ticket=current["ticket"], state="released", message=message,
                    **({"runId": run_id} if run_id else {}))
    except Exception:  # nosec B110: the request no longer needs closing
        pass  # Already closed, replaced by a newer request, or local runs are off.
    path.unlink(missing_ok=True)
    if not quiet:
        say("Closed the unfinished run for Pipeline item " + str(current["id"]) + " from last time.")


async def use_saved_graph(queue):
    """Use the document graph address saved on the workspace's MCP page, unless one is set on this computer."""
    if os.environ.get("HOROLOGY_GRAPH_URL", "").strip():
        return
    saved = (await queue("health")).get("graphUrl")
    if saved:
        os.environ["HOROLOGY_GRAPH_URL"] = saved
    else:
        say("No document graph address is saved on the workspace's MCP page, so this computer's own is used.")


async def graph_login(google_clasp_auth):
    """Sign in to the graph the workspace uses."""
    import httpx
    from graph_auth import login
    if os.environ.get("HOROLOGY_WORKER_WEB_URL") and os.environ.get("HOROLOGY_WORKER_TOKEN"):
        url = os.environ["HOROLOGY_WORKER_WEB_URL"]
        if not URL.fullmatch(url):
            raise ValueError("Expected an Apps Script execution URL")
        google_auth = google_auth_for(google_clasp_auth)
        async with httpx.AsyncClient(timeout=45) as web:
            async def queue(action):
                return await post(web, url, google_auth, {"action": action, "token": os.environ["HOROLOGY_WORKER_TOKEN"]})
            await use_saved_graph(queue)
    await login(fresh=True)


def set_graph(connected):
    GRAPH_STATE.update(connected=bool(connected),
                       message="Signed in." if connected else "Sign-in needed: restart the runner in Terminal and open the sign-in link it prints.")


def say(message):
    print(time.strftime("%H:%M") + "  " + message, flush=True)


def describe(check):
    if not check.get("found"):
        return "not found"
    return "ready" if check.get("signedIn") else "not signed in"


async def main(google_clasp_auth=None, probe=False):
    if not probe and os.getenv("HOROLOGY_WORKER_ENABLE") != "1":
        raise SystemExit("Local dispatch disabled.")
    import httpx
    import httpx2
    from mcp import ClientSession
    from mcp.client.streamable_http import streamable_http_client

    url = os.environ["HOROLOGY_WORKER_WEB_URL"]
    if not URL.fullmatch(url):
        raise ValueError("Expected an Apps Script execution URL")
    google_auth = google_auth_for(google_clasp_auth)

    @asynccontextmanager
    async def graph_session():
        # The graph runs with no warm instances, so its first reply can take a while.
        from graph_auth import address, is_local, provider
        graph_url = address()
        graph_token = os.getenv("HOROLOGY_WORKER_GRAPH_OAUTH")
        if is_local(graph_url):
            http = httpx2.AsyncClient(timeout=GRAPH_TIMEOUT)
        elif graph_token:
            http = httpx2.AsyncClient(headers={"Authorization": "Bearer " + graph_token}, timeout=GRAPH_TIMEOUT)
        else:
            http = httpx2.AsyncClient(auth=provider(), timeout=GRAPH_TIMEOUT)
        async with http, streamable_http_client(graph_url, http_client=http) as (read, write), ClientSession(read, write) as mcp:
            await mcp.initialize()

            async def graph(name, **args):
                return graph_result(name, await mcp.call_tool(name, args))
            yield graph

    async def graph_ready():
        try:
            async with graph_session():
                return True
        except Exception:
            return False

    async with httpx.AsyncClient(timeout=45) as web:
        async def queue(action, **args):
            return await post(web, url, google_auth, {**args, "action": action, "token": os.environ["HOROLOGY_WORKER_TOKEN"]})

        await use_saved_graph(queue)
        if probe:
            result = await queue("health")
            print("Queue health:", json.dumps({key: result.get(key) for key in ("enabled", "queued", "active")}))
            print("Document graph:", "connected" if await graph_ready() else "not connected. " + GRAPH_HELP)
            return

        # The graph is needed only to claim and finish runs. Without it the computer still
        # checks in and reports its agents, and any run it is handed is released.
        print("Connecting to the document graph (this can take up to a minute)…", flush=True)
        if not await graph_ready():
            if sys.stdin.isatty() and not os.getenv("HOROLOGY_WORKER_GRAPH_OAUTH"):
                print("The document graph needs you to sign in again.", flush=True)
                from graph_auth import login
                await login(fresh=True)
                set_graph(await graph_ready())
            else:
                print("Document graph not connected. " + GRAPH_HELP, flush=True)
                set_graph(False)
        else:
            set_graph(True)

        await recover_run(CURRENT, queue, graph_session)
        paths, checked_at, enabled_shown = None, 0.0, None
        print("Runner connected. It stays running while this window is open and checks for work every 30 seconds.", flush=True)
        print("Press Ctrl+C to stop it.", flush=True)
        while True:
            try:
                paths, checked_at, enabled_shown = await check_in(queue, graph_session, paths, checked_at, enabled_shown)
            except Exception as error:
                # A dropped connection or a failed run must not stop the runner.
                say("Problem: " + (str(error) or type(error).__name__)[:300] + ". Trying again in 30 seconds.")
            await asyncio.sleep(30)


async def check_in(queue, graph_session, paths, checked_at, enabled_shown):
    import agents
    reply = await queue("next") or {}
    deep = reply.get("checkNow") is True
    if (deep or reply.get("paths") != paths or time.monotonic() - checked_at > CHECK_EVERY
            or GRAPH_STATE.get("sent") != GRAPH_STATE["connected"]):
        paths = reply.get("paths") or {}
        if deep:
            say("Check now: checking each agent's connections and skills (this can take a minute)…")
        checks, detected = await asyncio.to_thread(agents.check_all, paths, deep)
        graph = {key: GRAPH_STATE[key] for key in ("connected", "message")}
        await queue("checks", checks=checks, detected=detected, graph=graph, deep=deep)
        GRAPH_STATE["sent"] = graph["connected"]
        checked_at = time.monotonic()
        say("Agents checked: " + "; ".join(agent + " " + describe(check) for agent, check in checks.items()))
    task = reply.get("graphTask")
    if task:
        # Sync and entity-map tasks run no agent, so they are taken even while local runs are off.
        from graph_tasks import run_graph_task
        say("Running graph task: " + str(task.get("kind")) + "…")
        outcome = await run_graph_task(queue, graph_session, task)
        say("Graph task " + str(task.get("kind")) + (" failed. The Knowledge page shows why." if outcome == "failed" else " finished."))
    request = reply.get("request")
    if not reply.get("enabled"):
        if enabled_shown is not False:
            say("Local runs are off on the Computers page, so no work is taken.")
        enabled_shown = False
    elif enabled_shown is not True:
        say("Local runs are on. Waiting for a run to be requested.")
        enabled_shown = True
    if request:
        await run_request(queue, graph_session, request, paths)
    return paths, checked_at, enabled_shown


async def run_request(queue, graph_session, request, paths):
    import agents
    say("Starting run for Pipeline item " + str(request.get("id")) + " with " + str(request.get("agentType", "Claude Code")) + "…")
    programs = {agent: agents.executable(agent, paths) for agent in agents.COMMANDS}
    session = AsyncExitStack()
    try:
        graph = await session.enter_async_context(graph_session())
        set_graph(True)
    except Exception:
        set_graph(False)
        say("A run was waiting, but the document graph is not connected. " + GRAPH_HELP)
        await queue("report", id=request["id"], ticket=request["ticket"], state="released",
                    message="This computer could not reach the document graph. Sign in again, then request the run again.")
        return
    earlier = unfinished_run(CURRENT)
    resume = earlier.get("run_id", "") if str(earlier.get("id")) == str(request["id"]) else ""
    if resume:
        say("Continuing run " + resume + ", which this computer claimed earlier.")
    remember_run(CURRENT, request, resume)
    try:
        async with session:
            await process_one(queue, graph, LOCAL_LAUNCHERS, request=request, programs=programs, resume=resume,
                              on_claim=lambda run_id: remember_run(CURRENT, request, run_id))
    except Exception as error:
        say("Run for Pipeline item " + str(request.get("id")) + " failed: " + (str(error) or type(error).__name__)[:300])
        say("It is marked Failed in the workspace. You can request it again.")
        # Makes sure nothing is left open; if the connection is down, the next start does this.
        await recover_run(CURRENT, queue, graph_session, quiet=True)
    else:
        say("Finished with Pipeline item " + str(request.get("id")) + ". Check its status in the workspace.")
        CURRENT.unlink(missing_ok=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run or inspect the local worker")
    parser.add_argument("--check", action="store_true", help="check local prerequisites without contacting the queue")
    parser.add_argument("--graph-login", action="store_true", help="authorize the graph client without polling")
    parser.add_argument("--probe", action="store_true", help="check graph and queue health without polling")
    parser.add_argument("--config", metavar="PATH", help="load private local worker configuration (default: .auth/local-worker.json)")
    parser.add_argument("--google-clasp-auth", metavar="PATH", help="refresh Google credentials from the explicitly selected clasp file")
    parser.add_argument("--pair", metavar="CODE", help="connect this computer with a code from the Computers page, then start")
    parser.add_argument("--url", metavar="URL", help="the workspace address shown with the code on the Computers page")
    args = parser.parse_args()
    config_path = Path(os.path.expanduser(args.config)) if args.config else CONFIG
    if args.pair:
        asyncio.run(pair(args.pair, args.url, args.google_clasp_auth, config_path))
    if config_path.exists():
        with open(config_path) as file:
            config = json.load(file)
        for name in ("HOROLOGY_WORKER_WEB_URL", "HOROLOGY_WORKER_TOKEN"):
            if name in config:
                os.environ.setdefault(name, config[name])
    elif args.config:
        raise SystemExit("Configuration file not found: " + args.config)
    if args.check:
        from check import main as check
        raise SystemExit(check(args.google_clasp_auth))
    if args.graph_login:
        asyncio.run(graph_login(args.google_clasp_auth))
    else:
        try:
            asyncio.run(main(args.google_clasp_auth, probe=args.probe))
        except KeyboardInterrupt:
            print("\nRunner stopped. The workspace shows this computer as not connected within 90 seconds.")
