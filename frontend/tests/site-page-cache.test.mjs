// Coming back to a list or a record shows the last copy at once, and a save never lets an older read replace it.
import test, {after, before} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {effectScope} from 'vue'

let server, fixture, useWorkspace, cache, scope, w
before(async () => {
  globalThis.document ??= {hidden: true, querySelector: () => null}
  server = await createServer({server: {middlewareMode: true, hmr: false, ws: false}, appType: 'custom', logLevel: 'error', optimizeDeps: {noDiscovery: true, include: []}})
  ;({fixture} = await server.ssrLoadModule('/src/features/fixture.js'))
  ;({useWorkspace} = await server.ssrLoadModule('/src/composables/useWorkspace.js'))
  cache = await server.ssrLoadModule('/src/features/viewCache.js')
  const warn = console.warn; console.warn = () => {}
  scope = effectScope(); w = scope.run(() => useWorkspace())
  console.warn = warn
})
after(async () => { scope?.stop(); await server?.close() })

// Holds one script call until it is released.
function hold(name) {
  const real = fixture[name]; let release
  const gate = new Promise(resolve => { release = resolve })
  fixture[name] = async (...args) => { const answer = await real(...args); await gate; return answer }
  return () => { fixture[name] = real; release() }
}

test('the list stays on screen when coming back from an item, also after a save', async () => {
  await w.load('Pipeline')
  const count = w.rows.value.length, id = w.rows.value[0].ID
  assert.ok(count)
  await w.load('Pipeline', id)
  w.wrote()
  const back = w.load('Pipeline')
  assert.deepEqual([w.busy.value, w.refreshing.value, w.rows.value.length], [false, true, count])
  await back
  assert.equal(w.refreshing.value, false)
})

test('an item opened before shows its last copy, and is read again after a save', async () => {
  const id = w.rows.value[0].ID
  const again = w.load('Pipeline', id)
  assert.equal(w.busy.value, true, 'the save above dropped the copy')
  await again
  const shown = w.detail.value, third = w.load('Pipeline', id)
  assert.deepEqual([w.busy.value, w.detail.value.ID], [false, id])
  await third
  assert.equal(w.detail.value, shown, 'an unchanged copy is not replaced')
})

test('rows read before a save are read again, not shown', async () => {
  await w.load('Pipeline')
  const release = hold('getRows'), slow = w.load('Pipeline')
  await new Promise(resolve => setTimeout(resolve, 20))
  const kept = cache.getCachedView('list:Pipeline')
  w.wrote(); release()
  await slow
  assert.notEqual(cache.getCachedView('list:Pipeline'), kept)
  assert.equal(w.refreshing.value, false)
})

test('a failed refresh keeps the last list and reports the problem', async () => {
  const real = fixture.getRows, count = w.rows.value.length
  fixture.getRows = () => { throw Error('Sheets did not answer.') }
  await w.load('Pipeline')
  fixture.getRows = real
  assert.equal(w.rows.value.length, count)
  assert.match(w.error.value, /did not answer/)
})

test('a new workspace starts without the old rows', () => {
  w.forgetAll()
  assert.equal(cache.getCachedView('list:Pipeline'), undefined)
})
