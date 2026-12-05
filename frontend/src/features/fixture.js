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
const decision = {id:'7', title:items[1].Title, question:'Which publication cadence should we adopt?',
  editable:true, version:'fixture-1', proposal:'Publish the series fortnightly.', reason:'A fortnight gives each feature time for editing.',
  options:[{code:'A',context:'Publish the series fortnightly.',recommended:true}], links:['https://example.org/editorial']}
const requests = {}
export const fixture = {
  getPipelineOverview:() => ({rows:items}),
  getPipelineItem:id => items.find(x => x.ID === id),
  getReviewDashboard:() => ({pending:decision.editable ? [decision] : [],recent:decision.editable ? [] : [decision]}),
  getDecisionReview:() => ({...decision}),
  getLocalRunStatus:id => ({enabled:true,online:false,request:requests[id] || null}),
  requestLocalRun:id => ({enabled:true,online:false,request:requests[id] ||= {id,state:'queued',updated:Date.now()}}),
  submitDecisionReview:() => {decision.editable=false; return {saved:true,applied:true}}
}
