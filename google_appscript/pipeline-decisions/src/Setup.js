/* Setup page. Checks that a new workspace is ready and fixes what it can:
 * - copies the starter registers and templates the Pipeline still points at into the owner's Drive,
 *   and relinks the Registers and Templates tabs to the copies;
 * - sets the Domain and Entity dropdowns of the three register tables from Locations;
 * - checks that the registers and domain folders are shared with the document graph's sync account,
 *   and shares the ones it can (files this script made) on request;
 * - records that the Horology skills are installed, the one step it cannot see for itself.
 * A file needs copying when its name says "(starter)" or someone else owns it outside a shared drive.
 */
const SETUP_REGISTERS = [
  {key: 'pipeline', label: 'Pipeline', pattern: /pipeline/i},
  {key: 'decisions', label: 'Decision Register', pattern: /decision register/i},
  {key: 'documents', label: 'Document Index', pattern: /document index/i},
  {key: 'agents', label: 'Agent Register', pattern: /agent register/i}
];
const SETUP_DROPDOWN_BOOKS = ['pipeline', 'decisions', 'documents'];
const SETUP_FOLDER = 'application/vnd.google-apps.folder';

function setupFileId_(url) {
  const match = String(url || '').match(/\/d\/([\w-]{20,})/);
  return match ? match[1] : '';
}

function setupCleanName_(name) {
  return String(name || '').replace(/^Copy of\s+/i, '').replace(/\s*\(starter\)\s*$/i, '').trim();
}

function setupNeedsCopy_(info) {
  return !!info && (/\(starter\)/i.test(info.name || '') || (!info.ownedByMe && !info.driveId));
}

function setupFileUrl_(id, mimeType) {
  if (mimeType === 'application/vnd.google-apps.document') return 'https://docs.google.com/document/d/' + id + '/edit';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'https://docs.google.com/presentation/d/' + id + '/edit';
  return 'https://docs.google.com/spreadsheets/d/' + id + '/edit';
}

function setupDriveInfo_(id, api) {
  if (!id) return null;
  try {
    const info = (api || Drive).Files.get(id, {fields: 'id,name,mimeType,ownedByMe,driveId,trashed', supportsAllDrives: true});
    return info && !info.trashed ? info : null;
  } catch (err) { return null; }
}

/* The rows of the Registers or Templates tab: name, link and the row to write a new link to. */
function setupLinkRows_(book, tabName, nameHeader) {
  const tab = book.getSheetByName(tabName);
  if (!tab) return {tab: null, column: 0, rows: []};
  const values = tab.getDataRange().getDisplayValues(), headers = (values[0] || []).map(h => String(h).trim());
  const name = headers.indexOf(nameHeader), link = headers.indexOf('Location');
  if (name < 0 || link < 0) return {tab: null, column: 0, rows: []};
  const rows = values.slice(1).map((cells, i) => ({row: i + 2, name: String(cells[name] || '').trim(), url: String(cells[link] || '').trim()}))
    .filter(r => r.name);
  return {tab: tab, column: link + 1, rows: rows};
}

function setupLinkState_(row, info, ownId) {
  const id = setupFileId_(row.url);
  if (ownId) return id === ownId ? 'yours' : 'relink';
  if (!id) return 'missing';
  if (!info) return 'no-access';
  return setupNeedsCopy_(info) ? 'starter' : 'yours';
}

function setupRegisterKey_(name) {
  const hit = SETUP_REGISTERS.filter(r => r.pattern.test(name));
  return hit.length ? hit[hit.length - 1].key : '';
}

/* Domains from Root folder rows and entities from Entity folder rows, as the Domains tab builds them,
 * and every row as a folder for the builder. canAdd marks the folders this script made, the only ones
 * it may create folders inside (drive.file). */
