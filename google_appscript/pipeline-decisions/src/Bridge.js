/* Bridge: lets the Horology site (Cloudflare Pages) use this workspace.
 *
 * The site calls this script's web app with fetch: a POST whose text body is JSON. Nothing is
 * stored by the site; the Sheets and Drive stay in the owner's account.
 *
 *  - Sign-in: the owner opens `<web app>?mode=signin&return=<site address>` in a normal tab.
 *    Google tells the script who is looking; only the owner gets a session (SESSION_HOURS),
 *    and only to an allowed site (BRIDGE_SITE plus the ALLOWED_ORIGIN script property).
 *  - Calls: {action:'app.call', session, fn, args}. The session is checked, then a per-hour
 *    limit, then fn must be in BRIDGE_FUNCTIONS. Functions are never looked up by request name.
 *  - doGet serves HTML only to the verified owner. Any Apps Script HTML page can call this
 *    script's public functions, so other visitors get plain text, never HTML.
 *
 * Deployment: Execute as Me. For the site, Who has access must be Anyone
 * (docs/runbook/subscription-agents/site_bridge.md). Script properties it keeps:
 *  BRIDGE_SESSION_SECRET  created on first use. Delete it to sign out every device.
 *  OWNER_EMAIL            pinned on the first owner sign-in. Delete it only after changing owner.
 *  ALLOWED_ORIGIN         optional extra site addresses, comma-separated (e.g. http://localhost:5173).
 */
const BRIDGE_VERSION = 1;
// Horology release (release.json at the repository root; tests/test-bridge.cjs checks they match).
const HOROLOGY_RELEASE = 1;
const BRIDGE_SITE = 'https://horology.horology-1e6.workers.dev'; // the public site (Cloudflare Worker); docs/runbook/setup/landing_page.md
const BRIDGE = {sessionHours: 12, callsPerHour: 3000, signInsPerHour: 30, maxBody: 200000};

/* The functions the site may call: the workspace's whole server API, by explicit reference.
 * Keep in step with frontend/src/features/fixture.js (tests/test-bridge.cjs checks it). */
const BRIDGE_FUNCTIONS = () => ({
  addPipelineItemFromWeb, addSetupFolder, addSetupFolderLink, checkFoldersAgainstDrive, checkMcpServices,
  copySetupFiles, createLocalPairingCode, decideProposal, disconnectLocalDevice, getDecisionReview,
  getEntityMap, getFolderBuilder, getFolderOverview, getGoalTrace, getGoalsActivity, getGoalsOverview,
  getGraphSync, getGraphTask, getLocalAgents, getLocalCheckDetails, getLocalRunStatus, getMcpSetup,
  getPipelineFormData, getPipelineItem, getPipelineOverview, getPublishedPages, getReviewDashboard,
  getSetupProgress, getSetupStatus, getSheetCheck, addMissingSheetParts, getWorkspaceKnowledge, recordMcpAccessRequest, releaseLocalRun,
  removeSetupExamples, requestGraphTask, requestLocalCheck, requestLocalRun, reviseDecisionReview,
  saveLocalAgentPath, searchPipelineItems, setGraphInclusion, setLocalRunsEnabled, setMcpAccessStatus,
  setSetupFolderLink, setSetupSkills, shareSetupFiles, submitDecisionReview, updatePipelineItemFromWeb,
  updateSetupDropdowns
});

function doGet(e) {
  const params = (e && e.parameter) || {};
  const who = bridgeVisitor_();
  if (!who.isOwner) return bridgeRefusal_(who, params.mode === 'signin');
  if (params.mode === 'signin') return bridgeSignIn_(params, who);
  return bridgeOpenPage_();
}

/* The workspace runs on the site, not in Apps Script. The owner opening the script's address
 * (or the Sheets menu) gets a link to the site's /app/ with this script's address in the hash,
 * which browsers never send to the site's server. */
function bridgeSiteLink_() {
  const url = configWebAppUrl_();
  return BRIDGE_SITE + '/app/' + (/\/exec$/.test(url) ? '#horology_script=' + encodeURIComponent(url) : '');
}

function bridgeOpenPage_() {
  return bridgePage_('Horology opens on its site',
    '<p>The workspace runs on the Horology site and reaches this script through a signed-in connection.</p>' +
    '<p><a href="' + bridgeEsc_(bridgeSiteLink_()) + '" style="display:inline-block;padding:12px 18px;background:#17171b;' +
    'color:#fff;border-radius:8px;text-decoration:none;font-weight:600">Open Horology</a></p>');
}

