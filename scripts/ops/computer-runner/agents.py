"""Find and check the agent CLIs on this computer.

The workspace may suggest a location for each agent, but this computer decides whether
to use it: only an existing executable whose file name is the agent's command is run.
"""
import glob
import json
import os
import re
import shutil
import subprocess  # nosec B404: agent commands as argument lists, never a shell
from pathlib import Path

COMMANDS = {"Claude Code": "claude", "Codex": "codex", "Hermes": "docker"}
STATUS = {"Claude Code": ["auth", "status"], "Codex": ["login", "status"]}
# Hermes runs in Docker, so its location is the docker command and the runner reaches it with
# docker exec. The container name and Hermes path are fixed by the Compose file and image.
HERMES_CONTAINER = "horology-hermes"
HERMES_BIN = "/opt/hermes/.venv/bin/hermes"
REPO = Path(__file__).resolve().parents[3]
# Usual install locations. A runner started outside a login shell may not have these on
# PATH, and `claude` is often a shell alias, so they are looked at directly.
SEARCH = ["~/.local/bin", "~/.claude/local", "/opt/homebrew/bin", "/usr/local/bin", "~/.npm-global/bin",
          "~/.bun/bin", "~/.volta/bin", "~/.nvm/versions/node/*/bin", "~/Library/pnpm",
          "/Applications/Docker.app/Contents/Resources/bin"]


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
    found, real = [], set()
    for path in [shutil.which(COMMANDS[agent])] + [
            match for folder in SEARCH for match in glob.glob(os.path.join(os.path.expanduser(folder), COMMANDS[agent]))]:
        # A link and the file it points to are the same program, so it is listed once,
        # by the first path found (PATH comes first).
        if path and usable(agent, path) and os.path.realpath(path) not in real:
            found.append(path)
            real.add(os.path.realpath(path))
    return found[:5]


def run(args, timeout=15):
    return subprocess.run(args, capture_output=True, text=True, timeout=timeout, check=False,  # nosec B603: argument list, no shell
                          stdin=subprocess.DEVNULL)


def hermes(docker, *args, timeout=60, profile=None):
    """Run the Hermes CLI inside its container as the hermes user."""
    command = [docker, "exec", "--user", "hermes", HERMES_CONTAINER, HERMES_BIN]
    return run(command + (["-p", profile] if profile else []) + list(args), timeout=timeout)


def hermes_status(docker):
    """Version, and whether Docker and the Hermes container are running. Quick enough for every check-in."""
    try:
        if run([docker, "info", "--format", "{{.ServerVersion}}"]).returncode != 0:
            return False, "", "Docker isn't running. Start Docker Desktop."
        up = run([docker, "inspect", "-f", "{{.State.Running}}", HERMES_CONTAINER])
        if up.returncode != 0:
            return False, "", "No Hermes container. Run the Hermes bootstrap."
        if up.stdout.strip() != "true":
            return False, "", "The Hermes container is stopped. Run the Hermes bootstrap."
        first = hermes(docker, "--version", timeout=30).stdout.strip().splitlines()[:1]
    except (OSError, subprocess.TimeoutExpired):
        return False, "", "Docker did not respond."
    version = first[0].replace("Hermes Agent ", "").split(" ")[0] if first else ""
    return True, version, ""


def check(agent, saved_path):
    """Whether the agent can run here: the path, its version and whether it is signed in.
    For Hermes, "signed in" means Docker and the Hermes container are running."""
    path = usable(agent, saved_path) if saved_path else ""
    if saved_path and not path:
        return {"path": saved_path, "found": False, "signedIn": False, "version": "",
                "message": "No executable named " + COMMANDS[agent] + " at this path."}
    if not path:
        candidates = detect(agent)
        if not candidates:
            return {"path": "", "found": False, "signedIn": False, "version": "", "message": "Not installed or not found."}
        path = candidates[0]
    if agent == "Hermes":
        running, version, message = hermes_status(path)
        return {"path": path, "found": True, "signedIn": running, "version": version, "message": message}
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


# Deeper checks, run only when Check now is pressed on the Computers page. Each line is
# {key, group, label, level, message}; level is ok, warn, bad or note (shown, not counted).
# The workspace keeps the fix text for each key, so nothing here becomes an instruction.
def line(key, group, label, level, message=""):
    return {"key": key, "group": group, "label": label, "level": level, "message": message[:200]}


# (name, text to look for, needed). The gateway is optional, so it is listed only once it's added.
SERVICES = (("document graph", "document-graph", True), ("tools gateway", "mcp-gateway", False))
# A gateway on this computer has no telling name in its address, so its port is looked for too.
GATEWAY_LOCAL = re.compile(r"//(127\.0\.0\.1|localhost):8767/")


