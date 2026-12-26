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
