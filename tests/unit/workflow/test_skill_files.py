"""Skill files link only to shipped files and keep harness-specific dispatch separate."""
import importlib.util
import re
import zipfile

import pytest

from support.paths import PLUGINS, REPO

SKILL_FILES = sorted(p for p in PLUGINS.glob("horology-*/skills/**/*.md"))
LINK = re.compile(r"\]\(([^)#\s]+)(?:#[^)]*)?\)")

# Each harness keeps its supervisor dispatch adapter beside its builder; the builder copies it in as the
# supervisor's references/dispatch.md, which doesn't exist in plugins/. Check each as the file it becomes.
CLAUDE_DISPATCH = REPO / "scripts/ops/claude/horology_supervisor_dispatch.md"
CODEX_DISPATCH = REPO / "scripts/ops/codex/horology_supervisor_dispatch.md"
HERMES_DISPATCH = REPO / "scripts/ops/hermes/horology_supervisor_dispatch.md"
SUPERVISOR_DISPATCH = PLUGINS / "horology-workflows/skills/horology-supervisor/references/dispatch.md"
ADAPTERS = {CLAUDE_DISPATCH: "claude", CODEX_DISPATCH: "codex", HERMES_DISPATCH: "hermes"}
PACKAGED_ONLY = {SUPERVISOR_DISPATCH.resolve()}  # present in every package, absent from the source tree
# (source file, where it is packaged): plugin files are packaged where they are.
PACKAGED = [(p, p) for p in SKILL_FILES] + [(adapter, SUPERVISOR_DISPATCH) for adapter in ADAPTERS]


def _packaged_id(pair):
    source, packaged = pair
    name = str(packaged.relative_to(PLUGINS))
    return f"{ADAPTERS[source]}:{name}" if source in ADAPTERS else name

# References shared by both plugins. Codex packages each plugin on its own, so each keeps a copy.
SHARED = [
    ("horology-workflows/skills/horology-capture-triage/references/locations.md",
     "horology-specialists/skills/horology-research/references/locations.md"),
    ("horology-specialists/skills/horology-research/references/presentation.md",
     "horology-workflows/skills/horology-digest/references/presentation.md"),
    ("horology-workflows/skills/horology-capture-triage/references/sheet-rows.md",
     "horology-specialists/skills/horology-research/references/sheet-rows.md"),
]

# Domains and entities are read from the Pipeline's Domains tab, never written into skills.
DOMAIN_NAMES = ["Article Aggregator", "Newsletter", "Ecommerce", "Wovenpattern", "Cap brands"]


def _local_links(path):
    return [t for t in LINK.findall(path.read_text()) if not re.match(r"[a-z]+:", t)]


@pytest.mark.parametrize("pair", PACKAGED, ids=_packaged_id)
def test_links_resolve_inside_the_plugin(pair):
    path, packaged = pair
    plugin = packaged.relative_to(PLUGINS).parts[0]
    for target in _local_links(path):
        resolved = (packaged.parent / target).resolve()
        assert resolved.exists() or resolved in PACKAGED_ONLY, f"{target} does not exist"
        assert resolved.is_relative_to((PLUGINS / plugin).resolve()), f"{target} leaves the {plugin} plugin"


@pytest.mark.parametrize("pair", SHARED, ids=lambda p: p[0].rsplit("/", 1)[-1])
def test_shared_copies_are_identical(pair):
    first, second = (PLUGINS / p for p in pair)
    assert first.read_text() == second.read_text()


@pytest.mark.parametrize("pair", PACKAGED, ids=_packaged_id)
def test_no_domain_names(pair):
    text = pair[0].read_text()
    assert not [name for name in DOMAIN_NAMES if name in text]


# HOR-6: "next unused ID" from the sheet let parallel runs overwrite each other's register rows.
STALE_ALLOCATION = [r"next (unused|free) (numeric )?(document |decision )?id", r"max ?\+ ?1 from",
                    r"concurrent allocation is not implemented", r"coordinated allocator is required"]


@pytest.mark.parametrize("pair", PACKAGED, ids=_packaged_id)
def test_register_ids_are_never_taken_from_the_sheet(pair):
    path, packaged = pair
    text = path.read_text().lower()
    allowed = "pipeline id" if "capture-triage" in str(packaged) else None  # Pipeline IDs: the form allocates them
    for pattern in STALE_ALLOCATION:
        for match in re.finditer(pattern, text):
            line = text[text.rfind("\n", 0, match.start()) + 1:text.find("\n", match.end())]
            assert allowed and allowed in line, f"{path.name}: '{match.group(0)}' - use reserve_id"


