/* The Goals page. Goals stay in the founder's own tool (ClickUp, Notion, a Doc): a goal here is a
 * distinct Goal link on Pipeline Master, with the items that point to it. Names and due dates come
 * from the Pipeline's Goals tab, a read-only snapshot the strategist writes when it reads each goal;
 * this script never contacts the goals tool.
 * Proposals: rows on the Pipeline's Proposals tab, added by the strategist and watchers with an ID
 * from the document graph's reserve_id. Agents only add rows; only this script changes Status,
 * Decided, Reason and Pipeline ID. Approving a Gap or New item adds an Inbox item. */

const PROPOSALS_TAB = 'Proposals', GOALS_TAB = 'Goals';
const PROPOSAL_FIELDS = ['Proposal ID', 'Created', 'Source', 'Kind', 'Goal link', 'Domain', 'Entity', 'Title',
  'Why', 'Evidence', 'Suggested type', 'Suggested agent', 'Pipeline ID', 'Status', 'Decided', 'Reason'];
const GOAL_FIELDS = ['Goal link', 'Name', 'Due', 'Status', 'Read on'];
const PROPOSAL_KINDS = ['Gap', 'New item', 'Risk', 'Missing link', 'New watcher', 'Pause watcher'];
const ADDS_ITEM = ['Gap', 'New item'], WATCHER_KINDS = ['New watcher', 'Pause watcher'];
const ITEM_DONE = ['Completed'], ITEM_WAITING = ['Awaiting decision'], ITEM_CLOSED = ['Completed', 'Rejected'];

