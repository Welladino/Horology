// Offline tests: the decision rules, and the run against in-memory sheets. No Google access.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), path = require('node:path');
// The strategist last read the goals two days ago, so its weekly schedule is on time whatever today is.
const STRATEGIST_READ_ON = (d => (d.setDate(d.getDate() - 2), String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear()))(new Date());
const dir = path.join(__dirname, '../src');
const source = fs.readdirSync(dir).filter(n => n.endsWith('.js')).sort().map(n => fs.readFileSync(path.join(dir, n), 'utf8')).join('\n');

// Google's date helpers, for the two formats the script uses.
const Utilities = {
  formatDate: (date, zone, format) => { const [y, m, d] = new Intl.DateTimeFormat('en-CA', {timeZone: zone}).format(date).split('-'); return format === 'dd/MM/yyyy' ? d + '/' + m + '/' + y : y + '-' + m + '-' + d; },
  parseDate: text => { const [y, m, d] = text.split('-').map(Number); return new Date(y, m - 1, d); }
};
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

function load(extra = {}) {
  const ctx = vm.createContext({Utilities, console: {log: () => {}}, Date, JSON, Object, Array, String, Error, ...extra});
  vm.runInContext(source, ctx);
  return ctx;
}

const item = (o = {}) => ({'ID': '42', 'Status': 'Awaiting decision', 'Stage': 'Stage 2', 'Review stage': 'Investigation proposal',
  'Agent status': 'No action', 'Agent type': 'Claude Code', 'Current decision ID': 'D-3', ...o});
const decision = (o = {}) => ({'Decision ID': 'D-3', 'Pipeline ID': '42', 'Status': 'accepted', 'Review stage': 'Investigation proposal',
  'Rework instructions': '', ...o});

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('PASS ' + name); }
const {decide, revise} = load();