# Item 94: run R-113 appended its register rows, so they landed at row 997, under about 900 empty table rows.
ROW_WRITERS = [
    "horology-document-graph/skills/horology-document-graph/SKILL.md",
    "horology-hermes/skills/horology-composio-guide/SKILL.md",
    "horology-specialists/skills/horology-research/references/linking.md",
    "horology-specialists/skills/horology-synthesis-artifacts/references/visuals-and-pages.md",
    "horology-specialists/skills/horology-technical-assessment/references/output.md",
    "horology-workflows/skills/horology-capture-triage/references/records.md",
    "horology-workflows/skills/horology-digest/SKILL.md",
    "horology-workflows/skills/horology-planner/SKILL.md",
    "horology-workflows/skills/horology-strategist/SKILL.md",
    "horology-workflows/skills/horology-supervisor/SKILL.md",
    "horology-workflows/skills/horology-supervisor/references/runs.md",
    "horology-workflows/skills/horology-template/SKILL.md",
    "horology-workflows/skills/horology-watcher-setup/SKILL.md",
    "horology-workflows/skills/horology-watcher-setup/references/prompt.md",
    "horology-workflows/skills/horology-workspace-setup/SKILL.md",
]


@pytest.mark.parametrize("name", ROW_WRITERS)
def test_every_skill_that_adds_a_sheet_row_says_where(name):
    text = (PLUGINS / name).read_text()
    assert "sheet-rows.md" in text or ("first empty row" in text and re.search(r"never with an append (call|tool)", text))


def test_row_rule_covers_placement_and_parallel_runs():
    rule = (PLUGINS / SHARED[-1][0]).read_text()
    assert "Never add a row with an append call" in rule
    assert "first empty row" in rule and "exact range" in rule
    assert "Read the row back by its ID" in rule and "if another run took that row" in rule


# Item 94: the supervisor wrote the Stage 1 document and decision itself, with the Stage 4 decision pattern.
def test_supervisor_follows_the_specialist_skill_and_checks_the_review_stage():
    text = next(PLUGINS.glob("horology-*/skills/horology-supervisor/SKILL.md")).read_text()
    steps = text[text.index("## Item mode"):text.index("## Implementation route")]
    step = {n: steps[steps.index(f"\n{n}. "):steps.index(f"\n{n + 1}. ")] for n in (3, 6, 8)}
    assert "Don't start step 5 without them" in step[3]
    assert "never write its document, Document Index row or proposed decision" in step[6]
    assert "open the specialist's `SKILL.md`" in step[6] and "linking rules" in step[6]
    check, move = step[8].index("its Review stage is **Investigation proposal**"), step[8].index("Then set Status")
    assert check < move, "check the decision before the item moves to Stage 2"


def test_linking_rules_name_the_review_stage_of_a_proposed_decision():
    text = (PLUGINS / "horology-specialists/skills/horology-research/references/linking.md").read_text()
    section = text[text.index("## Proposed decisions and options"):]
    for stage in ("Investigation proposal", "Specialist deliverable", "Implementation question"):
        assert f"**{stage}**" in section


# HOR-9 / item 70: Pages links were stored nowhere the user could see them.
def _publishing_skills():
    skills = {}
    for path, packaged in PACKAGED:
        skill = packaged.relative_to(PLUGINS).parts[:3]
        skills.setdefault(skill, []).append(path.read_text())
    return {"/".join(skill): "\n".join(texts) for skill, texts in skills.items() if "publish_synthesis" in "\n".join(texts)}


def test_a_skill_publishes_pages():
    assert "horology-specialists/skills/horology-synthesis-artifacts" in _publishing_skills()


@pytest.mark.parametrize("skill", sorted(_publishing_skills()))
def test_every_publishing_skill_lists_the_page_on_the_pages_tab(skill):
    text = _publishing_skills()[skill]
    assert "Pages** tab" in text or "Pages tab" in text, f"{skill} publishes but never adds a Pages tab row"
    assert "do not add a sheet column" not in text.lower()


IMPLEMENTATION_ROUTE_SKILLS = ["horology-supervisor", "horology-synthesis-artifacts"]


