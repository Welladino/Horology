// features/bridge.js: which addresses are accepted, how a sign-in or phone link is taken from the
// address bar, and what a call does with each answer from the script.
import {test, beforeEach} from 'node:test'
import assert from 'node:assert/strict'

const store = new Map()
globalThis.localStorage = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)}
globalThis.location = {origin: 'https://horology.horology-1e6.workers.dev', pathname: '/app/', search: '', hash: ''}
globalThis.history = {replaceState: (_, __, url) => { location.hash = ''; history.last = url }}
const events = []
globalThis.dispatchEvent = e => events.push(e.type)
let answer = null, sent = null
globalThis.fetch = async (url, init) => { sent = {url, init}; return answer }
const json = (body, status = 200) => ({ok: status < 400, status, json: async () => body})

const bridge = await import('../src/features/bridge.js')
const URL_OK = 'https://script.google.com/macros/s/AKfy-cb_123/exec'
beforeEach(() => { store.clear(); events.length = 0; location.hash = '' })

test('only Apps Script web app addresses are accepted', () => {
  for (const ok of [URL_OK, 'https://script.google.com/a/macros/example.com/s/AKfy/exec', ' ' + URL_OK + ' ']) assert.ok(bridge.validScriptUrl(ok), ok)
  for (const bad of ['http://script.google.com/macros/s/A/exec', 'https://script.google.com.evil.example/macros/s/A/exec',
    'https://evil.example/?https://script.google.com/macros/s/A/exec', URL_OK + '?x=1', URL_OK.replace('/exec', '/dev'), '', 'javascript:alert(1)']) {
    assert.ok(!bridge.validScriptUrl(bad), bad)
  }
})

test('a sign-in or phone link is saved and cleared from the address bar', () => {
  location.hash = '#horology_script=' + encodeURIComponent(URL_OK)
  assert.deepEqual(bridge.takeHash(), {url: URL_OK})
  assert.equal(location.hash, '')
  location.hash = '#horology_session=abc.def'
  assert.deepEqual(bridge.takeHash(), {url: URL_OK, session: 'abc.def'})
  assert.equal(bridge.phoneLink(), 'https://horology.horology-1e6.workers.dev/app/#horology_script=' + encodeURIComponent(URL_OK))
  location.hash = '#horology_script=' + encodeURIComponent('https://evil.example/exec')
  assert.equal(bridge.takeHash().url, URL_OK)
  assert.equal(bridge.signInUrl(URL_OK), URL_OK + '?mode=signin&return=' + encodeURIComponent('https://horology.horology-1e6.workers.dev/app/'))
})

test('calls send a plain-text body with the session and handle each answer', async () => {
  await assert.rejects(bridge.bridgeCall('getSetupProgress', []), bridge.SignedOut)
  store.set('horology.bridge', JSON.stringify({url: URL_OK, session: 's.t'}))
  answer = json({ok: true, value: {done: 2}})
  assert.deepEqual(await bridge.bridgeCall('getSetupProgress', [1]), {done: 2})
  assert.equal(sent.url, URL_OK)
  assert.equal(sent.init.method, 'POST')
  assert.equal(sent.init.headers, undefined)
  assert.deepEqual(JSON.parse(sent.init.body), {action: 'app.call', session: 's.t', fn: 'getSetupProgress', args: [1]})
  answer = json({ok: false, error: 'script-error', message: 'No item 9'})
  await assert.rejects(bridge.bridgeCall('getPipelineItem', ['9']), /No item 9/)
  answer = json({ok: false, error: 'unknown-function'})
  await assert.rejects(bridge.bridgeCall('newThing', []), /older than this site/)
  answer = json({ok: false, error: 'not-signed-in'})
  await assert.rejects(bridge.bridgeCall('getSetupProgress', []), bridge.SignedOut)
  assert.deepEqual(events, ['horology:signed-out'])
  assert.equal(bridge.saved().session, undefined)
  assert.equal(bridge.saved().url, URL_OK)
})

test('ping refuses addresses that are not Horology workspaces', async () => {
  answer = json({ok: true, bridge: 1, release: 1})
  assert.deepEqual(await bridge.ping(URL_OK), {bridge: 1, release: 1})
  answer = json({ok: true, bridge: 1}) // a script from before release 1
  assert.deepEqual(await bridge.ping(URL_OK), {bridge: 1, release: 0})
  answer = {ok: true, status: 200, json: async () => { throw SyntaxError('html') }}
  await assert.rejects(bridge.ping(URL_OK), /unexpected/)
  globalThis.fetch = async () => { throw TypeError('Failed to fetch') }
  await assert.rejects(bridge.ping(URL_OK), /access is Anyone/)
})