function setupLocations_(made) {
  let table;
  try { table = readFolderLocations(); } catch (err) { return {error: err.message, rows: 0, domains: [], entities: [], missingLinks: 0, examples: 0, folders: []}; }
  const rows = table.rows.map(r => r.data), unique = list => list.filter((v, i) => v && list.indexOf(v) === i);
  const folders = table.rows.slice(0, 400).map(r => {
    const d = r.data, id = folderId(d.Location), kind = clean(d.Kind), type = clean(d.Type);
    return {row: r.row, domain: clean(d.Domain), entity: clean(d.Entity), kind: kind, parent: clean(d.Parent), name: clean(d.Name),
      type: type, url: id ? 'https://drive.google.com/drive/folders/' + id : '', purpose: clean(d.Purpose),
      example: /\(example\)/i.test(d.Domain), canAdd: !!id && (made || []).includes(id) && (kind !== 'Subfolder' || type === 'Node')};
  });
  return {
    folders: folders,
    rows: rows.length,
    domains: unique(rows.filter(r => r.Kind === 'Root folder').map(r => String(r.Domain).trim())),
    entities: unique(rows.filter(r => r.Kind === 'Entity folder').map(r => String(r.Entity).trim())),
    missingLinks: rows.filter(r => r.Name && !String(r.Location).trim()).length,
    examples: rows.filter(r => /\(example\)/i.test(String(r.Domain))).length
  };
}

/* The register table that has a Domain column, and its Domain and Entity dropdown values. */
function setupTable_(spreadsheetId, api) {
  const book = (api || Sheets).Spreadsheets.get(spreadsheetId, {fields: 'sheets(properties(title),tables(tableId,name,columnProperties))'});
  for (const sheet of book.sheets || []) {
    for (const table of sheet.tables || []) {
      const columns = table.columnProperties || [];
      if (columns.some(c => c.columnName === 'Domain')) return {tableId: table.tableId, name: table.name, columns: columns};
    }
  }
  return null;
}

function setupColumnValues_(columns, name) {
  const column = columns.find(c => c.columnName === name);
  const values = column && column.dataValidationRule && column.dataValidationRule.condition && column.dataValidationRule.condition.values;
  return column ? (values || []).map(v => String(v.userEnteredValue || '')) : null;
}

function setupCompare_(current, wanted) {
  if (current === null) return null;
  return {current: current, missing: wanted.filter(v => !current.includes(v)), extra: current.filter(v => !wanted.includes(v))};
}

function setupDropdowns_(ids, locations, api) {
  return SETUP_DROPDOWN_BOOKS.map(key => {
    const label = SETUP_REGISTERS.find(r => r.key === key).label;
    if (!ids[key]) return {key: key, label: label, error: 'Copy the ' + label + ' to your Drive first.'};
    let table;
    try { table = setupTable_(ids[key], api); } catch (err) { return {key: key, label: label, error: 'Could not read the ' + label + '.'}; }
    if (!table) return {key: key, label: label, error: 'The ' + label + ' has no table with a Domain column.'};
    const domain = setupCompare_(setupColumnValues_(table.columns, 'Domain'), locations.domains);
    const entity = setupCompare_(setupColumnValues_(table.columns, 'Entity'), locations.entities);
    const off = c => !!c && (c.missing.length > 0 || c.extra.length > 0);
    return {key: key, label: label, domain: domain, entity: entity, matches: !off(domain) && !(locations.entities.length && off(entity))};
  });
}

function setupIds_(registers, ownId) {
  const ids = {pipeline: ownId};
  registers.forEach(r => { if (r.key && r.key !== 'pipeline' && r.state === 'yours') ids[r.key] = setupFileId_(r.url); });
  return ids;
}

/* The last sharing check, kept for the MCP access request. */
function setupShared_(props) {
  return JSON.parse(props.getProperty('setup.shared') || 'null') || {done: false};
}

/* What the sync account needs: the three registers it reads or writes, and each domain's own folder,
 * which shares everything inside it. The Agent Register is not needed. */
