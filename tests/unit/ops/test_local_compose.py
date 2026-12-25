"""The local stack (ops/local/compose.yaml) stays private to one computer."""
from pathlib import Path

import pytest
import yaml

LOCAL = Path(__file__).resolve().parents[3] / 'ops/local'
COMPOSE = yaml.safe_load((LOCAL / 'compose.yaml').read_text())
SERVICES = COMPOSE['services']


def test_expected_services():
    assert set(SERVICES) == {'postgres', 'migrate', 'document-graph', 'gateway'}
    assert SERVICES['gateway']['profiles'] == ['gateway']
    assert not any('profiles' in SERVICES[name] for name in ('postgres', 'migrate', 'document-graph'))


@pytest.mark.parametrize('name', SERVICES)
def test_ports_are_loopback_only(name):
    for port in SERVICES[name].get('ports', []):
        assert isinstance(port, str) and port.startswith('127.0.0.1:')


def test_only_the_mcp_servers_publish_ports():
    assert {name for name, service in SERVICES.items() if service.get('ports')} == {'document-graph', 'gateway'}
    assert not any('network_mode' in service for service in SERVICES.values())


def test_owner_login_stays_with_postgres_and_migrate():
    for name in ('document-graph', 'gateway'):
        text = yaml.safe_dump(SERVICES[name])
        assert 'POSTGRES_PASSWORD' not in text and 'horology_owner' not in text
        assert 'env_file' not in SERVICES[name]  # would hand over every password in .env
    assert 'horology_graph:' in SERVICES['document-graph']['environment']['DATABASE_URL_POOLED']
    assert 'horology_gateway:' in SERVICES['gateway']['environment']['GATEWAY_DATABASE_URL']


@pytest.mark.parametrize('name', SERVICES)
def test_no_fixed_names_and_no_new_privileges(name):
    assert 'container_name' not in SERVICES[name]
    assert 'no-new-privileges:true' in SERVICES[name]['security_opt']


@pytest.mark.parametrize('name', ['migrate', 'document-graph', 'gateway'])
def test_our_services_build_from_the_repo_and_are_hardened(name):
    service = SERVICES[name]
    assert service['image'].startswith('${HOROLOGY_IMAGE_PREFIX:-ghcr.io/welladino}/horology-')
    root = (LOCAL / service['build']['context']).resolve()
    assert (root / service['build']['dockerfile']).is_file()
    assert service['read_only'] is True and service['cap_drop'] == ['ALL']


def test_migrations_finish_before_the_servers_start():
    for name in ('document-graph', 'gateway'):
        assert SERVICES[name]['depends_on']['migrate']['condition'] == 'service_completed_successfully'


def test_data_is_kept_in_a_named_volume():
    assert 'postgres-data' in COMPOSE['volumes']
    assert SERVICES['postgres']['volumes'] == ['postgres-data:/var/lib/postgresql/data']


def test_example_env_has_no_secret_values():
    lines = [line for line in (LOCAL / '.env.example').read_text().splitlines() if line and not line.startswith('#')]
    values = dict(line.split('=', 1) for line in lines)
    for name in ('POSTGRES_PASSWORD', 'GRAPH_DB_PASSWORD', 'GATEWAY_DB_PASSWORD', 'CRON_SWEEP_RO_PASSWORD',
                 'GATEWAY_TOKEN', 'OPENROUTER_API_KEY'):
        assert values[name] == ''
    assert values['GATEWAY_TOKEN_HASHES'] == "'[]'"
