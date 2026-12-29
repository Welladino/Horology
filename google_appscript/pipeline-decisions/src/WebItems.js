/* Add Pipeline items from the private review web page. Uses the same field and
 * validation rules as the older workbook dialog.
 */

function getPipelineFormData() {
  const book = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID);
  const domains = book.getSheetByName('Domains');
  const master = book.getSheetByName('Master');
  if (!domains || !master) throw Error('The Pipeline needs Domains and Master tabs.');
  return {
    domains: domainMap(domains.getDataRange().getDisplayValues()),
    options: webMasterOptions(master)
  };
}

// The fields the Pipeline list shows, filters and sorts by (read by Rows.js), and the long text it searches.
// Steps and the edit version come from getPipelineItem when an item is opened.
const PIPELINE_LIST_FIELDS = ['ID', 'Title', 'Domain', 'Entity', 'Type', 'Status', 'Stage',
  'Review stage', 'Agent status', 'Agent type', 'Run location', 'Current decision ID', 'Updated', 'Created'];
const PIPELINE_TEXT_FIELDS = ['Summary / Why', 'Next step / Research question', 'Revisit trigger'];

function readPipelineMaster() {
  return readMaster(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID, ['ID', 'Title', 'Domain', 'Entity', 'Type',
    'Status', 'Stage', 'Agent status', 'Agent type', 'Run location', ...PIPELINE_TEXT_FIELDS]);
}

// Depends on: Pipeline IDs, comma-separated, that must be Completed before an item runs (workflow.yaml
// dependencies). Optional column; a Pipeline without it has no dependencies.
const DEPENDENCY_DONE = 'Completed';

