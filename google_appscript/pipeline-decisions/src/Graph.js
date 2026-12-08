/* Knowledge page: which Document Index rows go into the document graph, starting a sync, and the
 * entity map. Nothing here talks to the graph itself. A paired computer's worker holds its own graph
 * sign-in: the app queues one graph task (sync, or refresh the entity map), the worker runs it with
 * graph tools and reports back, and the entity map arrives as rows the app writes to two Document
 * Index tabs. The sync job itself writes Graph Sync Status back to the Document Index. */

const GRAPH_TASK_KEY = 'local.graph';
const GRAPH_TASK_KINDS = ['sync', 'map'];
const GRAPH_TASK_STALE_MS = 15 * 60000;  // a task a worker took and never reported is dropped after this
const GRAPH_LINKS_TAB = 'Entity links';
const GRAPH_SOURCES_TAB = 'Entity sources';
const GRAPH_LINKS_HEADER = ['From ID', 'From', 'From bucket', 'Relation', 'To ID', 'To', 'To bucket', 'Passages'];
const GRAPH_SOURCES_HEADER = ['Entity ID', 'Entity', 'Document', 'Document type', 'Drive URL'];
const GRAPH_MAP_LIMITS = {entities: 300, links: 3000, sources: 1500};
const GRAPH_SYNC_COLUMNS = ['Document ID', 'Title', 'Drive URL', 'Graph Inclusion'];

function graphIndexSheet_() {
  const id = knowledgeRegisterIds().DOCUMENTS_ID;
  if (!id) throw Error('The Registers tab has no Document Index link.');
  const book = openBook(id), sheet = book.getSheetByName('Document Index');
  if (!sheet) throw Error('The Document Index has no Document Index tab.');
  return {book, sheet};
}

function graphTrue_(value) { return value === true || /^(true|yes|1)$/i.test(String(value == null ? '' : value).trim()); }

/* Every Document Index row with what the graph sync knows about it. */
function getGraphSync() {
  const {book, sheet} = graphIndexSheet_();
  const values = sheet.getDataRange().getValues(), headers = (values[0] || []).map(h => String(h).trim());
  const missing = GRAPH_SYNC_COLUMNS.filter(h => !headers.includes(h));
  if (missing.length) throw Error('The Document Index is missing ' + missing.join(', ') + '.');
  const col = h => headers.indexOf(h), text = (row, h) => col(h) < 0 ? '' : knowledgeText(row[col(h)], 300);
  const rows = values.slice(1).filter(row => text(row, 'Document ID')).map(row => ({
    id: text(row, 'Document ID'), title: text(row, 'Title') || 'Untitled', url: knowledgeUrl(text(row, 'Drive URL')),
    type: text(row, 'Document Type'), domain: text(row, 'Domain'), entity: text(row, 'Entity'),
    included: graphTrue_(row[col('Graph Inclusion')]), status: text(row, 'Graph Sync Status'),
    revision: text(row, 'Last Synced Revision'), graphId: text(row, 'Graph Document ID')}));
  return {rows, sheetUrl: book.getUrl() + '#gid=' + sheet.getSheetId(), task: graphTaskView_(PropertiesService.getScriptProperties())};
}

/* Include or skip documents. Rows are found by Document ID right before writing, never by position. */
function setGraphInclusion(request) {
  request = request || {};
  const ids = (Array.isArray(request.ids) ? request.ids : []).map(id => knowledgeText(id, 80)).filter(Boolean);
  if (!ids.length) throw Error('Choose at least one document.');
  if (ids.length > 500) throw Error('Choose at most 500 documents at a time.');
  const include = request.include === true;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw Error('Another change is being saved. Try again in a moment.');
  try {
    const {sheet} = graphIndexSheet_();
    const values = sheet.getDataRange().getValues(), headers = (values[0] || []).map(h => String(h).trim());
    const idCol = headers.indexOf('Document ID'), incCol = headers.indexOf('Graph Inclusion');
    if (idCol < 0 || incCol < 0) throw Error('The Document Index needs Document ID and Graph Inclusion columns.');
    const where = {};
    values.slice(1).forEach((row, i) => { const id = knowledgeText(row[idCol], 80); if (id) (where[id] = where[id] || []).push(i + 2); });
    const problems = [];
    let changed = 0;
    ids.forEach(id => {
      const rows = where[id] || [];
      if (rows.length !== 1) { problems.push(rows.length ? 'Document ' + id + ' appears more than once, so it was left alone.' : 'Document ' + id + ' is no longer in the Document Index.'); return; }
      if (graphTrue_(values[rows[0] - 1][incCol]) === include) return;
      sheet.getRange(rows[0], incCol + 1).setValue(include);
      changed++;
    });
    SpreadsheetApp.flush();
    return Object.assign(getGraphSync(), {changed, problems});
  } finally { lock.releaseLock(); }
}

