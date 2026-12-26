"""The local stack (ops/local/compose.yaml) stays private to one computer."""
import importlib.util
from pathlib import Path

import pytest
import yaml

LOCAL = Path(__file__).resolve().parents[3] / 'ops/local'
SERVICES = yaml.safe_load((LOCAL / 'compose.yaml').read_text())['services']


def test_expected_services():
    assert set(SERVICES) == {'migrate', 'document-graph'}  # the database is Neon


def test_only_the_document_graph_has_a_port_and_only_on_this_computer():
    assert 'ports' not in SERVICES['migrate']
    assert all(port.startswith('127.0.0.1:') for port in SERVICES['document-graph']['ports'])
    assert not any('network_mode' in service for service in SERVICES.values())


def test_the_owner_connection_stays_with_migrate():
    assert 'NEON_DATABASE_URL' not in yaml.safe_dump(SERVICES['document-graph'])
    assert not any('env_file' in service for service in SERVICES.values())  # would hand over the whole .env


@pytest.mark.parametrize('name', SERVICES)
def test_services_build_from_the_repo_and_are_hardened(name):
    service = SERVICES[name]
    root = (LOCAL / service['build']['context']).resolve()
    assert (root / service['build']['dockerfile']).is_file()
    assert service['image'].endswith(':local')
    assert service['read_only'] is True and service['cap_drop'] == ['ALL']
    assert 'no-new-privileges:true' in service['security_opt'] and 'container_name' not in service


def test_migrations_finish_before_the_server_starts():
    assert SERVICES['document-graph']['depends_on']['migrate']['condition'] == 'service_completed_successfully'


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