test('accepting a Stage 1 review approves the item and makes it Ready', () => {
  const r = decide(item(), [decision()]);
  assert.equal(r.transition, 'accept-stage-1');
  assert.deepEqual({...r.set}, {'Status': 'Approved', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
});
test('accepting a Stage 3 review completes it without queuing more work', () => {
  const r = decide(item({'Stage': 'Stage 4', 'Review stage': 'Specialist deliverable'}), [decision({'Review stage': 'Specialist deliverable'})]);
  assert.deepEqual({...r.set}, {'Status': 'Completed', 'Stage': 'Stage 4', 'Agent status': 'No action'});
});
test('rework returns to the reviewed stage and needs instructions', () => {
  assert.match(decide(item(), [decision({'Status': 'rework'})]).error, /Rework instructions/);
  const r = decide(item({'Review stage': 'Specialist deliverable'}), [decision({'Status': 'Rework', 'Review stage': 'Specialist deliverable', 'Rework instructions': 'Add costs'})]);
  assert.deepEqual({...r.set}, {'Status': 'Rework', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
});
test('park and reject stop the item', () => {
  assert.equal(decide(item(), [decision({'Status': 'parked'})]).set['Status'], 'Parked');
  assert.equal(decide(item(), [decision({'Status': 'rejected'})]).set['Agent status'], 'No action');
  assert.equal(decide(item({'Stage': 'Stage 4', 'Review stage': 'Specialist deliverable'}), [decision({'Status': 'parked', 'Review stage': 'Specialist deliverable'})]).set['Stage'], 'Stage 4');
});
test('Manual and Unassigned items are never made Ready', () => {
  assert.equal(decide(item({'Agent type': 'Manual'}), [decision()]).set['Agent status'], 'No action');
  assert.equal(decide(item({'Agent type': 'Unassigned'}), [decision({'Status': 'rework', 'Rework instructions': 'x'})]).set['Agent status'], 'No action');
  assert.equal(decide(item({'Agent type': 'Codex'}), [decision()]).set['Agent status'], 'Ready');
  assert.equal(decide(item({'Agent type': 'ChatGPT Work'}), [decision()]).set['Agent status'], 'Ready');
  assert.equal(decide(item({'Agent type': 'Hermes'}), [decision()]).set['Agent status'], 'Ready');
});
test('only items still awaiting a decision are touched, so nothing is applied twice', () => {
  assert.ok(decide(item({'Status': 'Approved'}), [decision()]).skip);
  assert.ok(decide(item({'Status': 'Researching'}), [decision()]).skip);
});
test('undecided proposals are skipped', () => {
  assert.ok(decide(item(), [decision({'Status': 'proposed'})]).skip);
});
test('only the current decision counts, and it must match the item', () => {
  assert.match(decide(item({'Current decision ID': ''}), [decision()]).error, /no Current decision ID/);
  assert.match(decide(item(), [decision({'Decision ID': 'D-9'})]).error, /No Decision Register row D-3/);
  assert.match(decide(item(), [decision(), decision()]).error, /Duplicate/);
  assert.match(decide(item(), [decision({'Pipeline ID': '7'})]).error, /belongs to Pipeline 7/);
  assert.match(decide(item({'Review stage': 'Specialist deliverable'}), [decision()]).error, /reviewing Specialist deliverable/);
  assert.match(decide(item(), [decision({'Review stage': 'Stage 2'})]).error, /Review stage/);
});

test('a Stage 4 item is Completed with its Specialist deliverable decision still open', () => {
  const done = (o = {}) => item({'Status': 'Completed', 'Stage': 'Stage 4', 'Review stage': 'Specialist deliverable', ...o});
  const deliverable = (o = {}) => decision({'Review stage': 'Specialist deliverable', ...o});
  assert.ok(decide(done(), [deliverable({'Status': 'proposed'})]).skip);
  // Accepting changes nothing, so the item is not rewritten on every check.
  const accepted = decide(done(), [deliverable()]);
  assert.match(accepted.skip, /already applied/);
  assert.equal(accepted.decision, 'D-3');
  assert.equal(accepted.transition, 'accept-stage-3');
  // Rework, park and reject reopen it.
  assert.deepEqual({...decide(done(), [deliverable({'Status': 'rework', 'Rework instructions': 'Add costs'})]).set},
    {'Status': 'Rework', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
  assert.deepEqual({...decide(done(), [deliverable({'Status': 'parked'})]).set},
    {'Status': 'Parked', 'Stage': 'Stage 4', 'Agent status': 'No action'});
  assert.equal(decide(done(), [deliverable({'Status': 'rejected'})]).set['Status'], 'Rejected');
});
test('a finished implementation is Completed at Stage 4 and its decision can send it back to Stage 3', () => {
  // Item 69 (04/11/2026): the implementation route ends like the investigation route.
  const done = (o = {}) => item({'Type': 'Enhancement', 'Status': 'Completed', 'Stage': 'Stage 4',
    'Review stage': 'Specialist deliverable', ...o});
  const deliverable = (o = {}) => decision({'Review stage': 'Specialist deliverable', ...o});
  assert.match(decide(done(), [deliverable()]).skip, /already applied/);
  const rework = decide(done(), [deliverable({'Status': 'rework', 'Rework instructions': 'Cover the digest too'})]);
  assert.equal(rework.transition, 'rework');
  assert.deepEqual({...rework.set}, {'Status': 'Rework', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
  assert.ok(load().readyStatuses("Enhancement").includes("Rework"));
  assert.deepEqual({...decide(done({'Agent type': 'Manual'}), [deliverable({'Status': 'rework', 'Rework instructions': 'x'})]).set},
    {'Status': 'Rework', 'Stage': 'Stage 3', 'Agent status': 'No action'});
  assert.deepEqual({...decide(done(), [deliverable({'Status': 'parked'})]).set},
    {'Status': 'Parked', 'Stage': 'Stage 4', 'Agent status': 'No action'});
});
test('a Completed item without an open Stage 4 review is left alone, without errors', () => {
  // Items finished before Stage 4 had its own decision still point at their Stage 2 decision.
  assert.match(decide(item({'Status': 'Completed', 'Stage': 'Stage 4', 'Review stage': 'Specialist deliverable'}),
    [decision()]).skip, /is for Investigation proposal/);
  assert.ok(decide(item({'Status': 'Completed', 'Stage': 'Stage 4', 'Review stage': 'Specialist deliverable',
    'Current decision ID': ''}), [decision()]).skip);
  // A finished implementation (Completed at Stage 3) has no open review.
  assert.ok(decide(item({'Status': 'Completed', 'Stage': 'Stage 3', 'Review stage': 'Implementation question'}),
    [decision({'Status': 'parked', 'Review stage': 'Implementation question'})]).skip);
});
test('revise moves a decided item as the new outcome would from review', () => {
  const approved = item({'Status': 'Approved', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
  const r = revise(approved, decision(), 'parked');
  assert.equal(r.transition, 'revise');
  assert.deepEqual({...r.set}, {'Status': 'Parked', 'Stage': 'Stage 2', 'Agent status': 'No action'});
  const done = item({'Status': 'Completed', 'Stage': 'Stage 4', 'Review stage': 'Specialist deliverable'});
  assert.deepEqual({...revise(done, decision({'Review stage': 'Specialist deliverable'}), 'rework').set},
    {'Status': 'Rework', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
  const parked = item({'Status': 'Parked', 'Agent type': 'Manual'});
  assert.deepEqual({...revise(parked, decision({'Status': 'parked'}), 'accepted').set},
    {'Status': 'Approved', 'Stage': 'Stage 3', 'Agent status': 'No action'});
});
test('revise needs the item\'s current decided decision and no open run or review', () => {
  const approved = item({'Status': 'Approved'});
  assert.match(revise(approved, decision({'Decision ID': 'D-1'}), 'parked').error, /not the item/);
  assert.match(revise(approved, decision({'Status': 'proposed'}), 'parked').error, /only a decided decision/);
  assert.match(revise(item(), decision(), 'parked').error, /Awaiting decision; it can be revised only/);
  assert.match(revise(item({'Status': 'Researching'}), decision(), 'parked').error, /Researching/);
  assert.match(revise(approved, decision(), 'proposed').error, /Unknown outcome/);
  assert.match(revise(approved, decision({'Pipeline ID': '7'}), 'parked').error, /belongs to Pipeline 7/);
});

test('answering an Implementation question resumes the item at Stage 3, In progress and Ready', () => {
  const asked = item({'Stage': 'Stage 3', 'Review stage': 'Implementation question'});
  const answer = decision({'Review stage': 'Implementation question'});
  const r = decide(asked, [answer]);
  assert.equal(r.transition, 'resume-implementation');
  assert.deepEqual({...r.set}, {'Status': 'In progress', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
  assert.equal(decide({...asked, 'Agent type': 'Manual'}, [answer]).set['Agent status'], 'No action');
  assert.deepEqual({...decide(asked, [decision({'Status': 'rework', 'Review stage': 'Implementation question',
    'Rework instructions': 'Use the smaller option'})]).set}, {'Status': 'Rework', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
  assert.deepEqual({...decide(asked, [decision({'Status': 'parked', 'Review stage': 'Implementation question'})]).set},
    {'Status': 'Parked', 'Stage': 'Stage 3', 'Agent status': 'No action'});
  assert.equal(decide(asked, [decision({'Status': 'rejected', 'Review stage': 'Implementation question'})]).set['Status'], 'Rejected');
});
test('an item In progress is a run in progress: no decision is applied and it cannot be revised', () => {
  assert.ok(decide(item({'Status': 'In progress', 'Stage': 'Stage 3'}), [decision()]).skip);
  assert.match(revise(item({'Status': 'In progress'}), decision(), 'parked').error, /In progress/);
  const parked = item({'Status': 'Parked', 'Stage': 'Stage 3', 'Review stage': 'Implementation question'});
  assert.deepEqual({...revise(parked, decision({'Status': 'parked', 'Review stage': 'Implementation question'}), 'accepted').set},
    {'Status': 'In progress', 'Stage': 'Stage 3', 'Agent status': 'Ready'});
});
test('Type chooses the route; Fix takes the implementation route', () => {
  const ctx = load(), {itemRoute, readyStatuses} = ctx;
  assert.ok(vm.runInContext('ITEM_OPTIONS.Type', ctx).includes('Fix'));
  for (const type of ['Feature', 'Enhancement', 'Refactor', 'Fix']) assert.equal(itemRoute(type), 'implementation');
  for (const type of ['Idea', 'Research', 'Direction', 'Plan', '']) assert.equal(itemRoute(type), 'investigation');
  assert.ok(readyStatuses('Fix').includes('In progress'));
  assert.ok(!readyStatuses('Research').includes('In progress'));
});

// The run, against fake workbooks.
function sheet(rows) {
  const writes = [];
  return {rows, writes, getSheetId: () => 2040100901, getLastColumn: () => rows[0].length,
    getDataRange: () => ({getDisplayValues: () => rows.map(r => r.map(String)),
      getValues: () => rows.map(r => r.slice())}),
    getRange: (r, c, h, w) => ({
      getDisplayValues: () => rows.slice(r - 1, r - 1 + (h || 1))
        .map(row => row.slice(c - 1, c - 1 + (w || 1)).map(String)),
      getDataValidation: () => null,
      setValue: v => { writes.push([r, c, v]); rows[r - 1][c - 1] = v; },
      setValues: values => { writes.push([r, c, values[0]]); rows[r - 1] = values[0]; }
    })};
}
function workbooks() {
  const pipeline = sheet([
    ['ID', 'Title', 'Status', 'Stage', 'Review stage', 'Agent status', 'Agent type', 'Current decision ID', 'Updated'],
    ['42', 'Pricing', 'Awaiting decision', 'Stage 2', 'Investigation proposal', 'No action', 'Claude Code', 'D-3', ''],
    ['43', 'Brand', 'Awaiting decision', 'Stage 2', 'Investigation proposal', 'No action', 'Codex', 'D-4', ''],
    ['44', 'Old', 'Researching', 'Investigation proposal', '', 'No action', 'Codex', 'D-1', '']]);
  const register = sheet([
    ['Decision ID', 'Pipeline ID', 'Status', 'Review stage', 'Rework instructions', 'Decision Date'],
    ['D-1', '44', 'accepted', 'Investigation proposal', '', '2026-10-01'],
    ['D-3', '42', 'accepted', 'Investigation proposal', '', ''],
    ['D-4', '43', 'proposed', 'Investigation proposal', '', '']]);
  const registers = sheet([['Register', 'Location', 'Use'],
    ['Horology — Pipeline', 'https://docs.google.com/spreadsheets/d/P/edit', ''],
    ['Horology — Decision Register', 'https://docs.google.com/spreadsheets/d/D/edit', '']]);
  const books = {P: {Master: pipeline, Registers: registers}, D: {Master: register}};
  const book = id => ({getId: () => id, getSpreadsheetTimeZone: () => ZONE, getSheetByName: n => books[id][n] || null});
  const lock = {released: false, tryLock: () => true, releaseLock() { this.released = true; }};
  const ctx = load({SpreadsheetApp: {openById: book, getActiveSpreadsheet: () => book('P')},
    LockService: {getScriptLock: () => lock}});
  vm.runInContext("DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID = 'P';", ctx);
  return {ctx, pipeline, register, registers, lock};
}

test('preview reports what would change and writes nothing', () => {
  const w = workbooks();
  const out = w.ctx.previewDecisions();
  assert.equal(out.length, 1);
  assert.equal(out[0].pipelineId, '42');
  assert.equal(out[0].applied, false);
  assert.deepEqual(w.pipeline.writes, []);
  assert.ok(w.lock.released);
});
test('apply writes the item, dates it, and is not repeated on the next run', () => {
  const w = workbooks();
  w.ctx.applyDecisions();
  assert.deepEqual(w.pipeline.rows[1].slice(2, 6), ['Approved', 'Stage 3', 'Investigation proposal', 'Ready']);
  assert.ok(w.pipeline.rows[1][8] instanceof Date);
  assert.ok(w.register.rows[2][5] instanceof Date);  // Decision Date filled in
  assert.equal(w.register.rows[1][5], '2026-10-01');  // an existing date is kept
  assert.deepEqual(w.pipeline.rows[2].slice(2, 6), ['Awaiting decision', 'Stage 2', 'Investigation proposal', 'No action']);
  assert.equal(w.pipeline.rows[3][2], 'Researching');  // an old accepted decision is never replayed
  const before = w.pipeline.writes.length;
  assert.equal(w.ctx.applyDecisions().length, 0);
  assert.equal(w.pipeline.writes.length, before);
});
test('dates follow the Pipeline\'s time zone, not the script\'s', () => {
  const ctx = load({SpreadsheetApp: {openById: () => ({getSpreadsheetTimeZone: () => 'Pacific/Kiritimati', getSheetByName: () => null})}});
  vm.runInContext("DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID = 'P';", ctx);
  // 23:30 UTC is already the next day at UTC+14.
  assert.equal(ctx.displayDate(new Date('2026-12-28T23:30:00Z')), '29/12/2026');
  assert.equal(ctx.today().getHours(), 0);
});
test('ENABLE_WRITES false makes apply a preview', () => {
  const w = workbooks();
  vm.runInContext('DECISIONS_CONFIG.ENABLE_WRITES=false;', w.ctx);
  w.ctx.applyDecisions();
  assert.deepEqual(w.pipeline.writes, []);
});
test('a missing column stops the run before any write', () => {
  const w = workbooks();
  w.pipeline.rows[0][7] = 'Decision';
  assert.throws(() => w.ctx.applyDecisions(), /Missing column Current decision ID/);
  assert.deepEqual(w.pipeline.writes, []);
  assert.ok(w.lock.released);
});

test('the Decision Register is found on the bound Pipeline\'s Registers tab', () => {
  const w = workbooks();
  assert.deepEqual({...w.ctx.registerIds()}, {PIPELINE_ID: 'P', DECISIONS_ID: 'D'});
});
test('a missing or duplicated Decision Register row stops the run before any write', () => {
  const w = workbooks();
  w.registers.rows.push(['Old Decision Register', 'https://docs.google.com/spreadsheets/d/X/edit', '']);
  assert.throws(() => w.ctx.applyDecisions(), /exactly one row/);
  w.registers.rows.splice(2, 2);
  assert.throws(() => w.ctx.applyDecisions(), /found 0/);
  assert.deepEqual(w.pipeline.writes, []);
});

// CacheService's user cache, with its 100 KB per-value limit (counted in UTF-8 bytes).
function fakeCache() {
  const store = {};
  const put = (k, v) => {
    assert.ok(Buffer.byteLength(v) <= 100 * 1024, 'cache value over 100 KB: ' + k);
    store[k] = v;
  };
  return {store, get: k => store[k] ?? null, put, putAll: o => Object.keys(o).forEach(k => put(k, o[k])),
    getAll: ks => Object.fromEntries(ks.filter(k => k in store).map(k => [k, store[k]])),
    remove: k => { delete store[k]; }, removeAll: ks => ks.forEach(k => { delete store[k]; })};
}
function webWorkbooks(tabs = {}) {
  const pipeline = sheet([
    ['ID','Title','Status','Stage','Review stage','Agent status','Agent type','Current decision ID','Updated',
      'Next step / Research question','Domain','Entity','Type','Run location','Summary / Why','Revisit trigger'],
    ['14','TF-IDF and SERP-grounded drafting','Awaiting decision','Stage 2','Investigation proposal','No action','Codex','1','','','Article Aggregator','','Research','Local','',''],
    ['22','Audience lists','Completed','Stage 4','Specialist deliverable','No action','Codex','4','','','Article Aggregator','','Direction','Local','','']]);
  const register = sheet([
    ['Decision ID','Pipeline ID','Pipeline title','Domain','Review stage','Question','Decision','Reason',
      'Status','Decision Date','Research Links','Rework instructions','Review source'],
    ['1','14','TF-IDF and SERP-grounded drafting','Article Aggregator','Investigation proposal',
      'Which content feature?','Proposed: run a measurement spike (Option B). Build TF-IDF term gap (Option C).',
      'The pilot has not shown a gap.','proposed','','https://docs.google.com/document/d/evidence-memo-1/edit','',''],
    ['3','22','Audience lists','Article Aggregator','Investigation proposal',
      'Should we own sending?','Accepted: delegate sending.','Keep scope narrow.',
      'accepted','2026-10-19','','',''],
    ['4','22','Audience lists','Article Aggregator','Specialist deliverable',
      'Should we own sending?','Accepted: stay ESP-delegated (Option A).','No pilot demand.',
      'accepted','2026-10-20','','','']]);
  const registers = sheet([['Register','Location'],['Horology — Decision Register','https://docs.google.com/spreadsheets/d/D/edit']]);
  const domains = sheet(tabs.domains || [['Domain','Entities'],['Article Aggregator',''],['Horology','']]);
  const books = {P:{Master:pipeline,Registers:registers,Domains:domains},D:{Master:register}};
  if (tabs.options) books.D.Options = sheet(tabs.options);
  if (tabs.steps) books.P.Steps = sheet(tabs.steps);
  if (tabs.proposals) books.P.Proposals = sheet(tabs.proposals);
  if (tabs.goals) books.P.Goals = sheet(tabs.goals);
  const book = id => {
    const key = id;
    return {getId:()=>key,getSpreadsheetTimeZone:()=>ZONE,getSheetByName:n=>books[key][n]||null};
  };
  const lock = {tryLock:()=>true,releaseLock:()=>{}};
  const cache = fakeCache(), opened = [], props = {};
  const ctx = load({SpreadsheetApp:{openById:id => { opened.push(id); return book(id); },getActiveSpreadsheet:()=>null,
    DataValidationCriteria:{VALUE_IN_LIST:'list'}},
    LockService:{getScriptLock:()=>lock}, CacheService:{getUserCache:()=>cache},
    PropertiesService:{getScriptProperties:()=>({getProperty:key=>props[key]||null})}});
  vm.runInContext("DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID = 'P';", ctx);
  return {ctx,pipeline,register,cache,opened,books,props};
}

test('web review lists current proposals and recent decisions without adding tabs', () => {
  const w = webWorkbooks(), dashboard = w.ctx.getReviewDashboard();
  assert.equal(dashboard.pending.map(r=>r.id).join(','), '1');
  assert.equal(dashboard.recent.map(r=>r.id).join(','), '4,3');
  // The list carries summaries only; the full record comes when a decision is opened.
  assert.deepEqual(Object.keys(dashboard.pending[0]).sort(),
    ['date','domain','editable','entity','id','pipelineId','question','stage','status','title']);
  // Age in the inbox: the Decision Date once decided, else the item's Updated date.
  assert.equal(dashboard.recent[0].date, '2026-10-20');
  w.pipeline.rows[1][8] = '28/10/2026';
  assert.equal(w.ctx.getReviewDashboard({fresh:true}).pending[0].date, '28/10/2026');
  const record = w.ctx.getDecisionReview('1');
  assert.equal(record.options.map(o=>o.code).join(','), 'B,C');
  assert.equal(record.links.length, 1);
  assert.equal(record.editable, true);
  assert.equal(w.ctx.getDecisionReview('3').editable, false);
  assert.throws(() => w.ctx.getDecisionReview('99'), /Expected one Decision ID 99; found 0/);
});
test('lists are cached briefly, in chunks under 100 KB, and Refresh reads the sheets again', () => {
  const w = webWorkbooks();
  assert.equal(w.ctx.getReviewDashboard().cachedAt, 0);
  w.register.rows[3][5] = 'Changed in the sheet';
  const cached = w.ctx.getReviewDashboard();
  assert.ok(cached.cachedAt > 0);
  assert.equal(cached.recent[0].question, 'Should we own sending?');
  assert.equal(w.ctx.getReviewDashboard({fresh: true}).recent[0].question, 'Changed in the sheet');
  // A list larger than one cache value is split; every chunk stays under the limit (fakeCache checks it).
  for (let i = 0; i < 400; i++)
    w.pipeline.rows.push([String(100 + i), 'Item ' + i + ' – ' + '€'.repeat(150), 'Inbox', 'Stage 0', '', 'No action',
      'Codex', '', '', '', 'Horology', '', 'Idea', 'Local', 'Ünïcode reason '.repeat(30), '']);
  const pipeline = fresh => w.ctx.getRows({tables: ['pipeline'], fresh}).tables.pipeline;
  assert.equal(pipeline(true).rows.length, 402);
  assert.ok(Object.keys(w.cache.store).filter(k => k.startsWith('rows:pipeline:')).length > 1);
  assert.equal(pipeline().rows.length, 402);
  assert.ok(pipeline().cachedAt > 0);
});
test('the goal link is read from Goal link', () => {
  const w = webWorkbooks();
  assert.equal(w.ctx.goalLink({'Goal link': ' https://app.clickup.com/t/a '}), 'https://app.clickup.com/t/a');
  assert.equal(w.ctx.getPipelineItem('22')['Goal link'], '');
});

const PROPOSAL_HEAD = ['Proposal ID','Created','Source','Kind','Goal link','Domain','Entity','Title','Why','Evidence',
  'Suggested type','Suggested agent','Pipeline ID','Status','Decided','Reason'];
const GOAL_A = 'https://app.clickup.com/t/abc', GOAL_B = 'https://www.notion.so/team/Store-123';
function goalWorkbooks() {
  const w = webWorkbooks({proposals: [PROPOSAL_HEAD,
    ['7','10/12/2026','strategist','Gap',GOAL_A,'Horology','','Draft the onboarding emails','Nothing covers the emails.',
      'https://docs.google.com/document/d/doc212/edit\n#43 Onboarding','Research','Claude Code','','Proposed','',''],
    ['8','10/12/2026','strategist','Missing link',GOAL_B,'Article Aggregator','','Link #14 to the store goal','#14 is about it.','',
      '','','14','Proposed','',''],
    ['9','09/12/2026','W-4 Competitor pricing','New watcher','','Horology','','Watch competitor prices','Prices move monthly.','',
      '','','','Proposed','',''],
    ['5','01/12/2026','strategist','Gap',GOAL_A,'Horology','','Paid ads test','No budget.','','Research','Codex','','Rejected','02/12/2026','No ad budget']],
    goals: [['Goal link','Name','Due','Status','Read on'],[GOAL_A + '?view=1','Launch onboarding','31/01/2027','in progress',STRATEGIST_READ_ON]]});
  w.pipeline.rows[0].push('Goal link','Created','Link type','URL','GitHub branch');
  w.pipeline.rows[1].push(GOAL_A,'','','','');
  w.pipeline.rows[2].push('','','','','');
  return w;
}
test('approving a Gap adds an Inbox item with its Goal link and records the new Pipeline ID', () => {
  const w = goalWorkbooks();
  const done = w.ctx.decideProposal({id: '7', action: 'approve', edits: {Title: 'Draft the onboarding email sequence'}});
  assert.equal(done.pipelineId, '23');
  const master = w.pipeline.rows, head = master[0], added = master.find(r => r[0] === '23');
  assert.equal(added[head.indexOf('Title')], 'Draft the onboarding email sequence');
  assert.equal(added[head.indexOf('Status')], 'Inbox');
  assert.equal(added[head.indexOf('Goal link')], GOAL_A);
  assert.match(added[head.indexOf('Summary / Why')], /From proposal P-7 \(strategist\)/);
  const row = w.books.P.Proposals.rows.find(r => r[0] === '7');
  assert.equal(row[PROPOSAL_HEAD.indexOf('Status')], 'Approved');
  assert.equal(row[PROPOSAL_HEAD.indexOf('Pipeline ID')], '23');
  assert.throws(() => w.ctx.decideProposal({id: '7', action: 'approve'}), /P-7 is already approved/);
});
test('Missing link writes the Goal link onto the item; watcher kinds return a prompt; rejects need a reason', () => {
  const w = goalWorkbooks();
  assert.throws(() => w.ctx.decideProposal({id: '8', action: 'approve'}), /#14 already has a different Goal link/);
  w.pipeline.rows[1][w.pipeline.rows[0].indexOf('Goal link')] = '';
  w.ctx.decideProposal({id: '8', action: 'approve'});
  const head = w.pipeline.rows[0];
  assert.equal(w.pipeline.rows.find(r => r[0] === '14')[head.indexOf('Goal link')], GOAL_B);
  const watcher = w.ctx.decideProposal({id: '9', action: 'approve'});
  assert.match(watcher.prompt, /horology-watcher-setup skill to set up a new watcher, from Horology proposal P-9/);
  assert.throws(() => w.ctx.decideProposal({id: '9', action: 'reject'}), /Say why/);
  const w2 = goalWorkbooks();
  w2.ctx.decideProposal({id: '9', action: 'reject', reason: 'Not now'});
  const row = w2.books.P.Proposals.rows.find(r => r[0] === '9');
  assert.equal(row[PROPOSAL_HEAD.indexOf('Status')], 'Rejected');
  assert.equal(row[PROPOSAL_HEAD.indexOf('Reason')], 'Not now');
  assert.throws(() => w2.ctx.decideProposal({id: 'x', action: 'approve'}), /Choose a proposal/);
});
test('a Goal link must be one https address', () => {
  const w = webWorkbooks();
  assert.equal(w.ctx.goalLinkError(''), '');
  assert.equal(w.ctx.goalLinkError(GOAL_A), '');
  assert.match(w.ctx.goalLinkError('javascript:alert(1)'), /https/);
  assert.match(w.ctx.goalLinkError('https://a b'), /https/);
});
test('a proposal can\'t be decided in a workbook without the Proposals tab', () => {
  assert.throws(() => webWorkbooks().ctx.decideProposal({id: '1', action: 'approve'}), /no Proposals tab/);
});
test('every write from the page clears the cached lists', () => {
  const w = webWorkbooks();
  const fill = () => { w.ctx.getReviewDashboard(); w.ctx.getRows({tables: ['pipeline']}); assert.ok(w.cache.store.reviewDashboard && w.cache.store['rows:pipeline']); };
  const cleared = () => assert.ok(!w.cache.store.reviewDashboard && !w.cache.store['rows:pipeline']);
  fill();
  w.ctx.submitDecisionReview({decisionId:'1',version:w.ctx.getDecisionReview('1').version,action:'rework',note:'More detail.'});
  cleared(); fill();
  w.ctx.updatePipelineItemFromWeb({pipelineId:'22',version:w.ctx.getPipelineItem('22').version,fields:{Title:'Renamed'}});
  cleared(); fill();
  w.ctx.addPipelineItemFromWeb({Title:'New idea',Domain:'Horology',Type:'Idea','Agent status':'No action','Agent type':'Unassigned'});
  cleared(); fill();
  assert.throws(() => w.ctx.updatePipelineItemFromWeb({pipelineId:'22',version:'old',fields:{}}), /changed since/);
  cleared();  // also cleared when a save is refused: the page reloads what changed
});
test('a request opens each workbook once', () => {
  const w = webWorkbooks({steps: [['Pipeline ID','Step','Task']], options: [['Decision ID','Code','Summary','Recommended']]});
  w.ctx.getDecisionReview('1');
  assert.deepEqual([...new Set(w.opened)].length, w.opened.length);
});
test('web review accepts a different option and applies the Pipeline transition immediately', () => {
  const w = webWorkbooks(), version = w.ctx.getDecisionReview('1').version;
  const result = w.ctx.submitDecisionReview({decisionId:'1',version,action:'accepted',
    optionCode:'C',wording:'Accepted: build TF-IDF term gap (Option C), after a pilot check.',
    note:'The pilot now needs this feature.'});
  assert.equal(result.saved,true);
  assert.equal(result.applied,true);
  assert.equal(w.register.rows[1][8],'accepted');
  assert.match(w.register.rows[1][7], /User reason for Option C/);
  assert.equal(w.pipeline.rows[1][2],'Approved');
  assert.equal(w.pipeline.rows[1][3],'Stage 3');
});
test('web review offers a Completed Stage 4 item\'s proposed decision: accept keeps it, rework reopens it', () => {
  const proposed = () => { const w = webWorkbooks(); w.register.rows[3][8] = 'proposed'; return w; };
  let w = proposed();
  assert.equal(w.ctx.getReviewDashboard().pending.map(r=>r.id).join(','), '1,4');
  let record = w.ctx.getDecisionReview('4');
  assert.equal(record.editable, true);
  assert.equal(record.itemStatus, 'Completed');
  const kept = w.ctx.submitDecisionReview({decisionId:'4',version:record.version,action:'accepted',
    optionCode:'A',wording:'Accepted: stay ESP-delegated (Option A).',note:'Fine as it is.'});
  assert.equal(kept.applied, true);
  assert.equal(kept.warning, '');
  assert.equal(w.register.rows[3][8], 'accepted');
  assert.deepEqual(w.pipeline.writes, []);
  w = proposed(); record = w.ctx.getDecisionReview('4');
  w.ctx.submitDecisionReview({decisionId:'4',version:record.version,action:'rework',note:'Add the costs.'});
  assert.deepEqual(w.pipeline.rows[2].slice(2, 6), ['Rework','Stage 3','Specialist deliverable','Ready']);
});
test('web review rejects stale proposals and requires a reason for an alternative', () => {
  const w = webWorkbooks(), version = w.ctx.getDecisionReview('1').version;
  assert.throws(()=>w.ctx.submitDecisionReview({decisionId:'1',version:'old',action:'accepted',
    optionCode:'B',wording:'Accepted: measurement spike.'}),/changed since/);
  assert.throws(()=>w.ctx.submitDecisionReview({decisionId:'1',version,action:'accepted',
    optionCode:'C',wording:'Accepted: build TF-IDF term gap.'}),/short reason/);
  assert.deepEqual(w.register.writes,[]);
});
test('web review requires rework instructions and records them before status', () => {
  const w = webWorkbooks(), version = w.ctx.getDecisionReview('1').version;
  assert.throws(()=>w.ctx.submitDecisionReview({decisionId:'1',version,action:'rework',note:''}),/instructions/);
  const result = w.ctx.submitDecisionReview({decisionId:'1',version,action:'rework',note:'Compare pilot drafts.'});
  assert.equal(result.applied,true);
  assert.equal(w.register.rows[1][11],'Compare pilot drafts.');
  assert.equal(w.register.rows[1][8],'rework');
  assert.equal(w.pipeline.rows[1][2],'Rework');
});
const DECISION_6 = 'Proposed (Option B): lead with intermediate lifters. Positioning: mechanism-first. ' +
  'Alternatives: A lead with beginners; C lead with coaches as a paid research review; park; reject.';
test('without Options rows, options come from the text, including lettered alternatives', () => {
  const w = webWorkbooks();
  w.register.rows[1][6] = DECISION_6;
  const options = w.ctx.getDecisionReview('1').options;
  assert.equal(options.map(o => o.code).join(','), 'A,B,C');
  assert.equal(options.find(o => o.recommended).code, 'B');
  assert.equal(options[0].context, 'lead with beginners');
  const five = w.ctx.proposalOptions('Proposed: approve stages 1–2 only (Option A): interviews. ' +
    'Alternatives: B approve stages 1–4 (about S$450–1,450), C park, D reject.');
  assert.equal(five.map(o => o.code + (o.recommended ? '*' : '')).join(','), 'A*,B,C,D');
  assert.equal(five[1].context, 'approve stages 1–4 (about S$450–1,450)');
});
test('Options rows replace the parsed text, and planned steps come from the Steps tab', () => {
  const w = webWorkbooks({
    options: [['Decision ID','Code','Summary','Recommended','Key figures'],
      ['1','C','Build TF-IDF term gap','','About $0.50 a plan run\nEffort Medium'],
      ['1','A','Do nothing','',''],['1','B','Measurement spike first','Yes',''],['3','A','Other decision','Yes','']],
    steps: [['Pipeline ID','Step','Task','Specialist','Status'],
      ['14','2','Offline TF-IDF test on 2–3 plans','horology-research','Planned'],
      ['14','1','Read persisted search-quality reports','horology-technical-assessment','Done'],
      ['22','1','Another item','','']]});
  const r = w.ctx.getDecisionReview('1');
  assert.equal(r.options.map(o => o.code).join(','), 'A,B,C');
  assert.equal(r.options.find(o => o.recommended).code, 'B');
  assert.deepEqual([...r.options[2].figures], ['About $0.50 a plan run', 'Effort Medium']);
  assert.equal(r.steps.map(x => x.number + ':' + x.status).join(','), '1:Done,2:Planned');
  const version = r.version;
  const saved = w.ctx.submitDecisionReview({decisionId:'1',version,action:'accepted',optionCode:'B',
    wording:'Accepted: measurement spike first (Option B).',note:''});
  assert.equal(saved.saved, true);
  assert.equal(w.pipeline.rows[1][2], 'Approved');
});
test('without Steps rows, planned steps come from a numbered Next step; reasons become bullets', () => {
  const w = webWorkbooks();
  w.pipeline.rows[1][9] = 'Overall question\n1. Demand gate [horology-research]\n2) Current state';
  const r = w.ctx.getDecisionReview('1');
  assert.deepEqual(JSON.parse(JSON.stringify(r.steps.map(x => [x.number, x.task, x.specialist]))),
    [['1', 'Demand gate', 'horology-research'], ['2', 'Current state', '']]);
  assert.deepEqual([...w.ctx.bulletPoints('Costs ~$90 a month; e.g. 250+ readers. Effort Medium.\n- Uncertainty Low')],
    ['Costs ~$90 a month; e.g. 250+ readers.', 'Effort Medium.', 'Uncertainty Low']);
});
test('a decided current decision can be revised: Approved item parked from the page', () => {
  const w = webWorkbooks();
  w.register.rows[1][8] = 'accepted';
  w.pipeline.rows[1][2] = 'Approved'; w.pipeline.rows[1][3] = 'Stage 3'; w.pipeline.rows[1][5] = 'Ready';
  const record = w.ctx.getDecisionReview('1');
  assert.equal(record.revisable, true);
  assert.equal(w.ctx.getDecisionReview('4').revisable, true);
  assert.equal(w.ctx.getDecisionReview('3').revisable, false);  // not current
  assert.throws(() => w.ctx.reviseDecisionReview({decisionId:'1',version:record.version,action:'parked',note:''}), /reason/);
  assert.throws(() => w.ctx.reviseDecisionReview({decisionId:'1',version:'old',action:'parked',note:'Later'}), /changed since/);
  assert.deepEqual(w.register.writes, []);
  const result = w.ctx.reviseDecisionReview({decisionId:'1',version:record.version,action:'parked',note:'No pilot yet.'});
  assert.equal(result.transition, 'revise');
  assert.equal(w.register.rows[1][8], 'parked');
  assert.match(w.register.rows[1][7], /User revised accepted to parked on \d\d\/\d\d\/\d{4}: No pilot yet\.$/);
  assert.match(w.register.rows[1][12], /revise .* parked$/);
  assert.deepEqual(w.pipeline.rows[1].slice(2, 6), ['Parked', 'Stage 2', 'Investigation proposal', 'No action']);
  assert.ok(w.pipeline.rows[1][8] instanceof Date);
});
test('revise refuses an item under review or a run in progress, before writing', () => {
  const w = webWorkbooks();
  w.register.rows[1][8] = 'accepted';
  w.pipeline.rows[1][2] = 'Researching';
  const record = w.ctx.getDecisionReview('1');
  assert.equal(record.revisable, false);
  w.pipeline.rows[1][2] = 'Approved';
  const version = w.ctx.getDecisionReview('1').version;
  w.pipeline.rows[1][2] = 'Researching';
  assert.throws(() => w.ctx.reviseDecisionReview({decisionId:'1',version,action:'parked',note:'x'}), /changed since/);
  assert.equal(w.register.writes.length + w.pipeline.writes.length, 0);
});

test('web item form uses live domains and adds a captured row with the next permanent ID', () => {
  const w = webWorkbooks(), data = w.ctx.getPipelineFormData();
  assert.equal(Object.keys(data.domains).join(','),'Article Aggregator,Horology');
  const added = w.ctx.addPipelineItemFromWeb({Title:'New idea',Domain:'Horology'});
  assert.equal(added.id,'23');
  assert.equal(added.stage,'Stage 0');
  assert.equal(w.pipeline.rows[3][1],'New idea');
  assert.equal(w.pipeline.rows[3][2],'Inbox');
  assert.equal(w.pipeline.rows[3][3],'Stage 0');
});
test('web item form rejects invalid Ready items before writing', () => {
  const w = webWorkbooks();
  assert.throws(() => w.ctx.addPipelineItemFromWeb({Title:'Ready idea',Domain:'Horology',
    'Agent status':'Ready','Agent type':'Unassigned'}),/Claude Code, Codex, ChatGPT Work or Hermes/);
  assert.equal(w.pipeline.writes.length,0);
});
test('web item form enforces ChatGPT Work Cloud-only and Hermes Local-only', () => {
  let w = webWorkbooks();
  assert.throws(() => w.ctx.addPipelineItemFromWeb({Title:'Work item',Domain:'Horology',
    'Agent status':'Ready','Agent type':'ChatGPT Work','Run location':'Local',
    'Next step / Research question':'Research'}),/ChatGPT Work uses Run location Cloud only/);
  assert.equal(w.pipeline.writes.length,0);
  w = webWorkbooks();
  assert.throws(() => w.ctx.addPipelineItemFromWeb({Title:'Hermes item',Domain:'Horology',
    'Agent status':'Ready','Agent type':'Hermes','Run location':'Cloud',
    'Next step / Research question':'Run locally'}),/Hermes uses Run location Local only/);
  assert.equal(w.pipeline.writes.length,0);
  w = webWorkbooks();
  assert.equal(w.ctx.addPipelineItemFromWeb({Title:'Work item',Domain:'Horology',
    'Agent status':'Ready','Agent type':'ChatGPT Work','Run location':'Cloud',
    'Next step / Research question':'Research'}).stage,'Stage 1');
  w = webWorkbooks();
  assert.equal(w.ctx.addPipelineItemFromWeb({Title:'Hermes item',Domain:'Horology',
    'Agent status':'Ready','Agent type':'Hermes','Run location':'Local',
    'Next step / Research question':'Run locally'}).stage,'Stage 1');
});
test('an opened Pipeline item has its full text and its place in the sheet, and makes no writes', () => {
  const w = webWorkbooks();
  w.pipeline.rows[1][14] = 'Why it matters.\n\n' + 'A long reason. '.repeat(40);
  const item = w.ctx.getPipelineItem('14');
  assert.match(item.sheetUrl,/gid=2040100901&range=A2$/);
  assert.match(item['Summary / Why'],/^Why it matters\.\n\n/);
  assert.equal(item.route,'investigation');
  assert.throws(() => w.ctx.getPipelineItem('99'),/Expected one ID 99; found 0/);
  assert.equal(w.pipeline.writes.length,0);
});
test('Depends on gives each item what it waits on and what needs it; a Completed item is no longer waited on', () => {
  const w = webWorkbooks();
  w.pipeline.rows[0].push('Depends on'); w.pipeline.rows[1].push('#22, 99; 14'); w.pipeline.rows[2].push('');
  const item = JSON.parse(JSON.stringify(w.ctx.getPipelineItem('14')));
  assert.deepEqual(item.waitingOn, ['99'], 'Completed 22 is done; 99 has no row; itself is ignored');
  assert.deepEqual(item.dependsOn, [{id:'22', title:'Audience lists', status:'Completed'}, {id:'99', title:'Not in the Pipeline', status:''}]);
  assert.deepEqual(JSON.parse(JSON.stringify(w.ctx.getPipelineItem('22'))).neededBy,
    [{id:'14', title:'TF-IDF and SERP-grounded drafting', status:'Awaiting decision'}]);
  assert.deepEqual([...webWorkbooks().ctx.getPipelineItem('14').waitingOn], [], 'a Pipeline without the column has no dependencies');
  assert.equal(w.pipeline.writes.length, 0);
});

test('An opened Pipeline item has its Steps-tab rows in order, and none without a tab', () => {
  const w = webWorkbooks({steps: [['Pipeline ID','Step','Task','Specialist','Status'],
    ['22','2','Write the plan','horology-gtm','Planned'],['22','1','Read the research','','Done'],
    ['14','','','','']]});
  assert.deepEqual(JSON.parse(JSON.stringify(w.ctx.getPipelineItem('22').steps.map(s => [s.number, s.task, s.status]))),
    [['1','Read the research','Done'],['2','Write the plan','Planned']]);
  assert.equal(w.ctx.getPipelineItem('14').steps.length, 0);
  assert.equal(webWorkbooks().ctx.getPipelineItem('14').steps.length, 0);
  assert.equal(w.pipeline.writes.length, 0);
});
test('Pipeline edit saves fields by ID and moves an Inbox Ready item to Stage 1', () => {
  const w = webWorkbooks();
  w.pipeline.rows[1][2] = 'Inbox'; w.pipeline.rows[1][3] = 'Stage 0';
  const item = w.ctx.getPipelineItem('14');
  const result = w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,fields:{
    'Title':'Sharper title','Type':'Research','Summary / Why':'A clear reason',
    'Next step / Research question':'Investigate the gap','Revisit trigger':'After pilot',
    'Agent status':'Ready','Agent type':'Codex','Run location':'Local'
  }});
  assert.equal(result.changed,true);
  assert.equal(w.pipeline.rows[1][1],'Sharper title');
  assert.equal(w.pipeline.rows[1][3],'Stage 1');
  assert.equal(w.pipeline.rows[1][5],'Ready');
  assert.equal(w.pipeline.rows[1][10],'Article Aggregator');
  assert.ok(w.pipeline.rows[1][8] instanceof Date);
});
test('Pipeline edit rejects stale data, forbidden fields and invalid Ready moves', () => {
  const w = webWorkbooks(), item = w.ctx.getPipelineItem('14');
  const base = {pipelineId:'14',version:item.version,fields:{
    'Title':'Changed','Agent status':'Ready','Agent type':'Codex',
    'Run location':'Local','Next step / Research question':'Investigate'
  }};
  assert.throws(() => w.ctx.updatePipelineItemFromWeb({...base,version:'old'}),/changed since/);
  assert.throws(() => w.ctx.updatePipelineItemFromWeb({...base,fields:{...base.fields,Status:'Completed'}}),
    /Status cannot be changed from Awaiting decision to Completed/);
  assert.throws(() => w.ctx.updatePipelineItemFromWeb({...base,fields:{Stage:'Stage 4'}}),/cannot be edited/);
  assert.throws(() => w.ctx.updatePipelineItemFromWeb(base),/Agent status change is not allowed/);
  assert.equal(w.pipeline.writes.length,0);
});
test('Status moves from the list: park, bring back, reject and reopen, and nothing else', () => {
  const w = webWorkbooks(), row = w.pipeline.rows[1];
  const set = (status, stage, agent = 'No action') => { row[2] = status; row[3] = stage; row[5] = agent; };
  const save = fields => w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:w.ctx.getPipelineItem('14').version,fields});
  set('Inbox', 'Stage 1', 'Ready');
  save({Status:'Parked','Revisit trigger':'After launch'});
  assert.deepEqual([row[2],row[3],row[5],row[15]], ['Parked','Stage 1','No action','After launch']);
  assert.ok(row[8] instanceof Date);
  assert.equal(save({Status:'Inbox'}).status, 'Inbox');
  save({Status:'Rejected'}); assert.equal(row[2], 'Rejected');
  save({Status:'Inbox'}); assert.deepEqual([row[2],row[3]], ['Inbox','Stage 0']);
  set('Rework', 'Stage 3', 'Ready'); save({Status:'Parked'}); assert.deepEqual([row[2],row[3],row[5]], ['Parked','Stage 3','No action']);
  w.pipeline.writes.length = 0;
  for (const [status, stage, to] of [['Inbox','Stage 0','Completed'],['Rework','Stage 1','Rejected'],['Researching','Stage 1','Parked'],['Approved','Stage 3','Parked'],['Completed','Stage 4','Inbox']]) {
    set(status, stage); assert.throws(() => save({Status:to}), /Status cannot be changed/); }
  set('Parked', 'Stage 2'); assert.throws(() => save({Status:'Inbox'}), /parked by its decision/);
  assert.equal(w.pipeline.writes.length, 0);
});
test('Ready and Plan go back to No action, except while a local run is open or an agent is working', () => {
  const w = webWorkbooks(), row = w.pipeline.rows[1];
  const save = fields => w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:w.ctx.getPipelineItem('14').version,fields});
  row[2] = 'Approved'; row[3] = 'Stage 3'; row[5] = 'Ready';
  w.props['local.request.14'] = JSON.stringify({state:'queued'});
  assert.throws(() => save({'Agent status':'No action'}), /local run is requested/);
  row[2] = 'Rework'; assert.throws(() => save({Status:'Parked'}), /local run is requested/);
  assert.equal(w.pipeline.writes.length, 0);
  assert.throws(() => save({'Agent type':'Hermes','Run location':'Local'}), /A local run is requested/);
  assert.equal(w.pipeline.writes.length, 0);
  w.props['local.request.14'] = JSON.stringify({state:'released'});
  assert.equal(save({'Agent status':'No action'}).agentStatus, 'No action');
  row[5] = 'Plan'; save({'Agent status':'No action'}); assert.equal(row[5], 'No action');
  // An agent may be working on an In progress item that still says Ready.
  row[12] = 'Fix'; row[2] = 'In progress'; row[5] = 'Ready';
  assert.throws(() => save({'Agent status':'No action'}), /Agent status change is not allowed/);
  row[2] = 'Researching';
  assert.throws(() => save({'Agent status':'No action'}), /Agent status change is not allowed/);
});
test('Pipeline edit enforces the harness Run location', () => {
  const w = webWorkbooks(), item = w.ctx.getPipelineItem('14');
  assert.throws(() => w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,
    fields:{'Agent type':'ChatGPT Work','Run location':'Local'}}),/ChatGPT Work uses Run location Cloud only/);
  assert.throws(() => w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,
    fields:{'Agent type':'Hermes','Run location':'Cloud'}}),/Hermes uses Run location Local only/);
  assert.equal(w.pipeline.writes.length,0);
});
test('Pipeline edit makes a Fix item Ready at Stage 1, and an In progress one Ready again at Stage 3', () => {
  const w = webWorkbooks();
  w.pipeline.rows[1][2] = 'Inbox'; w.pipeline.rows[1][3] = 'Stage 0';
  let item = w.ctx.getPipelineItem('14');
  const fields = {'Type':'Fix','Agent status':'Ready','Agent type':'Claude Code','Run location':'Cloud',
    'Next step / Research question':'Fix the broken link'};
  assert.equal(w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,fields}).stage,'Stage 1');
  w.pipeline.rows[1][2] = 'In progress'; w.pipeline.rows[1][3] = 'Stage 3'; w.pipeline.rows[1][5] = 'No action';
  item = w.ctx.getPipelineItem('14');
  assert.equal(item.route,'implementation');
  assert.equal(w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,fields}).stage,'Stage 3');
  assert.equal(w.pipeline.rows[1][5],'Ready');
  w.pipeline.rows[1][5] = 'No action';
  item = w.ctx.getPipelineItem('14');
  assert.throws(() => w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,
    fields:{...fields,'Type':'Research'}}),/Agent status change is not allowed/);
});
test('Pipeline edit leaves Stage 3 unchanged and avoids writes when nothing changed', () => {
  const w = webWorkbooks();
  w.pipeline.rows[1][2] = 'Approved'; w.pipeline.rows[1][3] = 'Stage 3';
  const item = w.ctx.getPipelineItem('14');
  const unchanged = w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,fields:{}});
  assert.equal(unchanged.changed,false);
  assert.equal(w.pipeline.writes.length,0);
  const moved = w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,fields:{
    'Agent status':'Ready','Next step / Research question':'Produce the deliverable'
  }});
  assert.equal(moved.stage,'Stage 3');
  assert.equal(w.pipeline.rows[1][5],'Ready');
});