const SETUP_SHARE = [
  {key: 'documents', role: 'writer', why: 'The sync writes each document\'s sync status back to it.'},
  {key: 'pipeline', role: 'reader', why: 'Read to link documents and decisions to items.'},
  {key: 'decisions', role: 'reader', why: 'Read to link decisions to items and documents.'}
];
const SETUP_RANK = {reader: 1, commenter: 1, writer: 2, fileOrganizer: 2, organizer: 2, owner: 3};
/* Where people download the Claude skill zips once they are published. Empty: the page says the admin sends it. */
const SETUP_SKILLS_URL = '';

function setupShareTargets_(registers, ownId, locations) {
  const targets = SETUP_SHARE.map(t => {
    const row = registers.find(r => r.key === t.key);
    const label = SETUP_REGISTERS.find(r => r.key === t.key).label;
    const id = t.key === 'pipeline' ? ownId : row && row.state === 'yours' ? setupFileId_(row.url) : '';
    return {key: t.key, name: label, id: id, url: id ? setupFileUrl_(id, 'application/vnd.google-apps.spreadsheet') : '', role: t.role, why: t.why};
  });
  (locations.folders || []).filter(f => f.kind === 'Root folder' && !f.example && f.url).forEach(f => targets.push({
    key: 'folder:' + f.row, name: f.name + ' (' + f.domain + ')', id: folderId(f.url), url: f.url, role: 'reader',
    why: 'Read so its documents can be searched. Everything inside it is shared too.'}));
  return targets;
}

/* The sync account's permission on a file, or null when the list can't be read. */
function setupGrant_(id, api) {
  let list;
  try { list = (api || Drive).Permissions.list(id, {fields: 'permissions(id,emailAddress,role,type)', supportsAllDrives: true}).permissions || []; }
  catch (err) { return null; }
  return list.find(p => p.type === 'user' && String(p.emailAddress || '').toLowerCase() === MCP_SYNC_ACCOUNT.toLowerCase()) || {};
}

/* shared: true, false, or null when it couldn't be checked; a register that isn't copied yet has no id. */
function setupShareCheck_(targets, api) {
  return targets.map(t => {
    if (!t.id) return Object.assign({}, t, {shared: false, grant: null, waiting: true});
    const grant = setupGrant_(t.id, api);
    const shared = grant === null ? null : (SETUP_RANK[grant.role] || 0) >= SETUP_RANK[t.role];
    return Object.assign({}, t, {shared: shared, grant: grant});
  });
}

function setupShareView_(checked) {
  return checked.map(t => ({key: t.key, name: t.name, url: t.url, role: t.role, why: t.why, shared: t.shared, waiting: !!t.waiting}));
}

function getSetupStatus() {
  const props = PropertiesService.getScriptProperties();
  const book = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID), ownId = book.getId();
  const describe = (row, key) => {
    const own = key === 'pipeline' ? ownId : '';
    const info = own ? null : setupDriveInfo_(setupFileId_(row.url));
    return {row: row.row, name: row.name, key: key || '', url: row.url, fileName: info ? info.name : '',
      state: setupLinkState_(row, info, own)};
  };
  const registers = setupLinkRows_(book, 'Registers', 'Register').rows.map(r => describe(r, setupRegisterKey_(r.name)));
  const templates = setupLinkRows_(book, 'Templates', 'Template').rows.map(r => describe(r, ''));
  const locations = setupLocations_(setupMade_(props));
  const request = JSON.parse(props.getProperty('mcp.request') || 'null');
  const devices = localDevices_(props);
  const shareTargets = setupShareView_(setupShareCheck_(setupShareTargets_(registers, ownId, locations)));
  if (setupShared_(props).done !== shareTargets.every(t => t.shared === true)) {
    props.setProperty('setup.shared', JSON.stringify({done: shareTargets.every(t => t.shared === true), at: Date.now()}));
  }
  const status = {
    pipeline: {name: book.getName(), url: book.getUrl(), starter: setupCleanName_(book.getName()) !== book.getName()},
    registers: registers,
    templates: templates,
    locations: locations,
    dropdowns: locations.domains.length ? setupDropdowns_(setupIds_(registers, ownId), locations) : [],
    shared: {account: MCP_SYNC_ACCOUNT, targets: shareTargets, done: shareTargets.length > 0 && shareTargets.every(t => t.shared === true)},
    skills: Object.assign({url: SETUP_SKILLS_URL}, JSON.parse(props.getProperty('setup.skills') || 'null') || {done: false}),
    mcp: {status: request ? request.status : ''},
    computers: {connected: devices.length, online: devices.filter(d => Date.now() - Number(d.seen || 0) < LOCAL_ONLINE_MS).length},
    folder: JSON.parse(props.getProperty('setup.folders') || 'null')
  };
  status.progress = setupProgress_(status);
  props.setProperty('setup.progress', JSON.stringify({done: status.progress.done, total: status.progress.total}));
  return status;
}

