const items = [
  {ID:'43', Title:'Improve the workspace onboarding', Domain:'Product', Status:'Researching', Stage:'Stage 1', Type:'Research',
    Entity:'Horology', Updated:'07/12/2026', 'Goal link':'https://app.clickup.com/t/86onboard', 'Revisit trigger':'After the next onboarding cohort',
    'Summary / Why':'Make the first run easier to understand for new users. New users currently land on an empty Pipeline with no explanation of stages, agents or decisions, and most of them leave before adding a first item. The setup guide is long and assumes the reader already knows how the workbook, Drive folders and agents relate to each other. A simpler first run should explain the minimum needed to capture one item, show where agent work appears, and point to the decision queue. It should also check that the Locations tab is filled in before suggesting any agent run, because runs fail when an agent cannot find the Drive folder for a domain.',
    steps:[{number:'1',task:'Review the current setup guide and first-run screens',status:'Done',specialist:'Explorer'},{number:'2',task:'Propose a three-step first-run flow',status:'',specialist:'Operator'},{number:'3',task:'Draft the empty-state copy for Pipeline and Decisions',status:'',specialist:''}],
    'Next step / Research question':'Review the setup flow and propose a simpler first-run experience.',
    'Agent type':'Codex', 'Agent status':'Ready', 'Run location':'Local', 'Depends on':'42'},
  {ID:'41', Title:'Evaluate the autumn collection', Domain:'Product', Status:'Researching',
    'Summary / Why':'Compare the collection shortlist against the original buying brief.',
    'Next step / Research question':'Review the reference materials and record the strongest candidates.',
    'Agent type':'Claude Code', 'Agent status':'Ready', 'Run location':'Local', URL:'https://example.org/collection'},
  {ID:'42', Title:'Review the editorial calendar', Domain:'Editorial', Status:'Awaiting decision', Stage:'Stage 2', Type:'Plan',
    'Agent status':'No action', 'Current decision ID':'7', 'Summary / Why':'Choose the publication cadence for the next series.\n\nThe last series ran weekly and two pieces slipped because editing could not keep up. Writers have asked for a steadier rhythm.',
    'Next step / Research question':'Agree a cadence the editors can sustain.\nDone when:\n1. The cadence is chosen and recorded as a decision.\n2. The calendar for the next three months is drafted.\n3. Writers have confirmed their slots.\n\n05/12/2026 progress:\n- Editing capacity measured at about 6 hours a piece.\n- Two writers confirmed for the first month.\nStill open: confirm the third writer.'},
  // Finished items, so one goal shows as Done.
  ...[['31','Write the setup guide'],['34','Record the demo video']].map(([ID,Title]) => ({ID, Title, Domain:'Horology', Entity:'', Type:'Plan', Status:'Completed',
    Stage:'Stage 4', 'Agent status':'No action', 'Agent type':'Codex', 'Run location':'Local', 'Goal link':'https://app.clickup.com/t/86docs'}))
]
// Dates in the sample data are counted back from today, so schedules and ages stay believable.
const daysAgo = n => { const d = new Date(Date.now()-n*86400000), pad = x => String(x).padStart(2,'0'); return pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear() }
// Earlier decisions, so the Decisions list, board and filters have something to show in preview.
const pastDecisions = [
  {id:'3',pipelineId:'38',title:'Newsletter platform choice',domain:'Editorial',entity:'',stage:'Investigation proposal',status:'Accepted',question:'Which email platform should the newsletters use?',editable:false,date:'02/12/2026'},
  {id:'4',pipelineId:'39',title:'Sourcing workflow',domain:'Editorial',entity:'',stage:'Specialist deliverable',status:'Accepted',question:'Is the sourcing workflow ready to use for the first issue?',editable:false,date:'03/12/2026'},
  {id:'5',pipelineId:'40',title:'Org-level cloud setup',domain:'Operations',entity:'',stage:'Investigation proposal',status:'Parked',question:'What light cloud foundation should every project start from?',editable:false,date:'04/12/2026'},
  {id:'6',pipelineId:'41',title:'Store analytics events',domain:'Commerce',entity:'Shop',stage:'Implementation question',status:'Rework',question:'Should analytics events be sent from the server or the browser?',editable:false,date:'05/12/2026'},
  {id:'8',pipelineId:'44',title:'Paid ads trial',domain:'Commerce',entity:'Shop',stage:'Investigation proposal',status:'Rejected',question:'Should we trial paid ads before the store has reviews?',editable:false,date:'06/12/2026'},
  {id:'9',pipelineId:'43',title:'Improve the workspace onboarding',domain:'Product',entity:'Horology',stage:'Investigation proposal',status:'Accepted',question:'Which first-run problem should we fix first?',editable:false,date:'07/12/2026'},
  {id:'10',pipelineId:'46',title:'Shortlist suppliers for the store',domain:'Commerce',entity:'Shop',stage:'Investigation proposal',status:'Accepted',question:'Which suppliers should we ask for a quote?',editable:false,date:'10/12/2026'}]
// The items those decisions belong to, and dates for every item, so each record in the sample links to the next.
const more = (ID,Title,Domain,Status,Stage,Type,goal,why,extra) => ({ID,Title,Domain,Status,Stage,Type,'Agent status':'No action','Agent type':'Claude Code','Run location':'Local','Summary / Why':why,...(goal&&{'Goal link':goal}),...extra})
items.push(
  more('38','Choose a newsletter platform','Editorial','Completed','Stage 4','Research','https://www.notion.so/example/Store-launch-1','The store launch needs a newsletter that can grow without a new tool each year.'),
  more('39','Set up the sourcing workflow','Editorial','In progress','Stage 3','Feature','','Writers need one place to collect sources before an issue is drafted.',{'Agent type':'Codex'}),
  more('40','Set up cloud accounts for every project','Operations','Parked','Stage 2','Research','','Projects start with different cloud settings and nobody knows the monthly cost.'),
  more('44','Trial paid ads for the store','Commerce','Rejected','Stage 2','Idea','https://www.notion.so/example/Store-launch-1','Paid ads might bring the first customers after launch.'),
  more('45','Write the store returns page','Commerce','Inbox','Stage 0','Plan','https://www.notion.so/example/Store-launch-1','Customers ask about returns before they buy.',{'Agent type':'Unassigned','Agent status':'Plan'}),
  more('46','Shortlist suppliers for the store','Commerce','Approved','Stage 3','Research','https://www.notion.so/example/Store-launch-1','Two suppliers can meet the launch date, and the store needs one of them signed.',{'Agent status':'Ready'}))
