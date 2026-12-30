// The Overview page: what waits for the user, then what agents are doing. It is worked out from data the other pages
// already load, so it needs no Sheet column of its own. Any part can be missing: while it loads, or when it fails.
import {dateOf, dayText} from './goals.js'
import {runStuck} from './runState.js'

const DAY = 86400000, SOON = 14, WEEK = 7
const WORKING = ['Researching', 'In progress'], FINISHED = ['Completed', 'Rejected', 'Parked']
const LOCAL_AGENTS = ['Claude Code', 'Codex', 'Hermes']
export const RUN_CHECKS = 12

/* The items whose last local run is worth asking about, newest first. The script answers for one item at a time, so
 * only items that are ready or being worked on are asked about, and at most RUN_CHECKS of them. */
export function runsToCheck(items = []) {
  return items.filter(r => LOCAL_AGENTS.includes(r['Agent type']) && ['', 'Local'].includes(r['Run location'] || '') &&
    r.Status !== 'Awaiting decision' && (r['Agent status'] === 'Ready' || WORKING.includes(r.Status)))
    .sort((a, b) => (dateOf(b.Updated) || 0) - (dateOf(a.Updated) || 0)).slice(0, RUN_CHECKS)
}

const itemLine = r => '#' + r.ID + ' ' + (r.Title || 'Untitled')
const list = ids => ids.map(id => '#' + id).join(', ').replace(/, ([^,]*)$/, ' and $1')

function decide({items, decisions}) {
  return (decisions || []).map(d => {
    const held = (items || []).filter(r => !FINISHED.includes(r.Status) && (r.waitingOn || []).map(String).includes(String(d.pipelineId))).map(r => r.ID)
    return {key: 'decision' + d.id, title: d.question || d.title, sub: '#' + d.pipelineId + ' ' + d.title,
      detail: held.length ? list(held) + (held.length === 1 ? ' waits' : ' wait') + ' on it' : '', action: 'Review', to: ['Decisions', String(d.id)]}
  })
}

function approve({goals}) {
  return (goals?.proposals || []).filter(p => p.status === 'Proposed').map(p => ({key: 'proposal' + p.id, title: p.title,
    sub: p.label + ', from ' + (p.source || 'an agent'), detail: p.goalName || p.kind, action: 'Review', to: ['Goals', 'proposals', p.id]}))
}

/* Decisions and documents built on a document that now has a newer version. Work on a finished item is left out,
 * because there is nothing left to update. */
function older({items, knowledge}) {
  const nodes = knowledge?.nodes || [], byId = new Map(nodes.map(n => [n.id, n]))
  const statusOf = id => (items || []).find(r => String(r.ID) === id)?.Status || byId.get('item:' + id)?.status || ''
  return nodes.filter(n => n.olderSources?.length && !(n.pipelineId && FINISHED.includes(statusOf(String(n.pipelineId))))).map(n => {
    const id = n.id.replace(/^[^:]+:/, ''), {newer} = n.olderSources[0], decision = n.type === 'decision'
    return {key: 'older' + n.id, title: (decision ? 'Decision ' : 'Document ') + id + ' uses an older version', sub: n.label,
      detail: 'Now replaced by ' + (byId.get(newer)?.label || 'document ' + newer.replace(/^[^:]+:/, '')), action: 'Open',
      to: decision ? ['Decisions', id] : ['Knowledge', 'documents', n.id]}
  })
}