/* Whether each step is done: true, false, or 'partly' for access that was requested.
 * Connecting a computer is optional, so the count covers the other five. */
const SETUP_OPTIONAL = ['computer'];

function setupProgress_(status) {
  const open = list => list.some(f => f.state !== 'yours');
  const loc = status.locations;
  const steps = {
    files: !status.pipeline.starter && !open(status.registers) && !open(status.templates),
    folders: loc.domains.length > 0 && !loc.examples && !loc.missingLinks && !status.dropdowns.some(d => !d.matches),
    skills: status.skills.done === true,
    share: status.shared.done === true,
    mcp: status.mcp.status === 'granted' ? true : status.mcp.status === 'requested' ? 'partly' : false,
    computer: status.computers.connected > 0
  };
  const keys = Object.keys(steps).filter(k => !SETUP_OPTIONAL.includes(k));
  return {steps: steps, done: keys.filter(k => steps[k] === true).length, total: keys.length};
}

/* The count for the top bar, from the last full check. A new workspace is checked once. */
function getSetupProgress() {
  const saved = JSON.parse(PropertiesService.getScriptProperties().getProperty('setup.progress') || 'null');
  if (saved) return saved;
  const progress = getSetupStatus().progress;
  return {done: progress.done, total: progress.total};
}

function setupRootName_(value) {
  const name = String(value || '').trim() || 'Horology';
  if (name.length > 80 || /[\/\\]/.test(name)) throw Error('Use a short folder name without slashes.');
  return name;
}

function setupMakeFolder_(api, name, parent) {
  const resource = {name: name, mimeType: SETUP_FOLDER};
  if (parent) resource.parents = [parent];
  return api.Files.create(resource).id;
}

/* The folder this script made on an earlier run, or a new one with 01_Registers and 02_Templates. */
function setupFolders_(props, api, folderName) {
  const saved = JSON.parse(props.getProperty('setup.folders') || 'null');
  if (saved && setupDriveInfo_(saved.root, api)) return saved;
  const root = setupMakeFolder_(api, folderName, '');
  const folders = {root: root, registers: setupMakeFolder_(api, '01_Registers', root),
    templates: setupMakeFolder_(api, '02_Templates', root), url: 'https://drive.google.com/drive/folders/' + root};
  props.setProperty('setup.folders', JSON.stringify(folders));
  setupRemember_(props, [folders.root, folders.registers, folders.templates]);
  return folders;
}

/* Copies every starter file the Registers and Templates tabs still link to, and relinks the row
 * straight after each copy, so a failure part way leaves the finished rows pointing at the copies
 * and running it again copies only the rest. */
