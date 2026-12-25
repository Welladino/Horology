"""The local skill install builds complete plugins and drives each program's CLI safely."""
import json
import os
import re
import shutil
import subprocess
import sys

import pytest

from support.paths import PLUGINS, REPO

BUILDER = REPO / "scripts/ops/skills/build_local_plugins.py"
INSTALLER = REPO / "scripts/ops/skills/install.mjs"
NAMES = ["horology-workflows", "horology-specialists", "horology-document-graph", "horology-tools"]
LINK = re.compile(r"\]\(([^)#\s]+)(?:#[^)]*)?\)")
MANIFESTS = {
    "claude": (".claude-plugin/marketplace.json", ".claude-plugin/plugin.json"),
    "codex": (".agents/plugins/marketplace.json", ".codex-plugin/plugin.json"),
}


def _build(agent, output):
    return subprocess.run([sys.executable, str(BUILDER), agent, str(output)], capture_output=True, text=True)


@pytest.fixture(scope="module", params=["claude", "codex"])
def built(request, tmp_path_factory):
    output = tmp_path_factory.mktemp("skills") / request.param
    done = _build(request.param, output)
    assert done.returncode == 0, done.stderr
    return request.param, output, json.loads(done.stdout)


def test_every_skill_is_packaged_and_hermes_is_not(built):
    _, output, result = built
    assert sorted(p.name for p in (output / "plugins").iterdir()) == sorted(NAMES)
    for name in NAMES:
        source = {p.parent.name for p in (PLUGINS / name / "skills").glob("*/SKILL.md")}
        packaged = {p.parent.name for p in (output / "plugins" / name / "skills").glob("*/SKILL.md")}
        assert source and packaged == source == set(result["plugins"][name])


def test_supervisor_gets_this_programs_adapter(built):
    agent, output, _ = built
    dispatch = output / "plugins/horology-workflows/skills/horology-supervisor/references/dispatch.md"
    assert dispatch.read_bytes() == (REPO / f"scripts/ops/{agent}/horology_supervisor_dispatch.md").read_bytes()


def test_every_workflow_yaml_is_packaged(built):
    _, output, _ = built
    sources = [p for name in NAMES for p in (PLUGINS / name).rglob("workflow.yaml")]
    assert sources
    for source in sources:
        assert (output / "plugins" / source.relative_to(PLUGINS)).read_bytes() == source.read_bytes()


def test_links_resolve_inside_each_plugin(built):
    _, output, _ = built
    for path in (output / "plugins").rglob("*.md"):
        plugin = output / "plugins" / path.relative_to(output / "plugins").parts[0]
        for target in LINK.findall(path.read_text()):
            if not re.match(r"[a-z]+:", target):
                resolved = (path.parent / target).resolve()
                assert resolved.exists() and resolved.is_relative_to(plugin.resolve()), f"{path}: {target}"


def test_manifests_match_and_carry_no_registered_app(built):
    agent, output, _ = built
    marketplace, manifest = MANIFESTS[agent]
    assert [p["name"] for p in json.loads((output / marketplace).read_text())["plugins"]] == NAMES
    for name in NAMES:
        assert json.loads((output / "plugins" / name / manifest).read_text())["name"] == name
    assert not list(output.rglob(".app.json"))
    assert not [p for p in output.rglob("*.json") if "asdk_app_" in p.read_text()]


def test_builder_leaves_a_folder_it_did_not_make(tmp_path):
    (tmp_path / "mine").mkdir()
    (tmp_path / "mine/notes.md").write_text("keep")
    assert _build("claude", tmp_path / "mine").returncode != 0
    assert (tmp_path / "mine/notes.md").read_text() == "keep"


def _install(agent, tmp_path, *extra, path=None):
    env = {**os.environ, "HOME": str(tmp_path), "PATH": path or str(tmp_path / "bin")}
    return subprocess.run([shutil.which("node"), str(INSTALLER), "--agent", agent, "--json",
                           "--output", str(tmp_path / "out"), *extra], capture_output=True, text=True, env=env)


needs_node = pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")


def _fake(tmp_path, name, body):
    folder = tmp_path / "bin"
    folder.mkdir(exist_ok=True)
    program = folder / name
    program.write_text(f"#!{sys.executable}\nimport json, sys\nfrom pathlib import Path\n"
                       f"with open({str(tmp_path / 'calls')!r}, 'a') as f: f.write(' '.join(sys.argv[1:]) + '\\n')\n{body}")
    program.chmod(0o755)


@needs_node
@pytest.mark.parametrize("agent", ["claude", "codex"])
def test_missing_program_exits_3(agent, tmp_path):
    done = _install(agent, tmp_path)
    result = json.loads(done.stdout)
    assert done.returncode == 3
    assert (result["ok"], result["agent"], result["installed"]) == (False, agent, [])


@needs_node
def test_dry_run_changes_nothing(tmp_path):
    _fake(tmp_path, "claude", "")
    done = _install("claude", tmp_path, "--dry-run")
    assert done.returncode == 0 and "nothing changed" in json.loads(done.stdout)["detail"]
    assert not (tmp_path / "calls").exists() and not (tmp_path / "out").exists()


@needs_node
def test_install_reports_failure_from_the_program(tmp_path):
    _fake(tmp_path, "claude", "sys.exit('no marketplace today')")
    os.symlink(sys.executable, tmp_path / "bin/python3")
    done = _install("claude", tmp_path)
    assert done.returncode == 1 and "no marketplace today" in json.loads(done.stdout)["detail"]


@needs_node
def test_install_is_not_reported_done_when_plugins_are_missing(tmp_path):
    _fake(tmp_path, "claude", "print('[]')")
    os.symlink(sys.executable, tmp_path / "bin/python3")
    done = _install("claude", tmp_path)
    assert done.returncode == 1 and "did not list" in json.loads(done.stdout)["detail"]
