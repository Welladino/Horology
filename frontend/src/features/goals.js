/* The Goals page, from Sheet rows. Goals stay in the user's own tool (ClickUp, Notion, a Doc): a goal here is a
 * distinct Goal link on Pipeline Master, with the items that point to it. Names and due dates come from the
 * Pipeline's Goals tab, a read-only snapshot the strategist writes when it reads each goal. */
import {goalKey, loadPage, snippet, str, tableRows, unique} from './rows.js'

const GOAL_TABLES = ['pipeline', 'goals', 'proposals']
export const loadGoals = (call, fresh) =>
  loadPage(call, {tables: GOAL_TABLES, fresh, build: buildGoals, old: ['getGoalsOverview', {fresh}]})
export const loadActivity = (call, fresh) => loadPage(call, {tables: [...GOAL_TABLES, 'watchers', 'documents'], fresh,
  build: tables => buildActivity(tables), old: ['getGoalsActivity', {fresh}]})

// Where a goal lives, from its address only.
const TOOLS = [[/(^|\.)clickup\.com\//, 'ClickUp task'], [/(^|\.)notion\.(so|site)\//, 'Notion page'],
  [/docs\.google\.com\/document\//, 'Google Doc'], [/docs\.google\.com\/spreadsheets\//, 'Google Sheet'],
  [/(^|\.)trello\.com\//, 'Trello card'], [/(^|\.)asana\.com\//, 'Asana task'], [/(^|\.)linear\.app\//, 'Linear issue'],
  [/(^|\.)github\.com\//, 'GitHub']]
export function goalTool(link) {
  const host = str(link).toLowerCase().replace(/^https?:\/\//, '')
  return TOOLS.find(([pattern]) => pattern.test(host))?.[1] || 'Link'
}

// A short, stable ID for a goal, for addresses like #goals/trace-g1x2y3 (a link can't go in the address).
function goalId(key) {
  let hash = 5381
  for (const ch of key) hash = ((hash * 33) ^ ch.charCodeAt(0)) >>> 0
  return 'g' + hash.toString(36)
}

// The goal's own tool says it's finished: the Goals tab Status the strategist copied.
const GOAL_DONE = /\b(done|complete|completed|closed|achieved|archived|cancel+ed|resolved)\b/i

function itemState(status) {
  if (status === 'Completed') return 'done'
  if (status === 'Awaiting decision') return 'waiting'
  return ['Researching', 'In progress', 'Approved', 'Rework'].includes(status) ? 'active' : 'todo'
}

// Evidence cell: one link or note per line.
function evidenceList(value) {
  return str(value).split(/\n+/).map(part => part.trim()).filter(Boolean).slice(0, 12).map(part => {
    const url = (part.match(/https:\/\/\S+/) || [''])[0].replace(/[),.;]+$/, '')
    return {text: snippet(url ? part.replace(url, '').replace(/[\s:–—-]+$/, '').trim() || url : part, 200), url}
  })
}

function proposalOf(row, goals) {
  const link = str(row['Goal link']).trim(), id = str(row['Proposal ID']).trim()
  return {id, label: 'P-' + id, created: str(row.Created), source: snippet(row.Source, 120), kind: str(row.Kind).trim(), goalLink: link,
    goalName: goals.get(goalKey(link))?.name || '', goalTool: link ? goalTool(link) : '', domain: str(row.Domain), entity: str(row.Entity),
    title: snippet(row.Title, 240), why: str(row.Why).slice(0, 4000), evidence: evidenceList(row.Evidence),
    type: str(row['Suggested type']), agent: str(row['Suggested agent']), pipelineId: str(row['Pipeline ID']).trim(),
    status: str(row.Status).trim() || 'Proposed', decided: str(row.Decided), reason: snippet(row.Reason, 500)}
}

// Goals, the work behind each, and every proposal.
export function buildGoals(tables) {
  const items = tableRows(tables, 'pipeline', 'ID', ['Title', 'Domain', 'Status'])
  const snapshot = new Map(tableRows(tables, 'goals', 'Goal link', [], {optional: true}).map(row => [goalKey(row['Goal link']),
    {name: snippet(row.Name, 200), due: str(row.Due), status: snippet(row.Status, 80), readOn: str(row['Read on'])}]))
  const goals = new Map(), noGoal = {items: [], waiting: 0}
  for (const row of items) {
    const status = str(row.Status).trim(), link = str(row['Goal link']).trim(), key = goalKey(link)
    if (status === 'Rejected') continue
    const item = {id: str(row.ID).trim(), title: snippet(row.Title, 200), status, domain: str(row.Domain), state: itemState(status)}
    if (!key) { if (status !== 'Completed') noGoal.items.push(item); continue }
    if (!goals.has(key)) goals.set(key, {key, id: goalId(key), link, tool: goalTool(link), items: [],
      counts: {done: 0, active: 0, waiting: 0, todo: 0}, proposals: 0})
    goals.get(key).items.push(item)
    goals.get(key).counts[item.state]++
  }
  for (const [key, goal] of goals) {
    Object.assign(goal, snapshot.get(key) || {name: '', due: '', status: '', readOn: ''})
    goal.named = !!goal.name
    if (!goal.named) goal.name = goal.items[0].title
  }
  const proposals = tableRows(tables, 'proposals', 'Proposal ID', ['Kind', 'Title', 'Status'], {optional: true}).map(row => proposalOf(row, goals))
  for (const p of proposals) if (p.status === 'Proposed') {
    const goal = goals.get(goalKey(p.goalLink))
    if (goal) goal.proposals++; else noGoal.waiting++
  }
  const list = [...goals.values()]
  for (const goal of list) {
    const {active, waiting, todo} = goal.counts
    // Done once every item is finished (Completed or Rejected) or its own tool says so; open otherwise.
    goal.state = GOAL_DONE.test(goal.status) || !(active + waiting + todo) ? 'done' : 'open'
    goal.domains = unique(goal.items.map(item => item.domain).filter(Boolean)).sort()
    goal.attention = goal.state === 'done' ? '' : waiting ? waiting + (waiting === 1 ? ' item waits' : ' items wait') + ' on your decision' :
      !active ? 'Nothing in progress' : ''
  }
  list.sort((a, b) => (a.state === 'done') - (b.state === 'done') || (b.proposals > 0) - (a.proposals > 0) ||
    dueOrder(a.due) - dueOrder(b.due) || a.name.localeCompare(b.name))
  proposals.sort((a, b) => (a.status !== 'Proposed') - (b.status !== 'Proposed') || Number(b.id) - Number(a.id))
  noGoal.count = noGoal.items.length
  noGoal.items = noGoal.items.slice(0, 50)
  return {goals: list, noGoal, proposals, hasProposalsTab: tables.proposals.problem !== 'no-tab'}
}

// Year, month and day of a date written dd/mm/yyyy or yyyy-mm-dd; null otherwise.
function dateParts(value) {
  const line = str(value).trim(), day = line.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/), iso = line.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return day ? [Number(day[3]), Number(day[2]), Number(day[1])] : iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : null
}
// Unknown due dates sort last.
function dueOrder(value) { const p = dateParts(value); return p ? p[0] * 10000 + p[1] * 100 + p[2] : 99999999 }
export function dateOf(value) { const p = dateParts(value); return p && new Date(p[0], p[1] - 1, p[2]) }
export function dayText(date) {
  const pad = n => String(n).padStart(2, '0')
  return date ? pad(date.getDate()) + '/' + pad(date.getMonth() + 1) + '/' + date.getFullYear() : ''
}

/* Activity: what scheduled agents do on their own, read only from sheets.
 * Agents are the Agent Register's Watchers rows. A report is a Document Index row titled "<agent name> — <date>"
 * (the watcher prompt's naming; the digest's is "Horology digest — <date>"). The strategist writes no report, so its
 * last run is the newest Read on date on the Goals tab. Overdue compares the row's Schedule with the newest report.
 * Run history lives in the document graph's database, which this page can't reach, so it isn't shown. */
const REPORT_TITLE = /^(.+?)\s+[—–-]\s+(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\s*$/
const DAY = 86400000

// Days between runs, from the free-text Schedule cell; null when it can't be read.
export function scheduleDays(value) {
  const s = str(value).toLowerCase()
  if (/hour/.test(s)) return 1 / 24
  if (/weekday/.test(s)) return 3 // a Friday report is still current on Monday
  if (/daily|every day|each day/.test(s)) return 1
  if (/fortnight|every two weeks|biweekly/.test(s)) return 14
  if (/week|monday|tuesday|wednesday|thursday|friday|saturday|sunday/.test(s)) return 7
  return /month/.test(s) ? 31 : null
}

const httpsLink = value => { const link = str(value).trim(); return /^https:\/\/[^\s]+$/i.test(link) ? link.slice(0, 2000) : '' }

export function buildActivity(tables, now = new Date()) {
  const {goals, proposals} = buildGoals(tables), warnings = [], byKey = new Map(goals.map(goal => [goal.key, goal]))
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), weekAgo = new Date(today.getTime() - 7 * DAY)

  let rows = []
  if (tables.watchers.problem === 'no-register') warnings.push('The Registers tab has no Agent Register row, so scheduled agents can\'t be listed.')
  else rows = tableRows(tables, 'watchers', 'Name', ['ID', 'Type'], {optional: true})
  const agents = rows.slice(0, 60).map(r => {
    const link = str(r['Goal link']).trim(), goal = byKey.get(goalKey(link)), type = str(r.Type).trim(), kind = type.toLowerCase()
    return {id: str(r.ID).trim(), name: snippet(r.Name, 120), type: type || 'Watcher',
      kind: ['strategy', 'digest', 'watcher'].includes(kind) ? kind : 'other', domain: str(r.Domain), goalLink: link,
      goalName: goal?.name || '', goalId: goal?.id || '', watches: snippet(r['What to watch'], 400), schedule: snippet(r.Schedule, 120),
      timezone: str(r.Timezone), platform: snippet(r.Platform, 60), status: str(r.Status).trim(), connectors: snippet(r.Connectors, 300),
      reportFolder: httpsLink(r['Report folder']), cap: str(r['Proposal cap']).trim(), prompt: str(r.Prompt).slice(0, 6000),
      scheduleLink: httpsLink(r['Schedule reference']), reports: [], last: null, waiting: 0, proposals: 0}
  })

  // Which agent a report title belongs to: its name, or for a digest any "… digest" report.
  const reportAgent = name => agents.find(a => a.name.toLowerCase() === name) || (/digest/.test(name) && agents.find(a => a.kind === 'digest'))
  const reports = []
  if (tables.documents.problem === 'no-register') warnings.push('The Registers tab has no Document Index row, so reports can\'t be listed.')
  else for (const r of tableRows(tables, 'documents', 'Title', ['Drive URL'], {optional: true})) {
    const m = str(r.Title).trim().match(REPORT_TITLE), date = m && dateOf(m[2]), agent = m && reportAgent(m[1].trim().toLowerCase())
    if (date && agent) reports.push({title: snippet(r.Title, 200), url: httpsLink(r['Drive URL']), date, agent: agent.name, agentId: agent.id,
      documentId: str(r['Document ID'])})
  }
  reports.sort((a, b) => b.date - a.date)
  for (const r of reports) {
    const agent = agents.find(a => a.name === r.agent)
    if (!agent.last || r.date > agent.last) agent.last = r.date
    if (agent.reports.length < 5) agent.reports.push({title: r.title, url: r.url, date: dayText(r.date)})
  }

  const readOn = goals.map(g => dateOf(g.readOn)).filter(Boolean).sort((a, b) => b - a)[0]
  for (const a of agents) if (a.kind === 'strategy' && readOn && (!a.last || readOn > a.last)) a.last = readOn

  // Proposals each agent added: Source "strategist", or "W-<ID> …" for a watcher.
  for (const p of proposals) {
    const source = p.source.toLowerCase()
    const agent = agents.find(a => {
      if (a.kind === 'strategy') return source === 'strategist'
      const watcher = 'w-' + a.id.toLowerCase().replace(/^w-/, '')
      return a.id && (source === watcher || source.startsWith(watcher + ' '))
    })
    if (!agent) continue
    agent.proposals++
    if (p.status === 'Proposed') agent.waiting++
  }

  for (const a of agents) {
    const every = scheduleDays(a.schedule), since = a.last ? Math.floor((today - a.last) / DAY) : null
    if (/paus|remov|stop|off/i.test(a.status)) a.state = 'paused'
    else if (/draft/i.test(a.status)) a.state = 'draft'
    else if (a.kind === 'other' || every === null) a.state = 'active'
    else if (since === null) a.state = 'none'
    else if (since > Math.ceil(every) + 1) { a.state = 'overdue'; a.overdueDays = since - Math.ceil(every) }
    else a.state = 'ontime'
    a.lastDate = dayText(a.last)
    delete a.last
  }

  const inState = state => agents.filter(a => a.state === state).length
  return {agents, reports: reports.slice(0, 120).map(r => ({...r, date: dayText(r.date)})), warnings,
    metrics: {agents: agents.length, active: agents.length - inState('paused') - inState('draft'), paused: inState('paused'),
      overdue: inState('overdue'), reportsWeek: reports.filter(r => r.date >= weekAgo).length,
      proposalsWeek: proposals.filter(p => dateOf(p.created) >= weekAgo).length,
      waiting: proposals.filter(p => p.status === 'Proposed').length}}
}
