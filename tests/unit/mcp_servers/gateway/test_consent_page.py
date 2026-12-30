"""Consent presentation: untrusted content is escaped and CSS is CSP hashed."""
import base64
import hashlib
import re
import sys
from support.gateway import GATEWAY  # noqa: E402,F401  (puts the gateway on sys.path)
from horology_runtime.oauth.consent_page import render_consent, render_message
from shared.consent import NOTE, gateway_consent


def test_consent_escapes_identity_and_preserves_callback_policy():
    policy = {"access": {"tools": ["gateway_status", "publish_synthesis"]}}
    sections, tools = gateway_consent(policy)
    body, csp = render_consent('<script>alert(1)</script>', 'owner@example.com', '\"/><script>', sections, tools, 'http://localhost:9000', NOTE)
    assert '<script>' not in body
    assert '&lt;script&gt;' in body
    assert 'Publish private pages' in body
    css = re.search(r'<style>(.*?)</style>', body, re.S).group(1)
    digest = base64.b64encode(hashlib.sha256(css.encode()).digest()).decode()
    assert f"style-src 'sha256-{digest}'" in csp
    assert "form-action 'self' http://localhost:9000;" in csp
    assert "unsafe-inline" not in csp
    assert 'method="post" action="/auth/consent"' in body


def test_consent_names_the_service_and_credit_limits():
    policy = {"access": {"tools": ["gateway_status", "tavily_search"]}, "budgets": {"tavily": {"daily": 50, "monthly": 1000}}}
    sections, tools = gateway_consent(policy)
    body, _ = render_consent('Claude', 'owner@example.com', 'secret', sections, tools, 'https://claude.ai', NOTE,
                             ['only-workspace'], service='your gateway')
    assert '<h1>Connect Claude to your gateway</h1>' in body
    assert 'up to 50 credits a day and 1,000 a month' in body
    assert 'See all 2 tools' in body
    assert '<dt>Workspace</dt><dd>only-workspace</dd>' in body
    assert 'type="hidden" name="workspace" value="only-workspace"' in body


def test_message_page_is_escaped_and_cannot_submit_or_load_anything():
    body, csp = render_message('<b>Expired</b>', '<script>x</script>')
    assert '<script>' not in body and '<b>' not in body
    assert "default-src 'none'" in csp and "form-action 'none'" in csp
