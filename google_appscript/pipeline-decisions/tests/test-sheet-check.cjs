// Sheet check (SheetCheck.js): the columns this release needs, what a workspace lacks, and Add missing.
// The schema is checked against the real header rows of a working workspace (December 2026), so a
// complete workspace reports nothing missing.
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const link = id => 'https://docs.google.com/spreadsheets/d/'+id+'/edit'
const id = n => String(n).repeat(30)

// A sheet: header row and data, plus what insertSheet / setValues / insertColumnsAfter write.
function sheet(headers, maxColumns) {
  const s = {values:[headers.slice()], max: maxColumns || headers.length,
    getLastColumn:()=>s.values[0].length,
    getMaxColumns:()=>s.max,
    insertColumnsAfter:(after, n)=>{ s.max += n },
    getDataRange:()=>({getDisplayValues:()=>s.values.map(r=>r.slice())}),
    getRange:(row, col, rows, cols)=>({
      getDisplayValues:()=>[s.values[0].slice(col-1, col-1+cols)],
      setValues:v=>{ if (col-1+cols > s.max) throw Error('beyond the sheet'); v[0].forEach((x,j)=>{ s.values[row-1][col-1+j]=x }); return {setFontWeight(){}} }}),
    setFrozenRows(){}}
  return s
}
function book(bookId, tabs) {
  return {tabs, getId:()=>bookId, getUrl:()=>link(bookId), getNumSheets:()=>Object.keys(tabs).length,
    getSheetByName:n=>tabs[n]||null, insertSheet:(n)=>(tabs[n]=sheet([], 26))}
}
// Header rows as they are in the founder's workspace.
const live = () => ({
  [id('P')]: book(id('P'), {
    Master: sheet(['ID','Title','Domain','Entity','Type','Status','Stage','Review stage','Agent status','Agent type','Run location','Planner output','Summary / Why','Next step / Research question','Revisit trigger','Depends on','Document count','Current decision ID','External ID','Goal link','Created','Updated','Link type','URL','GitHub branch']),
    Steps: sheet(['Pipeline ID','Step','Task','Specialist','Status']),
    Proposals: sheet(['Proposal ID','Created','Source','Kind','Goal link','Domain','Entity','Title','Why','Evidence','Suggested type','Suggested agent','Pipeline ID','Status','Decided','Reason']),
    Goals: sheet(['Goal link','Name','Due','Status','Read on']),
    Locations: sheet(['Domain','Entity','Kind','Parent','Name','Type','Location','Purpose']),
    Templates: sheet(['Template','Location','Use']),
    Registers: sheet(['Register','Location','Use'])}),
  [id('D')]: book(id('D'), {
    Master: sheet(['Decision ID','Domain','Pipeline title','Entity','Review stage','Question','Decision','Reason','Status','Decision Date','Research Links','Affected Plan','Pipeline link','ClickUp Link','Review Trigger','Supersedes ID','Pipeline ID','Rework instructions','Review source']),
    Options: sheet(['Decision ID','Code','Summary','Recommended','Key figures'])}),
  [id('I')]: book(id('I'), {
    'Document Index': sheet(['Document ID','Title','Sequence','Pipeline item','Drive URL','Workspace','Domain','Entity','Document Type','Document Status','Last Updated','Graph Inclusion','Graph Sync Status','Graph Document ID','Last Synced Revision','Related goal link','Related Repo Document','Related Pipeline URL','Supersedes document ID','Change note','Based on','Pipeline ID']),
    Pages: sheet(['Pipeline ID','Document ID','Title','Description','URL','Published','Run ID'])}),
  [id('A')]: book(id('A'), {
    Watchers: sheet(['ID','Name','Type','Domain','Entity','Goal link','What to watch'])})
})

function load(books, owned) {
  const registers = books[id('P')].tabs.Registers
  registers.values.push(['Horology — Pipeline', link(id('P')), ''], ['Horology — Decision Register', link(id('D')), ''],
    ['Horology — Document Index', link(id('I')), ''], ['Horology — Agent Register', link(id('A')), ''])
  const ctx = vm.createContext({JSON, Object, Array, String, Error, Number, console:{log(){}},
    Drive:{Files:{get:fid=>({id:fid, name:'Horology', mimeType:'application/vnd.google-apps.spreadsheet', ownedByMe:owned(fid)})}},
    LockService:{getScriptLock:()=>({waitLock(){}, releaseLock(){}})},
    openBook:bid=>{ if (!books[bid]) throw Error('no access'); return books[bid] },
    DECISIONS_CONFIG:{WEB_PIPELINE_SHEET_ID:id('P')}})
  const src = ['FolderRules.js','Pages.js','Graph.js','Goals.js','ItemRules.js','WebItems.js','Setup.js','SheetCheck.js']
  // Only the constants and helpers are needed; each file's top-level functions are harmless to define.
  vm.runInContext(src.map(f=>fs.readFileSync(__dirname+'/../src/'+f,'utf8')).join('\n'), ctx)
  return ctx
}
const plain = v => JSON.parse(JSON.stringify(v))

// The founder's workspace has everything this release needs.
let books = live(), ctx = load(books, ()=>true)
let check = plain(ctx.getSheetCheck())
assert.equal(check.missing, 0, JSON.stringify(check.books.filter(b=>b.tabs.length)))
assert.equal(check.checked, 4)
assert.deepEqual(check.books.map(b=>b.key), ['pipeline','decisions','documents','agents'])

// An older workspace: no Options tab, no Run location column, and a Pipeline Master with no spare columns.
books = live()
delete books[id('D')].tabs.Options
const master = books[id('P')].tabs.Master
const at = master.values[0].indexOf('Run location')
master.values[0].splice(at, 1); master.max = master.values[0].length
ctx = load(books, ()=>true)
check = plain(ctx.getSheetCheck())
assert.equal(check.missing, 7)
assert.deepEqual(check.books[0].tabs, [{tab:'Master', missingTab:false, missing:['Run location']}])
assert.deepEqual(check.books[1].tabs, [{tab:'Options', missingTab:true, missing:['Decision ID','Code','Summary','Recommended','Key figures']}])

// Add missing: the tab with its headers, and the column at the end. Nothing is moved or renamed.
const before = master.values[0].slice()
const result = plain(ctx.addMissingSheetParts())
assert.equal(result.missing, 0)
assert.deepEqual(result.added, ['Pipeline Master: Run location', 'Decision Register: tab Options'])
assert.deepEqual(master.values[0], [...before, 'Run location'])
assert.deepEqual(books[id('D')].tabs.Options.values[0], ['Decision ID','Code','Summary','Recommended','Key figures'])
assert.deepEqual(plain(ctx.addMissingSheetParts()).added, [])

// A register still on the starter file is reported, not checked or changed.
books = live()
delete books[id('I')].tabs.Pages
ctx = load(books, fid=>fid !== id('I'))
check = plain(ctx.getSheetCheck())
assert.equal(check.books[2].state, 'starter')
assert.equal(check.missing, 0)
assert.equal(check.checked, 3)
ctx.addMissingSheetParts()
assert.equal(books[id('I')].tabs.Pages, undefined)

console.log('sheet check tests passed')
