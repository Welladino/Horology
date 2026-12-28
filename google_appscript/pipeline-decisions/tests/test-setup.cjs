// Setup page: which files still need copying, the copy and relink run, and the dropdown update.
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const link = (id, kind='spreadsheets') => 'https://docs.google.com/'+kind+'/d/'+id+'/edit'
const id = n => String(n).repeat(25)
const SHEET = 'application/vnd.google-apps.spreadsheet', DOC = 'application/vnd.google-apps.document'

// In-memory tabs: values as the sheet shows them, and setValue writes into them.
const tab = values => ({values, getDataRange:()=>({getDisplayValues:()=>values.map(r=>r.slice())}),
  getLastRow:()=>values.length, deleteRow:row=>{values.splice(row-1,1)},
  getRange:(row,col)=>({setValue:v=>{values[row-1][col-1]=v}, setValues:rows=>{values[row-1]=rows[0].slice()}})})
const registers = tab([['Register','Location','Use'],
  ['Horology — Pipeline', link(id('S')), ''],
  ['Horology — Decision Register', link(id('D')), ''],
  ['Horology — Document Index', link(id('I')), ''],
  ['Horology — Agent Register', link(id('A')), '']])
const templates = tab([['Template','Location','Use'],
  ['Research — Template', link(id('R'),'document'), ''],
  ['Own — Template', link(id('O'),'document'), ''],
  ['Broken — Template', '', '']])
const locations = tab([['Domain','Entity','Kind','Parent','Name','Type','Location','Purpose'],
  ['Shop','','Root folder','','02_Shop','Hub','https://drive.google.com/drive/folders/x',''],
  ['Shop','Acme','Entity folder','02_Shop','01_Acme','Node','',''],
  ['Shop','Acme','Subfolder','01_Acme','01_Research','Agent output','https://drive.google.com/drive/folders/y','']])
let bookName = 'Horology — Pipeline (starter)'
const zones = [], triggers = []
const book = {getId:()=>id('P'), getName:()=>bookName, getUrl:()=>link(id('P')), rename:n=>{bookName=n}, setSpreadsheetTimeZone:z=>zones.push(z),
  getSheetByName:n=>({Registers:registers,Templates:templates,Locations:locations})[n]||null}

const files = {
  [id('D')]:{id:id('D'),name:'Horology — Decision Register (starter)',mimeType:SHEET,ownedByMe:false},
  [id('I')]:{id:id('I'),name:'Horology — Document Index (starter)',mimeType:SHEET,ownedByMe:false},
  [id('A')]:{id:id('A'),name:'Horology — Agent Register (starter)',mimeType:SHEET,ownedByMe:false},
  [id('R')]:{id:id('R'),name:'Research — Template',mimeType:DOC,ownedByMe:false},
  [id('O')]:{id:id('O'),name:'Own — Template',mimeType:DOC,ownedByMe:true}}
let made = 0, copies = []
const moves = []
let moveRefused = false
const Drive = {Files:{
  update:(r,fid,m,opts)=>{ if (moveRefused) throw Error('Insufficient permissions'); moves.push({id:fid,to:opts.addParents,from:opts.removeParents}); files[fid].parents=[opts.addParents] },
  get:fid=>{ if (!files[fid]) throw Error('not found'); return files[fid] },
  list:q=>({files:Object.values(files).filter(f=>f.parent && q.q.includes("'"+f.parent+"'")).map(f=>({name:f.name}))}),
  create:r=>{ const fid='folder'+(++made)+'-'.repeat(20); files[fid]={id:fid,name:r.name,mimeType:r.mimeType,ownedByMe:true,parent:(r.parents||[])[0]}; return {id:fid} },
  copy:(r,src)=>{ const fid=id('c'+copies.length).slice(0,30); files[fid]={id:fid,name:r.name,mimeType:files[src].mimeType,ownedByMe:true}; copies.push({name:r.name,parent:r.parents[0]}); return {id:fid} }}}
const tables = {}
const tableFor = () => ({sheets:[{properties:{title:'Master'},tables:[{tableId:'t1',name:'Master',columnProperties:[
  {columnName:'ID',columnType:'TEXT'},
  {columnName:'Domain',columnType:'DROPDOWN',dataValidationRule:{condition:{type:'ONE_OF_LIST',values:[{userEnteredValue:'Example'}]}}},
  {columnIndex:2,columnName:'Entity',columnType:'DROPDOWN',dataValidationRule:{condition:{type:'ONE_OF_LIST',values:[{userEnteredValue:'Example business'}]}}},
  {columnIndex:3,columnName:'Status',columnType:'DROPDOWN',dataValidationRule:{condition:{type:'ONE_OF_LIST',values:[{userEnteredValue:'Inbox'}]}}}]}]}]})
