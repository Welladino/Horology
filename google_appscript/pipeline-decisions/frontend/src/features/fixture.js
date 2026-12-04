const items = [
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
let request = null
export const fixture = {
  getPipelineOverview:() => ({rows:items}),
  getPipelineItem:id => items.find(x => x.ID === id),
  getReviewDashboard:() => ({pending:decision.editable ? [decision] : [],recent:decision.editable ? [] : [decision]}),
  getDecisionReview:() => ({...decision}),
  getLocalRunStatus:id => ({enabled:true,online:false,request:request?.id === id ? request : null}),
  requestLocalRun:id => ({enabled:true,online:false,request:request ||= {id,state:'queued'}}),
  submitDecisionReview:() => {decision.editable=false; return {saved:true,applied:true}}
}