function doPost(e) {
  const text = (e && e.postData && e.postData.contents) || '';
  let body = null;
  try { body = JSON.parse(text); } catch (err) { body = null; }
  if (!body || typeof body !== 'object' || !/^app\./.test(String(body.action || ''))) return localDoPost_(e);
  return bridgeJson_(bridgeHandle_(body, text.length));
}

function bridgeHandle_(body, size) {
  if (body.action === 'app.ping') return {ok: true, bridge: BRIDGE_VERSION, release: HOROLOGY_RELEASE};
  if (body.action !== 'app.call') return {ok: false, error: 'unknown-action'};
  if (size > BRIDGE.maxBody) return {ok: false, error: 'too-large'};
  if (!bridgeCheckSession_(body.session)) {
    console.warn('Bridge call refused: ' + bridgeSessionProblem_(body.session));
    return {ok: false, error: 'not-signed-in'};
  }
  const fn = String(body.fn || '');
  const api = BRIDGE_FUNCTIONS();
  if (!/^[A-Za-z]{1,40}$/.test(fn) || !Object.prototype.hasOwnProperty.call(api, fn)) return {ok: false, error: 'unknown-function'};
  if (!bridgeAllow_('call', BRIDGE.callsPerHour)) return {ok: false, error: 'rate-limited'};
  const args = Array.isArray(body.args) ? body.args : [];
  try {
    return {ok: true, value: api[fn].apply(null, args)};
  } catch (err) {
    return {ok: false, error: 'script-error', message: String((err && err.message) || err).slice(0, 500)};
  }
}

function bridgeJson_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

/* ---- Who is looking ---- */

/* The visitor as Google reports it. The owner is the account the script runs as (Execute as Me)
 * and, once pinned, OWNER_EMAIL. The pin stops a deployment switched to "User accessing the web
 * app" from treating every visitor as the owner. */
