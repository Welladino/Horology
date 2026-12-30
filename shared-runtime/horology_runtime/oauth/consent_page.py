"""The sign-in pages people see: the consent page and the short message pages.

Every service shares this look, which follows the Horology site. A service
names itself and describes what a connection can do as (title, text) sections;
this module only renders and escapes them. A workspace-scoped service passes
the account's workspaces: one is shown, several become a required choice.

No scripts, fonts or other outside files: the stylesheet is inline and allowed
by its hash.
"""
import base64
import hashlib
import html
from pathlib import Path


def _esc(value):
    return html.escape(str(value), quote=True)


def _page(title, content, form_action):
    """(HTML, Content-Security-Policy) for one page. content is already escaped."""
    css = Path(__file__).with_name("consent.css").read_text()
    body = (f'<!doctype html><html lang="en"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{_esc(title)} · Horology</title><style>{css}</style></head>'
            f'<body><main><p class="brand">Horology</p>{content}</main></body></html>')
    digest = base64.b64encode(hashlib.sha256(css.encode()).digest()).decode()
    csp = (f"default-src 'none'; style-src 'sha256-{digest}'; form-action {form_action}; "
           "frame-ancestors 'none'; base-uri 'none'")
    return body, csp


def render_message(title, text):
    """A page with nothing to do on it, such as an expired sign-in."""
    return _page(title, f'<div class="card"><div class="body"><h1>{_esc(title)}</h1><p>{_esc(text)}</p></div></div>', "'none'")


def render_consent(client, email, secret, sections, tools, callback_origin, note, workspaces=None, service="Horology"):
    """service completes "Connect <client> to ...", for example "your document graph"."""
    app = _esc(client)
    facts = f"<dt>App</dt><dd>{app}</dd><dt>Signed in as</dt><dd>{_esc(email)}</dd>"
    picker = ""
    if workspaces and len(workspaces) > 1:
        options = "".join(f'<label class="choice"><input type="radio" name="workspace" value="{_esc(w)}" required> {_esc(w)}</label>'
                          for w in workspaces)
        picker = f"<fieldset><legend>Choose a workspace</legend>{options}</fieldset>"
    elif workspaces:
        facts += f"<dt>Workspace</dt><dd>{_esc(workspaces[0])}</dd>"
        picker = f'<input type="hidden" name="workspace" value="{_esc(workspaces[0])}">'
    cards = "".join(f"<li><strong>{_esc(title)}</strong><p>{_esc(text)}</p></li>" for title, text in sections)
    names = "".join(f"<li><code>{_esc(t)}</code></li>" for t in tools)
    title = f"Connect {client} to {service}"
    content = (
        f'<form class="card" method="post" action="/auth/consent"><input type="hidden" name="consent" value="{_esc(secret)}">'
        f'<div class="body"><h1>{_esc(title)}</h1><p>Check the details, then allow or cancel.</p>'
        f'<dl class="facts">{facts}</dl>{picker}'
        f'<h2>What {app} can do</h2><ul class="permissions">{cards}</ul>'
        f'<details><summary>See all {len(tools)} tools</summary><ul class="tools">{names}</ul></details>'
        f'<p>{_esc(note)}</p></div>'
        '<div class="actions"><button class="allow" name="decision" value="allow">Allow access</button>'
        '<button name="decision" value="deny" formnovalidate>Cancel</button></div></form>'
        f'<p class="footer">Only continue if you started this from {app}.</p>')
    return _page(title, content, f"'self' {callback_origin}")