function dependencyIds(value) {
  return String(value || '').split(/[,;\s]+/).map(part => part.replace(/^#/, '').trim())
    .filter((part, i, all) => /^\d+$/.test(part) && all.indexOf(part) === i);
}

// {id: {dependsOn:[{id,title,status}], neededBy:[...], waitingOn:[ids not Completed]}} for every row.
// A listed ID with no Master row counts as waiting: the supervisor can't confirm it is done.
function pipelineDependencies(rows) {
  const byId = Object.create(null), out = Object.create(null);
  rows.forEach(row => { byId[String(row.data.ID).trim()] = row.data; });
  const summary = id => byId[id] ? {id, title: String(byId[id].Title || ''), status: String(byId[id].Status || '')}
    : {id, title: 'Not in the Pipeline', status: ''};
  const entry = id => out[id] || (out[id] = {dependsOn: [], neededBy: [], waitingOn: []});
  rows.forEach(row => {
    const id = String(row.data.ID).trim();
    dependencyIds(row.data['Depends on']).filter(other => other !== id).forEach(other => {
      const dep = summary(other);
      entry(id).dependsOn.push(dep);
      if (dep.status !== DEPENDENCY_DONE) entry(id).waitingOn.push(other);
      if (byId[other]) entry(other).neededBy.push(summary(id));
    });
  });
  return out;
}

// Goal link: the goal, in whatever tool the user uses, that the item serves.
const GOAL_LINK = 'Goal link';
function goalLink(data) { return String(data[GOAL_LINK] || '').trim(); }

// One Pipeline item in full, read fresh, with its Steps-tab rows and the version an edit is checked against.
function getPipelineItem(pipelineId) {
  const id = String(pipelineId == null ? '' : pipelineId).trim();
  if (!id || id.length > 40) throw Error('Choose a Pipeline item.');
  const sheetId = DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID;
  const table = readPipelineMaster(), row = uniqueRow(table, 'ID', id);
  const fields = [...PIPELINE_LIST_FIELDS, ...PIPELINE_TEXT_FIELDS,
    'Link type', 'URL', 'GitHub branch'];
  const item = {route: itemRoute(row.data.Type), readyStatuses: readyStatuses(row.data.Type),
    sheetUrl: 'https://docs.google.com/spreadsheets/d/' + sheetId +
      '/edit#gid=' + table.sheet.getSheetId() + '&range=A' + row.row};
  fields.forEach(field => { item[field] = String(row.data[field] || ''); });
  item[GOAL_LINK] = goalLink(row.data);
  item.version = pipelineEditVersion(row.data);
  const deps = pipelineDependencies(table.rows)[id] || {dependsOn: [], neededBy: [], waitingOn: []};
  Object.assign(item, deps);
  // Steps-tab rows only: an older numbered Next step is already shown as the Next step text.
  item.steps = plannedSteps(id, readTab(sheetId, 'Steps', ['Pipeline ID', 'Step', 'Task']), '');
  return item;
}

// Domain and Entity can change here; existing Drive documents stay where they were saved.
const PIPELINE_EDIT_FIELDS = ['Title', 'Type', 'Summary / Why',
  'Next step / Research question', 'Revisit trigger', 'Agent status',
  'Agent type', 'Run location', 'Domain', 'Entity', 'Goal link'];
const PIPELINE_VERSION_FIELDS = ['ID', 'Status', 'Stage', 'Updated', ...PIPELINE_EDIT_FIELDS];

function pipelineEditVersion(data) {
  return JSON.stringify(PIPELINE_VERSION_FIELDS.map(key => String(data[key] || '')));
}

function updatePipelineItemFromWeb(request) {
  if (!DECISIONS_CONFIG.ENABLE_WRITES) throw Error('Pipeline writes are disabled.');
  const input = request && typeof request === 'object' ? request : {};
  const id = String(input.pipelineId || '').trim();
  const fields = input.fields && typeof input.fields === 'object' ? input.fields : {};
  if (!id) throw Error('Choose a Pipeline item.');
  const extra = Object.keys(fields).filter(key => key !== 'Status' && !PIPELINE_EDIT_FIELDS.includes(key));
  if (extra.length) throw Error('These fields cannot be edited here: ' + extra.join(', '));
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw Error('Another Pipeline change is in progress. Try again in a moment.');
  try {
    const table = readMaster(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID,
      ['ID', 'Title', 'Domain', 'Entity', 'Type', 'Status', 'Stage', 'Agent status',
        'Agent type', 'Run location', 'Summary / Why', 'Next step / Research question',
        'Revisit trigger', 'Updated']);
    const row = uniqueRow(table, 'ID', id);
    if (input.version !== pipelineEditVersion(row.data))
      throw Error('This Pipeline item changed since you opened it. Refresh before saving.');
    const next = {};
    PIPELINE_EDIT_FIELDS.forEach(key => {
      const value = fields[key];
      next[key] = String(value == null ? row.data[key] || '' : value).trim();
    });
    const errors = [];
    const status = String(row.data.Status || '').trim();
    const nextStatus = String(fields.Status == null ? status : fields.Status).trim();
    const moving = nextStatus !== status;
    if (moving) {
      const moveError = statusMoveError(status, String(row.data.Stage), nextStatus);
      if (moveError) errors.push(moveError);
      next['Agent status'] = 'No action';
    }
    for (const pair of [['Title',240],['Summary / Why',4000],
      ['Next step / Research question',4000],['Revisit trigger',2000]]) {
      if (next[pair[0]].length > pair[1]) errors.push(pair[0] + ' is too long.');
    }
    if (!next.Title) errors.push('Give the item a title.');
    const goalError = goalLinkError(next[GOAL_LINK]);
    if (goalError) errors.push(goalError);
    if (!moving && !next['Agent status']) errors.push('Choose an Agent status.');
    if (!moving && !next['Agent type']) errors.push('Choose an Agent type.');
    const options = webMasterOptions(table.sheet);
    for (const key of ['Type', 'Agent status', 'Agent type', 'Run location']) {
      if (next[key] && options[key].length && !options[key].includes(next[key]))
        errors.push(key + ' must be one of: ' + options[key].join(', ') + '.');
    }
    // A changed Domain must be on the Domains tab; Entity must be one of its entities, and is
    // cleared for a domain that lists none. An unchanged legacy value is left alone.
    if (next.Domain !== String(row.data.Domain || '') || next.Entity !== String(row.data.Entity || '')) {
      const tab = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID).getSheetByName('Domains');
      const domains = tab ? domainMap(tab.getDataRange().getDisplayValues()) : {};
      const entities = domains[next.Domain];
      if (!entities) errors.push('Choose a domain from the Domains tab.');
      else if (!entities.length) next.Entity = '';
      else if (next.Entity && !entities.includes(next.Entity))
        errors.push(next.Entity + ' is not an entity of ' + next.Domain + '.');
    }
    const before = String(row.data['Agent status'] || 'No action').trim();
    const after = next['Agent status'] || 'No action';
    if (!moving && before !== after) {
      const eligible = readyStatuses(next.Type).includes(status);
      const allowed = eligible && ((before === 'No action' && ['Plan', 'Ready'].includes(after)) ||
        (before === 'Plan' && after === 'Ready') ||
        (after === 'No action' && status !== 'In progress'));
      if (!allowed) errors.push('This Agent status change is not allowed from the item’s current state.');
    }
    // The computer was asked to start one agent, so the item keeps it until the request closes.
    const swapped = ['Agent type', 'Run location'].some(key => next[key] !== String(row.data[key] || '').trim());
    if (before === 'Ready' && (after !== 'Ready' || swapped) && localRunOpen_(id))
      errors.push('A local run is requested for this item. Release it on the item page first.');
    const locationError = agentLocationError(next['Agent type'], next['Run location']);
    if (!moving && locationError) errors.push(locationError);
    if (after === 'Ready') {
      if (!EXECUTABLE_AGENT_TYPES.includes(next['Agent type']))
        errors.push('A Ready item needs Agent type Claude Code, Codex, ChatGPT Work or Hermes.');
      if (!next['Next step / Research question'])
        errors.push('A Ready item needs a Next step / Research question.');
      if (!next['Run location']) errors.push('A Ready item needs a Run location.');
      if (!['Stage 1', 'Stage 3'].includes(String(row.data.Stage)) &&
          !(status === 'Inbox' && String(row.data.Stage) === 'Stage 0'))
        errors.push('This item cannot be made Ready at its current Stage.');
    }
    if (errors.length) throw Error(errors.join(' '));
    const stage = moving && status === 'Rejected' ? 'Stage 0' : after === 'Ready' && before !== 'Ready' && status === 'Inbox' &&
      String(row.data.Stage) === 'Stage 0' ? 'Stage 1' : String(row.data.Stage);
    let changed = false;
    PIPELINE_EDIT_FIELDS.forEach(key => {
      if (next[key] !== String(row.data[key] || '')) {
        write(table, row, key, next[key]); changed = true;
      }
    });
    if (moving) { write(table, row, 'Status', nextStatus); changed = true; }
    if (stage !== String(row.data.Stage)) {
      write(table, row, 'Stage', stage); changed = true;
    }
    if (changed) write(table, row, 'Updated', today());
    return {saved: true, changed, id, stage, status: nextStatus, agentStatus: next['Agent status']};
  } finally {
    clearListCache();
    lock.releaseLock();
  }
}

function webMasterOptions(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn())
    .getDisplayValues()[0].map(h => String(h).trim());
  const out = {};
  Object.keys(ITEM_OPTIONS).forEach(key => {
    const col = headers.indexOf(key);
    let list = [];
    if (col >= 0) {
      const rule = sheet.getRange(2, col + 1).getDataValidation();
      if (rule && rule.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST)
        list = rule.getCriteriaValues()[0];
    }
    out[key] = list.length ? list.map(String) : ITEM_OPTIONS[key];
  });
  return out;
}