function bridgeVisitor_() {
  let active = '', effective = '';
  try { active = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (err) {}
  try { effective = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (err) {}
  const pinned = String(bridgeProps_().getProperty('OWNER_EMAIL') || '').trim().toLowerCase();
  let problem = '';
  if (!active) problem = 'no-account';
  else if (active !== effective) problem = 'other-account';
  else if (pinned && pinned !== active) problem = 'not-pinned-owner';
  return {email: active, runsAs: effective, isOwner: !problem, problem};
}

/* Run once from the Apps Script editor after deploying: it asks for the email permission the
 * owner check needs, then logs whether the script can read its own account. Not callable from the site. */
function checkBridgeAccount() {
  const who = bridgeVisitor_();
  console.log(who.runsAs ? 'The script runs as ' + who.runsAs + (who.isOwner ? '. Owner check passes.' : '. Owner check: ' + who.problem + '.')
    : 'The script cannot read its own account. Check that appsscript.json includes userinfo.email.');
  return who.isOwner;
}

/* Plain text on purpose: an HTML page from this script would let its visitor call the script. */
function bridgeRefusal_(who, signingIn) {
  // The log is only visible to the script's owner, so it may name both accounts.
  console.warn('Refused ' + (signingIn ? 'sign-in' : 'page') + ': ' + who.problem +
    ' (visitor ' + (who.email || 'unknown') + ', script runs as ' + (who.runsAs || 'unknown') + ')');
  const lines = {
    'no-account': 'Google did not say which account is looking. Sign in to Google with the account that owns this Horology workspace (a private window with only that account works), then try again.',
    'other-account': 'This Horology workspace belongs to another Google account. Sign in to Google with the account that owns it, then try again.',
    'not-pinned-owner': 'This workspace is set up for another account. If you own it and changed accounts on purpose, delete OWNER_EMAIL in the script\'s Project Settings, Script properties.'
  };
  // The page names only the visitor's own account, never the owner's.
  const seen = who.email ? '\n\nGoogle says this browser is signed in as ' + who.email + '.' : '';
  return ContentService.createTextOutput('Horology\n\n' + (lines[who.problem] || lines['no-account']) + seen +
    '\n\nIn Apps Script, Deploy, Manage deployments: Execute as must be Me.');
}

/* ---- Sign-in ---- */

function bridgeOrigins_() {
  const extra = String(bridgeProps_().getProperty('ALLOWED_ORIGIN') || '').split(',');
  return [BRIDGE_SITE].concat(extra).map(o => o.trim().replace(/\/+$/, '')).filter(Boolean);
}

function bridgeOriginOf_(value) {
  const m = /^(https?:\/\/[a-z0-9.\-]+(:\d{1,5})?)(\/|$)/i.exec(String(value || ''));
  return m ? m[1].toLowerCase() : '';
}

function bridgeSignIn_(params, who) {
  const ret = String(params['return'] || '');
  const origin = bridgeOriginOf_(ret);
  if (!origin || bridgeOrigins_().indexOf(origin) < 0) {
    console.warn('Sign-in refused: unknown site ' + (origin || '(none)'));
    return bridgePage_('Unknown site address',
      '<p>This workspace only signs in to ' + bridgeOrigins_().map(o => '<code>' + bridgeEsc_(o) + '</code>').join(', ') + '.</p>' +
      '<p>To allow another address, add it to the <code>ALLOWED_ORIGIN</code> script property.</p>');
  }
  if (!bridgeAllow_('signin', BRIDGE.signInsPerHour)) return bridgePage_('Too many sign-ins', '<p>Try again in an hour.</p>');
  bridgePinOwner_(who.email);
  const url = ret.split('#')[0] + '#horology_session=' + encodeURIComponent(bridgeMakeSession_());
  console.log('Signed in to ' + origin);
  return bridgePage_('You\'re signed in',
    '<p>The Horology site can use this workspace for the next ' + BRIDGE.sessionHours + ' hours.</p>' +
    '<p><a href="' + bridgeEsc_(url) + '" style="display:inline-block;padding:12px 18px;background:#17171b;color:#fff;' +
    'border-radius:8px;text-decoration:none;font-weight:600">Continue to Horology</a></p>');
}

function bridgePinOwner_(email) {
  if (email && !bridgeProps_().getProperty('OWNER_EMAIL')) bridgeProps_().setProperty('OWNER_EMAIL', email);
}

function bridgePage_(title, html) {
  return HtmlService.createHtmlOutput('<base target="_top"><div style="font:16px/1.6 system-ui,sans-serif;max-width:520px;' +
    'margin:56px auto;padding:0 20px;color:#17171b"><p style="font-weight:700;letter-spacing:.17em;font-size:12px;margin:0 0 10px">' +
    'HOROLOGY</p><h2 style="margin:0 0 12px">' + bridgeEsc_(title) + '</h2>' + html + '</div>').setTitle('Horology sign-in');
}

function bridgeEsc_(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
}

/* ---- Sessions: base64url(JSON) + '.' + HMAC-SHA256, keyed by a secret only this script holds ---- */

function bridgeProps_() { return PropertiesService.getScriptProperties(); }

function bridgeSecret_() {
  let secret = bridgeProps_().getProperty('BRIDGE_SESSION_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    bridgeProps_().setProperty('BRIDGE_SESSION_SECRET', secret);
  }
  return secret;
}

function bridgeB64_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }

function bridgeHmac_(text) {
  return bridgeB64_(Utilities.computeHmacSha256Signature(text, bridgeSecret_()));
}

function bridgeMakeSession_() {
  const now = Date.now();
  const body = bridgeB64_(Utilities.newBlob(JSON.stringify({v: 1, iat: now, exp: now + BRIDGE.sessionHours * 3600000})).getBytes());
  return body + '.' + bridgeHmac_(body);
}

function bridgeSame_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function bridgeCheckSession_(token) {
  if (typeof token !== 'string' || token.length > 500) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !bridgeSame_(bridgeHmac_(parts[0]), parts[1])) return null;
  try {
    const padded = parts[0] + '==='.slice((parts[0].length + 3) % 4);
    const p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(padded)).getDataAsString());
    return p && p.v === 1 && p.exp > Date.now() ? p : null;
  } catch (err) {
    return null;
  }
}

function bridgeSessionProblem_(token) {
  if (typeof token !== 'string' || !token) return 'no session';
  const parts = token.split('.');
  if (token.length > 500 || parts.length !== 2 || !bridgeSame_(bridgeHmac_(parts[0]), parts[1])) return 'invalid session';
  return 'expired session';
}

/* ---- Per-hour limits, counted in the script cache ---- */

function bridgeAllow_(bucket, perHour) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return false;
  try {
    const cache = CacheService.getScriptCache();
    const key = 'bridge:' + bucket + ':' + Math.floor(Date.now() / 3600000);
    const n = Number(cache.get(key)) || 0;
    if (n >= perHour) return false;
    cache.put(key, String(n + 1), 3700);
    return true;
  } finally {
    lock.releaseLock();
  }
}