const AGES = {31:[90,60],34:[88,58],38:[70,3],39:[52,3],40:[64,25],41:[48,2],42:[45,1],43:[40,0],44:[30,23],45:[6,6],46:[12,4]}
items.forEach(item => { const [created,updated] = AGES[item.ID] || [0,0]; item.Created = daysAgo(created); item.Updated = daysAgo(updated) })
const decision = {id:'7', title:items.find(item=>item.ID==='42').Title, question:'Which publication cadence should we adopt?',
  editable:true, version:'fixture-1', proposal:'Publish the series fortnightly.', reason:'A fortnight gives each feature time for editing.',
  status:'Proposed', stage:'Investigation proposal', domain:'Editorial', entity:'', pipelineId:'42',
  reasonPoints:['A fortnight gives each feature time for editing.','Two pieces a month matches current writer capacity.'],
  options:[{code:'A',context:'Publish the series fortnightly.',recommended:true,figures:['2 pieces a month','About 6 hours of editing each']},
    {code:'B',context:'Publish weekly for the first month, then fortnightly.',recommended:false,figures:['6 pieces in the first two months']},
    {code:'C',context:'Publish monthly as a longer feature.',recommended:false,figures:[]}], links:['https://example.org/editorial']}
const requests = {}
// Preview data for the MCP page.
const mcp = {'document-graph':'https://document-graph-example.run.app/mcp'}
const mcpCustom = [{id:'gateway',name:'Gateway',url:'https://mcp-gateway-example.run.app/mcp',purpose:'',token:false,connection:'horology'}]
let mcpNext = 2

// Preview data for the Set up page: a fresh copy of the starter Pipeline.
const sheetLink = id => 'https://docs.google.com/spreadsheets/d/'+id+'/edit'
const setup = {
  pipeline:{name:'Horology — Pipeline (starter)',url:sheetLink('1PreviewPipelineSheetId0000000000'),starter:true},
  registers:[
    {row:2,key:'pipeline',name:'Horology — Pipeline',url:sheetLink('1StarterPipeline00000000000000'),state:'relink'},
    {row:3,key:'decisions',name:'Horology — Decision Register',url:sheetLink('1StarterDecisions0000000000000'),state:'starter'},
    {row:4,key:'documents',name:'Horology — Document Index',url:sheetLink('1StarterDocuments0000000000000'),state:'starter'},
    {row:5,key:'agents',name:'Horology — Agent Register',url:sheetLink('1StarterAgents000000000000000'),state:'starter'}],
  templates:[
    {row:2,key:'',name:'Research — Template',url:'https://docs.google.com/document/d/1StarterResearch00000000000/edit',state:'starter'},
    {row:3,key:'',name:'Plan — Template',url:'https://docs.google.com/document/d/1StarterPlan0000000000000000/edit',state:'starter'}],
  dropdowns:[{key:'pipeline',label:'Pipeline',domain:{current:['Software (Example)','E-commerce (Example)','Newsletter (Example)'],missing:[],extra:[]},entity:{current:['My app (Example)','My shop (Example)'],missing:[],extra:[]},matches:true},
    {key:'decisions',label:'Decision Register',error:'Copy the Decision Register to your Drive first.'},
    {key:'documents',label:'Document Index',error:'Copy the Document Index to your Drive first.'}],
  folder:null}
// Locations rows: the starter's three example domains, which have no folder links.
const example = (row,domain,entity,kind,parent,name,type,purpose) => ({row,domain,entity,kind,parent,name,type,url:'',purpose,example:true,canAdd:false})
const locations = [
  example(2,'Software (Example)','','Root folder','','Software','Hub','A software product'),
  example(3,'Software (Example)','My app (Example)','Entity folder','Software','My app','Node','One app'),
  example(4,'Software (Example)','My app (Example)','Subfolder','My app','01_Research','Agent output','Research the agents write'),
  example(5,'Software (Example)','My app (Example)','Subfolder','My app','02_Plans','Agent reference','Plans and notes for context'),
  example(6,'E-commerce (Example)','','Root folder','','E-commerce','Hub','An online shop'),
  example(7,'E-commerce (Example)','My shop (Example)','Entity folder','E-commerce','My shop','Node','One shop'),
  example(8,'Newsletter (Example)','','Root folder','','Newsletter','Hub','A newsletter'),
  example(9,'Newsletter (Example)','','Subfolder','Newsletter','01_Issues','Agent output','Drafts of each issue')]
const folderLink = name => 'https://drive.google.com/drive/folders/preview-'+encodeURIComponent(name)
function locationSummary(){
  const unique = list => list.filter((v,i) => v && list.indexOf(v) === i)
  return {folders:locations, rows:locations.length,
    domains:unique(locations.filter(f => f.kind==='Root folder').map(f => f.domain)),
    entities:unique(locations.filter(f => f.kind==='Entity folder').map(f => f.entity)),
    missingLinks:locations.filter(f => !f.url).length, examples:locations.filter(f => f.example).length}
}
function setupProgress(status){
  const open = list => list.some(f => f.state !== 'yours'), loc = status.locations
  const steps = {files:!status.pipeline.starter && !open(status.registers) && !open(status.templates),
    folders:loc.domains.length > 0 && !loc.examples && !loc.missingLinks && !status.dropdowns.some(d => !d.matches),
    mcp:!!status.mcp.url}
  const keys = Object.keys(steps)
  return {steps, done:keys.filter(k => steps[k]===true).length, total:keys.length}
}
function syncDropdowns(){
  const loc = locationSummary()
  setup.dropdowns.forEach(d => { if (!d.error) { d.domain = {current:loc.domains,missing:[],extra:[]}; d.entity = {current:loc.entities,missing:[],extra:[]}; d.matches = true } })
}
const mcpPlace = url => !url ? '' : /^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?\/mcp$/.test(url) ? 'local' : 'cloud'
let created = globalThis.location?.hash !== '#create'
const setupView = () => {
  const status = {...JSON.parse(JSON.stringify(setup)), locations:JSON.parse(JSON.stringify(locationSummary())), mcp:{url:mcp['document-graph']}}
  // The demo starts past Create my workspace; /demo/#create starts before it, with the bar that opens Set up.
  status.created = created; status.triggers = !setup.registers.some(r => r.state!=='yours'); status.progress = {...setupProgress(status),created}; return status }
