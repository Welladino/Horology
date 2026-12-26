// Knowledge page graph controls: the sync table, include/skip by Document ID, graph tasks for the
// paired computer, and the entity map tabs the app writes from the worker's snapshot.
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')

function fakeSheet(name, rows) {
  const sheet = {name, rows, frozen: 0,
    getDataRange: () => ({getValues: () => sheet.rows.map(r => r.slice()), getDisplayValues: () => sheet.rows.map(r => r.map(String))}),
    getRange: (r, c, nr = 1, nc = 1) => ({
      setValue: v => { sheet.rows[r - 1][c - 1] = v },
      setValues: values => { for (let i = 0; i < nr; i++) { sheet.rows[r - 1 + i] = sheet.rows[r - 1 + i] || []; for (let j = 0; j < nc; j++) sheet.rows[r - 1 + i][c - 1 + j] = values[i][j] } }}),
    clearContents: () => { sheet.rows = [] }, setFrozenRows: n => { sheet.frozen = n }, getSheetId: () => 7}
  return sheet
}
const H = ['Document ID', 'Title', 'Drive URL', 'Document Type', 'Graph Inclusion', 'Graph Sync Status', 'Graph Document ID', 'Last Synced Revision', 'Domain']
const index = fakeSheet('Document Index', [H,
  ['31', 'Pricing research', 'https://docs.google.com/document/d/aaaaaaaaaaaa1/edit', 'Research', true, 'synced', '5', '12', 'Pricing'],
  ['32', 'Launch plan', 'https://docs.google.com/document/d/aaaaaaaaaaaa2/edit', 'Plan', false, 'not_applicable', '', '', 'Launch'],
  ['33', 'Dup', 'https://docs.google.com/document/d/aaaaaaaaaaaa3/edit', 'Plan', false, '', '', ''],
  ['33', 'Dup again', 'https://docs.google.com/document/d/aaaaaaaaaaaa4/edit', 'Plan', false, '', '', '']])
const entities = fakeSheet('Entities', [['Entity ID', 'Name', 'Bucket', 'Aliases', 'Documents', 'Status'],
  [1, 'ConvertKit', 'company', 'Kit', 4, 'active'], [2, 'Beehiiv', 'company', '', 3, 'active'], [3, 'Old name', 'company', '', 9, 'merged']])
const types = fakeSheet('Entity types', [['Type ID', 'Kind', 'Name', 'Description', 'Rename to'],
  [1, 'entity', 'company', '', ''], [2, 'entity', 'platform or tool', '', ''], [3, 'relation', 'competes with', '', ''], [4, 'relation', 'uses', '', ''], [5, 'relation', 'uses', '', '']])
const tabs = {'Document Index': index, Entities: entities, 'Entity types': types}
const book = {getSheetByName: n => tabs[n] || null, insertSheet: n => (tabs[n] = fakeSheet(n, [])), getUrl: () => 'https://docs.google.com/spreadsheets/d/doc-book/edit'}

const data = {}
const props = {getProperty: k => data[k] ?? null, setProperty: (k, v) => data[k] = v, getProperties: () => data}
let n = 0, locked = false
const ctx = vm.createContext({JSON, Object, Array, String, Number, Error, Date, Math,
  PropertiesService: {getScriptProperties: () => props},
  LockService: {getScriptLock: () => ({waitLock() { assert(!locked); locked = true }, tryLock() { return true }, releaseLock() { locked = false }})},
  SpreadsheetApp: {flush() {}}, Utilities: {getUuid: () => 'u' + (++n)},
  ContentService: {MimeType: {JSON: 'json'}, createTextOutput: s => ({setMimeType: () => JSON.parse(s)})}})
const src = f => fs.readFileSync(__dirname + '/../src/' + f, 'utf8')
vm.runInContext(fs.readdirSync(__dirname + '/../src').filter(n => n.endsWith('.js')).sort().map(src).join('\n'), ctx)
vm.runInContext("knowledgeRegisterIds = () => ({DOCUMENTS_ID: 'doc-book'}); openBook = () => BOOK; cachedList = (key, fresh, build) => build();", ctx)
ctx.BOOK = book
const plain = v => JSON.parse(JSON.stringify(v))