function copySetupFiles(request, driveApi) {
  const api = driveApi || Drive, props = PropertiesService.getScriptProperties();
  const folderName = setupRootName_(request && request.folderName);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw Error('Setup is already copying files. Try again in a minute.');
  try {
    const book = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID), ownId = book.getId();
    const copied = [], failed = [];
    let folders = null;
    [['Registers', 'Register', 'registers'], ['Templates', 'Template', 'templates']].forEach(([tabName, header, place]) => {
      const tab = setupLinkRows_(book, tabName, header);
      tab.rows.forEach(row => {
        if (tabName === 'Registers' && setupRegisterKey_(row.name) === 'pipeline') {
          if (setupFileId_(row.url) !== ownId) tab.tab.getRange(row.row, tab.column).setValue(setupFileUrl_(ownId, 'application/vnd.google-apps.spreadsheet'));
          return;
        }
        const info = setupDriveInfo_(setupFileId_(row.url), api);
        if (!setupFileId_(row.url)) return failed.push(row.name + ' has no link.');
        if (!info) return failed.push(row.name + ' could not be opened. Ask for the starter pack link again.');
        if (!setupNeedsCopy_(info)) return;
        folders = folders || setupFolders_(props, api, folderName);
        try {
          const copy = api.Files.copy({name: setupCleanName_(info.name), parents: [folders[place]]}, info.id, {supportsAllDrives: true});
          tab.tab.getRange(row.row, tab.column).setValue(setupFileUrl_(copy.id, info.mimeType));
          copied.push(setupCleanName_(info.name));
        } catch (err) { failed.push(row.name + ' could not be copied: ' + err.message); }
      });
    });
    const clean = setupCleanName_(book.getName());
    if (clean !== book.getName()) book.rename(clean);
    SpreadsheetApp.flush();
    clearListCache();
    return {copied: copied, failed: failed, folder: folders, status: getSetupStatus()};
  } finally { lock.releaseLock(); }
}

/* Replaces the Domain and Entity dropdown options with the domains and entities in Locations.
 * Other columns are sent back unchanged: updateTable replaces the whole column list. */
function updateSetupDropdowns(sheetsApi) {
  const result = setupSyncDropdowns_(sheetsApi);
  clearListCache();
  return {updated: result.updated, skipped: result.skipped, status: getSetupStatus()};
}

function setupSyncDropdowns_(sheetsApi) {
  const api = sheetsApi || Sheets, locations = setupLocations_();
  if (!locations.domains.length) throw Error('Add a Root folder row to Locations first.');
  const book = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID), ownId = book.getId();
  const registers = setupLinkRows_(book, 'Registers', 'Register').rows.map(r => {
    const key = setupRegisterKey_(r.name);
    return {key: key, url: r.url, state: key === 'pipeline' ? '' : setupLinkState_(r, setupDriveInfo_(setupFileId_(r.url)), '')};
  });
  const ids = setupIds_(registers, ownId);
  const updated = [], skipped = [];
  SETUP_DROPDOWN_BOOKS.forEach(key => {
    const label = SETUP_REGISTERS.find(r => r.key === key).label;
    if (!ids[key]) return skipped.push(label + ': copy it to your Drive first.');
    const table = setupTable_(ids[key], api);
    if (!table) return skipped.push(label + ': no table with a Domain column.');
    const columns = setupDropdownColumns_(table.columns, locations);
    api.Spreadsheets.batchUpdate({requests: [{updateTable: {table: {tableId: table.tableId, columnProperties: columns}, fields: 'columnProperties'}}]}, ids[key]);
    updated.push(label);
  });
  return {updated: updated, skipped: skipped};
}

function setupDropdownColumns_(columns, locations) {
  const lists = {Domain: locations.domains, Entity: locations.entities};
  return columns.map(c => {
    const values = lists[c.columnName];
    if (!values || !values.length || c.columnType !== 'DROPDOWN') return c;
    return Object.assign({}, c, {dataValidationRule: {condition: {type: 'ONE_OF_LIST', values: values.map(v => ({userEnteredValue: v}))}}});
  });
}

/* Shares each file the sync account still needs, with the access it needs and no email.
 * The script can only share files it made (drive.file); the rest are reported to share by hand. */