// Where a goal lives, from its address only.
function goalTool(link) {
  const url = String(link || '').toLowerCase();
  const tools = [[/(^|\.)clickup\.com\//, 'ClickUp task'], [/(^|\.)notion\.(so|site)\//, 'Notion page'],
    [/docs\.google\.com\/document\//, 'Google Doc'], [/docs\.google\.com\/spreadsheets\//, 'Google Sheet'],
    [/(^|\.)trello\.com\//, 'Trello card'], [/(^|\.)asana\.com\//, 'Asana task'], [/(^|\.)linear\.app\//, 'Linear issue'],
    [/(^|\.)github\.com\//, 'GitHub']];
  const host = url.replace(/^https?:\/\//, '');
  const hit = tools.find(([pattern]) => pattern.test(host));
  return hit ? hit[1] : 'Link';
}

// One key per goal: the link without its fragment, query or trailing slash, so small copy
// differences of the same task still group together.
function goalKey(link) {
  return String(link || '').trim().replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
}

function proposalLabel(id) { return 'P-' + String(id || '').trim(); }

// A short, stable ID for a goal, for addresses like #goals/trace-g1x2y3 (a link can't go in the address).
function goalId(key) {
  let hash = 5381;
  for (const ch of String(key || '')) hash = ((hash * 33) ^ ch.charCodeAt(0)) >>> 0;
  return 'g' + hash.toString(36);
}

// The goal's own tool says it's finished: the Goals tab Status the strategist copied.
const GOAL_DONE = /\b(done|complete|completed|closed|achieved|archived|cancel+ed|resolved)\b/i;

function readProposalRows() {
  const sheet = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID).getSheetByName(PROPOSALS_TAB);
  if (!sheet) return {sheet: null, headers: PROPOSAL_FIELDS, rows: [], key: 'Proposal ID'};
  const values = sheet.getDataRange().getDisplayValues();
  const headers = (values[0] || []).map(h => String(h).trim());
  ['Proposal ID', 'Kind', 'Title', 'Status'].forEach(h => {
    if (!headers.includes(h)) throw Error('Missing column ' + h + ' in the Proposals tab.');
  });
  const rows = values.slice(1).map((v, i) => ({row: i + 2, data: Object.fromEntries(headers.map((h, j) => [h, v[j] || '']))}))
    .filter(r => String(r.data['Proposal ID']).trim());
  return {sheet, headers, rows, key: 'Proposal ID'};
}

// Evidence cell: one link or note per line (commas also split links).
function evidenceList(text) {
  return String(text || '').split(/\n+/).map(part => part.trim()).filter(Boolean).slice(0, 12).map(part => {
    const url = (part.match(/https:\/\/\S+/) || [''])[0].replace(/[),.;]+$/, '');
    return {text: snippet(url ? part.replace(url, '').replace(/[\s:–—-]+$/, '').trim() || url : part, 200), url};
  });
}

function proposalSummary(row, goalNames) {
  const d = row.data, link = String(d['Goal link'] || '').trim();
  return {id: String(d['Proposal ID']).trim(), label: proposalLabel(d['Proposal ID']), created: String(d.Created || ''),
    source: snippet(d.Source, 120), kind: String(d.Kind || '').trim(), goalLink: link,
    goalName: link ? (goalNames[goalKey(link)] || '') : '', goalTool: link ? goalTool(link) : '',
    domain: String(d.Domain || ''), entity: String(d.Entity || ''), title: snippet(d.Title, 240),
    why: String(d.Why || '').slice(0, 4000), evidence: evidenceList(d.Evidence),
    type: String(d['Suggested type'] || ''), agent: String(d['Suggested agent'] || ''),
    pipelineId: String(d['Pipeline ID'] || '').trim(), status: String(d.Status || '').trim() || 'Proposed',
    decided: String(d.Decided || ''), reason: snippet(d.Reason, 500)};
}

function itemState(status) {
  if (ITEM_DONE.includes(status)) return 'done';
  if (ITEM_WAITING.includes(status)) return 'waiting';
  if (['Researching', 'In progress', 'Approved', 'Rework'].includes(status)) return 'active';
  return 'todo';
}

// Goals, the work behind each, and every proposal. Read-only and cached like the other lists.
function getGoalsOverview(request) {
  return cachedList('goalsOverview', !!(request && request.fresh), () => {
    const sheetId = DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID;
    const master = readPipelineMaster().rows;
    const snapshot = Object.create(null);
    readTab(sheetId, GOALS_TAB, ['Goal link']).forEach(row => {
      const key = goalKey(row['Goal link']);
      if (key) snapshot[key] = {name: snippet(row.Name, 200), due: String(row.Due || ''),
        status: snippet(row.Status, 80), readOn: String(row['Read on'] || '')};
    });
    const goals = Object.create(null), noGoal = {items: [], waiting: 0};
    master.forEach(row => {
      const d = row.data, status = String(d.Status || '').trim();
      if (status === 'Rejected') return;
      const item = {id: String(d.ID).trim(), title: snippet(d.Title, 200), status, domain: String(d.Domain || ''),
        state: itemState(status)};
      const link = goalLink(d), key = goalKey(link);
      if (!key) { if (!ITEM_CLOSED.includes(status)) noGoal.items.push(item); return; }
      const goal = goals[key] || (goals[key] = {key, id: goalId(key), link, tool: goalTool(link), items: [],
        counts: {done: 0, active: 0, waiting: 0, todo: 0}, proposals: 0});
      goal.items.push(item);
      goal.counts[item.state]++;
    });
    const names = Object.create(null);
    Object.keys(goals).forEach(key => {
      const goal = goals[key], snap = snapshot[key];
      Object.assign(goal, snap || {name: '', due: '', status: '', readOn: ''});
      goal.named = !!(snap && snap.name);
      if (!goal.named) goal.name = goal.items[0] ? goal.items[0].title : goal.link;
      names[key] = goal.name;
    });
    const proposalTable = readProposalRows();
    const proposals = proposalTable.rows.map(row => proposalSummary(row, names));
    proposals.forEach(p => {
      if (p.status !== 'Proposed') return;
      const goal = p.goalLink && goals[goalKey(p.goalLink)];
      if (goal) goal.proposals++; else noGoal.waiting++;
    });
    const list = Object.keys(goals).map(key => goals[key]);
    list.forEach(goal => {
      const open = goal.counts.active + goal.counts.waiting + goal.counts.todo;
      // Done once every item is finished (Completed or Rejected) or its own tool says so; open otherwise.
      goal.state = GOAL_DONE.test(goal.status) || (goal.items.length && !open) ? 'done' : 'open';
      goal.domains = [...new Set(goal.items.map(i => i.domain).filter(Boolean))].sort();
      goal.attention = goal.state === 'done' ? '' :
        goal.counts.waiting ? goal.counts.waiting + (goal.counts.waiting === 1 ? ' item waits' : ' items wait') +
          ' on your decision' : !goal.counts.active ? 'Nothing in progress' : '';
    });
    const STATE_ORDER = {open: 0, done: 1};
    list.sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || (b.proposals > 0) - (a.proposals > 0) ||
      dueOrder(a.due) - dueOrder(b.due) || a.name.localeCompare(b.name));
    proposals.sort((a, b) => (a.status !== 'Proposed') - (b.status !== 'Proposed') || Number(b.id) - Number(a.id));
    noGoal.count = noGoal.items.length;
    noGoal.items = noGoal.items.slice(0, 50);
    return {goals: list, noGoal, proposals, hasProposalsTab: !!proposalTable.sheet};
  });
}

// Sort key for a due date written dd/mm/yyyy or yyyy-mm-dd; unknown dates last.
function dueOrder(value) {
  const text = String(value || '').trim();
  let m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]);
  m = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) : 99999999;
}