(async () => {
// The table reads every row with its inclusion and sync status.
let sync = plain(ctx.getGraphSync())
assert.deepEqual(sync.rows.map(r => [r.id, r.included, r.status]), [['31', true, 'synced'], ['32', false, 'not_applicable'], ['33', false, ''], ['33', false, '']])
assert.equal(sync.sheetUrl, 'https://docs.google.com/spreadsheets/d/doc-book/edit#gid=7')

// Include and skip by Document ID; a duplicated or missing ID is reported and left alone.
sync = plain(ctx.setGraphInclusion({ids: ['32', '33', '99'], include: true}))
assert.equal(sync.changed, 1)
assert.equal(index.rows[2][4], true)
assert.equal(index.rows[3][4], false)
assert.equal(sync.problems.length, 2)
assert.match(sync.problems[0], /more than once/)
assert.match(sync.problems[1], /no longer/)
sync = plain(ctx.setGraphInclusion({ids: ['31'], include: false}))
assert.equal(index.rows[1][4], false)
assert.throws(() => ctx.setGraphInclusion({ids: []}), /at least one/)

// A graph task needs a connected computer whose worker reached the graph.
assert.throws(() => ctx.requestGraphTask('sync'), /No computer/)
data['local.device.a'] = JSON.stringify({id: 'a', name: 'My Mac', tokenHash: '', seen: Date.now(), graph: {connected: false}})
assert.throws(() => ctx.requestGraphTask('sync'), /not signed in/)
data['local.device.a'] = JSON.stringify({id: 'a', name: 'My Mac', tokenHash: 'h', seen: Date.now(), graph: {connected: true}})
assert.throws(() => ctx.requestGraphTask('drop'), /Unknown/)
let task = plain(ctx.requestGraphTask('map'))
assert.equal(task.current.state, 'queued')
assert.equal(plain(ctx.requestGraphTask('sync')).current.kind, 'map', 'one task at a time')

// The worker takes it once and reports the snapshot, which becomes the two map tabs.
const taken = plain(ctx.graphTakeTask_(props))
assert.deepEqual(taken, {kind: 'map', ticket: task.current.ticket})
assert.equal(ctx.graphTakeTask_(props), null)
assert.throws(() => ctx.graphReport_(props, {ticket: 'wrong', state: 'done'}), /Unknown/)
ctx.graphReport_(props, {action: 'graph-map', ticket: taken.ticket, state: 'done', message: 'Map refreshed',
  links: [{fromId: 1, from: 'ConvertKit', fromBucket: 'company', relation: 'competes with', toId: 2, to: 'Beehiiv', toBucket: 'company', passages: 3},
    {fromId: 'x', toId: 2}, {fromId: 1, from: 'ConvertKit', relation: 'uses', toId: 4, to: 'Stripe', toBucket: 'platform or tool', passages: 1}],
  sources: [{entityId: 1, entity: 'ConvertKit', title: 'Pricing research', type: 'Research', url: 'https://docs.google.com/document/d/aaaaaaaaaaaa1/edit'},
    {entityId: 2, entity: 'Beehiiv', title: 'Bad link', url: 'javascript:alert(1)'}]})
assert.equal(tabs['Entity links'].rows.length, 3)
assert.equal(tabs['Entity links'].frozen, 1)
assert.equal(tabs['Entity sources'].rows[2][4], '', 'unsafe links are dropped')
assert.equal(plain(ctx.getGraphTask()).current.state, 'done')
assert.equal(plain(ctx.getGraphTask()).map.links, 2)

// The map joins the Entities tab (counts, merged entities left out) with the links and sources.
const {loadEntityMap} = await import('../../../frontend/src/features/entityMap.js')
const map = await loadEntityMap(async (name, ...args) => plain(ctx[name](...args)))
assert.equal(map.task.map.links, 2)
assert.deepEqual(map.nodes.map(x => [x.id, x.name, x.documents]).sort((a, b) => a[0] - b[0]), [[1, 'ConvertKit', 4], [2, 'Beehiiv', 3], [4, 'Stripe', 0]])
assert.deepEqual(map.links.map(l => [l.source, l.relation, l.target]), [[1, 'competes with', 2], [1, 'uses', 4]])
assert.equal(map.nodes.find(x => x.id === 1).sources[0].title, 'Pricing research')
assert.equal(map.total, 2)
assert.deepEqual(map.types, {entity: ['company', 'platform or tool'], relation: ['competes with', 'uses']})
assert.deepEqual(map.nodes.find(x => x.id === 1).domains, ['Pricing'], 'domain comes from the Document Index row of a source')
assert.deepEqual(map.nodes.find(x => x.id === 2).domains, [])

// A task a worker took and never reported shows as failed after a while.
data['local.graph'] = JSON.stringify({kind: 'sync', ticket: 't', state: 'running', updated: Date.now() - 16 * 60000})
assert.equal(plain(ctx.getGraphTask()).current.state, 'failed')

// Through doPost: `next` hands the task out even with local runs off, and graph-report closes it.
data['local.graph'] = JSON.stringify({kind: 'sync', ticket: 's1', state: 'queued', updated: Date.now()})
vm.runInContext("localAuth_ = () => JSON.parse(PropertiesService.getScriptProperties().getProperty('local.device.a'))", ctx)
const post = body => ctx.localDoPost_({postData: {contents: JSON.stringify(body)}})
const next = post({action: 'next', token: 't'})
assert.equal(next.ok, true)
assert.deepEqual(next.result.graphTask, {kind: 'sync', ticket: 's1'})
assert.equal(post({action: 'graph-report', token: 't', ticket: 's1', state: 'done', message: 'Sync started'}).result.state, 'done')
console.log('Graph sync table, inclusion, graph tasks and entity map passed')
})().catch(error => { console.error(error); process.exit(1) })
