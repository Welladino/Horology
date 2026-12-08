// How a Document Index row stands with the document graph, shared by the Documents table and the
// Records drawer so both say the same thing.
const STATUS={
  synced:['In the graph','ok'],
  not_shared:["Not shared with Horology's sync account",'warn'],
  too_long:['Too long (over about 20 pages)','warn'],
  error:['Failed in the last sync','bad'],
  not_applicable:['Left out','mute']
}
export function statusOf(row){
  if(STATUS[row.status])return STATUS[row.status]
  return row.included?['Waiting for the next sync','wait']:['Not included','mute']
}
export const problem=row=>row.included&&['not_shared','too_long','error'].includes(row.status)
// Included or skipped since the last sync: the next sync adds or removes it.
export const pending=row=>row.included&&row.status==='not_applicable'||!row.included&&row.status==='synced'
