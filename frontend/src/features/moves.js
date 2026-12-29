// The Status, Agent and Agent status changes the user can make from a Pipeline row. They follow workflow.yaml, and the script
// checks every one again before it saves (ItemRules.js and WebItems.js).
const IMPLEMENTATION = ['Feature', 'Enhancement', 'Refactor', 'Fix']
const PARK = {to: 'Parked', note: 'Keep it for later'}, REJECT = {to: 'Rejected', note: 'Drop it and keep the history'}
const BACK = {to: 'Inbox', note: 'Bring it back to the queue'}
const MOVES = {Inbox: [PARK, REJECT], Rework: [PARK], Parked: [BACK, REJECT], Rejected: [{to: 'Inbox', note: 'Start it again from Stage 0'}]}
export const AGENTS = ['Claude Code', 'Codex', 'ChatGPT Work', 'Hermes']
// The places an agent can run.
export const locationsOf = agent => agent === 'ChatGPT Work' ? ['Cloud'] : agent === 'Hermes' ? ['Local'] : ['Local', 'Cloud']

// {moves, why}: the choices, and why there are none, or fewer than you might expect.
export function statusMoves(row) {
  const status = row.Status || '', byDecision = status === 'Parked' && ['Stage 2', 'Stage 4'].includes(row.Stage)
  const moves = (MOVES[status] || []).filter(move => !(byDecision && move === BACK))
  const why = byDecision ? 'A decision parked this item. Revise that decision to bring it back.'
    : moves.length ? ''
    : status === 'Awaiting decision' ? 'This moves when you decide.'
    : ['Researching', 'In progress'].includes(status) ? 'This moves when the agent finishes its run.'
    : ['Approved', 'Completed'].includes(status) ? 'This came from a decision. Revise that decision to change it.'
    : 'This status can only be changed in the Pipeline sheet.'
  return {moves, why}
}

export function agentMoves(row) {
  const now = row['Agent status'] || 'No action', status = row.Status || '', stage = row.Stage || 'Stage 0'
  const open = ['Inbox', 'Rework', 'Approved'], canRun = open.includes(status) || (status === 'In progress' && IMPLEMENTATION.includes(row.Type))
  const stageReady = ['Stage 1', 'Stage 3'].includes(stage) || (status === 'Inbox' && stage === 'Stage 0')
  const moves = []
  if (canRun && now === 'No action') moves.push({to: 'Plan', note: 'Ask the planner to scope it first'})
  if (canRun && now !== 'Ready' && stageReady) moves.push({to: 'Ready', note: 'Choose an agent to run it'})
  if (open.includes(status) && now !== 'No action') moves.push({to: 'No action', note: 'Take it back before a run starts'})
  const why = moves.length ? '' : ['Researching', 'In progress'].includes(status) ? 'An agent is working on this item.'
    : status === 'Awaiting decision' ? 'Decide on this item first. Accepting it makes it Ready.'
    : 'Bring this item back to the Inbox before an agent can run it.'
  return {moves, why: status === 'Completed' ? 'This item is finished.' : why}
}

// Which agent an item is for. A Ready item keeps an agent that can run it, and an item an agent is working on stays put.
export function agentChoices(row) {
  const status = row.Status || '', ready = row['Agent status'] === 'Ready', now = row['Agent type'] || 'Unassigned'
  const why = status === 'Completed' ? 'This item is finished.'
    : status === 'Rejected' ? 'Bring this item back to the Inbox first.'
    : status === 'Researching' || (status === 'In progress' && (ready || !IMPLEMENTATION.includes(row.Type))) ? 'An agent is working on this item.' : ''
  if (why) return {moves: [], why}
  const note = agent => {const places = locationsOf(agent); return places.length > 1 ? 'Your computer or the cloud' : places[0] === 'Cloud' ? 'Cloud only' : 'Your computer only'}
  const moves = AGENTS.map(to => ({to, note: note(to)}))
  if (!ready) moves.push({to: 'Manual', note: 'You do it yourself'}, {to: 'Unassigned', label: 'No agent', note: 'Decide later'})
  return {moves: moves.filter(move => move.to !== now), why: ''}
}
// The fields to save for an agent. Where it runs changes only when the new agent can't run there.
export function agentFields(row, agent) {
  const places = locationsOf(agent)
  return {'Agent type': agent, ...(AGENTS.includes(agent) && !places.includes(row['Run location']) ? {'Run location': places[0]} : {})}
}