const NEWSLETTER_DOMAINS = [['Domain','Entities'],['Article Aggregator',''],['Horology',''],
  ['Newsletter','WIP_exercise science, Weekly digest']];
test('Quick edit changes Domain and Entity by ID, validated against the Domains tab', () => {
  const w = webWorkbooks({domains: NEWSLETTER_DOMAINS});
  let item = w.ctx.getPipelineItem('14');
  const quick = fields => w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:item.version,fields});
  const result = quick({'Agent status':'No action','Agent type':'Claude Code','Run location':'Cloud',
    'Domain':'Newsletter','Entity':'WIP_exercise science'});
  assert.equal(result.changed,true);
  assert.deepEqual(w.pipeline.rows[1].slice(10,14),['Newsletter','WIP_exercise science','Research','Cloud']);
  assert.equal(w.pipeline.rows[1][6],'Claude Code');
  assert.equal(w.pipeline.rows[1][1],'TF-IDF and SERP-grounded drafting');  // fields not sent are kept
  assert.equal(w.pipeline.rows[2][10],'Article Aggregator');  // other rows untouched
  // A domain with no entities clears the Entity.
  item = w.ctx.getPipelineItem('14');
  quick({'Domain':'Horology','Entity':'WIP_exercise science'});
  assert.deepEqual(w.pipeline.rows[1].slice(10,12),['Horology','']);
});
test('Quick edit rejects an unknown domain, an entity of another domain, stale data and a disallowed move', () => {
  const w = webWorkbooks({domains: NEWSLETTER_DOMAINS}), item = w.ctx.getPipelineItem('14');
  const quick = (fields, version = item.version) =>
    () => w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version,fields});
  assert.throws(quick({'Domain':'Gardening'}),/Choose a domain from the Domains tab/);
  assert.throws(quick({'Domain':'Newsletter','Entity':'Shopify store'}),/Shopify store is not an entity of Newsletter/);
  assert.throws(quick({'Domain':'Newsletter'},'old'),/changed since/);
  // Item 14 is Awaiting decision, so it cannot be made Ready from here.
  assert.throws(quick({'Agent status':'Ready','Agent type':'Codex','Run location':'Local'}),
    /Agent status change is not allowed/);
  assert.throws(quick({'Agent type':'Robot'}),/Agent type must be one of/);
  assert.equal(w.pipeline.writes.length,0);
  // An unchanged legacy Domain that is no longer on the Domains tab does not block other edits.
  w.pipeline.rows[1][10] = 'Retired domain';
  const legacy = w.ctx.getPipelineItem('14');
  w.ctx.updatePipelineItemFromWeb({pipelineId:'14',version:legacy.version,fields:{'Run location':'Cloud','Domain':'Retired domain'}});
  assert.equal(w.pipeline.rows[1][13],'Cloud');
});