const builderView = () => ({ready:!!setup.folder, folders:JSON.parse(JSON.stringify(locations))})
const TYPES = ['Agent output','Agent reference','Node','Others']
function planRow(request,label){
  const parent = locations.find(f => f.row === request.parentRow)
  if (request.kind==='domain') {
    if (locations.some(f => f.kind==='Root folder' && f.domain.toLowerCase()===label.toLowerCase())) throw new Error('There is already a domain called '+label+'.')
    return {parent:null, folder:{domain:label,entity:'',kind:'Root folder',parent:'',type:'Hub'}}
  }
  if (!parent) throw new Error('That folder is no longer in Locations. Refresh and try again.')
  if (request.kind==='business') {
    if (parent.kind!=='Root folder') throw new Error('Add an entity straight inside a domain.')
    const entity = String(request.entity||label).trim()
    if (locations.some(f => f.kind==='Entity folder' && f.domain===parent.domain && f.entity.toLowerCase()===entity.toLowerCase())) throw new Error(parent.domain+' already has an entity called '+entity+'.')
    return {parent, folder:{domain:parent.domain,entity,kind:'Entity folder',parent:parent.name,type:'Node'}}
  }
  if (!TYPES.includes(request.type)) throw new Error('Choose what the folder is for.')
  if (parent.kind==='Root folder' && locations.some(f => f.kind==='Entity folder' && f.domain===parent.domain)) throw new Error(parent.domain+' has entities, so add folders inside one of them.')
  return {parent, folder:{domain:parent.domain,entity:parent.entity,kind:'Subfolder',parent:parent.name,type:request.type}}
}
function addPreviewLink(request){
  const match = String(request.url||'').match(/\/folders\/([\w-]+)/)
  if (!match) throw new Error('Paste a Drive folder link. It contains /folders/.')
  if (locations.some(f => f.url.endsWith('/'+match[1]))) throw new Error('That folder is already in Locations.')
  const name = 'My '+(request.kind==='folder' ? 'folder' : request.kind)+' '+match[1].slice(0,4)
  const label = request.kind==='folder' ? name : String(request.label||name).trim()
  const {folder} = planRow(request,label)
  const created = {...folder,row:Math.max(1,...locations.map(f => f.row))+1,name,url:'https://drive.google.com/drive/folders/'+match[1],purpose:String(request.purpose||'').trim(),example:false,canAdd:false}
  locations.push(created); syncDropdowns()
  return {created:{name,url:created.url,row:created.row},warnings:[],status:builderView()}
}
function addPreviewFolder(request){
  const label = String(request.label||(request.kind==='business' ? request.entity : '')||'').trim()
  if (!label || /\(example\)|[\/\\]/i.test(label)) throw new Error('Use a name without slashes or "(Example)".')
  if (!setup.folder) throw new Error('Copy your registers first. New domains go in that folder.')
  const {parent,folder} = planRow(request,label)
  if (parent && !parent.canAdd) throw new Error(parent.name+' was made outside the workspace, so folders can\'t be created inside it here. Create the folder in Drive, then add it with "Use a folder I already have".')
  const siblings = locations.filter(f => request.kind==='domain' ? f.kind==='Root folder' && !f.example : f.parent===parent?.name && f.domain===parent?.domain)
  const name = String(siblings.length+1).padStart(2,'0')+'_'+label.replace(/\s+/g,'_')
  const row = Math.max(1,...locations.map(f => f.row))+1
  const created = {...folder,row,name,url:folderLink(name),purpose:String(request.purpose||'').trim(),example:false}
  created.canAdd = created.kind!=='Subfolder' || created.type==='Node'
  locations.push(created); syncDropdowns()
  return {created:{name,url:created.url,row:created.row},warnings:[],status:builderView()}
}
const mcpView = () => ({
  services:[{key:'document-graph',name:'Document graph',required:true,localUrl:'http://127.0.0.1:8765/mcp',connection:'horology-document-graph',purpose:'Claims and records runs, and finds what has already been researched and decided.'}].map(s => ({...s,url:mcp[s.key],place:mcpPlace(mcp[s.key])})),
  custom:mcpCustom.map(s => ({...s,place:s.url.startsWith('http:')?'local':'cloud'})),
  computers:[{name:'My Mac',online:true,graph:{connected:false,message:'Sign-in needed: restart the runner in Terminal and open the sign-in link it prints.',checkedAt:Date.now()-120000}}]})

// Preview data for the Computers page: one connected Mac with Claude Code ready, Codex missing and
// Hermes running with two sign-ins to fix.
const local = {enabled:true, legacyRunner:false, pairingExpires:0, webUrl:'https://script.google.com/macros/s/PREVIEW/exec',
  agents:[{name:'Claude Code',command:'claude'},{name:'Codex',command:'codex'},{name:'Hermes',command:'docker'}],
  devices:[{id:'preview0device01',name:'Studio Mac',pairedAt:Date.now()-86400000,seen:Date.now()-20000,online:true,checkedAt:Date.now()-60000,
    paths:{'Claude Code':'/opt/homebrew/bin/claude',Codex:'/opt/homebrew/bin/codex'},graph:{connected:true,message:'Signed in.'},
    checks:{'Claude Code':{path:'/opt/homebrew/bin/claude',found:true,signedIn:true,version:'2.1.267 (Claude Code)',message:''},
      Codex:{path:'/opt/homebrew/bin/codex',found:true,signedIn:true,version:'codex-cli 0.150.0',message:''},
      Hermes:{path:'/usr/local/bin/docker',found:true,signedIn:true,version:'v0.22.5',message:'',toFix:3}},
    detected:{'Claude Code':['/opt/homebrew/bin/claude'],Codex:['/opt/homebrew/bin/codex'],Hermes:['/usr/local/bin/docker']}}]}