function addPipelineItemFromWeb(form) {
  if (!DECISIONS_CONFIG.ENABLE_WRITES) throw Error('Pipeline writes are disabled.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw Error('Another Pipeline change is in progress. Try again in a moment.');
  try {
    return appendPipelineItem(form);
  } finally {
    clearListCache();
    lock.releaseLock();
  }
}

// Adds one Master row with the next Pipeline ID. The caller holds the script lock.
function appendPipelineItem(form) {
  {
    const book = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID);
    const sheet = book.getSheetByName('Master');
    if (!sheet) throw Error('The Pipeline has no Master tab.');
    const data = getPipelineFormData();
    const rows = sheet.getDataRange().getValues();
    const headers = rows[0].map(h => String(h).trim());
    const idCol = headers.indexOf('ID');
    if (idCol < 0) throw Error('Master has no ID column.');
    const input = form && typeof form === 'object' ? form : {};
    const result = itemValues(input, data.domains, data.options,
      rows.slice(1).map(row => row[idCol]), today());
    if (result.errors.length) throw Error(result.errors.join(' '));
    let last = rows.length;
    while (last > 1 && !String(rows[last - 1][idCol]).trim()) last--;
    sheet.getRange(last + 1, 1, 1, headers.length)
      .setValues([itemRow(headers, result.values)]);
    return {id: result.values.ID, row: last + 1, title: result.values.Title,
      stage: result.values.Stage, status: result.values.Status};
  }
}
