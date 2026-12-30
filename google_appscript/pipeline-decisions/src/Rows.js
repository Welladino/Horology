/* Reads Sheet rows for the site. The Pipeline list, Goals, Activity, Knowledge, the entity map, Folders and
 * Artifacts are all worked out in the browser from these rows (frontend/src/features/), so this file only says
 * which tabs and columns may be read. It never writes and never opens a document. */

/* The Artifacts page. The tab keeps its first name, Pages, so workspaces from earlier releases still read. */
const PAGES_COLUMNS = ['Pipeline ID', 'Document ID', 'Title', 'Description', 'URL', 'Published', 'Run ID', 'Type'];

/* Every table the site may ask for. seconds: how long the rows are cached. raw: values instead of display
 * text, for the tabs the sync and the worker fill with numbers. */
function rowTables_() {
  return {
    pipeline: {book: 'PIPELINE_ID', tab: 'Master', seconds: 60,
      columns: [...PIPELINE_LIST_FIELDS, ...PIPELINE_TEXT_FIELDS, 'URL', 'Goal link', 'Depends on']},
    goals: {book: 'PIPELINE_ID', tab: GOALS_TAB, seconds: 60, columns: GOAL_FIELDS},
    proposals: {book: 'PIPELINE_ID', tab: PROPOSALS_TAB, seconds: 60, columns: PROPOSAL_FIELDS},
    locations: {book: 'PIPELINE_ID', tab: 'Locations', seconds: 300, columns: LOCATION_HEADERS},
    decisions: {book: 'DECISIONS_ID', tab: 'Master', seconds: 60,
      columns: ['Decision ID', 'Pipeline ID', 'Status', 'Question', 'Pipeline title', 'Research Links']},
    documents: {book: 'DOCUMENTS_ID', tab: 'Document Index', seconds: 180,
      columns: ['Document ID', 'Title', 'Drive URL', 'Pipeline ID', 'Document Type', 'Type', 'Domain', 'Document Status',
        'Graph Sync Status', 'Supersedes document ID', 'Based on', 'Change note']},
    pages: {book: 'DOCUMENTS_ID', tab: 'Pages', seconds: 60, columns: PAGES_COLUMNS},
    entities: {book: 'DOCUMENTS_ID', tab: 'Entities', seconds: 60, raw: true,
      columns: ['Entity ID', 'Name', 'Bucket', 'Aliases', 'Documents', 'Status']},
    entityTypes: {book: 'DOCUMENTS_ID', tab: 'Entity types', seconds: 60, raw: true, columns: ['Kind', 'Name']},
    entityLinks: {book: 'DOCUMENTS_ID', tab: GRAPH_LINKS_TAB, seconds: 60, raw: true, columns: GRAPH_LINKS_HEADER},
    entitySources: {book: 'DOCUMENTS_ID', tab: GRAPH_SOURCES_TAB, seconds: 60, raw: true, columns: GRAPH_SOURCES_HEADER},
    watchers: {book: 'AGENTS_ID', tab: 'Watchers', seconds: 180,
      columns: ['Name', 'ID', 'Type', 'Domain', 'Goal link', 'What to watch', 'Schedule', 'Timezone', 'Platform', 'Status',
        'Connectors', 'Report folder', 'Proposal cap', 'Prompt', 'Schedule reference']}
  };
}

/* request: {tables: [names above], fresh}. Returns {tables: {name: {rows, columns, problem}}}: rows as
 * {column: value} without empty cells, columns the ones the tab has, and problem when it can't be read:
 * 'no-register' (no link on the Registers tab), 'no-access' or 'no-tab'. */
function getRows(request) {
  const known = rowTables_(), names = request && Array.isArray(request.tables) ? request.tables : [];
  if (!names.length || names.some(name => !Object.prototype.hasOwnProperty.call(known, name))) throw Error('Choose tables this workspace has.');
  const out = {};
  let ids = null;
  names.forEach(name => {
    const table = known[name];
    out[name] = cachedList(rowsKey_(name), !!request.fresh, () => {
      const own = table.book === 'PIPELINE_ID';
      if (!own) ids = ids || knowledgeRegisterIds();
      return rowsRead_(own ? DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID : ids[table.book], table);
    }, table.seconds);
  });
  return {tables: out};
}

function rowsKey_(name) { return 'rows:' + name; }

function rowsRead_(spreadsheetId, table) {
  const none = problem => ({rows: [], columns: [], problem});
  if (!spreadsheetId) return none('no-register');
  let sheet;
  try { sheet = openBook(spreadsheetId).getSheetByName(table.tab); } catch (error) { return none('no-access'); }
  if (!sheet) return none('no-tab');
  const range = sheet.getDataRange(), values = table.raw ? range.getValues() : range.getDisplayValues();
  const headers = (values[0] || []).map(h => String(h).trim());
  // A repeated header reads its last column, as a row turned into an object always has.
  const cells = table.columns.filter((c, i, all) => all.indexOf(c) === i && headers.includes(c)).map(c => [c, headers.lastIndexOf(c)]);
  const rows = values.slice(1).map(row => Object.fromEntries(cells.filter(([, i]) => row[i]).map(([c, i]) => [c, row[i]])))
    .filter(row => Object.keys(row).length);
  return {rows, columns: cells.map(([c]) => c), problem: ''};
}

function knowledgeRegisterIds() {
  const book = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID), tab = book.getSheetByName('Registers');
  if (!tab) throw Error('The Pipeline has no Registers tab.');
  const values = tab.getDataRange().getDisplayValues(), headers = (values[0] || []).map(h => String(h).trim());
  const name = headers.indexOf('Register'), link = headers.indexOf('Location');
  if (name < 0 || link < 0) throw Error('The Registers tab needs Register and Location columns.');
  const documents = values.slice(1).filter(row => /document index/i.test(String(row[name] || '')));
  const documentId = documents.length === 1 ? knowledgeSpreadsheetId(documents[0][link]) : '';
  const agents = values.slice(1).filter(row => /agent register/i.test(String(row[name] || '')));
  const agentsId = agents.length === 1 ? knowledgeSpreadsheetId(agents[0][link]) : '';
  return {PIPELINE_ID:book.getId(), DECISIONS_ID:registerIdFrom(values, /decision register/i), DOCUMENTS_ID:documentId, AGENTS_ID:agentsId};
}

function knowledgeSpreadsheetId(value) {
  const match = String(value || '').match(/https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/i);
  return match ? match[1] : '';
}

function knowledgeUrl(value) {
  const url = knowledgeText(value, 2000);
  return /^https:\/\/[^\s<>"']+$/i.test(url) ? url : '';
}

function knowledgeText(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