// The prompt the founder pastes into Claude or Codex for an approved watcher proposal: the app
// can't create schedules.
function watcherPrompt(p) {
  const what = p.kind === 'Pause watcher' ? 'pause or change the watcher it names' : 'set up a new watcher';
  return 'Use the horology-watcher-setup skill to ' + what + ', from Horology proposal ' + p.label + ': ' +
    p.title + '. Why: ' + snippet(p.why, 600) + (p.goalLink ? ' Goal link: ' + p.goalLink : '');
}

/* Approve or reject one proposal.
 * request: {id, action: 'approve' | 'reject', reason, edits: {Title, Domain, Entity, Type, 'Agent type', 'Goal link'}}
 * Gap and New item add an Inbox item (with the next Pipeline ID) and record its ID; Missing link writes the
 * Goal link onto the item the proposal names; Risk and watcher kinds are only marked Approved. */
function decideProposal(request) {
  if (!DECISIONS_CONFIG.ENABLE_WRITES) throw Error('Pipeline writes are disabled.');
  const input = request && typeof request === 'object' ? request : {};
  const id = String(input.id || '').trim(), action = String(input.action || '');
  if (!/^\d{1,15}$/.test(id)) throw Error('Choose a proposal.');
  if (!['approve', 'reject'].includes(action)) throw Error('Approve or reject the proposal.');
  const reason = String(input.reason || '').trim();
  if (action === 'reject' && !reason) throw Error('Say why, so agents don\'t suggest it again.');
  if (reason.length > 500) throw Error('Keep the reason under 500 characters.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw Error('Another Pipeline change is in progress. Try again in a moment.');
  try {
    const table = readProposalRows();
    if (!table.sheet) throw Error('The Pipeline has no Proposals tab.');
    const missing = ['Pipeline ID', 'Decided', 'Reason'].filter(h => !table.headers.includes(h));
    if (missing.length) throw Error('Missing column ' + missing.join(', ') + ' in the Proposals tab.');
    const row = uniqueRow(table, 'Proposal ID', id);
    const p = proposalSummary(row, {});
    if (p.status !== 'Proposed') throw Error(p.label + ' is already ' + p.status.toLowerCase() + '.');
    if (!PROPOSAL_KINDS.includes(p.kind)) throw Error(p.label + ' has an unknown kind: ' + p.kind + '.');
    const result = {id, label: p.label, action, kind: p.kind};
    if (action === 'approve') {
      if (ADDS_ITEM.includes(p.kind)) {
        const edits = input.edits && typeof input.edits === 'object' ? input.edits : {};
        const pick = (key, fallback) => String(edits[key] != null ? edits[key] : fallback || '').trim();
        const created = appendPipelineItem({Title: pick('Title', p.title), Domain: pick('Domain', p.domain),
          Entity: pick('Entity', p.entity), Type: pick('Type', p.type), 'Agent type': pick('Agent type', p.agent),
          'Goal link': pick('Goal link', p.goalLink),
          'Summary / Why': (p.why + '\n\nFrom proposal ' + p.label + (p.source ? ' (' + p.source + ')' : '') + '.').trim()});
        write(table, row, 'Pipeline ID', created.id);
        result.pipelineId = created.id;
      } else if (p.kind === 'Missing link') {
        if (!p.pipelineId || !p.goalLink) throw Error(p.label + ' needs a Pipeline ID and a Goal link to link.');
        const goalError = goalLinkError(p.goalLink);
        if (goalError) throw Error(goalError);
        const master = readMaster(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID, ['ID', GOAL_LINK, 'Updated']);
        const item = uniqueRow(master, 'ID', p.pipelineId);
        const current = goalLink(item.data);
        if (current && goalKey(current) !== goalKey(p.goalLink))
          throw Error('#' + p.pipelineId + ' already has a different Goal link. Change it on the item, or reject this proposal.');
        write(master, item, GOAL_LINK, p.goalLink);
        write(master, item, 'Updated', today());
        result.pipelineId = p.pipelineId;
      } else if (WATCHER_KINDS.includes(p.kind)) {
        result.prompt = watcherPrompt(p);
      }
    }
    write(table, row, 'Status', action === 'approve' ? 'Approved' : 'Rejected');
    write(table, row, 'Decided', today());
    if (reason) write(table, row, 'Reason', reason);
    return result;
  } finally {
    clearListCache();
    lock.releaseLock();
  }
}

/* One goal traced through its work, for the trace page's five lanes: the goal, its proposals, the
 * Pipeline items linked to it (or made from its proposals), their decisions, and their documents.
 * Built from the Goals overview and the Knowledge records, both cached. */
const TRACE_LIMIT = 40;
function getGoalTrace(request) {
  const id = String(request && request.id || '').trim();
  if (!/^g[0-9a-z]{1,12}$/.test(id)) throw Error('Choose a goal.');
  const overview = getGoalsOverview({}), goal = overview.goals.find(g => g.id === id);
  if (!goal) throw Error('That goal is no longer linked from any Pipeline item. Refresh the Goals page.');
  const knowledge = getWorkspaceKnowledge({});
  const byId = Object.create(null);
  knowledge.nodes.forEach(n => { byId[n.id] = n; });
  const edges = [], add = (source, target, kind, label) => edges.push({source, target, kind, label});
  const goalNode = 'goal:' + goal.id, itemIds = new Set();
  goal.items.forEach(i => { itemIds.add('item:' + i.id); add(goalNode, 'item:' + i.id, 'goal', 'serves this goal'); });
  const proposals = overview.proposals.filter(p => p.goalLink && goalKey(p.goalLink) === goal.key).slice(0, TRACE_LIMIT)
    .map(p => {
      const node = {id: 'proposal:' + p.id, type: 'proposal', recordId: p.id, label: p.title,
        status: p.status, kind: p.kind, pipelineId: p.pipelineId};
      add(goalNode, node.id, 'goal', 'proposed for this goal');
      if (p.pipelineId && byId['item:' + p.pipelineId]) {
        itemIds.add('item:' + p.pipelineId);
        add(node.id, 'item:' + p.pipelineId, 'proposal', p.kind === 'Missing link' ? 'linked this item' : 'became this item');
      }
      return node;
    });
  const items = [...itemIds].map(i => byId[i]).filter(Boolean).slice(0, TRACE_LIMIT);
  const decisions = [], documents = [], seenDocs = new Set();
  knowledge.edges.forEach(e => {
    if (e.label.indexOf('decision') >= 0 && itemIds.has(e.source) && byId[e.target] && decisions.length < TRACE_LIMIT) {
      decisions.push(byId[e.target]); add(e.source, e.target, 'item', e.label);
    }
  });
  const decisionIds = new Set(decisions.map(d => d.id));
  knowledge.edges.forEach(e => {
    const fromItem = e.label === 'document for' && itemIds.has(e.target);
    const evidence = e.label === 'evidence' && decisionIds.has(e.source);
    if (!fromItem && !evidence) return;
    const docId = fromItem ? e.source : e.target;
    if (!byId[docId]) return;
    if (!seenDocs.has(docId) && documents.length < TRACE_LIMIT) { seenDocs.add(docId); documents.push(byId[docId]); }
    if (seenDocs.has(docId)) add(fromItem ? e.target : e.source, docId, 'doc', fromItem ? 'document for' : 'evidence');
  });
  const pick = n => ({id: n.id, type: n.type, recordId: n.recordId || n.pipelineId || '', label: n.label, status: n.status || '',
    documentType: n.documentType || '', url: n.url || '', pipelineId: n.pipelineId || ''});
  const nodes = [{id: goalNode, type: 'goal', label: goal.name, status: goal.state, tool: goal.tool, link: goal.link,
    due: goal.due, done: goal.counts.done, total: goal.items.length}]
    .concat(proposals, items.map(pick), decisions.map(pick), documents.map(pick));
  const present = new Set(nodes.map(n => n.id));
  return {goal: {id: goal.id, name: goal.name, tool: goal.tool, link: goal.link, due: goal.due, state: goal.state,
    done: goal.counts.done, total: goal.items.length},
    nodes, edges: edges.filter(e => present.has(e.source) && present.has(e.target))};
}
