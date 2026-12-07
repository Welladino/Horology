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

function makeContext({documentIndexAccessible = true} = {}) {
  const cells = values => ({getDataRange:() => ({getDisplayValues:() => values.map(row => row.slice())})});
  const workbook = (id, sheets) => ({id, sheets, getId:() => id,
    getSheetByName:name => sheets[name] || null});
  const pipeline = workbook('pipeline-book', {
      Registers:cells([
        ['Register', 'Location'],
        ['Decision Register', 'https://docs.google.com/spreadsheets/d/decision-book/edit'],
        ['Document Index', 'https://docs.google.com/spreadsheets/d/document-book/edit']
      ]),
      Master:cells([
        ['ID', 'Title', 'Status', 'Type', 'Current decision ID', 'URL'],
        ['42', 'Launch research', 'Awaiting decision', 'Research', '9', PIPELINE_URL],
        ['oops/1', 'Malformed item', 'Inbox', 'Idea', '', '']
      ])
  });
  const decision = workbook('decision-book', {Master:cells([
      ['Decision ID', 'Pipeline ID', 'Status', 'Pipeline title', 'Research Links'],
      ['9', '42', 'accepted', 'Launch research', EVIDENCE_URL],
      ['10', '999', 'proposed', 'Missing item decision', ''],
      ['bad/id', '42', 'proposed', 'Bad ID decision', '']
    ])});
  const docs = workbook('document-book', {'Document Index':cells([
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

const live = makeContext();
const graph = JSON.parse(JSON.stringify(live.getWorkspaceKnowledge()));
assert.equal(live.getWorkspaceKnowledge().cachedAt > 0,true,'return visit should use the cached graph');
assert.equal(live.getWorkspaceKnowledge({fresh:true}).cachedAt,0,'Refresh should read the graph again');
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

const inaccessible = JSON.parse(JSON.stringify(makeContext({documentIndexAccessible:false}).getWorkspaceKnowledge()));
assert.deepEqual(inaccessible.nodes.map(node => node.id), ['item:42', 'decision:9', 'decision:10']);
assert.ok(inaccessible.warnings.some(warning => /Document Index is unavailable/.test(warning)));
console.log('PASS workspace knowledge graph uses explicit sheet IDs and safely skips malformed, dangling, and inaccessible records');
