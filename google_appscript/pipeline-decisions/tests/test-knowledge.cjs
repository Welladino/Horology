// The Knowledge page end to end: rows from the script (Rows.js), graph from the site (frontend/src/features/knowledge.js).
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const dir = path.join(__dirname, '../src');
const source = fs.readdirSync(dir).filter(name => name.endsWith('.js')).sort()
  .map(name => fs.readFileSync(path.join(dir, name), 'utf8')).join('\n');

const PIPELINE_URL = 'https://drive.google.com/file/d/abcdefghijklmnop123456/view';
const EVIDENCE_URL = 'https://docs.google.com/document/d/zyxwvutsrqponmlk987654/edit';
const OLD_URL = 'https://docs.google.com/spreadsheets/d/oldoldoldoldoldold12345/edit';

function makeContext({documentIndexAccessible = true, master, index, decisions} = {}) {
  const cells = values => ({getDataRange:() => ({getDisplayValues:() => values.map(row => row.slice())})});
  const workbook = (id, sheets) => ({id, sheets, getId:() => id,
    getSheetByName:name => sheets[name] || null});
  const pipeline = workbook('pipeline-book', {
      Registers:cells([
        ['Register', 'Location'],
        ['Decision Register', 'https://docs.google.com/spreadsheets/d/decision-book/edit'],
        ['Document Index', 'https://docs.google.com/spreadsheets/d/document-book/edit']
      ]),
      Master:cells(master || [
        ['ID', 'Title', 'Status', 'Type', 'Current decision ID', 'URL'],
        ['42', 'Launch research', 'Awaiting decision', 'Research', '9', PIPELINE_URL],
        ['oops/1', 'Malformed item', 'Inbox', 'Idea', '', '']
      ])
  });
  const decision = workbook('decision-book', {Master:cells(decisions || [
      ['Decision ID', 'Pipeline ID', 'Status', 'Pipeline title', 'Research Links'],
      ['9', '42', 'accepted', 'Launch research', EVIDENCE_URL],
      ['10', '999', 'proposed', 'Missing item decision', ''],
      ['bad/id', '42', 'proposed', 'Bad ID decision', '']
    ])});
  const docs = workbook('document-book', {'Document Index':cells(index || [
      ['Document ID', 'Title', 'Drive URL', 'Pipeline ID', 'Document Status', 'Document Type', 'Graph Inclusion',
        'Graph Sync Status', 'Supersedes document ID'],
      ['31', 'Stage 1 research', PIPELINE_URL, '42', 'Approved', 'Research', 'FALSE', 'not synced', ''],
      ['32', 'Decision evidence', EVIDENCE_URL, '42', 'Draft', 'Decision brief', 'FALSE', 'error', '31'],
      ['33', 'Explicitly unavailable', 'https://example.com/private', '999', 'Draft', 'Research', 'TRUE', 'not shared', ''],
      ['invalid/id', 'Bad identifier', OLD_URL, '42', 'Draft', 'Research', 'TRUE', 'synced', ''],
      ['34', 'Bad pipeline join', OLD_URL, 'bad', 'Draft', 'Research', 'TRUE', 'synced', '999']
    ])});
  const books = {'pipeline-book':pipeline, 'decision-book':decision};
  const entries = {};
  const cache = {get:key => entries[key] || null, getAll:keys => Object.fromEntries(keys.filter(key => key in entries).map(key => [key, entries[key]])),
    put:(key,value) => {entries[key] = value;}, putAll:values => Object.assign(entries,values),
    remove:key => {delete entries[key];}, removeAll:keys => keys.forEach(key => delete entries[key])};
  const ctx = vm.createContext({console:{log(){}}, Date, JSON, Object, Array, String, Error, Set,
    DECISIONS_CONFIG:{WEB_PIPELINE_SHEET_ID:'pipeline-book'},
    CacheService:{getUserCache:() => cache},
    SpreadsheetApp:{openById:id => {
      if (id === 'document-book' && !documentIndexAccessible) throw Error('permission denied');
      if (!books[id] && id === 'document-book') return docs;
      return books[id];
    }}});
  vm.runInContext(source, ctx);
  vm.runInContext("DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID = 'pipeline-book';", ctx);
  return ctx;
}