@pytest.mark.parametrize("skill", IMPLEMENTATION_ROUTE_SKILLS)
def test_implementation_route_ends_with_a_report_and_a_stage_4_page(skill):
    # Item 69 (04/11/2026): an Implementation report Doc at Stage 3, a page made from it at Stage 4.
    text = next(PLUGINS.glob(f"horology-*/skills/{skill}/SKILL.md")).read_text()
    assert "Implementation report" in text and "Stage 4" in text


def test_supervisor_writes_a_stage_1_document_and_leaves_graph_inclusion_alone():
    text = next(PLUGINS.glob("horology-*/skills/horology-supervisor/SKILL.md")).read_text()
    assert "complete-implementation" in text
    assert "Stage 1 document" in text
    assert "Graph Inclusion" in text and "never change it" in text


# Item 71 (04/11/2026): the Pages tab lists a Stage 4 page, and its Document ID is the page's source document.
def test_pages_tab_document_id_is_the_source_document():
    text = (PLUGINS / "horology-specialists/skills/horology-synthesis-artifacts/references/visuals-and-pages.md").read_text()
    row = next(line for line in text.splitlines() if line.startswith("| Document ID |"))
    assert "source document" in row and "Implementation report" in row


# Item 71 follow-up (04/11/2026): on the implementation route the Stage 4 page is made only on request,
# to save cost; the investigation route keeps its automatic Stage 4 synthesis.
def _skill_text(skill):
    return next(PLUGINS.glob(f"horology-*/skills/{skill}/SKILL.md")).read_text()


def test_implementation_route_makes_a_page_only_on_request():
    supervisor = _skill_text("horology-supervisor")
    route = supervisor[supervisor.index("## Implementation route"):supervisor.index("## Status mode")]
    assert "Don't invoke `horology-synthesis-artifacts`" in route
    assert "**Page on request.**" in route and "Pages tab" in route
    assert "Invoke `horology-synthesis-artifacts` in this same run" not in route
    synthesis = _skill_text("horology-synthesis-artifacts")
    assert "**Implementation route: on request only.**" in synthesis
    assert "The supervisor invokes this specialist as the final step of a Stage 3 run, on both routes" not in synthesis


def test_investigation_route_stage_4_synthesis_stays_automatic():
    supervisor = _skill_text("horology-supervisor")
    assert "For Stage 3, invoke `horology-synthesis-artifacts` in this same run" in supervisor
    assert "final step of every Stage 3 run" in _skill_text("horology-synthesis-artifacts")


def test_supervisor_core_delegates_dispatch_to_the_packaged_adapter():
    skill = PLUGINS / "horology-workflows/skills/horology-supervisor"
    supervisor = (skill / "SKILL.md").read_text()
    runs = (skill / "references/runs.md").read_text()
    codex = CODEX_DISPATCH.read_text()
    claude = CLAUDE_DISPATCH.read_text()
    hermes = HERMES_DISPATCH.read_text()

    assert not SUPERVISOR_DISPATCH.exists(), "each builder supplies dispatch.md; plugins/ stays harness-neutral"
    assert "[dispatch adapter](references/dispatch.md)" in supervisor
    assert "claiming supervisor harness" in runs
    assert "**Codex** and **ChatGPT Work**" in codex
    assert "Use **Codex** as `claim_item.agent_type`" in codex
    assert "`create_thread`" in codex and "`wait_threads`" in codex
    assert "Always Cloud" in codex
    assert "Codex CLI" in codex and "not the Codex CLI" in codex
    assert "only Pipeline Agent type **Claude Code**" in claude
    assert "`claude -p" in claude and "`claude --cloud" in claude
    assert "`start_session`" in claude and "CLI fallback" in claude
    assert "`create_thread`" not in claude
    assert "only\nPipeline Agent type **Hermes**" in hermes
    assert "Coordinator" in hermes and "never calls\n  `claim_item`" in hermes
    assert "Operator" in hermes and "`agent_type: \"Hermes\"`" in hermes
    assert "`explorer` Kanban task" in hermes and "`parents`" in hermes
    # A row stays Ready while it runs and a claim expires after 2 hours, so open Kanban tasks mark it running.
    assert "Skip items that are already running" in hermes and "`Pipeline <ID> · `" in hermes


def test_hermes_bootstrap_installs_a_clean_supervisor_with_its_adapter():
    script = (REPO / "scripts/ops/hermes/bootstrap.sh").read_text()
    assert 'rm -rf "${destination}"' in script and 'rm -rf "${skill_destination}"' in script
    assert 'skill_destination="${destination}/${skill_name}"' in script
    assert "horology_supervisor_dispatch.md" in script
    assert "horology-supervisor/references/dispatch.md" in script
    assert 'rm -rf "${profile_root}/skills/horology-workflows/horology-supervisor"' not in script