/* A computer that checked in recently and whose worker reached the graph. */
function graphComputer_(props) {
  const now = Date.now();
  return localDevices_(props).filter(d => now - Number(d.seen || 0) < LOCAL_ONLINE_MS)
    .sort((a, b) => Number(b.seen || 0) - Number(a.seen || 0))
    .map(d => ({name: d.name || 'Computer', graph: !!(d.graph && d.graph.connected)}))[0] || null;
}

function graphTaskView_(props) {
  let task = JSON.parse(props.getProperty(GRAPH_TASK_KEY) || 'null');
  if (task && ['queued', 'running'].includes(task.state) && Date.now() - task.updated > GRAPH_TASK_STALE_MS)
    task = Object.assign(task, {state: 'failed', message: 'No computer finished this. Check that the runner is open, then try again.'});
  return {computer: graphComputer_(props), current: task, map: JSON.parse(props.getProperty('graph.map') || 'null')};
}

function getGraphTask() { return graphTaskView_(PropertiesService.getScriptProperties()); }

/* Queue a sync or an entity-map refresh for the connected computer. One task at a time. */
function requestGraphTask(kind) {
  if (!GRAPH_TASK_KINDS.includes(kind)) throw Error('Unknown graph task.');
  return localLocked_(props => {
    const view = graphTaskView_(props);
    if (!view.computer) throw Error('No computer is connected. Open the runner on your computer, or copy the prompt instead.');
    if (!view.computer.graph) throw Error(view.computer.name + ' is not signed in to the document graph. Sign in on that computer, or copy the prompt instead.');
    if (view.current && ['queued', 'running'].includes(view.current.state)) return view;
    props.setProperty(GRAPH_TASK_KEY, JSON.stringify({kind, ticket: Utilities.getUuid(), state: 'queued',
      requested: Date.now(), updated: Date.now(), message: ''}));
    return graphTaskView_(props);
  });
}

/* Worker side, called from doPost under the lock. Hands out the queued task once. */
function graphTakeTask_(props) {
  const task = JSON.parse(props.getProperty(GRAPH_TASK_KEY) || 'null');
  if (!task || task.state !== 'queued') return null;
  Object.assign(task, {state: 'running', updated: Date.now()});
  props.setProperty(GRAPH_TASK_KEY, JSON.stringify(task));
  return {kind: task.kind, ticket: task.ticket};
}

function graphReport_(props, body) {
  const task = JSON.parse(props.getProperty(GRAPH_TASK_KEY) || 'null');
  if (!task || task.ticket !== body.ticket) throw Error('Unknown graph task.');
  if (!['done', 'failed'].includes(body.state)) throw Error('Invalid graph task state.');
  if (body.action === 'graph-map' && task.kind === 'map') {
    const counts = graphWriteMap_(body);
    props.setProperty('graph.map', JSON.stringify(Object.assign(counts, {updated: Date.now()})));
  }
  Object.assign(task, {state: body.state, message: knowledgeText(body.message, 400), updated: Date.now()});
  props.setProperty(GRAPH_TASK_KEY, JSON.stringify(task));
  return task;
}

function graphCell_(value, max) { return knowledgeText(value, max || 200); }
function graphId_(value) { const id = Number(value); return Number.isInteger(id) && id > 0 ? id : null; }

/* Replace the two map tabs with the worker's snapshot. Values are checked and trimmed here, because
 * they come from outside the script. */
function graphWriteMap_(body) {
  const links = (Array.isArray(body.links) ? body.links : []).slice(0, GRAPH_MAP_LIMITS.links)
    .filter(l => graphId_(l.fromId) && graphId_(l.toId))
    .map(l => [graphId_(l.fromId), graphCell_(l.from), graphCell_(l.fromBucket, 60), graphCell_(l.relation, 80),
      graphId_(l.toId), graphCell_(l.to), graphCell_(l.toBucket, 60), Math.max(0, Math.min(9999, Number(l.passages) || 0))]);
  const sources = (Array.isArray(body.sources) ? body.sources : []).slice(0, GRAPH_MAP_LIMITS.sources)
    .filter(s => graphId_(s.entityId))
    .map(s => [graphId_(s.entityId), graphCell_(s.entity), graphCell_(s.title, 300), graphCell_(s.type, 80), knowledgeUrl(s.url)]);
  const {book} = graphIndexSheet_();
  [[GRAPH_LINKS_TAB, GRAPH_LINKS_HEADER, links], [GRAPH_SOURCES_TAB, GRAPH_SOURCES_HEADER, sources]].forEach(([name, header, rows]) => {
    const tab = book.getSheetByName(name) || book.insertSheet(name);
    tab.clearContents();
    tab.getRange(1, 1, rows.length + 1, header.length).setValues([header].concat(rows));
    tab.setFrozenRows(1);
  });
  SpreadsheetApp.flush();
  return {links: links.length, sources: sources.length};
}