function shareSetupFiles(driveApi) {
  const api = driveApi || Drive, props = PropertiesService.getScriptProperties();
  const book = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID), ownId = book.getId();
  const registers = setupLinkRows_(book, 'Registers', 'Register').rows.map(r => {
    const key = setupRegisterKey_(r.name);
    return {key: key, url: r.url, state: key === 'pipeline' ? '' : setupLinkState_(r, setupDriveInfo_(setupFileId_(r.url), api), '')};
  });
  const checked = setupShareCheck_(setupShareTargets_(registers, ownId, setupLocations_(setupMade_(props))), api);
  const shared = [], failed = [];
  checked.forEach(t => {
    if (t.shared === true) return;
    if (!t.id) return failed.push(t.name + ': copy it to your Drive first.');
    try {
      if (t.grant && t.grant.id) api.Permissions.update({role: t.role}, t.id, t.grant.id, {supportsAllDrives: true});
      else api.Permissions.create({type: 'user', role: t.role, emailAddress: MCP_SYNC_ACCOUNT}, t.id, {sendNotificationEmail: false, supportsAllDrives: true});
      shared.push(t.name);
    } catch (err) {
      failed.push(t.name + ': ' + (/insufficient|not found|permission/i.test(err.message)
        ? 'Horology can only share files it made. Share this one from Drive.' : err.message));
    }
  });
  return {shared: shared, failed: failed, status: getSetupStatus()};
}

/* The skills live in Claude or Codex, out of the script's sight, so the owner marks this step. */
function setSetupSkills(done) {
  PropertiesService.getScriptProperties().setProperty('setup.skills', JSON.stringify(done ? {done: true, at: Date.now()} : {done: false}));
  return getSetupStatus();
}

/* Folder builder, used by the Folders page. The script may only create folders inside folders it made, because its Drive
 * access is limited to files it creates (drive.file). New domains go in the folder Copy to my Drive made.
 * Each new folder is created in Drive, added to Locations, and the dropdowns are updated to match. */
const SETUP_FOLDER_TYPES = ['Agent output', 'Agent reference', 'Node', 'Others'];

function setupMade_(props) {
  return JSON.parse(props.getProperty('setup.made') || '[]');
}

/* Kept to the last 200 IDs so the property stays under its 9 KB limit. */
function setupRemember_(props, ids) {
  const made = setupMade_(props);
  ids.forEach(id => { if (id && !made.includes(id)) made.push(id); });
  props.setProperty('setup.made', JSON.stringify(made.slice(-200)));
}

function setupLabel_(value, what) {
  const text = String(value || '').trim();
  if (!text) throw Error('Enter a name for the ' + what + '.');
  if (text.length > 60 || /[\/\\]/.test(text)) throw Error('Use a short ' + what + ' name without slashes.');
  if (/\(example\)/i.test(text)) throw Error('Leave "(Example)" out of your own names.');
  return text;
}

/* The next free number among the folders already in the parent: 03_Shop after 01_ and 02_. */
function setupFolderName_(label, siblings) {
  const next = siblings.reduce((max, name) => { const m = String(name).match(/^(\d+)_/); return m ? Math.max(max, +m[1]) : max; }, 0) + 1;
  return (next < 10 ? '0' : '') + next + '_' + label.replace(/\s+/g, '_');
}

function setupChildren_(api, parentId) {
  const result = api.Files.list({q: "'" + parentId + "' in parents and trashed = false and mimeType = '" + SETUP_FOLDER + "'",
    fields: 'files(name)', pageSize: 200, supportsAllDrives: true, includeItemsFromAllDrives: true});
  return (result.files || []).map(f => f.name);
}

/* For the Folders page: every Locations row with whether folders can be made inside it, and whether
 * the workspace folder exists yet (new domains are made in it). */
function getFolderBuilder() {
  const props = PropertiesService.getScriptProperties();
  return {ready: !!JSON.parse(props.getProperty('setup.folders') || 'null'), folders: setupLocations_(setupMade_(props)).folders};
}