def test_hermes_bootstrap_prunes_every_namespace_it_installs():
    # Skills deleted or renamed in the repository must not linger in the Hermes volume.
    script = (REPO / "scripts/ops/hermes/bootstrap.sh").read_text()
    body = script[script.index('note "Installing canonical Horology skills'):]
    namespace = r'"([^"]*/skills/horology-[\w-]+)'
    installed = set(re.findall(r'copy_skill_group\s*\\?\s*"[^"]+"\s*\\?\s*' + namespace, body))
    installed = {re.sub(r"(/skills/horology-[\w-]+).*", r"\1", path) for path in installed}
    pruned = set(re.findall(r"prune_skill_namespace " + namespace, body))
    assert installed and installed == pruned
    assert "refusing to prune outside a Horology skill namespace" in script
    assert "no skills found for" in script and '"${keep}" != " "' in script  # never prune with nothing to keep


def test_hermes_coordinator_document_graph_is_read_only():
    config = (REPO / "hermes/coordinator/config.yaml").read_text()
    block = config[config.index("document-graph-https:"):config.index("mcp-gateway:")]
    assert "enabled: true" in block and "list_runs" in block and "get_item_history" in block
    for write_tool in ("claim_item", "finish_run", "reserve_id", "check_register_write", "write_document"):
        assert write_tool not in block


def test_hermes_operator_can_publish_stage_4_pages():
    # Operator makes investigation-route Stage 4 pages, so its gateway allow-list must include publishing.
    config = (REPO / "hermes/operator/config.yaml").read_text()
    block = re.search(r"\n  mcp-gateway-https:\n(.*?)(?=\n  \S|\Z)", config, re.S).group(1)  # up to the next server
    assert "enabled: true" in block and "- publish_synthesis" in block


def test_claude_supervisor_zip_substitutes_only_its_dispatch_adapter(tmp_path):
    script = REPO / "scripts/ops/claude/build_skill_zips.py"
    spec = importlib.util.spec_from_file_location("build_skill_zips", script)
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
    builder.OUT = tmp_path
    skills = {
        path.parent.name: path.parent
        for path in REPO.glob("plugins/*/skills/*/SKILL.md")
        if path.relative_to(REPO / "plugins").parts[0] not in builder.EXCLUDED_PLUGINS
    }

    builder.build("horology-supervisor", skills["horology-supervisor"], skills)

    with zipfile.ZipFile(tmp_path / "horology-supervisor.zip") as archive:
        dispatch = archive.read("horology-supervisor/references/dispatch.md").decode()
        supervisor = archive.read("horology-supervisor/SKILL.md").decode()
    assert "only Pipeline Agent type **Claude Code**" in dispatch
    assert "ChatGPT Work rows" in dispatch
    assert "`create_thread`" not in dispatch
    assert "[dispatch adapter](references/dispatch.md)" in supervisor


def _codex_builder():
    script = REPO / "scripts/ops/codex/build_codex_plugins.py"
    spec = importlib.util.spec_from_file_location("build_codex_plugins", script)
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
    return builder


def test_codex_workflows_zip_gets_its_config_and_only_its_dispatch_adapter(tmp_path):
    builder = _codex_builder()
    builder.build(PLUGINS / "horology-workflows", tmp_path)

    with zipfile.ZipFile(tmp_path / "horology-workflows.zip") as archive:
        dispatch = archive.read(builder.DISPATCH_PATH).decode()
        manifest = archive.read("plugin.json").decode()
        names = archive.namelist()
    assert "**Codex** and **ChatGPT Work**" in dispatch and "`create_thread`" in dispatch
    assert "`claude -p" not in dispatch
    assert '"name": "welladino-workflows"' in manifest
    assert "skills/horology-supervisor/SKILL.md" in names


def test_codex_config_lives_beside_its_builder_not_in_plugins():
    assert not list(PLUGINS.glob("*/.codex-plugin")), "Codex config belongs in scripts/ops/codex/plugins/"
    configured = {p.parent.name for p in (REPO / "scripts/ops/codex/plugins").glob("*/plugin.json")}
    assert configured
    # Cloud Build uploads only some plugin folders, so check the ones present.
    for name in configured:
        if (PLUGINS / name).exists():
            assert (PLUGINS / name / "skills").is_dir(), f"{name} has Codex config but no skills"
