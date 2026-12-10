/* The Goals page's Activity sub-page: what scheduled agents do on their own, read only from sheets.
 * Agents are the Agent Register's Watchers rows. A report is a Document Index row titled
 * "<agent name> — <date>" (the watcher prompt's naming; the digest's is "Horology digest — <date>").
 * The strategist writes no report, so its last run is the newest Read on date on the Goals tab.
 * Overdue compares the row's Schedule with the newest report. Run history lives in the document
 * graph's database, which this app can't reach, so it isn't shown. */

const ACTIVITY_LIMITS = {agents: 60, reports: 120};
const REPORT_TITLE = /^(.+?)\s+[—–-]\s+(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\s*$/;

// Days between runs, from the free-text Schedule cell; null when it can't be read.
function scheduleDays(text) {
  const s = String(text || '').toLowerCase();
  if (!s) return null;
  if (/hour/.test(s)) return 1 / 24;
  if (/weekday/.test(s)) return 3;  // a Friday report is still current on Monday
  if (/daily|every day|each day/.test(s)) return 1;
  if (/fortnight|every two weeks|biweekly/.test(s)) return 14;
  if (/week|monday|tuesday|wednesday|thursday|friday|saturday|sunday/.test(s)) return 7;
  if (/month/.test(s)) return 31;
  return null;
}

// A date written dd/mm/yyyy or yyyy-mm-dd, at midnight; null otherwise.
function activityDate(value) {
  const text = String(value || '').trim();
  let m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function activityDay(date) {
  return date ? Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd/MM/yyyy') : '';
}

function agentKind(type) {
  const t = String(type || '').trim().toLowerCase();
  return t === 'strategy' ? 'strategy' : t === 'digest' ? 'digest' : t === 'watcher' ? 'watcher' : 'other';
}

// Which agent a report title belongs to: its name, or for a digest any "… digest" report.
function reportAgent(agents, name) {
  const n = name.toLowerCase();
  return agents.find(a => a.name.toLowerCase() === n) ||
    (/digest/.test(n) ? agents.find(a => a.kind === 'digest') : null) || null;
}

function getGoalsActivity(request) {
  return cachedList('goalsActivity', !!(request && request.fresh), buildGoalsActivity);
}

function buildGoalsActivity() {
  const ids = knowledgeRegisterIds(), warnings = [];
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const goals = getGoalsOverview({}).goals, goalNames = Object.create(null);
  goals.forEach(g => { goalNames[g.key] = {name: g.name, id: g.id}; });

  let rows = [];
  if (!ids.AGENTS_ID) warnings.push('The Registers tab has no Agent Register row, so scheduled agents can\'t be listed.');
  else rows = readTab(ids.AGENTS_ID, 'Watchers', ['Name', 'ID', 'Type']);
  const agents = rows.filter(r => String(r.Name || '').trim()).slice(0, ACTIVITY_LIMITS.agents).map(r => {
    const link = String(r['Goal link'] || '').trim(), goal = link ? goalNames[goalKey(link)] : null;
    return {id: String(r.ID || '').trim(), name: snippet(r.Name, 120), type: String(r.Type || '').trim() || 'Watcher',
      kind: agentKind(r.Type), domain: String(r.Domain || ''), goalLink: link, goalName: goal ? goal.name : '',
      goalId: goal ? goal.id : '', watches: snippet(r['What to watch'], 400), schedule: snippet(r.Schedule, 120),
      timezone: String(r.Timezone || ''), platform: snippet(r.Platform, 60), status: String(r.Status || '').trim(),
      connectors: snippet(r.Connectors, 300), reportFolder: safeHttps(r['Report folder']),
      cap: String(r['Proposal cap'] || '').trim(), prompt: String(r.Prompt || '').slice(0, 6000),
      scheduleLink: safeHttps(r['Schedule reference']), reports: [], last: null, waiting: 0, proposals: 0};
  });

  // Reports: Document Index rows titled "<agent> — <date>", newest first.
  const reports = [];
  if (ids.DOCUMENTS_ID) {
    readTab(ids.DOCUMENTS_ID, 'Document Index', ['Title', 'Drive URL']).forEach(r => {
      const m = String(r.Title || '').trim().match(REPORT_TITLE);
      if (!m) return;
      const date = activityDate(m[2]), agent = reportAgent(agents, m[1].trim());
      if (!date || !agent) return;
      reports.push({title: snippet(r.Title, 200), url: safeHttps(r['Drive URL']), date, agent: agent.name, agentId: agent.id,
        documentId: String(r['Document ID'] || '')});
    });
  } else warnings.push('The Registers tab has no Document Index row, so reports can\'t be listed.');
  reports.sort((a, b) => b.date - a.date);
  reports.forEach(r => {
    const agent = agents.find(a => a.name === r.agent);
    if (!agent.last || r.date > agent.last) agent.last = r.date;
    if (agent.reports.length < 5) agent.reports.push({title: r.title, url: r.url, date: activityDay(r.date)});
  });

  // The strategist's last run is the newest Read on date on the Goals tab.
  const readOn = goals.map(g => activityDate(g.readOn)).filter(Boolean).sort((a, b) => b - a)[0] || null;
  agents.filter(a => a.kind === 'strategy').forEach(a => { if (readOn && (!a.last || readOn > a.last)) a.last = readOn; });

  // Proposals each agent added: Source "strategist", or "W-<ID> …" for a watcher.
  const proposals = getGoalsOverview({}).proposals, weekAgo = new Date(today.getTime() - 7 * 86400000);
  proposals.forEach(p => {
    const source = p.source.toLowerCase();
    const agent = agents.find(a => a.kind === 'strategy' ? source === 'strategist' :
      a.id && (source.startsWith('w-' + a.id.toLowerCase().replace(/^w-/, '') + ' ') || source === 'w-' + a.id.toLowerCase().replace(/^w-/, '')));
    if (!agent) return;
    agent.proposals++;
    if (p.status === 'Proposed') agent.waiting++;
  });

  agents.forEach(a => {
    const every = scheduleDays(a.schedule), reportsWork = ['watcher', 'digest', 'strategy'].includes(a.kind);
    const since = a.last ? Math.floor((today - a.last) / 86400000) : null;
    if (/paus|remov|stop|off/i.test(a.status)) a.state = 'paused';
    else if (/draft/i.test(a.status)) a.state = 'draft';
    else if (!reportsWork || every === null) a.state = 'active';
    else if (since === null) a.state = 'none';
    else if (since > Math.ceil(every) + 1) { a.state = 'overdue'; a.overdueDays = since - Math.ceil(every); }
    else a.state = 'ontime';
    a.lastDate = activityDay(a.last);
    delete a.last;
  });

  const recent = reports.slice(0, ACTIVITY_LIMITS.reports);
  return {
    agents,
    reports: recent.map(r => Object.assign({}, r, {date: activityDay(r.date)})),
    metrics: {agents: agents.length, active: agents.filter(a => !['paused', 'draft'].includes(a.state)).length,
      paused: agents.filter(a => a.state === 'paused').length, overdue: agents.filter(a => a.state === 'overdue').length,
      reportsWeek: reports.filter(r => r.date >= weekAgo).length,
      proposalsWeek: proposals.filter(p => { const d = activityDate(p.created); return d && d >= weekAgo; }).length,
      waiting: proposals.filter(p => p.status === 'Proposed').length},
    warnings
  };
}

function safeHttps(value) {
  const text = String(value || '').trim();
  return /^https:\/\/[^\s]+$/i.test(text) ? text.slice(0, 2000) : '';
}