const localView = () => JSON.parse(JSON.stringify(local))
const L = (key,group,label,level,message='') => ({key,group,label,level,message})
const localDetails = {checkRequested:0, online:true, agents:{
  'Claude Code':{checkedAt:Date.now()-240000,lines:[L('claude.signin','On this computer','Signed in','ok'),
    L('claude.mcp.document-graph','Connections','Horology document graph','ok','Connected'),
    L('claude.mcp.mcp-gateway','Connections','Horology tools gateway','ok','Connected'),
    L('claude.skills','Skills','Horology skills installed in Claude Code','note','Not installed. Runs read the skills from your Horology folder for now.')]},
  Codex:{checkedAt:Date.now()-240000,lines:[L('codex.signin','On this computer','Signed in','ok'),
    L('codex.mcp.document-graph','Connections','Horology document graph','ok','Signed in'),
    L('codex.mcp.mcp-gateway','Connections','Horology tools gateway','ok','Signed in'),
    L('codex.skills','Skills','Horology plugins installed in Codex','ok','horology-workflows')]},
  Hermes:{checkedAt:Date.now()-240000,lines:[L('hermes.docker','On this computer','Docker and the Hermes container','ok','Running'),
    L('hermes.profiles','On this computer','Coordinator, Operator and Explorer','ok','All three found'),
    L('hermes.gateway','On this computer','Gateway','ok','Running for all three'),
    L('hermes.skills','On this computer','Horology skills up to date','warn','Older than this folder for Operator'),
    L('hermes.mcp.default.document-graph-https','Connections','Coordinator · document-graph-https','warn','Needs you to sign in again.'),
    L('hermes.mcp.default.composio-coordinator','Connections','Coordinator · Composio Coordinator','ok','Connected'),
    L('hermes.mcp.operator.composio-operator','Connections','Operator · Composio Operator','ok','Connected'),
    L('hermes.mcp.operator.github-mcp','Connections','Operator · Github MCP','bad','The token or key was refused.'),
    L('hermes.modal','Connections','Explorer · Modal sandbox','ok','Token valid')]}}}

// Preview data for the Knowledge page's Sync and Entities views: Document Index rows, a graph task the
// connected Mac "runs" after a few seconds, and an entity map of a newsletter and software workspace.
const DOC = id => 'https://docs.google.com/document/d/1PreviewDoc'+id+'0000000000/edit'
const graphDocs = [
  ['D-21','Newsletter platform comparison','Research','Newsletter','',true,'synced','41'],
  ['D-22','Sponsorship pricing benchmarks','Research','Newsletter','',true,'synced','18'],
  ['D-23','Editorial calendar: fortnightly or weekly?','Plan','Newsletter','',true,'synced','7'],
  ['D-24','Welcome sequence draft','Content','Newsletter','',false,'not_applicable',''],
  ['D-31','My app: onboarding funnel audit','Research','Software','My app',true,'synced','25'],
  ['D-32','My app: payments provider assessment','Assessment','Software','My app',true,'synced','12'],
  ['D-33','My app: pricing page plan','Plan','Software','My app',true,'error',''],
  ['D-34','Competitor teardown: Notion templates','Research','Software','',true,'not_shared',''],
  ['D-35','Quarterly review notes','Others','Software','',false,'',''],
  ['D-36','My app: payments provider assessment v2','Assessment','Software','My app',true,'synced','3'],
  ['D-41','Shop: supplier shortlist','Research','E-commerce','',true,'too_long',''],
  ['D-42','Shop: returns policy','Plan','E-commerce','',false,'',''],
  ['D-43','Shop: holiday campaign brief','Content','E-commerce','',true,'','']
].map(([id,title,type,domain,entity,included,status,revision]) => ({id,title,url:DOC(id.slice(2)),type,domain,entity,included,status,revision,graphId:status==='synced'?String(100+Number(id.slice(2))):''}))
// How the documents link: a replaced version and a plan built on it, so the trace panel shows Versions, and Overview and Documents show the older version notice.
const DOC_LINKS = {'D-21':{'Pipeline ID':'38'}, 'D-23':{'Pipeline ID':'42'}, 'D-41':{'Pipeline ID':'46'}, 'D-42':{'Pipeline ID':'45'}, 'D-43':{'Pipeline ID':'44'}, 'D-31':{'Pipeline ID':'43'}, 'D-33':{'Pipeline ID':'43','Based on':'D-32'},
  'D-36':{'Supersedes document ID':'D-32','Based on':'D-31','Change note':'Recommends Stripe instead of Paddle; fees updated to 2026 rates.'}}
// Depends on, worked out as the Apps Script does: what an item waits on and what needs it.
const dependencies = id => {
  const ids = item => String(item['Depends on']||'').split(/[,;\s]+/).filter(Boolean)
  const summary = other => {const o=items.find(x=>x.ID===other);return {id:other,title:o?o.Title:'Not in the Pipeline',status:o?o.Status||'':''}}
  const item = items.find(x=>x.ID===id), dependsOn = item ? ids(item).map(summary) : []
  return {dependsOn, waitingOn:dependsOn.filter(d=>d.status!=='Completed').map(d=>d.id),
    neededBy:items.filter(x=>ids(x).includes(id)).map(x=>summary(x.ID))}
}
const graphTask = {current:null, map:{links:0,sources:0,updated:Date.now()-3*86400000}}
const graphTaskView = () => {
  const device = local.devices.find(d => d.online)
  return JSON.parse(JSON.stringify({computer:device ? {name:device.name, graph:true} : null, current:graphTask.current, map:graphTask.map}))
}
// The Entity types tab: the default entity and relation types a workspace starts with.
const ENTITY_TYPES = {entity:['company','product','platform or tool','service or component','market or country','audience segment','channel','person','feature','metric','other'],
  relation:['competes with','uses','targets','supplies','part of','replaces','integrates with','owns']}
// Entities found in the preview documents: [id, name, bucket, documents, aliases]
const ENTITIES = [
  [1,'ConvertKit','company',6,'Kit'],[2,'Beehiiv','company',5,''],[3,'Substack','company',5,''],[4,'Ghost','company',3,''],
  [5,'Mailchimp','company',2,''],[6,'Stripe','platform or tool',5,''],[7,'Paddle','platform or tool',3,''],[8,'Lemon Squeezy','platform or tool',2,''],
  [9,'Notion','platform or tool',4,''],[10,'Figma','platform or tool',2,''],[11,'Google Analytics','platform or tool',3,'GA4'],
  [12,'My app','product',7,''],[13,'Weekly digest','product',4,'the digest'],[14,'Template packs','product',3,''],
  [15,'Indie founders','audience segment',5,''],[16,'Small agencies','audience segment',3,''],[17,'Students','audience segment',2,''],
  [18,'Twitter / X','channel',4,'X'],[19,'LinkedIn','channel',3,''],[20,'SEO','channel',3,'search'],[21,'Product Hunt','channel',2,''],
  [22,'Open rate','metric',4,''],[23,'Activation rate','metric',3,''],[24,'Churn','metric',3,''],[25,'MRR','metric',2,''],
  [26,'Onboarding checklist','feature',3,''],[27,'Usage-based pricing','feature',2,''],[28,'Referral programme','feature',2,''],
  [29,'Document graph','service or component',3,''],[30,'Supervisor','service or component',2,''],[39,'Payment webhooks','service or component',2,''],
  [31,'European Union','market or country',2,'EU'],[32,'United Kingdom','market or country',3,'UK'],[33,'Shopify','platform or tool',3,''],
  [34,'Etsy','company',2,''],[38,'Print partner','company',2,''],[35,'Holiday season','other',2,'Q4'],
  [36,'Priya (editor)','person',2,''],[37,'Tom (designer)','person',2,'']]