function graphReadTab_(book, name) {
  const tab = book.getSheetByName(name);
  if (!tab) return [];
  const values = tab.getDataRange().getValues(), headers = (values[0] || []).map(h => String(h).trim());
  return values.slice(1).map(row => Object.fromEntries(headers.map((h, i) => [h, row[i]])));
}

/* The entity and relation types, in the order the Entity types tab lists them. The sync writes the
 * tab; people add, describe or rename types there. */
function graphTypes_(book) {
  const out = {entity: [], relation: []};
  graphReadTab_(book, 'Entity types').forEach(r => {
    const kind = String(r.Kind || '').trim().toLowerCase(), name = graphCell_(r.Name, 60);
    if (name && out[kind] && !out[kind].includes(name)) out[kind].push(name);
  });
  return out;
}

/* Domain of each Document Index row, by Drive URL and by title, so an entity can be placed in the
 * domains of the documents that name it. */
function graphDocDomains_(sheet) {
  const values = sheet.getDataRange().getValues(), headers = (values[0] || []).map(h => String(h).trim());
  const col = h => headers.indexOf(h), byUrl = {}, byTitle = {};
  if (col('Domain') < 0) return {byUrl, byTitle};
  values.slice(1).forEach(row => {
    const domain = graphCell_(row[col('Domain')], 80);
    if (!domain) return;
    const url = col('Drive URL') < 0 ? '' : knowledgeUrl(row[col('Drive URL')]), title = col('Title') < 0 ? '' : graphCell_(row[col('Title')], 300);
    if (url) byUrl[url] = domain;
    if (title) byTitle[title] = domain;
  });
  return {byUrl, byTitle};
}

/* The entity map: nodes from the Entities tab (written by the sync) and the map tabs (written by
 * the last refresh). Only entities on a link or among the most mentioned are sent. Each node carries
 * the domains of the documents naming it, and the types come from the Entity types tab. */
function getEntityMap() {
  const {book, sheet} = graphIndexSheet_();
  const docDomains = graphDocDomains_(sheet);
  const nodes = {}, links = [];
  const node = (id, name, bucket) => nodes[id] || (nodes[id] = {id, name: name || 'Entity ' + id, bucket: bucket || 'other', documents: 0, sources: []});
  const entities = graphReadTab_(book, 'Entities').filter(r => graphId_(r['Entity ID']) && !/merged|rejected/i.test(String(r.Status || '')));
  graphReadTab_(book, GRAPH_LINKS_TAB).forEach(r => {
    const from = graphId_(r['From ID']), to = graphId_(r['To ID']);
    if (!from || !to || from === to) return;
    node(from, graphCell_(r.From), graphCell_(r['From bucket'], 60));
    node(to, graphCell_(r.To), graphCell_(r['To bucket'], 60));
    links.push({source: from, target: to, relation: graphCell_(r.Relation, 80), passages: Number(r.Passages) || 0});
  });
  entities.sort((a, b) => (Number(b.Documents) || 0) - (Number(a.Documents) || 0));
  entities.forEach((r, i) => {
    const id = graphId_(r['Entity ID']);
    if (!nodes[id] && i >= 150) return;
    Object.assign(node(id), {name: graphCell_(r.Name) || nodes[id].name, bucket: graphCell_(r.Bucket, 60) || nodes[id].bucket,
      documents: Number(r.Documents) || 0, aliases: graphCell_(r.Aliases, 300)});
  });
  graphReadTab_(book, GRAPH_SOURCES_TAB).forEach(r => {
    const n = nodes[graphId_(r['Entity ID'])];
    if (!n) return;
    const title = graphCell_(r.Document, 300), url = knowledgeUrl(r['Drive URL']);
    const domain = docDomains.byUrl[url] || docDomains.byTitle[title];
    n.domains = n.domains || [];
    if (domain && !n.domains.includes(domain)) n.domains.push(domain);
    if (n.sources.length < 5) n.sources.push({title, type: graphCell_(r['Document type'], 80), url});
  });
  const list = Object.values(nodes);
  list.forEach(n => { n.domains = n.domains || []; });
  return {nodes: list, links, total: entities.length, hasLinks: !!book.getSheetByName(GRAPH_LINKS_TAB), types: graphTypes_(book),
    task: graphTaskView_(PropertiesService.getScriptProperties())};
}
