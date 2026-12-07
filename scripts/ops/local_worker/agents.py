"""Find and check the agent CLIs on this computer.

The workspace may suggest a location for each agent, but this computer decides whether
to use it: only an existing executable whose file name is the agent's command is run.
"""
import glob
import json
import os
import shutil
import subprocess
from pathlib import Path

COMMANDS = {"Claude Code": "claude", "Codex": "codex"}
STATUS = {"Claude Code": ["auth", "status"], "Codex": ["login", "status"]}
# Usual install locations. A runner started outside a login shell may not have these on
# PATH, and `claude` is often a shell alias, so they are looked at directly.
SEARCH = ["~/.local/bin", "~/.claude/local", "/opt/homebrew/bin", "/usr/local/bin", "~/.npm-global/bin",
          "~/.bun/bin", "~/.volta/bin", "~/.nvm/versions/node/*/bin", "~/Library/pnpm"]


def usable(agent, path):
    """Return the expanded path if it is an executable named for the agent, else ''."""
    if agent not in COMMANDS or not isinstance(path, str) or not path.strip():
        return ""
    candidate = Path(os.path.expanduser(path.strip()))
    if not candidate.is_absolute() or candidate.name != COMMANDS[agent]:
        return ""
    if not candidate.is_file() or not os.access(candidate, os.X_OK):
        return ""
    return str(candidate)


def detect(agent):
    """Executables named for the agent in PATH and the usual install locations."""
    found = []
    for path in [shutil.which(COMMANDS[agent])] + [
            match for folder in SEARCH for match in glob.glob(os.path.join(os.path.expanduser(folder), COMMANDS[agent]))]:
        if path and usable(agent, path) and path not in found:
            found.append(path)
    return found[:5]


def run(args, timeout=15):
    return subprocess.run(args, capture_output=True, text=True, timeout=timeout, check=False,
                          stdin=subprocess.DEVNULL)


def check(agent, saved_path):
    """Whether the agent can run here: the path, its version and whether it is signed in."""
    path = usable(agent, saved_path) if saved_path else ""
    if saved_path and not path:
        return {"path": saved_path, "found": False, "signedIn": False, "version": "",
                "message": "No executable named " + COMMANDS[agent] + " at this path."}
    if not path:
        candidates = detect(agent)
        if not candidates:
            return {"path": "", "found": False, "signedIn": False, "version": "", "message": "Not installed or not found."}
        path = candidates[0]
    try:
        version = run([path, "--version"]).stdout.strip().splitlines()[:1]
        status = run([path] + STATUS[agent])
        if agent == "Claude Code":
            signed_in = status.returncode == 0 and json.loads(status.stdout or "{}").get("loggedIn") is True
        else:
            signed_in = status.returncode == 0
    except (OSError, subprocess.TimeoutExpired, ValueError):
        return {"path": path, "found": True, "signedIn": False, "version": "",
                "message": "Found, but it did not respond to a status check."}
    return {"path": path, "found": True, "signedIn": signed_in, "version": version[0][:80] if version else "",
            "message": "" if signed_in else "Not signed in. Open it once and sign in."}


def check_all(paths):
    paths = paths if isinstance(paths, dict) else {}
    return ({agent: check(agent, paths.get(agent, "")) for agent in COMMANDS},
            {agent: detect(agent) for agent in COMMANDS})


def executable(agent, paths):
    """The program to start for a run: the saved path if usable, otherwise the first found."""
    saved = (paths or {}).get(agent, "")
    if saved:
        return usable(agent, saved)
    found = detect(agent)
    return found[0] if found else ""
