"""MCP OAuth client grants for one service; Google establishes identity only.

The service supplies its scope, an account check and its consent wording.
Tokens are bound to that service's /mcp resource and stored in its own table.
"""
import asyncio
import hashlib
import hmac
import inspect
import secrets
import re
import time
from collections import OrderedDict
from urllib.parse import urlencode, urlparse

import httpx
import jwt
from mcp.server.auth.provider import AccessToken, AuthorizationCode, AuthorizationParams, RefreshToken, TokenError, RegistrationError, AuthorizeError
from mcp.shared.auth import OAuthClientInformationFull, OAuthToken
from starlette.responses import RedirectResponse, HTMLResponse
from horology_runtime.settings import TIMEOUTS, OAUTH
from .consent_page import render_consent, render_message

START_AGAIN = 'Go back to the app you were connecting and start again. You can close this page.'


class GatewayCode(AuthorizationCode):
    grant_id: str
    email: str = ''
    workspace: str = ''


class GatewayRefresh(RefreshToken):
    grant_id: str
    resource: str
    email: str = ''
    workspace: str = ''


class GoogleOAuthProvider:
    def __init__(self, store, public_url, client_id, client_secret, *, scope, consent, check=lambda email: None,
                 workspaces=None, legacy=None, service='Horology'):
        """consent() returns (sections, tool names, note) for the consent page.
        service names this service there, as in "Connect Claude to your gateway".
        check(email) raises when the signed-in account may not use this service
        right now; it runs at sign-in and on every token load and refresh, and
        may be async (horology_runtime.access.Directory.check).

        workspaces(email), for a workspace-scoped service, lists the account's
        workspaces: the person picks one at sign-in (silently when there is only
        one) and it is stored on the tokens. check is then called as
        check(email, workspace) and returns the workspace to use; it lands in
        the access token's claims as "workspace"."""
        # Who may sign in is managed by Google Auth Platform Audience test users.
        if not client_id or not client_secret:
            raise ValueError('Google OAuth credentials are required')
        self.store, self.url, self.scope = store, public_url, scope
        self.client_id, self.client_secret = client_id, client_secret
        self.consent_info, self.check, self.workspaces = consent, check, workspaces
        self.legacy, self.service = legacy, service
        # sha256(token) -> (remember_until, record); least recently used dropped first.
        self.verified = OrderedDict()
        self.jwks = jwt.PyJWKClient('https://www.googleapis.com/oauth2/v3/certs', timeout=TIMEOUTS.gateway_http)

    async def _check(self, email, workspace=None):
        result = self.check(email, workspace) if self.workspaces else self.check(email)
        return await result if inspect.isawaitable(result) else result

    async def get_client(self, client_id):
        data = await self.store.get('client', client_id)
        return OAuthClientInformationFull.model_validate(data) if data else None

    async def register_client(self, client_info):
        for uri in client_info.redirect_uris or []:
            parsed = urlparse(str(uri))
            if parsed.username or parsed.password or parsed.fragment or not parsed.hostname or not re.fullmatch(r'[A-Za-z0-9.:\[\]-]+', parsed.netloc) or not (parsed.scheme == 'https' or parsed.scheme == 'http' and parsed.hostname in ('localhost','127.0.0.1','::1')):
                raise RegistrationError(error='invalid_redirect_uri', error_description='HTTPS or loopback redirect required')
        if len(client_info.model_dump_json()) > 16384:
            raise RegistrationError(error='invalid_client_metadata', error_description='Client metadata too large')
        await self.store.put('client', client_info.client_id, client_info.model_dump(mode='json'), time.time()+OAUTH.client_seconds)

    async def authorize(self, client, params):
        if params.resource and params.resource != self.url+'/mcp':
            raise AuthorizeError(error='invalid_target', error_description='Unknown resource')
        if params.scopes and set(params.scopes) != {self.scope}:
            raise AuthorizeError(error='invalid_scope', error_description=f'Only {self.scope} scope is supported')
        state = secrets.token_urlsafe(32)
        await self.store.put('login', state, {'params': params.model_dump(mode='json'), 'client_id': client.client_id, 'nonce': secrets.token_urlsafe(32)}, time.time()+OAUTH.login_seconds)
        return self.url+'/auth/google/start?'+urlencode({'state':state})

    def cookie(self, response, value):
        response.set_cookie('horology_oauth', value, max_age=OAUTH.login_seconds, path='/auth', secure=self.url.startswith('https:'), httponly=True, samesite='lax')
        response.headers['Cache-Control'] = 'no-store'
        response.headers['Referrer-Policy'] = 'no-referrer'
        return response

    def message(self, title, text, status):
        body, csp = render_message(title, text)
        return HTMLResponse(body, status_code=status, headers={'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'})

    def expired(self):
        return self.message('This sign-in has expired', START_AGAIN, 400)

    def interrupted(self):
        return self.message("We couldn't confirm this sign-in", 'It may have been opened in another browser or tab. '+START_AGAIN, 400)

    def refused(self):
        return self.message("This account can't connect", 'Check that you chose the right Google account, and that it has been given access. '+START_AGAIN, 403)

    async def start(self, request):
        state = request.query_params.get('state','')
        data = await self.store.get('login', state)
        if not data:
            return self.expired()
        response = RedirectResponse('https://accounts.google.com/o/oauth2/v2/auth?'+urlencode({'client_id':self.client_id,'redirect_uri':self.url+'/auth/google/callback','response_type':'code','scope':'openid email','state':state,'nonce':data['nonce'],'prompt':'select_account'}))
        return self.cookie(response, state)

    async def verify_google(self, code, nonce):
        async with httpx.AsyncClient(timeout=TIMEOUTS.gateway_http, follow_redirects=False, trust_env=False) as client:
            response = await client.post('https://oauth2.googleapis.com/token', data={'code':code,'client_id':self.client_id,'client_secret':self.client_secret,'redirect_uri':self.url+'/auth/google/callback','grant_type':'authorization_code'})
            response.raise_for_status()
            encoded = response.json()['id_token']
        key = await asyncio.to_thread(self.jwks.get_signing_key_from_jwt, encoded)
        claims = jwt.decode(encoded, key.key, algorithms=['RS256'], audience=self.client_id, options={'require':['exp','iat','sub','iss','aud','nonce','email']})
        if claims['iss'] not in ('https://accounts.google.com','accounts.google.com') or claims.get('email_verified') is not True or not hmac.compare_digest(claims['nonce'], nonce):
            raise ValueError('Invalid Google identity')
        return claims

    async def callback(self, request):
        state = request.query_params.get('state','')
        if not state or not hmac.compare_digest(state, request.cookies.get('horology_oauth','')):
            return self.interrupted()
        data = await self.store.get('login', state, consume=True)
        if not data:
            return self.expired()
        try:
            claims = await self.verify_google(request.query_params.get('code',''), data['nonce'])
            await self._check(claims['email'].lower())
            choices = None
            if self.workspaces:
                choices = await self.workspaces(claims['email'].lower())
                if not choices:
                    raise ValueError('No workspace')
            sections, tools, note = self.consent_info()
            client = await self.get_client(data['client_id'])
            if client is None:
                raise ValueError('Client expired')
        except Exception:
            return self.refused()
        consent = secrets.token_urlsafe(32)
        # Stored in plain text on the grant so scripts/revoke_email.py can find it.
        data.update(subject=claims['sub'], email=claims['email'].lower(), workspaces=choices)
        await self.store.put('consent', consent, data, time.time()+OAUTH.login_seconds)
        # Chrome applies form-action to the POST's final redirect too. Permit
        # only this SDK-validated client callback origin, including its port.
        redirect = urlparse(data['params']['redirect_uri'])
        callback_origin = f'{redirect.scheme}://{redirect.netloc}'
        body, csp = render_consent(client.client_name or client.client_id, claims["email"], consent, sections, tools, callback_origin, note, choices, self.service)
        response = HTMLResponse(body, headers={"Content-Security-Policy": csp, "X-Content-Type-Options": "nosniff"})
        return self.cookie(response, consent)

    async def consent(self, request):
        form = await request.form()
        secret = str(form.get('consent',''))
        if not secret or not hmac.compare_digest(secret, request.cookies.get('horology_oauth','')):
            return self.interrupted()
        data = await self.store.get('consent', secret, consume=True)
        if not data:
            return self.expired()
        params = AuthorizationParams.model_validate(data['params'])
        query = {'state':params.state} if params.state is not None else {}
        if form.get('decision') != 'allow':
            query['error'] = 'access_denied'
        else:
            workspace = ''
            if self.workspaces:
                choices = data.get('workspaces') or []
                workspace = str(form.get('workspace') or (choices[0] if len(choices) == 1 else ''))
                if workspace not in choices:
                    return self.message('No workspace was chosen', START_AGAIN, 400)
            try:
                await self._check(data.get('email', ''), workspace if self.workspaces else None)
            except Exception:
                return self.refused()
            code = secrets.token_urlsafe(32)
            model = GatewayCode(code=code, scopes=[self.scope], expires_at=time.time()+OAUTH.code_seconds, client_id=data['client_id'], code_challenge=params.code_challenge, redirect_uri=params.redirect_uri, redirect_uri_provided_explicitly=params.redirect_uri_provided_explicitly, resource=self.url+'/mcp', subject=data['subject'], email=data.get('email', ''), workspace=workspace, grant_id=secrets.token_urlsafe(32))
            await self.store.put('code', code, model.model_dump(mode='json',exclude={'code'}), model.expires_at)
            query['code'] = code
        target = str(params.redirect_uri)
        response = RedirectResponse(target+('&' if '?' in target else '?')+urlencode(query), status_code=303)
        response.delete_cookie('horology_oauth',path='/auth')
        response.headers['Cache-Control'] = 'no-store'
        response.headers['Referrer-Policy'] = 'no-referrer'
        return response

    async def load_authorization_code(self, client, authorization_code):
        data = await self.store.get('code', authorization_code)
        return GatewayCode(code=authorization_code, **data) if data else None

    async def load_refresh_token(self, client, refresh_token):
        data = await self.store.get('refresh', refresh_token)
        return GatewayRefresh(token=refresh_token, **data) if data else None

    async def issue(self, grant, scopes, records):
        # The account check runs for every issue. A refresh token from before
        # workspaces were stored resolves to the account's only workspace, or is
        # refused when there are several. Any refusal becomes invalid_grant.
        try:
            resolved = await self._check(grant.email, grant.workspace if self.workspaces else None)
        except Exception as error:
            raise ValueError('Account not allowed') from error
        workspace = (resolved or '') if self.workspaces else ''
        claims = {'grant_id': grant.grant_id, 'email': grant.email}
        if self.workspaces:
            claims['workspace'] = workspace
        now = int(time.time())
        access_expiry = now+OAUTH.access_seconds
        refresh_expiry = now+OAUTH.refresh_seconds
        access, refresh = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        common = {'client_id':grant.client_id,'subject':grant.subject,'email':grant.email,'scopes':scopes,'resource':self.url+'/mcp'}
        await records.put('access',access,{**common,'expires_at':access_expiry,'claims':claims,'grant_id':grant.grant_id},access_expiry)
        await records.put('refresh',refresh,{**common,'expires_at':refresh_expiry,'grant_id':grant.grant_id,'workspace':workspace},refresh_expiry)
        return OAuthToken(access_token=access,token_type='Bearer',expires_in=access_expiry-now,refresh_token=refresh,scope=' '.join(scopes))  # nosec B106: not a password

    async def exchange_authorization_code(self, client, authorization_code):
        try:
            async with self.store.grant_transaction() as records:
                data = await records.get('code', authorization_code.code, consume=True)
                if not data or data['client_id'] != client.client_id:
                    raise ValueError('Code unavailable')
                result = await self.issue(GatewayCode(code=authorization_code.code,**data), [self.scope], records)
        except ValueError:
            # SDK errors are frozen dataclasses: raise outside generator contexts.
            raise TokenError(error='invalid_grant',error_description='Authorization code unavailable') from None
        return result

    async def exchange_refresh_token(self, client, refresh_token, scopes):
        try:
            async with self.store.grant_transaction() as records:
                data = await records.get('refresh', refresh_token.token, consume=True)
                if not data or data['client_id'] != client.client_id or not set(scopes).issubset({self.scope}):
                    raise ValueError('Refresh unavailable')
                result = await self.issue(GatewayRefresh(token=refresh_token.token,**data),scopes, records)
        except ValueError:
            raise TokenError(error='invalid_grant',error_description='Refresh token unavailable') from None
        return result

    async def load_access_token(self, token):
        key = hashlib.sha256(token.encode()).hexdigest()
        now = time.time()
        cached = self.verified.pop(key, None)
        if cached and cached[0] > now:
            data = dict(cached[1])
        else:
            data = await self.store.get('access',token)
            if not data:
                return await self.legacy.verify_token(token) if self.legacy else None
            # A token issued for another service's resource is never accepted here.
            if data.get('resource') != self.url+'/mcp':
                return None
            cached = (min(now+OAUTH.access_cache_seconds, data['expires_at']), dict(data))
        # The account check runs on every call, cached or not.
        try:
            claims = dict(data.get('claims') or {})
            workspace = await self._check(data.get('email', ''), claims.get('workspace', '') if self.workspaces else None)
        except Exception:
            return None
        if self.workspaces:
            data['claims'] = {**claims, 'workspace': workspace}
        self.verified[key] = cached
        while len(self.verified) > OAUTH.access_cache_size:
            self.verified.popitem(last=False)
        data.pop('grant_id',None)
        return AccessToken(token=token,**data)

    async def revoke_token(self, token):
        grant = token.grant_id if isinstance(token,GatewayRefresh) else (token.claims or {}).get('grant_id')
        if grant:
            await self.store.revoke(grant)
            for key in [k for k, (_, record) in self.verified.items() if record.get('grant_id') == grant]:
                del self.verified[key]

    async def exchange_identity_assertion(self, client, params):
        raise TokenError(error='unsupported_grant_type',error_description='Identity assertion grants are disabled')