const RELATIONS = [
  [1,'competes with',2,4],[1,'competes with',3,3],[2,'competes with',3,4],[4,'competes with',3,2],[5,'competes with',1,1],[6,'competes with',7,2],[7,'competes with',8,1],[33,'competes with',34,1],[13,'competes with',3,2],
  [13,'uses',2,3],[12,'uses',6,3],[12,'uses',11,2],[14,'uses',9,3],[14,'uses',10,2],[12,'uses',29,2],[30,'uses',29,3],[16,'uses',9,2],[13,'uses',18,2],[13,'uses',19,2],[14,'uses',20,2],[12,'uses',21,2],[12,'uses',8,1],
  [13,'targets',15,4],[12,'targets',15,3],[12,'targets',16,2],[14,'targets',17,2],[12,'targets',23,3],[12,'targets',24,2],[12,'targets',25,2],[13,'targets',22,4],[14,'targets',32,1],[12,'targets',31,1],
  [7,'targets',31,2],[8,'targets',31,1],[6,'targets',32,1],[14,'targets',35,2],[26,'targets',23,2],[28,'targets',24,1],[20,'targets',15,1],
  [6,'supplies',12,2],[38,'supplies',14,2],[38,'supplies',34,1],[37,'supplies',14,2],[7,'supplies',12,1],
  [26,'part of',12,3],[27,'part of',12,2],[28,'part of',12,1],[39,'part of',12,2],[29,'part of',30,1],
  [13,'replaces',5,2],[2,'replaces',5,1],[7,'replaces',6,1],
  [13,'integrates with',9,1],[6,'integrates with',33,2],[11,'integrates with',33,1],[12,'integrates with',9,1],[29,'integrates with',9,1],[39,'integrates with',6,2],
  [36,'owns',13,2],[37,'owns',14,1],[1,'owns',22,1]]
// Documents naming each entity; the entity's domains come from these documents' Document Index rows.
const NEWS = ['D-21','D-22','D-23'], SOFT = ['D-31','D-32','D-33','D-34'], SHOP = ['D-41','D-43']
const SOURCES = {}
;[[NEWS,[1,2,3,4,5,13,15,18,19,22,36]],[SOFT,[6,7,8,9,10,11,12,16,20,21,23,24,25,26,27,28,29,30,31,32,39]],[SHOP,[14,17,33,34,35,37,38]]]
  .forEach(([docs,ids]) => ids.forEach((id,i) => { SOURCES[id] = [docs[i%docs.length], docs[(i+1)%docs.length]].filter((d,j,all) => all.indexOf(d)===j) }))
;[6,9,15].forEach(id => SOURCES[id].push('D-43'))
// Preview starts with relationships already loaded, so the matrix has something to show.
Object.assign(graphTask.map, {links:RELATIONS.length, sources:Object.values(SOURCES).flat().length})
// The Document Index tabs behind the entity map. The two map tabs exist once relationships are loaded.
function entityTables(){
  const mapped = graphTask.map.links > 0, entity = id => ENTITIES.find(e => e[0]===id), tab = rows => mapped ? table(rows) : noTab
  return {entities:table(ENTITIES.map(([id,name,bucket,documents,aliases]) => ({'Entity ID':id,Name:name,Bucket:bucket,Documents:documents,Aliases:aliases,Status:'active'}))),
    entityTypes:table(Object.entries(ENTITY_TYPES).flatMap(([Kind,names]) => names.map(Name => ({Kind,Name})))),
    entityLinks:tab(RELATIONS.map(([from,Relation,to,Passages]) => ({'From ID':from,From:entity(from)[1],'From bucket':entity(from)[2],Relation,
      'To ID':to,To:entity(to)[1],'To bucket':entity(to)[2],Passages}))),
    entitySources:tab(Object.entries(SOURCES).flatMap(([id,docs]) => docs.map(d => graphDocs.find(x => x.id===d)).map(d => (
      {'Entity ID':Number(id),Entity:entity(Number(id))[1],Document:d.title,'Document type':d.type,'Drive URL':d.url}))))}
}
function startPreviewTask(kind){
  if (graphTask.current && ['queued','running'].includes(graphTask.current.state)) return graphTaskView()
  graphTask.current = {kind, ticket:'preview', state:'queued', requested:Date.now(), updated:Date.now(), message:''}
  setTimeout(() => { graphTask.current.state = 'running'; graphTask.current.updated = Date.now() }, 1500)
  setTimeout(() => {
    if (kind==='map') graphTask.map = {links:RELATIONS.length, sources:Object.values(SOURCES).flat().length, updated:Date.now()}
    else graphDocs.forEach(d => { if (d.included && !d.status) d.status = 'synced'; if (!d.included && d.status==='synced') d.status = 'not_applicable' })
    Object.assign(graphTask.current, {state:'done', updated:Date.now(),
      message:kind==='map' ? 'Map refreshed: '+ENTITIES.length+' entities, '+RELATIONS.length+' links.' : 'Sync started. Graph Sync Status fills in as documents finish.'})
  }, 5000)
  return graphTaskView()
}
const graphSyncView = () => ({rows:JSON.parse(JSON.stringify(graphDocs)), sheetUrl:sheetLink('1PreviewDocumentSheetId0000000000'), task:graphTaskView()})

