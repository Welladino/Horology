const items = [
  {ID:'43', Title:'Improve the workspace onboarding', Domain:'Product', Status:'Researching',
    'Summary / Why':'Make the first run easier to understand for new users.',
    'Next step / Research question':'Review the setup flow and propose a simpler first-run experience.',
    'Agent type':'Codex', 'Agent status':'Ready', 'Run location':'Local'},
  {ID:'41', Title:'Evaluate the autumn collection', Domain:'Product', Status:'Researching',
    'Summary / Why':'Compare the collection shortlist against the original buying brief.',
    'Next step / Research question':'Review the reference materials and record the strongest candidates.',
    'Agent type':'Claude Code', 'Agent status':'Ready', 'Run location':'Local', URL:'https://example.org/collection'},
  {ID:'42', Title:'Review the editorial calendar', Domain:'Editorial', Status:'Awaiting decision',
    'Agent status':'No action', 'Current decision ID':'7', 'Summary / Why':'Choose the publication cadence for the next series.'}
]
const decision = {id:'7', title:items.find(item=>item.ID==='42').Title, question:'Which publication cadence should we adopt?',
  editable:true, version:'fixture-1', proposal:'Publish the series fortnightly.', reason:'A fortnight gives each feature time for editing.',
  options:[{code:'A',context:'Publish the series fortnightly.',recommended:true}], links:['https://example.org/editorial']}
const requests = {}
export const fixture = {
  getWorkspaceKnowledge:()=>({nodes:[
    {id:'item:42',type:'item',pipelineId:'42',label:'Review the editorial calendar',status:'Awaiting decision',workType:'Plan'},
    {id:'decision:7',type:'decision',recordId:'7',pipelineId:'42',label:'Choose the editorial cadence',status:'Proposed'},
    {id:'document:12',type:'document',documentType:'Research',recordId:'12',pipelineId:'42',label:'Editorial research and evidence',url:'https://example.org/editorial'},
    {id:'item:43',type:'item',pipelineId:'43',label:'Improve the workspace onboarding',status:'Researching',workType:'Feature'}
  ],edges:[{source:'decision:7',target:'item:42',label:'Decision for'},
    {source:'document:12',target:'item:42',label:'Document for'},
    {source:'decision:7',target:'document:12',label:'Supported by'}],warnings:[]}),
  getPipelineOverview:() => ({rows:items}),
  getPipelineFormData:()=>({domains:{Product:[],Editorial:[]},options:{Type:['Idea','Research','Direction','Plan','Feature','Enhancement','Refactor','Fix'],'Agent type':['Unassigned','Claude Code','Codex','ChatGPT Work','Hermes','Manual'],'Run location':['Local','Cloud'],'Link type':['GitHub','Website','Service endpoint','Other']}}),
  addPipelineItemFromWeb:form=>{const id=String(Math.max(...items.map(item=>Number(item.ID)))+1);items.push({ID:id,...form,Status:'Inbox',Stage:'Stage 0'});return {id,title:form.Title,status:'Inbox',stage:'Stage 0'}},
  getPipelineItem:id => items.find(x => x.ID === id),
  searchPipelineItems:query=>items.filter(x=>Object.values(x).join(' ').toLowerCase().includes(query.toLowerCase())).map(x=>x.ID),
  updatePipelineItemFromWeb:({pipelineId,fields})=>{Object.assign(items.find(x=>x.ID===pipelineId),fields);return {saved:true,changed:true,id:pipelineId}},
  getFolderOverview:()=>({count:2,tree:{roots:[{name:'Product',domain:'Product',kind:'Root folder',type:'Workspace',purpose:'Product work',url:'https://drive.google.com/drive/folders/example',children:[{name:'Research',domain:'Product',kind:'Subfolder',type:'Research',purpose:'Research documents',url:'https://drive.google.com/drive/folders/example2',children:[]}]}],unplaced:[]}}),
  checkFoldersAgainstDrive:()=>({count:2,updates:[],problems:[],suggestions:[],tree:fixture.getFolderOverview().tree}),
  getReviewDashboard:() => ({pending:decision.editable ? [decision] : [],recent:decision.editable ? [] : [decision]}),
  getDecisionReview:() => ({...decision}),
  getLocalRunStatus:id => ({enabled:true,online:false,request:requests[id] || null}),
  requestLocalRun:id => ({enabled:true,online:false,request:requests[id] ||= {id,state:'queued',updated:Date.now()}}),
  submitDecisionReview:() => {decision.editable=false; return {saved:true,applied:true}}
  ,reviseDecisionReview:()=>({saved:true,set:{Status:'Approved'}})
}