def names_service(needle, text):
    text = text.lower()
    return needle in text or (needle == "mcp-gateway" and bool(GATEWAY_LOCAL.search(text)))


def mcp_lines(output, label_for, key_prefix):
    """Connector lines from `claude mcp list` for the Horology services. Each row ends in
    "✔ Connected", "! Needs authentication" or "✗ Failed to connect"."""
    lines = []
    for name, needle, needed in SERVICES:
        key, label = key_prefix + "." + needle, label_for(name)
        row = next((r for r in output.splitlines() if names_service(needle, r)), "")
        status = row.rsplit(" - ", 1)[-1].lower() if row else ""
        if not row:
            if needed:
                lines.append(line(key, "Connections", label, "bad", "Not added."))
        elif "connected" in status and "✗" not in status and "failed" not in status:
            lines.append(line(key, "Connections", label, "ok", "Connected"))
        elif "auth" in status:
            lines.append(line(key, "Connections", label, "warn", "Needs you to sign in."))
        else:
            lines.append(line(key, "Connections", label, "bad", "Could not connect."))
    return lines


def codex_url(server):
    return str((server.get("transport") or {}).get("url") or "")


def codex_mcp_lines(output, key_prefix="codex.mcp"):
    """Connector lines from `codex mcp list --json`. Codex reports whether each one is signed
    in (auth_status o_auth or bearer_token), not whether it is reachable. A service on this
    computer has no sign-in, and its address doesn't say what it is, so its name is read too."""
    try:
        servers = json.loads(output or "[]")
    except ValueError:
        servers = []
    lines = []
    for name, needle, needed in SERVICES:
        key, label = key_prefix + "." + needle, "Horology " + name
        server = next((s for s in servers if isinstance(s, dict)
                       and names_service(needle, str(s.get("name", "")) + " " + codex_url(s))), None)
        if not server:
            if needed:
                lines.append(line(key, "Connections", label, "bad", "Not added."))
        elif not server.get("enabled", True):
            lines.append(line(key, "Connections", label, "bad", "Added but turned off."))
        elif server.get("auth_status") in ("o_auth", "bearer_token"):
            lines.append(line(key, "Connections", label, "ok", "Signed in"))
        elif server.get("auth_status") != "not_logged_in" and re.match(r"http://(127\.0\.0\.1|localhost)[:/]", codex_url(server)):
            lines.append(line(key, "Connections", label, "ok", "Added. It's on this computer, so there is no sign-in."))
        else:
            lines.append(line(key, "Connections", label, "warn", "Needs you to sign in."))
    return lines


def details_claude(path, base):
    lines = [line("claude.signin", "On this computer", "Signed in", "ok" if base["signedIn"] else "bad",
                  "" if base["signedIn"] else "Run claude once and sign in.")]
    try:
        lines += mcp_lines(run([path, "mcp", "list"], timeout=90).stdout, lambda n: "Horology " + n, "claude.mcp")
        plugins = run([path, "plugin", "list"], timeout=30).stdout
    except (OSError, subprocess.TimeoutExpired):
        return lines + [line("claude.mcp", "Connections", "Horology connectors", "warn", "claude mcp list did not answer.")]
    installed = "horology-workflows" in plugins
    lines.append(line("claude.skills", "Skills", "Horology skills installed in Claude Code",
                      "ok" if installed else "note",
                      "Installed" if installed else "Not installed. Runs read the skills from your Horology folder for now."))
    return lines


def details_codex(path, base):
    lines = [line("codex.signin", "On this computer", "Signed in", "ok" if base["signedIn"] else "bad",
                  "" if base["signedIn"] else "Run codex login.")]
    try:
        lines += codex_mcp_lines(run([path, "mcp", "list", "--json"], timeout=60).stdout)
    except (OSError, subprocess.TimeoutExpired):
        lines.append(line("codex.mcp", "Connections", "Horology connectors", "warn", "codex mcp list did not answer."))
    cache = Path(os.path.expanduser("~/.codex/plugins/cache"))
    found = sorted({p.name for p in cache.glob("*/horology-*")} | {p.name for p in cache.glob("*/welladino-workflows")})
    lines.append(line("codex.skills", "Skills", "Horology plugins installed in Codex", "ok" if found else "note",
                      ", ".join(found) if found else "Not installed. Runs read the skills from your Horology folder for now."))
    return lines


