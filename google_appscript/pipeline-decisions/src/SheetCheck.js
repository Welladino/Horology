/* Sheet check for the Set up page: the tabs and columns this script reads in each workbook, what a
 * workspace is missing, and adding the missing ones. A release that needs a new tab or column adds it
 * to these lists (most come from the column lists the code already uses), and the Set up page offers it.
 * Adding only ever creates a tab with its header row or appends header cells after the last column;
 * it never renames, moves or deletes anything, and it touches only the user's own copies of the registers.
 * Optional tabs, such as the Document Index's Entity links, are left out. */

function sheetSchema_() {
  const unique = list => list.filter((v, i) => list.indexOf(v) === i);
  return {
    pipeline: [
      {tab: 'Master', columns: unique(['ID', ...PIPELINE_LIST_FIELDS, ...PIPELINE_TEXT_FIELDS, ...PIPELINE_EDIT_FIELDS,
        ...ITEM_FIELDS, 'Depends on'])},
      {tab: 'Steps', columns: ['Pipeline ID', 'Step', 'Task', 'Specialist', 'Status']},
      {tab: PROPOSALS_TAB, columns: PROPOSAL_FIELDS},
      {tab: GOALS_TAB, columns: GOAL_FIELDS},
      {tab: 'Locations', columns: LOCATION_HEADERS},
      {tab: 'Templates', columns: ['Template', 'Location', 'Use']},
      {tab: 'Registers', columns: ['Register', 'Location', 'Use']}
    ],
    decisions: [
      {tab: 'Master', columns: ['Decision ID', 'Pipeline ID', 'Status', 'Review stage', 'Question', 'Decision', 'Reason',
        'Rework instructions']},
      {tab: 'Options', columns: ['Decision ID', 'Code', 'Summary', 'Recommended', 'Key figures']}
    ],
    documents: [
      {tab: 'Document Index', columns: unique([...GRAPH_SYNC_COLUMNS, 'Pipeline ID'])},
      {tab: 'Pages', columns: PAGES_COLUMNS}
    ],
    agents: [
      {tab: 'Watchers', columns: ['ID', 'Name', 'Type']}
    ]
  };
}

/* The workbooks to check: the Pipeline itself, and each register the Registers tab links to once it is
 * the user's own copy. A starter file (not copied yet) or one the user can't open is reported, not checked. */
function sheetBooks_() {
  const pipeline = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID), ownId = pipeline.getId();
  const books = [{key: 'pipeline', label: 'Pipeline', id: ownId, state: 'yours'}];
  setupLinkRows_(pipeline, 'Registers', 'Register').rows.forEach(row => {
    const key = setupRegisterKey_(row.name);
    if (!key || key === 'pipeline' || books.some(b => b.key === key)) return;
    const id = setupFileId_(row.url);
    const state = setupLinkState_(row, setupDriveInfo_(id), '');
    books.push({key: key, label: SETUP_REGISTERS.filter(r => r.key === key)[0].label, id: id, state: state});
  });
  return books;
}

function sheetCheckBook_(book, wanted) {
  const result = {key: book.key, label: book.label, state: book.state, url: '', tabs: []};
  if (book.state !== 'yours') return result;
  let ss;
  try { ss = openBook(book.id); } catch (err) { result.state = 'no-access'; return result; }
  result.url = ss.getUrl();
  wanted.forEach(spec => {
    const sheet = ss.getSheetByName(spec.tab);
    if (!sheet) { result.tabs.push({tab: spec.tab, missingTab: true, missing: spec.columns.slice()}); return; }
    const width = sheet.getLastColumn();
    const headers = width ? sheet.getRange(1, 1, 1, width).getDisplayValues()[0].map(h => String(h).trim()) : [];
    const missing = spec.columns.filter(c => headers.indexOf(c) < 0);
    if (missing.length) result.tabs.push({tab: spec.tab, missingTab: false, missing: missing});
  });
  return result;
}

/* What each workbook is missing. Called by the Set up page only: it opens every register. */
function getSheetCheck() {
  const schema = sheetSchema_();
  const books = sheetBooks_().map(book => sheetCheckBook_(book, schema[book.key] || []));
  const missing = books.reduce((n, b) => n + b.tabs.reduce((m, t) => m + t.missing.length + (t.missingTab ? 1 : 0), 0), 0);
  return {books: books, missing: missing, checked: books.filter(b => b.state === 'yours').length};
}

/* Adds every missing tab (with its header row) and every missing column (at the end of the header row). */
function addMissingSheetParts() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const added = [];
  try {
    const schema = sheetSchema_();
    sheetBooks_().forEach(book => {
      const check = sheetCheckBook_(book, schema[book.key] || []);
      if (check.state !== 'yours' || !check.tabs.length) return;
      const ss = openBook(book.id);
      check.tabs.forEach(t => {
        if (t.missingTab) {
          const sheet = ss.insertSheet(t.tab, ss.getNumSheets());
          sheet.getRange(1, 1, 1, t.missing.length).setValues([t.missing]).setFontWeight('bold');
          sheet.setFrozenRows(1);
          added.push(book.label + ': tab ' + t.tab);
        } else {
          const sheet = ss.getSheetByName(t.tab), last = sheet.getLastColumn();
          if (sheet.getMaxColumns() < last + t.missing.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), last + t.missing.length - sheet.getMaxColumns());
          sheet.getRange(1, last + 1, 1, t.missing.length).setValues([t.missing]).setFontWeight('bold');
          added.push(book.label + ' ' + t.tab + ': ' + t.missing.join(', '));
        }
      });
    });
  } finally { lock.releaseLock(); }
  if (added.length) console.log('Sheet check added ' + added.join('; '));
  return Object.assign(getSheetCheck(), {added: added});
}