(async () => {
  const {buildKnowledge, loadKnowledge} = await import(path.join(__dirname, '../../../frontend/src/features/knowledge.js'));
  const tables = ['pipeline', 'goals', 'proposals', 'decisions', 'documents'];
  const build = ctx => buildKnowledge(JSON.parse(JSON.stringify(ctx.getRows({tables}).tables)));

  const live = makeContext();
  const graph = build(live);
  const index = fresh => live.getRows({tables:['documents'], fresh}).tables.documents;
  assert.equal(index().cachedAt > 0, true, 'return visit should use the cached rows');
  assert.equal(index(true).cachedAt, 0, 'Refresh should read the Sheets again');
  assert.deepEqual(graph.nodes.map(node => node.id), [
    'item:42', 'decision:9', 'decision:10', 'document:31', 'document:32', 'document:34'
  ]);
  assert.equal(graph.nodes.find(node => node.id === 'document:31').status, 'Approved');
  assert.equal(graph.nodes.find(node => node.id === 'item:42').workType, 'Research');
  assert.equal(graph.nodes.find(node => node.id === 'document:31').documentType, 'Research');
  assert.equal(graph.nodes.find(node => node.id === 'document:31').url, PIPELINE_URL);
  assert.deepEqual(graph.edges.map(edge => [edge.source, edge.target, edge.label]), [
    ['item:42', 'decision:9', 'current decision'],
    ['decision:9', 'document:32', 'evidence'],
    ['document:31', 'item:42', 'document for'],
    ['document:32', 'item:42', 'document for'],
    ['document:32', 'document:31', 'supersedes']
  ]);
  assert.ok(graph.warnings.some(warning => /malformed Document ID/.test(warning)));
  assert.ok(graph.warnings.some(warning => /malformed Pipeline IDs/.test(warning)));
  assert.ok(graph.warnings.some(warning => /missing or ambiguous Pipeline item/.test(warning)));
  assert.ok(graph.warnings.some(warning => /invalid Drive URL/.test(warning)));
  assert.ok(graph.warnings.some(warning => /missing or unavailable superseded document/.test(warning)));

  const inaccessible = build(makeContext({documentIndexAccessible:false}));
  assert.deepEqual(inaccessible.nodes.map(node => node.id), ['item:42', 'decision:9', 'decision:10']);
  assert.ok(inaccessible.warnings.some(warning => /Document Index is unavailable/.test(warning)));
  console.log('PASS workspace knowledge graph uses explicit sheet IDs and safely skips malformed, dangling, and inaccessible records');

  // Versions, Based on, Depends on and records built on a replaced document.
  const URL = n => 'https://docs.google.com/document/d/document' + n + 'abcdefghij/edit';
  const linked = build(makeContext({
    master:[['ID', 'Title', 'Status', 'Type', 'Current decision ID', 'Depends on'],
      ['42', 'Choose a payments provider', 'Researching', 'Research', '7', ''],
      ['43', 'Set up billing', 'Approved', 'Feature', '', '42, #99, 43'],
      ['44', 'Launch pricing page', 'Inbox', 'Feature', '', '43']],
    decisions:[['Decision ID', 'Pipeline ID', 'Status', 'Pipeline title', 'Research Links'],
      ['7', '42', 'proposed', 'Payments provider', URL(23)],
      ['8', '42', 'accepted', 'Payments provider again', URL(23) + ' ' + URL(31)]],
    index:[['Document ID', 'Title', 'Drive URL', 'Pipeline ID', 'Document Type', 'Supersedes document ID', 'Based on', 'Change note'],
      ['23', 'Payments assessment', URL(23), '42', 'Assessment', '', '', ''],
      ['31', 'Payments assessment v2', URL(31), '42', 'Assessment', '23', '23, 29', 'Recommends Stripe instead of Paddle.'],
      ['35', 'Payments assessment v3', URL(35), '42', 'Assessment', '31', '', ''],
      ['27', 'Pricing plan', URL(27), '44', 'Plan', '', 'D-x, 23; 29', ''],
      ['29', 'Stripe pricing research', URL(29), '42', 'Research', '', '', '']]
  }));
  const node = id => linked.nodes.find(n => n.id === id);
  const edgesOf = label => linked.edges.filter(edge => edge.label === label).map(edge => [edge.source, edge.target]);
  assert.deepEqual(edgesOf('depends on'), [['item:43', 'item:42'], ['item:44', 'item:43']]);
  assert.deepEqual(edgesOf('based on'), [['document:31', 'document:23'], ['document:31', 'document:29'], ['document:27', 'document:23'], ['document:27', 'document:29']]);
  assert.deepEqual(node('item:43').dependsOn, ['42', '99']);
  assert.deepEqual(node('item:43').waitingOn, ['42', '99']);
  assert.deepEqual(node('item:44').waitingOn, ['43']);
  assert.equal(node('item:42').waitingOn, undefined);
  assert.equal(node('document:23').replacedBy, 'document:35', 'a chain of versions points to the newest');
  assert.equal(node('document:31').replacedBy, 'document:35');
  assert.equal(node('document:31').supersedes, 'document:23');
  assert.equal(node('document:31').changeNote, 'Recommends Stripe instead of Paddle.');
  assert.equal(node('document:35').replacedBy, undefined);
  assert.deepEqual(node('document:27').olderSources, [{source:'document:23', newer:'document:35'}]);
  assert.equal(node('document:31').olderSources, undefined, 'a new version built on the one it replaces is not flagged');
  assert.deepEqual(node('decision:7').olderSources, [{source:'document:23', newer:'document:35'}]);
  assert.deepEqual(node('decision:8').olderSources, [{source:'document:23', newer:'document:35'}, {source:'document:31', newer:'document:35'}],
    'each replaced piece of evidence is flagged until the newest version is listed');
  console.log('PASS knowledge shows versions, Based on and Depends on links, and records built on a replaced document');

  // A script from before getRows still works the page out itself, and is asked only once. Other errors are shown.
  const calls = [], old = async name => { calls.push(name); if (name === 'getRows') throw Object.assign(Error('older'), {code:'unknown-function'}); return {nodes:[], edges:[], warnings:[]}; };
  assert.deepEqual(await loadKnowledge(old), {nodes:[], edges:[], warnings:[]});
  await loadKnowledge(old, true);
  assert.deepEqual(calls, ['getRows', 'getWorkspaceKnowledge', 'getWorkspaceKnowledge']);
  await assert.rejects(loadKnowledge(async () => { throw Error('busy'); }), /busy/);

  // The site can only read the tabs and columns listed in Rows.js, and learns why a tab can't be read.
  for (const request of [undefined, {}, {tables:[]}, {tables:['Registers']}, {tables:['constructor']}, {tables:'pipeline'}])
    assert.throws(() => live.getRows(request), /Choose tables/);
  const read = name => JSON.parse(JSON.stringify(live.getRows({tables:[name]}).tables[name]));
  assert.deepEqual(read('pipeline').rows[0], {ID:'42', Title:'Launch research', Status:'Awaiting decision', Type:'Research', 'Current decision ID':'9', URL:PIPELINE_URL});
  assert.equal(read('decisions').columns.includes('Reason'), false);
  assert.deepEqual([read('watchers').problem, read('pages').problem, read('locations').problem], ['no-register', 'no-tab', 'no-tab']);
  console.log('PASS the row reader sends only listed tabs and columns, and older scripts keep working');
})().catch(error => { console.error(error); process.exit(1); });