def mcp_test(docker, profile, name):
    out = hermes(docker, "mcp", "test", name, profile=profile, timeout=90).stdout
    if "✓ Connected" in out:
        return "ok", "Connected"
    if "browser authorization" in out or "rejected the sign-in" in out or "mcp login" in out:
        return "warn", "Needs you to sign in again."
    if "401" in out or "403" in out:
        return "bad", "The token or key was refused."
    return "bad", "Could not connect."


def enabled_servers(listing):
    """Names of the enabled MCP servers in `hermes mcp list` output. A name may contain
    spaces, so it is the text before the transport column (a URL, or two or more spaces)."""
    names = []
    for row in listing.splitlines():
        if "✓ enabled" not in row:
            continue
        match = re.match(r"\s*(.+?)\s+https?://", row) or re.match(r"\s*(.+?)\s{2,}", row)
        if match:
            names.append(match.group(1).strip())
    return names


def details_hermes(docker, base):
    lines = []
    running = base["signedIn"]
    lines.append(line("hermes.docker", "On this computer", "Docker and the Hermes container",
                      "ok" if running else "bad", "Running" if running else base.get("message", "")))
    if not running:
        return lines
    try:
        profiles = hermes(docker, "profile", "list", timeout=60).stdout
        missing = [p for p in ("operator", "explorer") if p not in profiles] + ([] if "default" in profiles else ["Coordinator"])
        lines.append(line("hermes.profiles", "On this computer", "Coordinator, Operator and Explorer",
                          "bad" if missing else "ok",
                          ("Missing: " + ", ".join(missing)) if missing else "All three found"))
        lines.append(line("hermes.gateway", "On this computer", "Gateway",
                          "ok" if profiles.count("running") >= 3 else "warn",
                          "Running for all three" if profiles.count("running") >= 3 else "Not running for every profile."))
        repo = (REPO / "plugins/horology-workflows/skills/horology-supervisor/SKILL.md").read_text(encoding="utf-8")
        stale = []
        for label, root in (("Coordinator", "/opt/data"), ("Operator", "/opt/data/profiles/operator")):
            got = run([docker, "exec", HERMES_CONTAINER, "cat",
                       root + "/skills/horology-workflows/horology-supervisor/SKILL.md"]).stdout
            if got != repo:
                stale.append(label)
        lines.append(line("hermes.skills", "On this computer", "Horology skills up to date",
                          "warn" if stale else "ok",
                          ("Older than this folder for " + " and ".join(stale)) if stale else "Match this folder"))
        for profile, label in (("default", "Coordinator"), ("operator", "Operator")):
            for name in enabled_servers(hermes(docker, "mcp", "list", profile=profile, timeout=60).stdout):
                level, message = mcp_test(docker, profile, name)
                lines.append(line("hermes.mcp." + profile + "." + name.lower().replace(" ", "-"), "Connections",
                                  label + " · " + name, level, message))
        modal = run([docker, "exec", "--user", "hermes", HERMES_CONTAINER, "sh", "-c",
                     "cd /opt/data/profiles/explorer && set -a && . ./.env && set +a && modal app list >/dev/null 2>&1"],
                    timeout=60)
        lines.append(line("hermes.modal", "Connections", "Explorer · Modal sandbox",
                          "ok" if modal.returncode == 0 else "bad",
                          "Token valid" if modal.returncode == 0 else "The Modal token is missing or refused."))
    except (OSError, subprocess.TimeoutExpired):
        lines.append(line("hermes.timeout", "On this computer", "Hermes answered", "bad", "Hermes did not answer in time."))
    return lines


DETAILS = {"Claude Code": details_claude, "Codex": details_codex, "Hermes": details_hermes}


def details(agent, check_result):
    """The Check now list for one agent, or [] when the program isn't found."""
    if not check_result.get("found") or not check_result.get("path"):
        return []
    try:
        return DETAILS[agent](check_result["path"], check_result)[:20]
    except Exception as error:  # A failing check must not stop the check-in.
        return [line(agent.lower() + ".error", "On this computer", "Checks", "bad", str(error) or type(error).__name__)]


def check_all(paths, deep=False):
    """Every agent's quick check and the paths found; with deep, also its Check now list."""
    paths = paths if isinstance(paths, dict) else {}
    checks = {agent: check(agent, paths.get(agent, "")) for agent in COMMANDS}
    if deep:
        for agent, result in checks.items():
            result["details"] = details(agent, result)
    return checks, {agent: detect(agent) for agent in COMMANDS}


def executable(agent, paths):
    """The program to start for a run: the saved path if usable, otherwise the first found."""
    saved = (paths or {}).get(agent, "")
    if saved:
        return usable(agent, saved)
    found = detect(agent)
    return found[0] if found else ""
