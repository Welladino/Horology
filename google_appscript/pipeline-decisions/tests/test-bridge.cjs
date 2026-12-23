// Bridge.js: who gets HTML, sign-in, sessions, the call allowlist and routing to the runner.
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const dir = path.join(__dirname, '..', 'src')
const source = fs.readdirSync(dir).filter(n => n.endsWith('.js')).sort().map(n => fs.readFileSync(path.join(dir, n), 'utf8')).join('\n')

function workspace({active = 'owner@example.com', effective = 'owner@example.com', props = {}, scriptUrl = 'https://script.google.com/macros/s/AKfyTEST/exec'} = {}) {
  const data = {...props}, cache = {}, logs = []
  const user = {active, effective}
  const text = s => ({kind: 'text', body: s, setMimeType() { return this }})
  const ctx = vm.createContext({
    console: {log: m => logs.push(m), warn: m => logs.push(m)},
    Session: {getActiveUser: () => ({getEmail: () => user.active}), getEffectiveUser: () => ({getEmail: () => user.effective})},
    PropertiesService: {getScriptProperties: () => ({getProperty: k => data[k] ?? null, setProperty: (k, v) => { data[k] = v },
      getProperties: () => data, deleteProperty: k => { delete data[k] }})},
    CacheService: {getScriptCache: () => ({get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v }})},
    LockService: {getScriptLock: () => ({tryLock: () => true, waitLock() {}, releaseLock() {}})},
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      newBlob: s => ({getBytes: () => [...Buffer.from(s)], getDataAsString: () => Buffer.from(s).toString()}),
      base64EncodeWebSafe: b => Buffer.from(b).toString('base64url') + '=',
      base64DecodeWebSafe: s => Buffer.from(s, 'base64url'),
      computeHmacSha256Signature: (t, k) => [...crypto.createHmac('sha256', k).update(t).digest()]
    },
    ContentService: {MimeType: {JSON: 'json'}, createTextOutput: text},
    HtmlService: {
      createHtmlOutput: html => ({kind: 'html', body: html, setTitle() { return this }}),
      createHtmlOutputFromFile: () => { throw Error('the script has no HTML files: the workspace runs on the site') }
    },
    ScriptApp: {getService: () => ({getUrl: () => scriptUrl})}
  })
  vm.runInContext(source, ctx)
  return {ctx, data, user, logs}
}
const parse = out => JSON.parse(out.body)
const post = (w, body) => parse(w.ctx.doPost({postData: {contents: JSON.stringify(body)}}))
const signIn = (w, ret = 'https://horology.horology-1e6.workers.dev/app/') => w.ctx.doGet({parameter: {mode: 'signin', return: ret}})
const sessionFrom = page => decodeURIComponent(/#horology_session=([^"&]+)/.exec(page.body)[1])

// Only the verified owner ever gets HTML: any HTML page from the script could call its functions.
for (const who of [{active: ''}, {active: 'someone@example.com'}]) {
  const w = workspace(who)
  for (const parameter of [{}, {mode: 'signin', return: 'https://horology.horology-1e6.workers.dev/app/'}]) {
    const page = w.ctx.doGet({parameter})
    assert.equal(page.kind, 'text')
    assert.doesNotMatch(page.body, /owner@example\.com/)
    if (who.active) assert.match(page.body, /signed in as someone@example\.com/)
  }
}
// Without the userinfo.email permission the script can't read its own account: refuse, and say so in the editor check.
{
  const w = workspace({effective: ''})
  assert.equal(w.ctx.doGet({parameter: {}}).kind, 'text')
  assert.equal(w.ctx.checkBridgeAccount(), false)
  assert.match(w.logs.at(-1), /cannot read its own account/)
  assert.equal(workspace().ctx.checkBridgeAccount(), true)
}
// A pinned owner stops a deployment switched to "User accessing the web app".
assert.equal(workspace({active: 'b@example.com', effective: 'b@example.com', props: {OWNER_EMAIL: 'owner@example.com'}})
  .ctx.doGet({parameter: {}}).kind, 'text')
// The owner opening the script's address is sent to the site's /app/ with this script's address in the hash.
{
  const page = workspace().ctx.doGet({parameter: {}})
  assert.equal(page.kind, 'html')
  assert.match(page.body, /Horology opens on its site/)
  assert.ok(page.body.includes('href="https://horology.horology-1e6.workers.dev/app/#horology_script=' +
    encodeURIComponent('https://script.google.com/macros/s/AKfyTEST/exec') + '"'))
  // A test (/dev) address is not handed to the site; the owner pastes the deployed one.
  assert.ok(workspace({scriptUrl: 'https://script.google.com/macros/s/AKfyTEST/dev'}).ctx.doGet({parameter: {}})
    .body.includes('href="https://horology.horology-1e6.workers.dev/app/"'))
}

// Sign-in: only to an allowed site, and it pins the owner.
{
  const w = workspace()
  for (const ret of ['https://horology-98s.pages.dev/app/', 'https://horology.pages.dev/app/', 'https://abc123-horology.horology-1e6.workers.dev/app/', 'https://evil.horology-1e6.workers.dev/app/', 'http://horology.horology-1e6.workers.dev/app/', 'https://evil.example/app/', 'https://horology.horology-1e6.workers.dev.evil.example/', 'javascript:alert(1)', '']) {
    assert.doesNotMatch(signIn(w, ret).body, /horology_session/)
  }
  assert.equal(w.data.OWNER_EMAIL, undefined)
  const page = signIn(w)
  assert.equal(page.kind, 'html')
  assert.match(page.body, /https:\/\/horology\.horology-1e6\.workers\.dev\/app\/#horology_session=/)
  assert.equal(w.data.OWNER_EMAIL, 'owner@example.com')
  w.data.ALLOWED_ORIGIN = 'http://localhost:5173, '
  assert.match(signIn(w, 'http://localhost:5173/app/').body, /localhost:5173\/app\/#horology_session=/)
}

// Calls: a valid session, an allowed function, the owner's answer.
{
  const w = workspace()
  const session = sessionFrom(signIn(w))
  w.user.active = ''  // fetch from the site carries no Google user
  const release = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'release.json'), 'utf8')).release
  assert.deepEqual(post(w, {action: 'app.ping'}), {ok: true, bridge: 1, release})
  assert.equal(post(w, {action: 'app.call', fn: 'getSetupProgress', args: []}).error, 'not-signed-in')
  assert.equal(post(w, {action: 'app.call', session: session + 'x', fn: 'getSetupProgress'}).error, 'not-signed-in')
  const sig = session.split('.')[1]
  const forged = Buffer.from(JSON.stringify({v: 1, iat: 0, exp: Date.now() * 2})).toString('base64url') + '.' + sig
  assert.equal(post(w, {action: 'app.call', session: forged, fn: 'getSetupProgress'}).error, 'not-signed-in')
  for (const fn of ['doPost', 'localDoPost_', 'bridgeMakeSession_', 'constructor', 'toString', '__proto__', 'eval', '']) {
    assert.equal(post(w, {action: 'app.call', session, fn}).error, 'unknown-function', fn)
  }
  vm.runInContext("getSetupProgress = () => ({done: 2, total: 5})", w.ctx)
  assert.deepEqual(post(w, {action: 'app.call', session, fn: 'getSetupProgress', args: []}), {ok: true, value: {done: 2, total: 5}})
  vm.runInContext("getPipelineItem = id => { throw Error('No item ' + id) }", w.ctx)
  assert.deepEqual(post(w, {action: 'app.call', session, fn: 'getPipelineItem', args: ['9']}),
    {ok: false, error: 'script-error', message: 'No item 9'})
  // Expired, and signed out everywhere when the secret is deleted.
  const old = workspace()
  const stale = sessionFrom(signIn(old))
  vm.runInContext('BRIDGE.sessionHours = -1', old.ctx)
  assert.equal(post(old, {action: 'app.call', session: sessionFrom(signIn(old)), fn: 'getSetupProgress'}).error, 'not-signed-in')
  delete old.data.BRIDGE_SESSION_SECRET
  assert.equal(post(old, {action: 'app.call', session: stale, fn: 'getSetupProgress'}).error, 'not-signed-in')
}