const updates = []
const Sheets = {Spreadsheets:{get:sid=>tables[sid]||(tables[sid]=tableFor()),
  batchUpdate:(body,sid)=>{ updates.push(sid); tables[sid].sheets[0].tables[0].columnProperties=body.requests[0].updateTable.table.columnProperties }}}
const data = {}
const props = {getProperty:k=>data[k]??null, setProperty:(k,v)=>{data[k]=v}}
const ctx = vm.createContext({JSON,Object,Array,String,Error,Date,Intl,Drive,Sheets,
  ScriptApp:{getProjectTriggers:()=>triggers},
  // As Triggers.js does, on the Decision Register the Registers tab points at right now.
  installTriggers:()=>{ const source=registers.values[2][1].split('/d/')[1].split('/')[0]; triggers.length=0; triggers.push({getHandlerFunction:()=>'applyDecisions',getTriggerSourceId:()=>source}) },
  PropertiesService:{getScriptProperties:()=>props}, LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  SpreadsheetApp:{flush(){}}, openBook:()=>book, DECISIONS_CONFIG:{WEB_PIPELINE_SHEET_ID:id('P')},
  clearListCache(){},
  clearCachedList(){}, rowsKey_:name=>name,
  readFolderLocations:()=>{ const v=locations.values, h=v[0]; return {sheet:locations, headers:h, rows:v.slice(1).map((r,i)=>({row:i+2,data:Object.fromEntries(h.map((k,j)=>[k,r[j]]))})).filter(r=>r.data.Domain)} }})
vm.runInContext(fs.readFileSync(__dirname+'/../src/FolderRules.js','utf8')+fs.readFileSync(__dirname+'/../src/Mcp.js','utf8')+fs.readFileSync(__dirname+'/../src/Setup.js','utf8'),ctx)

assert.equal(ctx.setupCleanName_('Copy of Horology — Pipeline (starter)'),'Horology — Pipeline')
assert.equal(ctx.setupNeedsCopy_({name:'X (starter)',ownedByMe:true}),true)
assert.equal(ctx.setupNeedsCopy_({name:'X',ownedByMe:false,driveId:'shared'}),false)

// Before: the Pipeline row points at the starter Pipeline, the rest are someone else's files.
let status = JSON.parse(JSON.stringify(ctx.getSetupStatus()))
assert.deepEqual(status.registers.map(r=>r.state),['relink','starter','starter','starter'])
assert.deepEqual(status.templates.map(t=>t.state),['starter','yours','missing'])
assert.equal(status.pipeline.starter,true)
assert.deepEqual(status.locations.domains,['Shop'])
assert.deepEqual(status.locations.entities,['Acme'])
assert.equal(status.locations.missingLinks,1)
// Dropdowns are only checked on the registers that are already the user's own.
assert.deepEqual(status.dropdowns.map(d=>d.key+':'+(d.error?'error':d.matches)),['pipeline:false','decisions:error','documents:error'])

assert.equal(status.created,false)
assert.equal(status.triggers,false)
assert.deepEqual(JSON.parse(JSON.stringify(ctx.getSetupProgress())),{done:0,total:3,created:false})
assert.throws(()=>ctx.turnOnDecisionTriggers(),/Create your workspace first/)

// Create my workspace, when one register can't be copied: it says which, and nothing after the copies runs.
files[id('P')] = {id:id('P'),name:'Horology — Pipeline',mimeType:SHEET,ownedByMe:true,parents:['root']}
const realCopy = Drive.Files.copy
Drive.Files.copy = (r,src) => { if (src===id('A')) throw Error('Drive is busy'); return realCopy(r,src) }
let first = JSON.parse(JSON.stringify(ctx.createWorkspace({folderName:'My Horology',timeZone:'Europe/Paris'})))
assert.match(first.failed.join(' '),/Horology — Agent Register could not be copied: Drive is busy/)
assert.equal(first.status.created,false)
assert.equal(bookName,'Horology — Pipeline (starter)')
assert.deepEqual([zones.length,triggers.length,moves.length],[0,0,0])
Drive.Files.copy = realCopy