// Goals page preview: goals come from items' Goal link; proposals as the strategist and watchers write them.
const GOAL_ONBOARD='https://app.clickup.com/t/86onboard',GOAL_STORE='https://www.notion.so/example/Store-launch-1',GOAL_DOCS='https://app.clickup.com/t/86docs'
const proposals=[
  {id:'12',created:daysAgo(1),source:'strategist',kind:'Gap',goalLink:GOAL_ONBOARD,domain:'Product',entity:'',title:'Draft the onboarding email sequence',
    why:'The onboarding goal is due in seven weeks and no item covers the welcome emails, which the goal lists as a deliverable.',
    evidence:[{text:'Onboarding research',url:'https://example.org/onboarding'},{text:'#43 has no email step',url:''}],type:'Research',agent:'Claude Code',pipelineId:'',status:'Proposed',decided:'',reason:''},
  {id:'11',created:daysAgo(1),source:'strategist',kind:'Missing link',goalLink:GOAL_STORE,domain:'Editorial',entity:'',title:'Link #42 to the store launch goal',
    why:'#42 plans the editorial cadence for launch week, but has no Goal link.',evidence:[],type:'',agent:'',pipelineId:'42',status:'Proposed',decided:'',reason:''},
  {id:'10',created:daysAgo(2),source:'W-4 Competitor pricing',kind:'New watcher',goalLink:'',domain:'Product',entity:'',title:'Watch competitor price changes monthly',
    why:'Two competitors changed prices in November, so a monthly check would catch the next change.',evidence:[{text:'Pricing notes',url:'https://example.org/pricing'}],type:'',agent:'',pipelineId:'',status:'Proposed',decided:'',reason:''},
  {id:'9',created:daysAgo(3),source:'strategist',kind:'Risk',goalLink:GOAL_ONBOARD,domain:'Product',entity:'',title:'Onboarding goal has nothing in progress this week',
    why:'Both items wait on decisions.',evidence:[],type:'',agent:'',pipelineId:'',status:'Proposed',decided:'',reason:''},
  {id:'7',created:daysAgo(9),source:'strategist',kind:'Gap',goalLink:GOAL_STORE,domain:'Editorial',entity:'',title:'Paid ads test for launch',
    why:'Ads could add reach.',evidence:[],type:'Research',agent:'Codex',pipelineId:'',status:'Rejected',decided:daysAgo(8),reason:'No ad budget this quarter.'}]
const GOALS_TAB=[{'Goal link':GOAL_ONBOARD,Name:'Launch the new onboarding',Due:'31/01/2027',Status:'in progress','Read on':daysAgo(2)},
  {'Goal link':GOAL_STORE,Name:'Open the online store',Due:daysAgo(-12),Status:'in progress','Read on':daysAgo(2)},
  {'Goal link':GOAL_DOCS,Name:'Publish the public docs',Due:'20/12/2026',Status:'in progress','Read on':daysAgo(2)}]
// Scheduled agents, as the Agent Register's Watchers tab lists them, and the reports they saved.
const WATCHERS=[
  ['','Strategist','Strategy','','','Every goal against the Pipeline','Mondays 09:07','Claude routine','Active','Sheets, ClickUp, Horology document graph','','Use the horology-strategist skill…'],
  ['4','Competitor pricing','Watcher','Store',GOAL_STORE,'Price changes on three competitor stores','Mondays 08:07','Codex task','Active','Drive, Sheets, Horology gateway','3','Check the three competitor stores…'],
  ['1','Technology watch','Watcher','Horology','','MCP, agent SDK and Apps Script releases','Daily 09:00','Claude routine','Active','Web search, Drive','2','Search for…'],
  ['2','Daily digest','Digest','','','','Daily 17:30','ChatGPT','Active','Sheets, Drive','',''],
  ['3','Planner','Planner','','','','Weekdays','Claude routine','Paused','','','']
].map(([ID,Name,Type,Domain,goal,watch,Schedule,Platform,Status,Connectors,cap,Prompt])=>({ID,Name,Type,Domain,'Goal link':goal,'What to watch':watch,Schedule,
  Timezone:'Asia/Singapore',Platform,Status,Connectors,'Proposal cap':cap,Prompt,'Report folder':'','Schedule reference':ID?'':'https://claude.ai/code/routines'}))
const REPORTS=[['D-51','Technology watch',0],['D-52','Horology digest',1],['D-53','Competitor pricing',10]]
  .map(([id,agent,ago])=>({'Document ID':id,Title:agent+' — '+daysAgo(ago),'Drive URL':DOC(id.slice(2)),'Document Type':'Report'}))
const PAGES=[
  ['43','D-31','Onboarding findings','Where new users stop in the first run, and what to fix first.','onboarding','07/12/2026','R-103'],
  ['46','D-41','Demand forecast for the launch','A forecast with its range, tested against last year.','','09/12/2026','R-106','Notebook','https://drive.google.com/file/d/preview-notebook/view'],
  ['46','D-41','Supplier cost model','Change the order size to see the cost per unit.','','09/12/2026','R-106','','https://docs.google.com/spreadsheets/d/preview-model/edit'],
  ['46','D-41','Supplier shortlist','Two suppliers that can meet the launch date.','suppliers','10/12/2026','R-106'],
  ['42','D-23','Editorial calendar: fortnightly or weekly?','Compares three publishing cadences against writer capacity and editing time.','editorial-calendar','05/12/2026','R-101'],
  ['40','D-28','Org-level cloud setup','A light cloud foundation every project can start from, with costs.','cloud-setup','04/12/2026','R-97'],
  ['38','D-21','Newsletter platform choice','','newsletter','28/11/2026','R-80']
].map(([item,doc,Title,Description,page,Published,run,Type='',url=''])=>({'Pipeline ID':item,'Document ID':doc,Title,Type,Description,URL:url||'https://example.com/pages/'+page+'/',Published,'Run ID':run}))

// The tabs as the script's getRows sends them. The preview runs the same code on them as a real workspace.
const noTab={rows:[],columns:[],problem:'no-tab'}
// columns: every column the script may send for the tab, so a sample row can leave one out.
const PIPELINE_COLUMNS=['ID','Title','Domain','Entity','Type','Status','Stage','Review stage','Agent status','Agent type','Run location','Current decision ID','Updated','Created',
  'Summary / Why','Next step / Research question','Revisit trigger','URL','Goal link','Depends on']
