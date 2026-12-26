/* Deciding a proposal on the Goals page. The page itself (goals, proposals, activity) is worked out on the
 * site from Sheet rows (frontend/src/features/goals.js); this file holds the tabs' columns and the one write.
 * Proposals: rows on the Pipeline's Proposals tab, added by the strategist and watchers with an ID
 * from the document graph's reserve_id. Agents only add rows; only this script changes Status,
 * Decided, Reason and Pipeline ID. Approving a Gap or New item adds an Inbox item. */

const PROPOSALS_TAB = 'Proposals', GOALS_TAB = 'Goals';
const PROPOSAL_FIELDS = ['Proposal ID', 'Created', 'Source', 'Kind', 'Goal link', 'Domain', 'Entity', 'Title',
  'Why', 'Evidence', 'Suggested type', 'Suggested agent', 'Pipeline ID', 'Status', 'Decided', 'Reason'];
const GOAL_FIELDS = ['Goal link', 'Name', 'Due', 'Status', 'Read on'];
const PROPOSAL_KINDS = ['Gap', 'New item', 'Risk', 'Missing link', 'New watcher', 'Pause watcher'];
const ADDS_ITEM = ['Gap', 'New item'], WATCHER_KINDS = ['New watcher', 'Pause watcher'];

// One key per goal: the link without its fragment, query or trailing slash, so small copy
// differences of the same task still match. The site groups goals by the same key (goalKey in rows.js).
function goalKey(link) {
  return String(link || '').trim().replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
}

function proposalLabel(id) { return 'P-' + String(id || '').trim(); }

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

// The cells of a proposal that deciding it needs.
function proposalFields(row) {
  const d = row.data, text = key => String(d[key] || '');
  return {label: proposalLabel(d['Proposal ID']), source: snippet(d.Source, 120), kind: text('Kind').trim(),
    goalLink: text('Goal link').trim(), domain: text('Domain'), entity: text('Entity'), title: snippet(d.Title, 240),
    why: text('Why').slice(0, 4000), type: text('Suggested type'), agent: text('Suggested agent'),
    pipelineId: text('Pipeline ID').trim(), status: text('Status').trim() || 'Proposed'};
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
    const p = proposalFields(row);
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
