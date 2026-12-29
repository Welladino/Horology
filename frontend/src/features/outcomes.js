// The four outcomes of a decision, and what each one makes of the Pipeline item. The item's side follows Rules.js in the script.
export const DECIDED = {accepted: 'Accepted', rework: 'Rework', parked: 'Parked', rejected: 'Rejected'}
const ACCEPTED = {'Investigation proposal': 'Approved', 'Specialist deliverable': 'Completed', 'Implementation question': 'In progress'}
export const itemAfter = (action, stage) => action === 'accepted' ? ACCEPTED[stage] || '' : DECIDED[action] || ''