function table(rows,columns=[...new Set(rows.flatMap(Object.keys))]){return {rows:rows.map(row=>Object.fromEntries(columns.filter(c=>row[c]).map(c=>[c,row[c]]))),columns,problem:''}}
const locationRows=()=>locations.map(f=>({Domain:f.domain,Entity:f.entity,Kind:f.kind,Parent:f.parent,Name:f.name,Type:f.type,Location:f.url,Purpose:f.purpose}))
const DECISION_DOCS={3:'21',9:'31',10:'41',8:'43'}
const sheetTables=()=>({
  pipeline:table(items,PIPELINE_COLUMNS),
  goals:table(GOALS_TAB),
  proposals:table(proposals.map(p=>({'Proposal ID':p.id,Created:p.created,Source:p.source,Kind:p.kind,'Goal link':p.goalLink,Domain:p.domain,Entity:p.entity,Title:p.title,Why:p.why,
    Evidence:p.evidence.map(e=>[e.text,e.url].filter(Boolean).join(': ')).join('\n'),'Suggested type':p.type,'Suggested agent':p.agent,'Pipeline ID':p.pipelineId,Status:p.status,Decided:p.decided,Reason:p.reason}))),
  locations:table(locationRows(),['Domain','Entity','Kind','Parent','Name','Type','Location','Purpose']),
  decisions:table([{'Decision ID':decision.id,'Pipeline ID':decision.pipelineId,Status:decision.status,Question:decision.question,'Research Links':DOC('23')},
    ...pastDecisions.map(d=>({'Decision ID':d.id,'Pipeline ID':d.pipelineId,Status:d.status,Question:d.question,'Research Links':DECISION_DOCS[d.id]?DOC(DECISION_DOCS[d.id]):''}))]),
  // Every Document Index row is a record, as in the real workspace.
  documents:table([...graphDocs.map(d=>({'Document ID':d.id,Title:d.title,'Drive URL':d.url,'Document Type':d.type,Domain:d.domain,...DOC_LINKS[d.id]})),...REPORTS]),
  pages:table(PAGES),
  watchers:table(WATCHERS),
  ...entityTables()})
const sheetGaps = [{key:'decisions',label:'Decision Register',tab:'Options',missingTab:true,missing:['Decision ID','Code','Summary','Recommended','Key figures']}]
function sheetCheckView() {
  const books = [['pipeline','Pipeline'],['decisions','Decision Register'],['documents','Document Index'],['agents','Agent Register']].map(([key,label]) =>
    ({key,label,state:'yours',url:'https://docs.google.com/spreadsheets/d/preview-'+key+'/edit',tabs:sheetGaps.filter(g => g.key===key).map(({tab,missingTab,missing}) => ({tab,missingTab,missing:[...missing]}))}))
  return {books,missing:books.reduce((n,b) => n+b.tabs.reduce((m,t) => m+t.missing.length+(t.missingTab?1:0),0),0),checked:books.length}
}

