"""Document graph MCP entrypoint.

Local mode (default) has no sign-in and one workspace; keep it on 127.0.0.1.
With DOCUMENT_GRAPH_OAUTH_ENABLED=true it uses the shared Google sign-in and
its own token table; who may connect, and to which workspaces, comes from the
users tables in Neon (horology_runtime.access, server id 'document-graph').
"""
import logging
import os
from contextlib import asynccontextmanager

from mcp.server.auth.settings import AuthSettings, ClientRegistrationOptions, RevocationOptions
from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from horology_runtime.database import Database
from horology_runtime.logging import use_json_lines
from horology_runtime.operations import TraceMiddleware
from horology_runtime.oauth.store import OAuthRepository
from horology_runtime.settings import DATABASE, document_graph_public_url, http_server_options
import graph_core
from document_graph.shared import workspace
from document_graph.tools import TOOLS, register_tools

# Without sign-in, only programs on this computer or the Hermes network may call. A web page can point
# its own domain at 127.0.0.1 (DNS rebinding), and its requests then carry that domain as Host or Origin.
# The container listens on every interface, so the MCP library doesn't turn this check on by itself.
LOCAL_ONLY = TransportSecuritySettings(
    allowed_hosts=['127.0.0.1:*', 'localhost:*', 'document-graph-mcp:*'],
    allowed_origins=['http://127.0.0.1:*', 'http://localhost:*'])

SCOPE = 'graph'
SERVER_ID = 'document-graph'  # its row in mcp_servers
CONSENT_NOTE = ('Google sign-in verifies your identity. It does not grant Gmail or Google Drive access. '
                'This connection only sees documents in the workspace shown here.')


def consent():
    sections = [
        ("Find documents", "Search by meaning, list and read documents and their links in your workspace."),
        ("Write documents", "Add documents and links in your workspace. Embeddings are made through OpenRouter."),
        ("Sync from the Document Index", "Start the sheet sync for your workspace. It imports rows marked TRUE and updates their status."),
    ]
    return sections, [tool.__name__ for tool in TOOLS], CONSENT_NOTE


def build_server(database=None, oauth_config=None):
    if not oauth_config:
        mcp = MCPServer("horology-document-graph")
        register_tools(mcp)
        return mcp
    from horology_runtime.access import Directory
    from horology_runtime.oauth.provider import GoogleOAuthProvider
    public_url = document_graph_public_url()
    directory = Directory(database, SERVER_ID)
    provider = GoogleOAuthProvider(
        OAuthRepository(database, 'graph_auth.records'), public_url, oauth_config['client_id'],
        oauth_config['client_secret'], scope=SCOPE, consent=consent, check=directory.check,
        workspaces=directory.workspaces)
    auth = AuthSettings(issuer_url=public_url, resource_server_url=public_url + '/mcp', required_scopes=[SCOPE],
                        client_registration_options=ClientRegistrationOptions(enabled=True, valid_scopes=[SCOPE], default_scopes=[SCOPE]),
                        revocation_options=RevocationOptions(enabled=True))
    mcp = MCPServer("horology-document-graph", auth_server_provider=provider, auth=auth)
    for path, methods, handler in (
        ('/auth/google/start', ['GET'], provider.start),
        ('/auth/google/callback', ['GET'], provider.callback),
        ('/auth/consent', ['POST'], provider.consent),
    ):
        mcp.custom_route(path, methods)(handler)
    register_tools(mcp)
    return mcp


def database_app(mcp, database, **options):
    """Open the pool on the serving event loop before any MCP or sign-in request."""
    app = mcp.streamable_http_app(**options)
    app.add_middleware(TraceMiddleware)
    mcp_lifespan = app.router.lifespan_context

    @asynccontextmanager
    async def lifespan(app):
        async with database:
            graph_core.configure(database)
            await graph_core.database.check_ready()  # an unmigrated database stops start-up, not a later call
            async with mcp_lifespan(app) as state:
                yield state

    app.router.lifespan_context = lifespan
    return app


def main():
    # Warnings and errors only, as before; uvicorn keeps its own request log.
    use_json_lines(logging.WARNING)
    database = Database(os.environ.get("DATABASE_URL_POOLED"), DATABASE.document_graph_pool_size)
    oauth_config = None
    if os.environ.get('DOCUMENT_GRAPH_OAUTH_ENABLED', '').lower() == 'true':
        workspace.configure(True)
        oauth_config = {'client_id': os.environ.get('GOOGLE_OAUTH_CLIENT_ID'),
                        'client_secret': os.environ.get('GOOGLE_OAUTH_CLIENT_SECRET')}
    options = http_server_options(8765, "DOCUMENT_GRAPH_BIND", "0.0.0.0")  # nosec B104: Cloud Run serves on all interfaces
    port = options.pop("port")
    if oauth_config is None:
        options["transport_security"] = LOCAL_ONLY
    import uvicorn
    # OAuth callback queries contain short-lived codes; omit access logs when sign-in is on.
    uvicorn.run(database_app(build_server(database, oauth_config), database, **options),
                host=options["host"], port=port, access_log=oauth_config is None)


if __name__ == "__main__":
    main()