// Pressed again: only what was left, then the time zone, the move and the triggers, on the owner's own register.
const result = JSON.parse(JSON.stringify(ctx.createWorkspace({folderName:'My Horology',timeZone:'Europe/Paris'})))
assert.deepEqual(result.copied,['Horology — Agent Register'])
assert.equal(result.status.created,true)
assert.equal(result.status.triggers,true)
assert.deepEqual(result.warnings,[])
assert.deepEqual(zones,Array(4).fill('Europe/Paris'))
assert.equal(moves.length,1)
assert.equal(moves[0].from,'root')
assert.notEqual(triggers[0].getTriggerSourceId(),id('D'))
assert.equal(ctx.setupZone_('Not/AZone'),'')
assert.equal(ctx.setupZone_("x'; drop"),'')
// Google refusing the move is not a failure, and a finished workspace isn't set up twice.
moveRefused = true; files[id('P')].parents = ['root']
assert.equal(ctx.setupMovePipeline_({registers:'elsewhere'}),false)
assert.deepEqual(JSON.parse(JSON.stringify(ctx.createWorkspace({}).copied)),[])
assert.equal(zones.length,4)
assert.deepEqual(copies.map(c=>c.name),['Horology — Decision Register','Horology — Document Index','Research — Template','Horology — Agent Register'])
assert.deepEqual(result.failed,['Broken — Template has no link.'])
assert.equal(made,3)
const folderIds = Object.keys(files).filter(k=>k.startsWith('folder'))
assert.equal(files[folderIds[0]].name,'My Horology')
assert.deepEqual(copies.map(c=>c.parent),[folderIds[1],folderIds[1],folderIds[2],folderIds[1]])
assert.equal(registers.values[1][1],link(id('P')))
assert.match(templates.values[1][1],/^https:\/\/docs\.google\.com\/document\/d\//)
assert.equal(bookName,'Horology — Pipeline')
assert.deepEqual(result.status.registers.map(r=>r.state),['yours','yours','yours','yours'])
// Running it again copies nothing more and reuses the saved folder.
const again = ctx.copySetupFiles({})
assert.equal(again.copied.length,0)
assert.equal(made,3)

// Dropdowns: Domain and Entity come from Locations; other columns are sent back unchanged.
const dropped = JSON.parse(JSON.stringify(ctx.updateSetupDropdowns()))
assert.deepEqual(dropped.updated,['Pipeline','Decision Register','Document Index'])
const columns = JSON.parse(JSON.stringify(tables[id('P')].sheets[0].tables[0].columnProperties))
assert.deepEqual(columns[1].dataValidationRule.condition.values,[{userEnteredValue:'Shop'}])
assert.deepEqual(columns[2].dataValidationRule.condition.values,[{userEnteredValue:'Acme'}])
assert.deepEqual(columns[3].dataValidationRule.condition.values,[{userEnteredValue:'Inbox'}])
assert.equal(columns[2].columnIndex,2)
assert.ok(dropped.status.dropdowns.every(d=>d.matches))

assert.throws(()=>ctx.copySetupFiles({folderName:'a/b'}),/without slashes/)

// Progress: three steps, saved for the top bar.
let progress = JSON.parse(JSON.stringify(ctx.getSetupStatus().progress))
assert.equal(progress.total,3)
assert.equal(progress.steps.files,false) // the Broken template still has no link
assert.equal(progress.steps.folders,false)
assert.equal(progress.steps.mcp,false)
assert.equal(progress.done,0)
assert.deepEqual(JSON.parse(data['setup.progress']),{done:progress.done,total:3,created:true})
// The MCP step is done once the document graph has an address.
data['mcp.addresses'] = JSON.stringify({gateway:'https://gateway.example.com/mcp'})
assert.equal(ctx.getSetupStatus().progress.steps.mcp,false)
data['mcp.addresses'] = JSON.stringify({'document-graph':'http://127.0.0.1:8765/mcp'})
assert.equal(ctx.getSetupStatus().progress.steps.mcp,true)
delete data['mcp.addresses']

// Folder builder: a domain goes into the workspace folder, numbered after what's already there.
let added = JSON.parse(JSON.stringify(ctx.addSetupFolder({kind:'domain',label:'Software'})))
assert.equal(added.created.name,'03_Software')
let row = locations.values[locations.values.length-1]
assert.deepEqual(row.slice(0,6),['Software','','Root folder','','03_Software','Hub'])
const softwareRow = locations.values.length
// The new row number comes back, so a batch can add a child to a folder it just made.
assert.equal(added.created.row,softwareRow)
// Inside a folder the workspace made: a business, then a folder in it.
added = JSON.parse(JSON.stringify(ctx.addSetupFolder({kind:'business',label:'My app',parentRow:softwareRow})))
assert.equal(added.created.name,'01_My_app')
added = JSON.parse(JSON.stringify(ctx.addSetupFolder({kind:'folder',label:'Research',type:'Agent output',parentRow:locations.values.length})))
row = locations.values[locations.values.length-1]
assert.deepEqual(row.slice(0,6),['Software','My app','Subfolder','01_My_app','01_Research','Agent output'])
// The dropdowns followed Locations.
assert.deepEqual(JSON.parse(JSON.stringify(tables[id('P')].sheets[0].tables[0].columnProperties[1].dataValidationRule.condition.values)).map(v=>v.userEnteredValue),['Shop','Software'])
// Not inside a folder made in Drive by hand, not a loose folder in a domain with businesses, no duplicates.
assert.throws(()=>ctx.addSetupFolder({kind:'business',label:'X',parentRow:2}),/made outside the workspace/)
assert.throws(()=>ctx.addSetupFolder({kind:'folder',label:'Loose',type:'Agent output',parentRow:softwareRow}),/has entities/)
assert.throws(()=>ctx.addSetupFolder({kind:'domain',label:'software'}),/already a domain/)
assert.throws(()=>ctx.addSetupFolder({kind:'domain',label:'Shop (Example)'}),/Example/)
// An entity can have its own name, apart from its folder's name; duplicates are refused by entity name.
added = JSON.parse(JSON.stringify(ctx.addSetupFolder({kind:'business',label:'Client work',entity:'Acme Co',parentRow:softwareRow})))
row = locations.values[locations.values.length-1]
assert.deepEqual(row.slice(0,6),['Software','Acme Co','Entity folder','03_Software','02_Client_work','Node'])
assert.throws(()=>ctx.addSetupFolder({kind:'business',label:'Other',entity:'acme co',parentRow:softwareRow}),/already has an entity called acme co/)
const tree = JSON.parse(JSON.stringify(ctx.getSetupStatus().locations.folders))
assert.equal(tree.find(f=>f.name==='03_Software').canAdd,true)
assert.equal(tree.find(f=>f.name==='02_Shop').canAdd,false)
// The Folders page gets the same rows, and a purpose is saved with a new folder.
let builder = JSON.parse(JSON.stringify(ctx.getFolderBuilder()))
assert.equal(builder.ready,true)
assert.equal(builder.folders.find(f=>f.name==='03_Software').canAdd,true)
added = JSON.parse(JSON.stringify(ctx.addSetupFolder({kind:'folder',label:'Notes',type:'Agent reference',purpose:'Plans for context',parentRow:softwareRow+1})))
assert.equal(added.status.folders.find(f=>f.name==='02_Notes').purpose,'Plans for context')

// A folder that already exists in Drive is added with its Drive name; nothing is created.
const madeBefore = made
files['own'+'-'.repeat(20)] = {id:'own'+'-'.repeat(20),name:'Pricing work',mimeType:'application/vnd.google-apps.folder',ownedByMe:true}
const ownLink = 'https://drive.google.com/drive/folders/own'+'-'.repeat(20)
added = JSON.parse(JSON.stringify(ctx.addSetupFolderLink({kind:'folder',type:'Agent output',parentRow:3,url:ownLink,purpose:'Pricing research'})))
assert.equal(made,madeBefore)
row = locations.values[locations.values.length-1]
assert.deepEqual(row,['Shop','Acme','Subfolder','01_Acme','Pricing work','Agent output',ownLink,'Pricing research'])
// It can be a new domain, named by the person rather than by the folder.
files['dom'+'-'.repeat(20)] = {id:'dom'+'-'.repeat(20),name:'Old newsletter folder',mimeType:'application/vnd.google-apps.folder',ownedByMe:true}
ctx.addSetupFolderLink({kind:'domain',label:'Newsletter',url:'https://drive.google.com/drive/folders/dom'+'-'.repeat(20)})
assert.deepEqual(locations.values[locations.values.length-1].slice(0,6),['Newsletter','','Root folder','','Old newsletter folder','Hub'])
assert.throws(()=>ctx.addSetupFolderLink({kind:'folder',type:'Agent output',parentRow:3,url:ownLink}),/already in Locations/)
assert.throws(()=>ctx.addSetupFolderLink({kind:'folder',type:'Agent output',parentRow:2,url:'https://example.com'}),/folder link/)

// Paste a link for a row without one, and remove example rows (rows only, never folders).
files['linked'+'-'.repeat(20)] = {id:'linked'+'-'.repeat(20),name:'01_Acme',mimeType:'application/vnd.google-apps.folder',ownedByMe:true}
ctx.setSetupFolderLink({row:3,url:'https://drive.google.com/drive/folders/linked'+'-'.repeat(20)})
assert.match(locations.values[2][6],/linked/)
assert.throws(()=>ctx.setSetupFolderLink({row:3,url:'https://example.com'}),/folder link/)
locations.values.splice(1,0,['Retail (Example)','','Root folder','','02_Retail_Example','Hub','',''])
const removed = ctx.removeSetupExamples()
assert.equal(removed.removed,1)
assert.ok(!locations.values.some(r=>/Example/.test(r[0])))
console.log('Setup status, starter copy, dropdowns, folder builder and folder links passed')