export const fixture = {
  getRows:({tables}) => { const all = sheetTables(); return {tables:JSON.parse(JSON.stringify(Object.fromEntries(tables.map(name => [name,all[name]]))))} },
  // The sample computer reports every 30 seconds, as a running runner does.
  getLocalAgents:() => { for (const d of local.devices) if (Date.now() - d.seen > 30000) d.seen = Date.now(); return localView() },
  getGraphSync:() => graphSyncView(),
  setGraphInclusion:({ids,include}) => {
    if (!ids?.length) throw new Error('Choose at least one document.')
    let changed = 0
    ids.forEach(id => { const d = graphDocs.find(x => x.id===id); if (d && d.included !== (include===true)) { d.included = include===true; changed++ } })
    return {...graphSyncView(), changed, problems:[]}
  },
  getGraphTask:() => graphTaskView(),
  requestGraphTask:kind => {
    if (!local.devices.some(d => d.online)) throw new Error('No computer is connected. Open the runner on your computer, or copy the prompt instead.')
    return startPreviewTask(kind)
  },
  getSetupStatus:() => setupView(),
  copySetupFiles:request => {
    const copied = []
    setup.registers.concat(setup.templates).forEach(f => { if (f.state==='starter') copied.push(f.name); if (f.state!=='missing') f.state='yours' })
    setup.pipeline = {...setup.pipeline,name:'Horology — Pipeline',starter:false}
    setup.folder = {url:'https://drive.google.com/drive/folders/preview-'+encodeURIComponent(request.folderName||'Horology')}
    setup.dropdowns.forEach(d => { if (d.error) delete d.error }); syncDropdowns()
    return {copied,failed:[],folder:setup.folder,status:setupView()}},
  createWorkspace:() => { created = true; return {...fixture.copySetupFiles({folderName:'Horology'}),warnings:[]} },
  turnOnDecisionTriggers:() => ({status:setupView()}),
  updateSetupDropdowns:() => ({updated:['Pipeline','Decision Register','Document Index'],skipped:[],status:setupView()}),
  getSetupProgress:() => setupView().progress,
  // Sheet check: in the preview the Decision Register lacks the Options tab until Add missing.
  getSheetCheck:() => sheetCheckView(),
  addMissingSheetParts:() => { const added = sheetGaps.map(g => g.label+(g.missingTab ? ': tab '+g.tab : ' '+g.tab+': '+g.missing.join(', '))); sheetGaps.length = 0; return {...sheetCheckView(),added} },
  getFolderBuilder:() => builderView(),
  addSetupFolder:request => addPreviewFolder(request),
  addSetupFolderLink:request => addPreviewLink(request),
  setSetupFolderLink:request => { const f = locations.find(x => x.row===request.row); if (!/^https:\/\/drive\.google\.com\/drive\/folders\//.test(request.url||'')) throw new Error('Paste a Drive folder link. It contains /folders/.'); f.url = request.url; syncDropdowns(); return builderView() },
  removeSetupExamples:() => { const before = locations.length; for (let i = locations.length-1; i >= 0; i--) if (locations[i].example && !locations[i].url) locations.splice(i,1); syncDropdowns(); return {removed:before-locations.length,warnings:[],status:setupView()} },
  getMcpSetup:() => mcpView(),
  checkMcpServices:() => ({services:Object.fromEntries([...Object.keys(mcp).filter(k => mcpPlace(mcp[k])==='cloud'),...mcpCustom.filter(s => s.url.startsWith('https:')).map(s => s.id)].map(k => [k,{online:true,code:200}])),checkedAt:Date.now(),seconds:1}),
  saveMcpAddress:(key,value) => {
    const url = String(value||'').trim().replace(/\/+$/,'')
    if (url && mcpPlace(url)!=='local' && !/^https:\/\/[^\s/]+\/mcp$/i.test(url)) throw new Error('Enter an address that ends in /mcp. It starts with https://, or http://127.0.0.1 for a service on your computer.')
    mcp[key] = url; return mcpView()},
  saveMcpService:request => {
    const name = String(request.name||'').trim(), url = String(request.url||'').trim(), found = mcpCustom.find(s => s.id===request.id)
    if (!name) throw new Error('Give the service a name of up to 60 characters.')
    if (/[?#]/.test(url)) throw new Error('Leave out everything from the ? or # in the address. Keys and tokens don\'t belong here.')
    if (!/^(https:\/\/[a-z0-9.-]+|http:\/\/(127\.0\.0\.1|localhost))(:\d{1,5})?(\/[\w.~\/-]*)?$/i.test(url)) throw new Error('Enter the service\'s full address. It starts with https://, or http://127.0.0.1 for a service on your computer.')
    if (mcpCustom.some(s => s!==found && s.name.toLowerCase()===name.toLowerCase())) throw new Error('You already have a service with that name.')
    const fields = {name,url,purpose:String(request.purpose||'').trim(),token:request.token===true}
    if (found) Object.assign(found,fields)
    else mcpCustom.push({id:'s'+mcpNext++,connection:name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'my-service',...fields})
    return mcpView()},
  removeMcpService:id => { const i = mcpCustom.findIndex(s => s.id===id); if (i>=0) mcpCustom.splice(i,1); return mcpView() },
  setLocalRunsEnabled:enabled => {local.enabled = enabled === true; return localView()},
  createLocalPairingCode:name => {local.pairingExpires = Date.now()+600000; return {code:'7F3A-91C2',expires:local.pairingExpires,name:name||'My Mac',webUrl:local.webUrl}},
  saveLocalAgentPath:(deviceId,agent,path) => {
    if (path && !/^(\/|~\/)/.test(path)) throw new Error('Enter the full path, starting with / or ~/.')
    const command = {Codex:'codex',Hermes:'docker'}[agent] || 'claude'
    if (path && path.split('/').pop() !== command) throw new Error('The path must end in /'+command+'.')
    const device = local.devices.find(d => d.id === deviceId); device.paths[agent] = path; delete device.checks[agent]
    return JSON.parse(JSON.stringify(device))},
  // Check now: the preview "runner" answers after a few seconds.
  requestLocalCheck:deviceId => {const device = local.devices.find(d => d.id === deviceId)
    device.checkRequested = localDetails.checkRequested = Date.now()
    setTimeout(() => {device.checkRequested = localDetails.checkRequested = 0
      Object.values(localDetails.agents).forEach(a => a && (a.checkedAt = Date.now()))}, 4000)
    return JSON.parse(JSON.stringify(device))},
  getLocalCheckDetails:() => JSON.parse(JSON.stringify(localDetails)),
  disconnectLocalDevice:deviceId => {local.devices = local.devices.filter(d => d.id !== deviceId); return localView()},
  decideProposal:({id,action,reason,edits})=>{const p=proposals.find(x=>x.id===id);if(!p||p.status!=='Proposed')throw Error('P-'+id+' is already decided.')
    if(action==='reject'&&!reason)throw Error('Say why, so agents don\'t suggest it again.')
    const result={id,label:'P-'+id,action,kind:p.kind};p.status=action==='approve'?'Approved':'Rejected';p.decided=daysAgo(0);p.reason=reason||''
    if(action==='approve'&&['Gap','New item'].includes(p.kind)){const added=fixture.addPipelineItemFromWeb({Title:p.title,Domain:p.domain,Type:p.type,'Agent type':p.agent,'Goal link':p.goalLink,...(edits||{})});p.pipelineId=added.id;result.pipelineId=added.id}
    if(action==='approve'&&p.kind==='Missing link'){items.find(x=>x.ID===p.pipelineId)['Goal link']=p.goalLink;result.pipelineId=p.pipelineId}
    if(action==='approve'&&p.kind.includes('watcher'))result.prompt='Use the horology-watcher-setup skill to set up a new watcher, from Horology proposal P-'+id+': '+p.title+'.'
    return result},
  getPipelineFormData:()=>({domains:{Product:['Horology'],Editorial:[],Commerce:[]},options:{Type:['Idea','Research','Direction','Plan','Feature','Enhancement','Refactor','Fix'],'Agent type':['Unassigned','Claude Code','Codex','ChatGPT','Hermes','Manual'],'Run location':['Local','Cloud'],'Link type':['GitHub','Website','Service endpoint','Other']}}),
  addPipelineItemFromWeb:form=>{const id=String(Math.max(...items.map(item=>Number(item.ID)))+1);items.push({ID:id,...form,Status:'Inbox',Stage:'Stage 0'});return {id,title:form.Title,status:'Inbox',stage:'Stage 0'}},
  getPipelineItem:id => {const item=items.find(x => x.ID === id);return item&&{...item,...dependencies(id)}},
  updatePipelineItemFromWeb:({pipelineId,fields})=>{const item=items.find(x=>x.ID===pipelineId),before=item.Status;Object.assign(item,fields,{Updated:daysAgo(0)})
    if(fields.Status){item['Agent status']='No action';if(before==='Rejected')item.Stage='Stage 0'}
    if(item['Agent status']==='Ready'&&item.Status==='Inbox'&&item.Stage==='Stage 0')item.Stage='Stage 1'
    return {saved:true,changed:true,id:pipelineId,stage:item.Stage}},
  checkFoldersAgainstDrive:()=>({count:locations.length,updates:[],problems:[],suggestions:[],locations:locationRows()}),
  getReviewDashboard:() => ({pending:decision.editable ? [decision] : [],recent:(decision.editable ? [] : [decision]).concat(pastDecisions)}),
  // One evidence link is a Document Index document (named from it), the other a web page.
  getDecisionReview:id => {const past=pastDecisions.find(d=>d.id===String(id));if(past)return {...past,version:'',proposal:'',reason:'',reasonPoints:[],options:[],steps:[],links:DECISION_DOCS[past.id]?[DOC(DECISION_DOCS[past.id])]:[]}
     const doc=graphDocs.find(d=>d.id==='D-23');const links=[doc.url,...decision.links]
     return {...decision,links}},
  getLocalRunStatus:id => ({enabled:true,online:false,request:requests[id] || null}),
  releaseLocalRun:id => ({enabled:true,online:false,request:Object.assign(requests[id] || {id},{state:'released',message:'Released from the workspace.',updated:Date.now()})}),
  requestLocalRun:id => ({enabled:true,online:false,request:requests[id] ||= {id,state:'queued',updated:Date.now()}}),
  submitDecisionReview:review => {decision.editable=false; decision.revisable=true; decision.status=review.action[0].toUpperCase()+review.action.slice(1); const item=items.find(x=>x.ID===decision.pipelineId); Object.assign(item,{Status:{accepted:'Approved',rework:'Rework',parked:'Parked',rejected:'Rejected'}[review.action],Updated:daysAgo(0)}); if(review.wording)decision.proposal=review.wording; return {saved:true,applied:true}}
  ,reviseDecisionReview:()=>({saved:true,set:{Status:'Approved'}})
}
