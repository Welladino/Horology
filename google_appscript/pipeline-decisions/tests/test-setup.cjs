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
const book = {getId:()=>id('P'), getName:()=>bookName, getUrl:()=>link(id('P')), rename:n=>{bookName=n},
  getSheetByName:n=>({Registers:registers,Templates:templates,Locations:locations})[n]||null}

const files = {
  [id('D')]:{id:id('D'),name:'Horology — Decision Register (starter)',mimeType:SHEET,ownedByMe:false},
  [id('I')]:{id:id('I'),name:'Horology — Document Index (starter)',mimeType:SHEET,ownedByMe:false},
  [id('A')]:{id:id('A'),name:'Horology — Agent Register (starter)',mimeType:SHEET,ownedByMe:false},
  [id('R')]:{id:id('R'),name:'Research — Template',mimeType:DOC,ownedByMe:false},
  [id('O')]:{id:id('O'),name:'Own — Template',mimeType:DOC,ownedByMe:true}}
let made = 0, copies = []
const Drive = {Files:{
  get:fid=>{ if (!files[fid]) throw Error('not found'); return files[fid] },
  list:q=>({files:Object.values(files).filter(f=>f.parent && q.q.includes("'"+f.parent+"'")).map(f=>({name:f.name}))}),
  create:r=>{ const fid='folder'+(++made)+'-'.repeat(20); files[fid]={id:fid,name:r.name,mimeType:r.mimeType,ownedByMe:true,parent:(r.parents||[])[0]}; return {id:fid} },
  copy:(r,src)=>{ const fid=id('c'+copies.length).slice(0,30); files[fid]={id:fid,name:r.name,mimeType:files[src].mimeType,ownedByMe:true}; copies.push({name:r.name,parent:r.parents[0]}); return {id:fid} }},
  // Sharing: the script may share only files it made or copied (ownedByMe here); others refuse like drive.file does.
  Permissions:{
    list:fid=>({permissions:(perms[fid]||[]).slice()}),
    create:(p,fid,opts)=>{ if (!files[fid]||!files[fid].ownedByMe||fid===id('P')) throw Error('Insufficient permissions for this file'); shareCalls.push({fid,role:p.role,notify:opts.sendNotificationEmail}); (perms[fid]||=[]).push({id:'p'+shareCalls.length,type:'user',emailAddress:p.emailAddress,role:p.role}) },
    update:(p,fid,pid)=>{ shareCalls.push({fid,role:p.role,update:true}); perms[fid].find(x=>x.id===pid).role=p.role }}}
const perms = {}, shareCalls = []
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
const ctx = vm.createContext({JSON,Object,Array,String,Error,Date,Drive,Sheets,
  PropertiesService:{getScriptProperties:()=>props}, LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  SpreadsheetApp:{flush(){}}, openBook:()=>book, DECISIONS_CONFIG:{WEB_PIPELINE_SHEET_ID:id('P')},
  clearListCache(){}, localDevices_:()=>[], LOCAL_ONLINE_MS:90000, MCP_SYNC_ACCOUNT:'sync@example.iam.gserviceaccount.com',
  clearCachedList(){},
  readFolderLocations:()=>{ const v=locations.values, h=v[0]; return {sheet:locations, headers:h, rows:v.slice(1).map((r,i)=>({row:i+2,data:Object.fromEntries(h.map((k,j)=>[k,r[j]]))})).filter(r=>r.data.Domain)} }})
vm.runInContext(fs.readFileSync(__dirname+'/../src/FolderRules.js','utf8')+fs.readFileSync(__dirname+'/../src/Setup.js','utf8'),ctx)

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

// Copy: three registers and one template, into new folders; links rewritten; Pipeline renamed.
const result = JSON.parse(JSON.stringify(ctx.copySetupFiles({folderName:'My Horology'})))
assert.deepEqual(result.copied,['Horology — Decision Register','Horology — Document Index','Horology — Agent Register','Research — Template'])
assert.deepEqual(result.failed,['Broken — Template has no link.'])
assert.equal(made,3)
const folderIds = Object.keys(files).filter(k=>k.startsWith('folder'))
assert.equal(files[folderIds[0]].name,'My Horology')
assert.deepEqual(copies.map(c=>c.parent),[folderIds[1],folderIds[1],folderIds[1],folderIds[2]])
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

// Sharing is checked, not ticked: the three registers and each linked domain folder.
let shared = JSON.parse(JSON.stringify(ctx.getSetupStatus().shared))
assert.deepEqual(shared.targets.map(t=>t.key+':'+t.role+':'+t.shared),['documents:writer:false','pipeline:reader:false','decisions:reader:false','folder:2:reader:false'])
assert.equal(shared.done,false)
// The Decision Register already has view access, but the Document Index needs edit access.
const docId = Object.keys(files).find(k=>files[k].name==='Horology — Document Index')
const decId = Object.keys(files).find(k=>files[k].name==='Horology — Decision Register')
perms[decId] = [{id:'x1',type:'user',emailAddress:'Sync@example.iam.gserviceaccount.com',role:'reader'}]
perms[docId] = [{id:'x2',type:'user',emailAddress:'sync@example.iam.gserviceaccount.com',role:'reader'}]
assert.deepEqual(JSON.parse(JSON.stringify(ctx.getSetupStatus().shared.targets.map(t=>t.shared))),[false,false,true,false])
// Share for me: upgrades the Document Index, and reports what it can't share (files it didn't make).
const shareResult = JSON.parse(JSON.stringify(ctx.shareSetupFiles()))
assert.deepEqual(shareResult.shared,['Document Index'])
assert.deepEqual(shareCalls,[{fid:docId,role:'writer',update:true}])
assert.equal(shareResult.failed.length,2)
assert.match(shareResult.failed[0],/^Pipeline: Horology can only share files it made/)
assert.equal(shareResult.status.shared.targets[0].shared,true)
assert.equal(ctx.setupShared_(props).done,false)
// Shared by hand: the check sees it and remembers it for the MCP request.
perms[id('P')] = [{id:'x3',type:'user',emailAddress:'sync@example.iam.gserviceaccount.com',role:'reader'}]
perms.x = [{id:'x4',type:'user',emailAddress:'sync@example.iam.gserviceaccount.com',role:'reader'}]
assert.equal(ctx.getSetupStatus().shared.done,true)
assert.equal(JSON.parse(data['setup.shared']).done,true)

// The skills step is the one the owner marks.
assert.equal(ctx.setSetupSkills(true).skills.done,true)
assert.equal(ctx.setSetupSkills(false).skills.done,false)

// Progress: five steps, saved for the top bar; connecting a computer is optional and not counted.
let progress = JSON.parse(JSON.stringify(ctx.getSetupStatus().progress))
assert.equal(progress.total,5)
assert.equal(progress.steps.files,false) // the Broken template still has no link
assert.equal(progress.steps.folders,false)
assert.equal(progress.steps.share,true)
assert.equal(progress.steps.skills,false)
assert.equal(progress.done,1)
assert.equal('computer' in progress.steps,true)
assert.deepEqual(JSON.parse(data['setup.progress']),{done:progress.done,total:5})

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
console.log('Setup status, starter copy, dropdowns, sharing check, skills, folder builder and folder links passed')
