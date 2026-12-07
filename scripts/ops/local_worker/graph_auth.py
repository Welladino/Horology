"""Private OAuth credentials for the local graph MCP client."""
import asyncio
import json
import os
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from mcp.client.auth import OAuthClientProvider
from mcp.shared.auth import AuthorizationCodeResult, OAuthClientInformationFull, OAuthClientMetadata, OAuthToken

GRAPH = "https://document-graph-366292507424.us-central1.run.app/mcp"
STORE = Path(__file__).resolve().parents[3] / ".auth" / "local-worker-graph.json"


class Storage:
    def __init__(self, path=STORE):
        self.path = path

    def _read(self):
        try:
            return json.loads(self.path.read_text())
        except FileNotFoundError:
            return {}

    def _write(self, key, value):
        self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        data = self._read()
        data[key] = value.model_dump(mode="json", exclude_none=True)
        # Atomic replacement avoids corrupting the refresh token on interruption.
        tmp = self.path.with_name(self.path.name + ".tmp")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC | os.O_NOFOLLOW, 0o600)
        try:
            with os.fdopen(fd, "w") as file:
                json.dump(data, file)
            os.replace(tmp, self.path)
        finally:
            tmp.unlink(missing_ok=True)

    async def get_tokens(self):
        value = self._read().get("tokens")
        return OAuthToken.model_validate(value) if value else None

    async def set_tokens(self, tokens):
        self._write("tokens", tokens)

    async def get_client_info(self):
        value = self._read().get("client")
        return OAuthClientInformationFull.model_validate(value) if value else None

    async def set_client_info(self, client_info):
        self._write("client", client_info)


async def login(fresh=False):
    """Complete OAuth login without invoking a graph tool or queue action.

    `fresh` drops saved credentials first: an expired or revoked sign-in, or a client
    registered for an earlier loopback port, would otherwise be reused.
    """
    if fresh:
        STORE.unlink(missing_ok=True)
    import httpx2
    from mcp import ClientSession
    from mcp.client.streamable_http import streamable_http_client

    loop = asyncio.get_running_loop()
    callback = loop.create_future()

    async def handle(reader, writer):
        try:
            line = await asyncio.wait_for(reader.readline(), 10)
            parts = line.decode("ascii").split()
            query = parse_qs(urlsplit(parts[1]).query)
            if not callback.done() and "code" in query:
                callback.set_result(AuthorizationCodeResult(code=query["code"][0], state=query.get("state", [None])[0]))
            writer.write(b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\nReturn to the runner terminal.\n")
            await writer.drain()
        finally:
            writer.close()
            await writer.wait_closed()

    server = await asyncio.start_server(handle, "127.0.0.1", 0)
    port = server.sockets[0].getsockname()[1]
    redirect = f"http://127.0.0.1:{port}/callback"

    async def open_url(url):
        print("Authorize the local graph client using this URL:", flush=True)
        print(url, flush=True)

    async def wait_callback():
        return await asyncio.wait_for(callback, 600)

    provider = OAuthClientProvider(GRAPH, OAuthClientMetadata(redirect_uris=[redirect], client_name="Horology local worker", token_endpoint_auth_method="none"), Storage(), open_url, wait_callback)
    try:
        async with server, httpx2.AsyncClient(auth=provider, timeout=60) as http, streamable_http_client(GRAPH, http_client=http) as (read, write), ClientSession(read, write) as mcp:
            await mcp.initialize()
            print("Graph authorization verified.", flush=True)
    finally:
        server.close()
        await server.wait_closed()


def provider():
    # Existing credentials can refresh automatically; a new login must use --graph-login.
    return OAuthClientProvider(GRAPH, OAuthClientMetadata(redirect_uris=["http://127.0.0.1:1/callback"], client_name="Horology local worker", token_endpoint_auth_method="none"), Storage())