test('writes find the row by ID, not by the position read earlier', () => {
  const w = workbooks();
  // Another writer inserts a row above item 42 after the read (HOR-6: item 41's run wrote item 40's row).
  const getDataRange = w.pipeline.getDataRange;
  let moved = false;
  w.pipeline.getDataRange = () => {
    const range = getDataRange();
    if (!moved) { moved = true; return range; }  // the run's first read sees the old order
    if (w.pipeline.rows[1][0] !== '41') w.pipeline.rows.splice(1, 0, ['41', 'Inserted', 'Inbox', 'Stage 0', '', 'No action', 'Codex', '', '']);
    return getDataRange();
  };
  w.ctx.applyDecisions();
  const row42 = w.pipeline.rows.find(r => r[0] === '42'), row41 = w.pipeline.rows.find(r => r[0] === '41');
  assert.deepEqual(row42.slice(2, 6), ['Approved', 'Stage 3', 'Investigation proposal', 'Ready']);
  assert.deepEqual(row41.slice(2, 6), ['Inbox', 'Stage 0', '', 'No action']);  // untouched
});
test('a row whose ID disappeared or is duplicated is not written', () => {
  const w = workbooks();
  w.pipeline.rows.push(['42', 'Copy', 'Awaiting decision', 'Stage 2', 'Investigation proposal', 'No action', 'Claude Code', 'D-3', '']);
  assert.throws(() => w.ctx.applyDecisions(), /appears 2 times; nothing was written/);
  assert.equal(w.pipeline.writes.length, 0);
});