function fix(parts) {
  const {items, decisions, activity, local, checks, runs} = parts
  const rows = []
  for (const [id, worker] of Object.entries(runs || {})) {
    const request = worker?.request, item = (items || []).find(r => String(r.ID) === id)
    if (!item || !request || request.closed) continue
    const what = request.state === 'failed' ? 'A run failed' : request.state === 'review' ? 'A run ended without a clear result'
      : runStuck(request, worker) ? 'A run has stopped responding' : ''
    if (what) rows.push({key: 'run' + id, title: what, sub: itemLine(item), detail: String(request.message || '').slice(0, 140), action: 'Open', to: ['Pipeline', id]})
  }
  // An item that says it waits for a decision when there is none to review can't move on its own.
  if (items && decisions) for (const r of items) if (r.Status === 'Awaiting decision' && !decisions.some(d => String(d.pipelineId) === String(r.ID)))
    rows.push({key: 'stuck' + r.ID, title: 'No decision to review', sub: itemLine(r), detail: 'The item waits for a decision, but none is open for it.', action: 'Open', to: ['Pipeline', String(r.ID)]})
  for (const device of local?.devices || []) {
    const to = ['Computers']
    if (local.enabled && !device.online) rows.push({key: 'offline' + device.id, title: device.name + ' is offline', sub: 'Runs on it wait until it is back', detail: 'Start the runner on it.', action: 'Open', to})
    if (device.graph && !device.graph.connected) rows.push({key: 'graph' + device.id, title: 'The runner needs you to sign in again', sub: device.name + ', document graph', detail: '', action: 'Open', to})
    for (const [agent, checked] of Object.entries(checks?.[device.id] || {})) {
      const bad = (checked?.lines || []).filter(l => ['warn', 'bad'].includes(l.level))
      if (!bad.length || device.checks?.[agent]?.found === false) continue
      const signIn = bad.some(l => /sign in/i.test(l.message))
      rows.push({key: 'agent' + device.id + agent, title: agent + (signIn ? ' needs you to sign in again' : ' needs attention'), sub: device.name,
        detail: bad.length === 1 ? bad[0].label : bad.length + ' things to fix', action: 'Open', to})
    }
  }
  for (const a of activity?.agents || []) if (a.state === 'overdue') rows.push({key: 'late' + a.id + a.name, title: a.name + ' is late',
    sub: a.lastDate ? 'Last report ' + a.lastDate : a.type, detail: a.overdueDays + (a.overdueDays === 1 ? ' day' : ' days') + ' overdue', action: 'Open', to: ['Goals', 'activity']})
  rows.push(...older(parts))
  return rows
}

function watch({goals}, today) {
  return (goals?.goals || []).filter(g => g.state !== 'done').map(g => {
    const due = dateOf(g.due), days = due ? Math.round((due - today) / DAY) : null
    const when = days === null || days > SOON ? '' : days < 0 ? 'Past its due date' : days === 0 ? 'Due today' : 'Due in ' + days + (days === 1 ? ' day' : ' days')
    return {key: 'goal' + g.key, title: g.name, sub: g.counts.done + ' of ' + g.items.length + ' done' + (g.due ? ', due ' + g.due : ''),
      detail: [when, g.attention].filter(Boolean).join('. '), action: 'Open', to: ['Goals', 'trace-' + g.id]}
  }).filter(row => row.detail)
}

const work = r => ({key: 'item' + r.ID, title: r.Title || 'Untitled', sub: '#' + r.ID + (r['Agent type'] && r['Agent type'] !== 'Unassigned' ? ', ' + r['Agent type'] : ''),
  detail: r.Status, action: 'Open', to: ['Pipeline', String(r.ID)]})

/* parts: items, decisions (waiting ones), goals, knowledge (records and their links), activity, local, checks by computer, runs by item.
 * Returns the groups that have rows, as [name, rows], and how many rows need the user. */
export function buildOverview(parts, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), items = parts.items || []
  const mine = [['Decide', decide(parts)], ['Approve', approve(parts)], ['Fix', fix(parts)], ['Goals to watch', watch(parts, today)]]
  const finished = items.filter(r => r.Status === 'Completed' && dateOf(r.Updated) && today - dateOf(r.Updated) < WEEK * DAY)
    .sort((a, b) => dateOf(b.Updated) - dateOf(a.Updated)).map(r => ({...work(r), detail: dayText(dateOf(r.Updated))}))
  return {needs: mine.reduce((sum, [, rows]) => sum + rows.length, 0),
    groups: [...mine, ['In progress', items.filter(r => WORKING.includes(r.Status)).map(work)], ['Finished this week', finished]].filter(([, rows]) => rows.length)}
}
