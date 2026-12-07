"""Offline credential-refresh tests; use synthetic credentials only."""
import json
import stat
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock
from google_auth import ClaspGoogleAuth
from graph_auth import Storage
from mcp.shared.auth import OAuthToken


class AuthTests(unittest.IsolatedAsyncioTestCase):
    async def test_google_refresh_is_cached_and_failure_does_not_expose_response(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'clasp.json'
            path.write_text(json.dumps({'tokens': {'default': {
                'client_id': 'fixture-client', 'client_secret': 'fixture-secret', 'refresh_token': 'fixture-refresh'
            }}}))
            auth = ClaspGoogleAuth(path)
            client = Mock(post=AsyncMock(return_value=Mock(status_code=200, json=lambda: {
                'access_token': 'fixture-access', 'expires_in': 3600
            })))
            self.assertEqual(await auth.access_token(client), 'fixture-access')
            self.assertEqual(await auth.access_token(client), 'fixture-access')
            client.post.assert_awaited_once()
            self.assertEqual(client.post.await_args.args[0], 'https://oauth2.googleapis.com/token')
            auth.expires_at = 0
            client.post.return_value = Mock(status_code=400, text='fixture-private-response')
            with self.assertRaisesRegex(RuntimeError, '^Google token refresh failed; check the selected clasp account.$'):
                await auth.access_token(client)

    async def test_graph_tokens_are_persisted_privately(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'auth' / 'graph.json'
            storage = Storage(path)
            self.assertIsNone(await storage.get_tokens())
            await storage.set_tokens(OAuthToken(access_token='fixture', token_type='Bearer', refresh_token='fixture-refresh'))
            self.assertEqual((await storage.get_tokens()).access_token, 'fixture')
            self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o600)
            self.assertFalse(path.with_name('graph.json.tmp').exists())


if __name__ == '__main__':
    unittest.main()
