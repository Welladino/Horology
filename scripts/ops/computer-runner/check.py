"""Read-only local prerequisites check; never contacts or polls the queue."""
import importlib.util
import json
import os
import re
import shutil
import subprocess  # nosec B404: fixed sign-in checks only

NAMES = ("HOROLOGY_WORKER_WEB_URL", "HOROLOGY_WORKER_GOOGLE_OAUTH",
         "HOROLOGY_WORKER_GRAPH_OAUTH", "HOROLOGY_WORKER_TOKEN")
URL = re.compile(r"https://script\.google\.com/(?:a/macros/[\w.-]+|a/[\w.-]+/macros|macros)/s/[\w-]+/exec")


def main(google_clasp_auth=None):
    failures = []
    for name in ("httpx", "httpx2", "mcp"):
        ok = importlib.util.find_spec(name) is not None
        print(f"{name}: {'installed' if ok else 'missing'}")
        if not ok:
            failures.append(name)
    for name in NAMES:
        value = os.getenv(name, "")
        if name == "HOROLOGY_WORKER_GOOGLE_OAUTH" and not value and not google_clasp_auth:
            print(name + ": not needed, the workspace checks this computer's own token")
            continue
        if name == "HOROLOGY_WORKER_GOOGLE_OAUTH" and google_clasp_auth:
            try:
                with open(os.path.expanduser(google_clasp_auth)) as file:
                    credential = json.load(file)["tokens"]["default"]
                value = all(credential.get(key) for key in ("client_id", "client_secret", "refresh_token"))
            except (OSError, ValueError, KeyError, TypeError):
                value = False
        if name == "HOROLOGY_WORKER_GRAPH_OAUTH" and not value:
            try:
                from graph_auth import STORE, address, is_local
                if is_local(address()) and not STORE.exists():
                    print(name + ": not needed for a document graph on this computer")
                    continue
                with STORE.open() as file:
                    graph = json.load(file)
                value = bool(graph.get("client") and graph.get("tokens"))
            except (OSError, ValueError, ImportError):
                value = False
        ok = bool(value) and (name != "HOROLOGY_WORKER_WEB_URL" or bool(URL.fullmatch(value)))
        print(f"{name}: {'configured' if ok else 'missing or invalid'}")
        if not ok:
            failures.append(name)
    print("HOROLOGY_WORKER_ENABLE: " + ("enabled" if os.getenv("HOROLOGY_WORKER_ENABLE") == "1" else "disabled"))
    for cli in ("codex", "claude"):
        path = shutil.which(cli)
        if not path:
            print(f"{cli}: missing")
            failures.append(cli)
            continue
        try:
            command = [path, "login", "status"] if cli == "codex" else [path, "auth", "status"]
            result = subprocess.run(command, capture_output=True, text=True, timeout=15, check=False)  # nosec B603: fixed arguments, no shell
            if cli == "claude":
                ok = result.returncode == 0 and json.loads(result.stdout).get("loggedIn") is True
            else:
                ok = result.returncode == 0
        except (OSError, subprocess.TimeoutExpired, ValueError):
            ok = False
        print(f"{cli}: {'signed in' if ok else 'not signed in or status unavailable'}")
        if not ok:
            failures.append(cli)
    print("Queue, graph authorization, and skill availability were not checked.")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
