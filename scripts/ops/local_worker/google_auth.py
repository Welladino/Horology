"""Refresh the explicitly selected clasp account without printing its credentials."""
import json
import time
from pathlib import Path


class ClaspGoogleAuth:
    def __init__(self, path):
        self.path = Path(path).expanduser()
        self.token = None
        self.expires_at = 0

    async def access_token(self, client):
        if self.token and time.monotonic() < self.expires_at:
            return self.token
        data = json.loads(self.path.read_text())["tokens"]["default"]
        try:
            payload = {name: data[name] for name in ("client_id", "client_secret", "refresh_token")}
        except KeyError as exc:
            raise RuntimeError("The selected clasp account lacks refresh credentials; sign in with clasp first.") from exc
        payload["grant_type"] = "refresh_token"
        response = await client.post("https://oauth2.googleapis.com/token", data=payload)
        if response.status_code != 200:
            raise RuntimeError("Google token refresh failed; check the selected clasp account.")
        result = response.json()
        self.token = result["access_token"]
        self.expires_at = time.monotonic() + max(0, int(result.get("expires_in", 3600)) - 120)
        return self.token
