"""Build ready-to-install plugin folders and a local marketplace for Claude Code or Codex.

Packaging rules stay in the existing builders (scripts/ops/claude/build_skill_zips.py and
scripts/ops/codex/build_codex_plugins.py). This unpacks what they build and adds the plugin and
marketplace manifests a local install needs. Called by install.mjs, or directly:

    python3 scripts/ops/skills/build_local_plugins.py claude /path/to/output

The output folder is replaced only when it is empty or was built by this script.
Prints one JSON object: {"marketplace", "plugins": {plugin: [skills]}}.
"""
import argparse
import contextlib
import hashlib
import importlib.util
import json
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
MARKETPLACE = 'horology-local'
MARKER = '.horology-build.json'
PLUGINS = {
    'horology-workflows': 'Capture, plan, run and report on Pipeline work.',
    'horology-specialists': 'Research, assessment, strategy, content and synthesis specialists.',
    'horology-document-graph': 'Search and link documents, and record agent runs.',
    'horology-tools': 'Use the restricted tools behind the optional Horology gateway.',
}


def load(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def unpack(archive, destination):
    with zipfile.ZipFile(archive) as package:
        package.extractall(destination)


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + '\n')


def version_of(folder):
    """A version that changes with the content, so a rerun is seen as an update."""
    digest = hashlib.sha256()
    for path in sorted(p for p in folder.rglob('*') if p.is_file()):
        digest.update(path.relative_to(folder).as_posix().encode() + b'\0' + path.read_bytes() + b'\0')
    return f'1.0.0-local.h{digest.hexdigest()[:12]}'


def build_claude(root, zips):
    builder = load(REPO / 'scripts/ops/claude/build_skill_zips.py')
    builder.OUT = zips
    skills = {p.parent.name: p.parent for name in PLUGINS for p in (REPO / 'plugins' / name / 'skills').glob('*/SKILL.md')}
    for name, source in sorted(skills.items()):
        builder.build(name, source, skills)
        unpack(zips / f'{name}.zip', root / 'plugins' / source.parents[1].name / 'skills')
    for name, description in PLUGINS.items():
        folder = root / 'plugins' / name
        write_json(folder / '.claude-plugin/plugin.json', {
            'name': name, 'version': version_of(folder), 'description': description, 'author': {'name': 'Horology'}})
    write_json(root / '.claude-plugin/marketplace.json', {
        'name': MARKETPLACE, 'description': 'Horology skills built from this clone.', 'owner': {'name': 'Horology'},
        'plugins': [{'name': n, 'source': f'./plugins/{n}', 'description': d} for n, d in PLUGINS.items()]})


def build_codex(root, zips):
    builder = load(REPO / 'scripts/ops/codex/build_codex_plugins.py')
    for name, description in PLUGINS.items():
        builder.build(REPO / 'plugins' / name, zips)
        folder = root / 'plugins' / name
        unpack(zips / f'{name}.zip', folder)
        # The upload manifest and app file name one account's registered apps. A local install
        # reaches the same tools through the MCP entries that setup adds.
        (folder / 'plugin.json').unlink()
        (folder / '.app.json').unlink(missing_ok=True)
        write_json(folder / '.codex-plugin/plugin.json', {
            'name': name, 'version': version_of(folder), 'description': description,
            'author': {'name': 'Horology'}, 'skills': './skills/',
            'interface': {'displayName': name, 'shortDescription': description, 'developerName': 'Horology',
                          'category': 'Productivity', 'capabilities': []}})
    write_json(root / '.agents/plugins/marketplace.json', {
        'name': MARKETPLACE, 'interface': {'displayName': 'Horology (this clone)'},
        'plugins': [{'name': n, 'source': {'source': 'local', 'path': f'./plugins/{n}'},
                     'policy': {'installation': 'AVAILABLE', 'authentication': 'ON_INSTALL'},
                     'category': 'Productivity'} for n in PLUGINS]})


def build(agent, output):
    if output.is_symlink() or (output.exists() and any(output.iterdir()) and not (output / MARKER).exists()):
        sys.exit(f'{output} was not built by this script, so it was left alone.')
    output.parent.mkdir(parents=True, exist_ok=True)
    # Build beside the output, then swap, so a failed build leaves the working copy in place.
    with tempfile.TemporaryDirectory(dir=output.parent, prefix=f'.{output.name}-') as tmp:
        root, zips = Path(tmp) / 'root', Path(tmp) / 'zips'
        root.mkdir()
        with contextlib.redirect_stdout(sys.stderr):
            {'claude': build_claude, 'codex': build_codex}[agent](root, zips)
        plugins = {n: sorted(p.parent.name for p in (root / 'plugins' / n / 'skills').glob('*/SKILL.md')) for n in PLUGINS}
        for name, skills in plugins.items():
            source = {p.parent.name for p in (REPO / 'plugins' / name / 'skills').glob('*/SKILL.md')}
            if not skills or set(skills) != source:
                sys.exit(f'{name}: the built skills differ from the source.')
        result = {'marketplace': MARKETPLACE, 'plugins': plugins}
        write_json(root / MARKER, result)
        if output.exists():
            shutil.move(output, Path(tmp) / 'previous')
        root.rename(output)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Build local Horology plugins.')
    parser.add_argument('agent', choices=['claude', 'codex'])
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    print(json.dumps(build(args.agent, args.output.absolute())))