/* The Locations values for a new row, from what it is and where it goes. Shared by creating a folder
 * and by adding one that already exists in Drive. label names a domain or business; a folder's Name
 * is set by the caller. */
function setupPlanRow_(rows, request, label) {
  const kind = request.kind;
  if (kind === 'domain') {
    if (rows.some(r => r.Kind === 'Root folder' && clean(r.Domain).toLowerCase() === label.toLowerCase())) throw Error('There is already a domain called ' + label + '.');
    return {parent: null, values: {Domain: label, Entity: '', Kind: 'Root folder', Parent: '', Type: 'Hub'}};
  }
  const parent = rows.find(r => r.row === Number(request.parentRow));
  if (!parent) throw Error('That folder is no longer in Locations. Refresh and try again.');
  if (kind === 'business') {
    // The entity name can differ from the folder's name; without one, the folder's name is used.
    const entity = setupLabel_(request.entity || label, 'entity');
    if (parent.Kind !== 'Root folder') throw Error('Add an entity straight inside a domain.');
    if (rows.some(r => r.Kind === 'Entity folder' && r.Domain === parent.Domain && clean(r.Entity).toLowerCase() === entity.toLowerCase())) throw Error(parent.Domain + ' already has an entity called ' + entity + '.');
    return {parent: parent, values: {Domain: parent.Domain, Entity: entity, Kind: 'Entity folder', Parent: parent.Name, Type: 'Node'}};
  }
  if (!SETUP_FOLDER_TYPES.includes(request.type)) throw Error('Choose what the folder is for.');
  if (parent.Kind === 'Root folder' && rows.some(r => r.Kind === 'Entity folder' && r.Domain === parent.Domain)) throw Error(parent.Domain + ' has entities, so add folders inside one of them.');
  return {parent: parent, values: {Domain: parent.Domain, Entity: parent.Entity, Kind: 'Subfolder', Parent: parent.Name, Type: request.type}};
}

function setupAppendRow_(table, values) {
  const at = Math.max(table.sheet.getLastRow(), 1) + 1;
  table.sheet.getRange(at, 1, 1, table.headers.length).setValues([table.headers.map(h => values[h] == null ? '' : values[h])]);
  SpreadsheetApp.flush();
  return at;
}