// Activity and the trace read two more registers: the Agent Register and the Document Index.
const day = offset => { const d = new Date(); d.setDate(d.getDate() - offset);
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
function activityWorkbooks() {
  const w = goalWorkbooks();
  w.books.P.Registers.rows.push(['Agent Register', 'https://docs.google.com/spreadsheets/d/A/edit'],
    ['Document Index', 'https://docs.google.com/spreadsheets/d/I/edit']);
  w.books.A = {Watchers: sheet([['ID','Name','Type','Domain','Entity','Goal link','What to watch','Agent reference','Report folder',
    'Proposal cap','Connectors','Schedule','Timezone','Platform','Status','Prompt','Schedule reference'],
    ['', 'Strategist', 'Strategy', '', '', '', 'Goals', '', '', '', '', 'Mondays 09:07', '', 'Claude routine', 'Active', 'p', ''],
    ['4', 'Competitor pricing', 'Watcher', 'Horology', '', GOAL_A, 'Prices', '', '', '3', '', 'Mondays 08:07', '', 'Codex task', 'Active', 'p', ''],
    ['1', 'Technology watch', 'Watcher', 'Horology', '', '', 'Releases', '', '', '2', '', 'Daily 09:00', '', 'Claude routine', 'Active', 'p', ''],
    ['3', 'Planner', 'Planner', '', '', '', '', '', '', '', '', 'Weekdays', '', 'Claude routine', 'Paused', '', '']])};
  w.books.I = {'Document Index': sheet([['Document ID','Title','Drive URL','Pipeline ID','Type','Status'],
    ['D-1', 'Competitor pricing — ' + day(12), 'https://docs.google.com/document/d/pricing-report-000001/edit', '', 'Report', ''],
    ['D-2', 'Technology watch — ' + day(0), 'https://docs.google.com/document/d/techwatch-report-0002/edit', '', 'Report', ''],
    ['D-3', 'Onboarding research', 'https://docs.google.com/document/d/onboarding-research-03/edit', '14', 'Research', ''],
    ['D-4', 'Unknown agent — ' + day(1), 'https://docs.google.com/document/d/unknown-report-00004/edit', '', 'Report', '']])};
  return w;
}

// The pages are worked out on the site, from the rows the script sends.
(async () => {
  const site = name => import(path.join(__dirname, '../../../frontend/src/features/' + name + '.js'));
  const [goals, lists, {buildKnowledge, goalTrace, nameEvidence}] = await Promise.all(['goals', 'lists', 'knowledge'].map(site));
  const rows = (w, ...tables) => JSON.parse(JSON.stringify(w.ctx.getRows({tables, fresh: true}).tables));
  const pipelineList = w => lists.buildPipeline(rows(w, 'pipeline'));
  const goalsPage = w => goals.buildGoals(rows(w, 'pipeline', 'goals', 'proposals'));
  const activityPage = w => goals.buildActivity(rows(w, 'pipeline', 'goals', 'proposals', 'watchers', 'documents'));

  test('the Pipeline list has every Master row, a one-line summary, what it waits on, and search over the long text', () => {
    const w = webWorkbooks();
    w.pipeline.rows[1][14] = 'Why it matters.\n\n' + 'A long reason. '.repeat(40);
    w.pipeline.rows[2][9] = 'Only a next step';
    w.pipeline.rows[2][15] = 'Revisit when a pilot asks for Postmark sending.';
    w.pipeline.rows[0].push('Depends on'); w.pipeline.rows[1].push('#22, 99; 14'); w.pipeline.rows[2].push('');
    const list = pipelineList(w).rows, found = query => list.filter(row => lists.matchesSearch(row, query)).map(row => row.ID);
    assert.deepEqual(list.map(row => [row.ID, row.Status]), [['14', 'Awaiting decision'], ['22', 'Completed']]);
    assert.ok(list[0].summary.startsWith('Why it matters. A long reason.') && list[0].summary.endsWith('…') && list[0].summary.length <= 181);
    assert.equal(list[1].summary, 'Only a next step');
    assert.deepEqual(list.map(row => row.waitingOn), [['99'], []], 'Completed 22 is done; 99 has no row; itself is ignored');
    assert.deepEqual(found('postmark PILOT'), ['22']);
    assert.deepEqual(found('audience'), ['22']);
    assert.deepEqual(found('postmark beginners'), []);
    assert.equal(w.pipeline.writes.length, 0);
  });
  test('the overview reports Pipeline IDs used on more than one row', () => {
    const w = webWorkbooks();
    assert.deepEqual([...pipelineList(w).duplicateIds], []);
    w.pipeline.rows.push([...w.pipeline.rows[1]]);
    assert.deepEqual([...pipelineList(w).duplicateIds], [String(w.pipeline.rows[1][0])]);
  });

  test('the Goals page groups items and proposals by Goal link, named from the Goals tab', () => {
    const w = goalWorkbooks(), view = goalsPage(w);
    assert.equal(view.goals.length, 1);
    assert.equal(view.goals[0].name, 'Launch onboarding');
    assert.equal(view.goals[0].named, true);
    assert.equal(view.goals[0].tool, 'ClickUp task');
    assert.equal(view.goals[0].due, '31/01/2027');
    assert.deepEqual(view.goals[0].items.map(i => i.id), ['14']);
    assert.equal(view.goals[0].counts.waiting, 1);
    assert.equal(view.goals[0].proposals, 1);
    assert.match(view.goals[0].attention, /waits on your decision/);
    // The Notion goal has no items yet, so its proposal counts as no-goal work; #22 is Completed.
    assert.equal(view.noGoal.count, 0);
    assert.equal(view.noGoal.waiting, 2);
    assert.deepEqual(view.proposals.map(p => p.id), ['9','8','7','5']);
    const gap = view.proposals.find(p => p.id === '7');
    assert.equal(gap.label, 'P-7');
    assert.equal(gap.goalName, 'Launch onboarding');
    assert.equal(gap.evidence[0].url, 'https://docs.google.com/document/d/doc212/edit');
    assert.equal(gap.evidence[1].url, '');
    assert.equal(goals.goalTool(GOAL_B), 'Notion page');
    assert.equal(view.hasProposalsTab, true);
  });

  test('a goal is done once every item is finished, or once its tool says so', () => {
    const w = goalWorkbooks();
    let goal = goalsPage(w).goals[0];
    assert.equal(goal.state, 'open');
    assert.match(goal.id, /^g[0-9a-z]+$/);
    assert.equal(goalsPage(w).goals[0].id, goal.id);
    assert.deepEqual(JSON.parse(JSON.stringify(goal.domains)), ['Article Aggregator']);
    w.pipeline.rows[1][2] = 'Completed';
    goal = goalsPage(w).goals[0];
    assert.equal(goal.state, 'done');
    assert.equal(goal.attention, '');
    w.pipeline.rows[1][2] = 'Researching';
    w.books.P.Goals.rows[1][3] = 'Complete';
    goal = goalsPage(w).goals[0];
    assert.equal(goal.state, 'done');
    assert.equal(goal.attention, '');
  });

  test('Activity lists scheduled agents with their reports, proposals and whether each is on time', () => {
    const w = activityWorkbooks(), view = activityPage(w);
    const byName = Object.fromEntries(view.agents.map(a => [a.name, a]));
    assert.equal(byName['Technology watch'].state, 'ontime');
    assert.equal(byName['Competitor pricing'].state, 'overdue');
    assert.equal(byName['Competitor pricing'].overdueDays, 5);
    assert.equal(byName['Competitor pricing'].goalName, 'Launch onboarding');
    assert.equal(byName.Planner.state, 'paused');
    // The strategist writes no report; its last run is the newest Read on date, and its proposals come from Source.
    assert.equal(byName.Strategist.lastDate, STRATEGIST_READ_ON);
    assert.equal(byName.Strategist.proposals, 3);
    assert.equal(byName.Strategist.waiting, 2);
    // Only titles that name a known agent are reports, newest first; the app never opens them.
    assert.deepEqual(view.reports.map(r => r.agent), ['Technology watch', 'Competitor pricing']);
    assert.equal(view.metrics.overdue, 1);
    assert.equal(view.metrics.paused, 1);
    assert.equal(goals.scheduleDays('Weekdays'), 3);
    assert.equal(goals.scheduleDays('every other blue moon'), null);
  });

  test('Activity says so when the Registers tab has no Agent Register', () => {
    const w = goalWorkbooks();
    const view = activityPage(w);
    assert.equal(view.agents.length, 0);
    assert.match(view.warnings[0], /no Agent Register row/);
  });
  test('a workbook without the Proposals tab shows goals and no proposals', () => {
    const view = goalsPage(webWorkbooks());
    assert.equal(view.proposals.length, 0);
    assert.equal(view.hasProposalsTab, false);
  });
  test('a goal trace links the goal to its proposals, items, decisions and documents', () => {
    const w = activityWorkbooks(), overview = goalsPage(w), id = overview.goals[0].id;
    const knowledge = buildKnowledge(rows(w, 'pipeline', 'goals', 'proposals', 'decisions', 'documents'));
    const trace = goalTrace(overview, knowledge, id);
    assert.equal(trace.goal.name, 'Launch onboarding');
    assert.deepEqual(trace.nodes.map(n => n.id),
      ['goal:' + id, 'proposal:7', 'proposal:5', 'item:14', 'decision:1', 'document:D-3']);
    const edge = (s, t) => trace.edges.find(e => e.source === s && e.target === t);
    assert.equal(edge('goal:' + id, 'item:14').kind, 'goal');
    assert.equal(edge('item:14', 'decision:1').kind, 'item');
    assert.equal(edge('item:14', 'document:D-3').kind, 'doc');
    assert.throws(() => goalTrace(overview, knowledge, 'gnothere'), /no longer linked/);
    // Knowledge shows the item's goal so its drawer can open the trace.
    assert.equal(knowledge.nodes.find(n => n.id === 'item:14').goal.id, id);
  });
  test('evidence links that are Document Index documents are named', () => {
    const url = 'https://docs.google.com/document/d/evidence-memo-1/edit';
    const knowledge = {nodes: [{type: 'document', id: 'document:D-1', label: 'Evidence memo', documentType: 'Research', url}]};
    assert.deepEqual(nameEvidence([url, 'https://example.org/x'], knowledge),
      [{url, title: 'Evidence memo', type: 'Research', recordId: 'document:D-1'}, {url: 'https://example.org/x'}]);
  });
  console.log(passed + ' tests passed');
})().catch(error => { console.error(error); process.exit(1); });