// Rate limit.
{
  const w = workspace()
  const session = sessionFrom(signIn(w))
  vm.runInContext('BRIDGE.callsPerHour = 2; getSetupProgress = () => 1', w.ctx)
  assert.equal(post(w, {action: 'app.call', session, fn: 'getSetupProgress'}).ok, true)
  assert.equal(post(w, {action: 'app.call', session, fn: 'getSetupProgress'}).ok, true)
  assert.equal(post(w, {action: 'app.call', session, fn: 'getSetupProgress'}).error, 'rate-limited')
}

// Anything that isn't a site call still goes to the computer runner, which checks its own token.
{
  const w = workspace()
  let seen = null
  vm.runInContext('localDoPost_ = e => (seen(e), ContentService.createTextOutput(JSON.stringify({ok: false, runner: true})))',
    Object.assign(w.ctx, {seen: e => { seen = e }}))
  assert.deepEqual(post(w, {action: 'next', token: 't'}), {ok: false, runner: true})
  assert.ok(seen)
  assert.deepEqual(parse(w.ctx.doPost({postData: {contents: 'not json'}})), {ok: false, runner: true})
}

// The allowlist is exactly the workspace's server API: every function the app's sample data stands in for.
;(async () => {
  const {fixture} = await import(path.join(__dirname, '../../../frontend/src/features/fixture.js'))
  const w = workspace()
  const allowed = Object.keys(vm.runInContext('BRIDGE_FUNCTIONS()', w.ctx)).sort()
  assert.deepEqual(allowed, Object.keys(fixture).sort())
  for (const name of allowed) assert.equal(typeof vm.runInContext(name, w.ctx), 'function', name)
  console.log('Bridge owner-only pages, sign-in, sessions, allowlist, rate limit and runner routing passed')
})().catch(err => { console.error(err); process.exit(1) })