function addSetupFolder(request, driveApi, sheetsApi) {
  request = request || {};
  const api = driveApi || Drive, props = PropertiesService.getScriptProperties();
  const kind = request.kind;
  if (!['domain', 'business', 'folder'].includes(kind)) throw Error('Choose a domain, business or folder.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw Error('Another folder is being added. Try again in a moment.');
  try {
    const table = readFolderLocations(), rows = table.rows.map(r => Object.assign({row: r.row}, r.data));
    const label = setupLabel_(request.label || (kind === 'business' ? request.entity : ''), kind === 'domain' ? 'domain' : 'folder');
    const plan = setupPlanRow_(rows, request, label), values = plan.values;
    let parentId;
    if (kind === 'domain') parentId = setupFolders_(props, api, 'Horology').root;
    else {
      parentId = folderId(plan.parent.Location);
      if (!parentId || !setupMade_(props).includes(parentId)) throw Error(clean(plan.parent.Name) + ' was made outside the workspace, so folders can\'t be created inside it here. Create the folder in Drive, then add it with "Use a folder I already have".');
    }
    const siblings = setupChildren_(api, parentId);
    const name = setupFolderName_(label, siblings);
    if (siblings.includes(name)) throw Error('There is already a folder called ' + name + ' there.');
    const id = setupMakeFolder_(api, name, parentId);
    setupRemember_(props, [id]);
    values.Name = name;
    values.Location = 'https://drive.google.com/drive/folders/' + id;
    values.Purpose = String(request.purpose || '').trim().slice(0, 200);
    const row = setupAppendRow_(table, values);
    const warnings = setupAfterLocations_(sheetsApi);
    return {created: {name: name, url: values.Location, row: row}, warnings: warnings, status: getFolderBuilder()};
  } finally { lock.releaseLock(); }
}

/* For a folder that already exists in Drive: add its Locations row with its Drive name. Nothing is
 * created in Drive. The parent can be any listed folder, because the script makes nothing inside it. */
function addSetupFolderLink(request, driveApi, sheetsApi) {
  request = request || {};
  const kind = request.kind;
  if (!['domain', 'business', 'folder'].includes(kind)) throw Error('Choose a domain, business or folder.');
  const id = folderId(request.url);
  if (!id) throw Error('Paste a Drive folder link. It contains /folders/.');
  const info = setupDriveInfo_(id, driveApi);
  if (!info || info.mimeType !== SETUP_FOLDER) throw Error('That link is not a Drive folder you can open.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw Error('Another folder is being added. Try again in a moment.');
  try {
    const table = readFolderLocations(), rows = table.rows.map(r => Object.assign({row: r.row}, r.data));
    const listed = rows.find(r => folderId(r.Location) === id);
    if (listed) throw Error('That folder is already in Locations as ' + clean(listed.Name) + '.');
    const label = kind === 'folder' ? info.name : setupLabel_(request.label || info.name, kind);
    const values = setupPlanRow_(rows, request, label).values;
    values.Name = info.name;
    values.Location = 'https://drive.google.com/drive/folders/' + id;
    values.Purpose = String(request.purpose || '').trim().slice(0, 200);
    const row = setupAppendRow_(table, values);
    const warnings = setupAfterLocations_(sheetsApi);
    return {created: {name: info.name, url: values.Location, row: row}, warnings: warnings, status: getFolderBuilder()};
  } finally { lock.releaseLock(); }
}

/* Dropdowns follow Locations after every change made here. A failure is reported, not fatal. */
function setupAfterLocations_(sheetsApi) {
  clearCachedList('folderOverview');
  let warnings = [];
  try { warnings = setupSyncDropdowns_(sheetsApi).skipped; } catch (err) { warnings = ['The dropdowns were not updated: ' + err.message]; }
  clearListCache();
  return warnings;
}

/* For a folder made in Drive by hand: paste its link into its Locations row. */
function setSetupFolderLink(request) {
  request = request || {};
  const id = folderId(request.url);
  if (!id) throw Error('Paste a Drive folder link. It contains /folders/.');
  const info = setupDriveInfo_(id);
  if (!info || info.mimeType !== SETUP_FOLDER) throw Error('That link is not a Drive folder you can open.');
  const table = readFolderLocations(), record = table.rows.find(r => r.row === Number(request.row));
  if (!record) throw Error('That row is no longer in Locations. Refresh and try again.');
  table.sheet.getRange(record.row, table.headers.indexOf('Location') + 1).setValue('https://drive.google.com/drive/folders/' + id);
  SpreadsheetApp.flush();
  setupAfterLocations_();
  return getFolderBuilder();
}

/* The starter's example rows have no folders behind them, so removing them only changes Locations. */
function removeSetupExamples(sheetsApi) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw Error('Another change is running. Try again in a moment.');
  try {
    const table = readFolderLocations();
    const rows = table.rows.filter(r => /\(example\)/i.test(r.data.Domain) && !folderId(r.data.Location)).map(r => r.row).sort((a, b) => b - a);
    rows.forEach(row => table.sheet.deleteRow(row));
    SpreadsheetApp.flush();
    const remaining = readFolderLocations().rows.some(r => r.data.Kind === 'Root folder');
    const warnings = remaining ? setupAfterLocations_(sheetsApi) : [];
    if (!remaining) clearCachedList('folderOverview');
    return {removed: rows.length, warnings: warnings, status: getSetupStatus()};
  } finally { lock.releaseLock(); }
}
