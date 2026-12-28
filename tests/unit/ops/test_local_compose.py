"""The local stack (scripts/ops/local/compose.yaml) stays private to one computer."""
import importlib.util
from pathlib import Path

import pytest
import yaml

LOCAL = Path(__file__).resolve().parents[3] / 'scripts/ops/local'
SERVICES = yaml.safe_load((LOCAL / 'compose.yaml').read_text())['services']
MCP = ('document-graph', 'gateway')


def test_expected_services():
    assert set(SERVICES) == {'migrate', *MCP}  # the database is Neon
    assert [name for name in SERVICES if 'profiles' in SERVICES[name]] == ['gateway']  # optional


def test_only_the_mcp_services_have_a_port_and_only_on_this_computer():
    assert 'ports' not in SERVICES['migrate']
    assert all(port.startswith('127.0.0.1:') for name in MCP for port in SERVICES[name]['ports'])
    assert not any('network_mode' in service for service in SERVICES.values())


def test_the_owner_connection_stays_with_migrate():
    assert not any('NEON_DATABASE_URL' in yaml.safe_dump(SERVICES[name]) for name in MCP)
    # scripts/ops/local/.env holds it, so no service may be given that whole file. The gateway has a file of its own.
    files = {name: [item['path'] for item in service['env_file']] for name, service in SERVICES.items() if 'env_file' in service}
    assert files == {'gateway': ['../../../mcp-servers/mcp-gateway/.env.local']}


@pytest.mark.parametrize('name', SERVICES)
def test_services_build_from_the_repo_and_are_hardened(name):
    service = SERVICES[name]
    root = (LOCAL / service['build']['context']).resolve()
    assert (root / service['build']['dockerfile']).is_file()
    assert service['image'].endswith(':local')
    assert service['read_only'] is True and service['cap_drop'] == ['ALL']
    assert 'no-new-privileges:true' in service['security_opt'] and 'container_name' not in service


@pytest.mark.parametrize('name', MCP)
def test_migrations_finish_before_a_server_starts(name):
    assert SERVICES[name]['depends_on']['migrate']['condition'] == 'service_completed_successfully'


def test_hermes_reaches_the_services_by_the_names_its_profiles_use():
    overlay = yaml.safe_load((LOCAL / 'compose.hermes.yaml').read_text())
    names = {name: service['networks']['hermes']['aliases'] for name, service in overlay['services'].items()}
    assert names == {'document-graph': ['document-graph-mcp'], 'gateway': ['horology-mcp-gateway']}
    root = yaml.safe_load((LOCAL.parents[2] / 'docker-compose.yml').read_text())
    assert overlay['networks']['hermes'] == root['networks']['default']


def test_example_env_has_no_secret_values():
    lines = [line for line in (LOCAL / '.env.example').read_text().splitlines() if line and not line.startswith('#')]
    filled = {key for key, value in (line.split('=', 1) for line in lines) if value}
    assert filled == {'HOROLOGY_WORKSPACE', 'HOROLOGY_GRAPH_PORT'}


def test_migrations_use_neons_direct_host():
    spec = importlib.util.spec_from_file_location('local_migrate', LOCAL / 'migrate.py')
    migrate = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migrate)
    direct = 'postgresql://o:p@ep-a-1.us-east-2.aws.neon.tech/db?sslmode=require'
    assert migrate.direct(direct.replace('ep-a-1', 'ep-a-1-pooler')) == direct
    assert migrate.direct(direct) == direct
    assert migrate.direct('postgresql://o:p@my-pooler.example.com/db') == 'postgresql://o:p@my-pooler.example.com/db'
