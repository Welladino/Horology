/* Building a new Pipeline Master row from the Add item form, with no Google calls.
 * A new item follows the capture move in workflow.yaml (Inbox, Stage 0, No action,
 * Unassigned), or the select move when it is marked Ready straight away (Stage 1).
 * Type chooses the route (workflow.yaml routes): implementation-route items plan at
 * Stage 1 and implement at Stage 3 with Status In progress; the rest investigate.
 */

const ITEM_FIELDS = ['Title', 'Domain', 'Entity', 'Type', 'Summary / Why', 'Next step / Research question',
  'Revisit trigger', 'Agent status', 'Agent type', 'Run location', 'Link type', 'URL', 'GitHub branch', 'Goal link'];

const ITEM_OPTIONS = {
  'Type': ['Idea', 'Research', 'Direction', 'Plan', 'Feature', 'Enhancement', 'Refactor', 'Fix'],
  'Agent status': ['No action', 'Plan', 'Ready'],
  'Agent type': ['Unassigned', 'Claude Code', 'Codex', 'ChatGPT Work', 'Hermes', 'Manual'],
  'Run location': ['Local', 'Cloud'],
  'Link type': ['GitHub', 'Website', 'Service endpoint', 'Other']
};

const IMPLEMENTATION_TYPES = ['Feature', 'Enhancement', 'Refactor', 'Fix'];
const EXECUTABLE_AGENT_TYPES = ['Claude Code', 'Codex', 'ChatGPT Work', 'Hermes'];

function agentLocationError(agentType, runLocation) {
  const agent = String(agentType || '').trim(), location = String(runLocation || '').trim();
  if (agent === 'ChatGPT Work' && location !== 'Cloud') return 'ChatGPT Work uses Run location Cloud only.';
  if (agent === 'Hermes' && location !== 'Local') return 'Hermes uses Run location Local only.';
  return '';
}

function itemRoute(type) {
  return IMPLEMENTATION_TYPES.includes(String(type || '').trim()) ? 'implementation' : 'investigation';
}

/* The Statuses from which the user may make an item Ready (select in workflow.yaml).
 * An implementation-route item In progress can be selected again after its run failed or stopped.
 */
function readyStatuses(type) {
  return itemRoute(type) === 'implementation'
    ? ['Inbox', 'Rework', 'Approved', 'In progress'] : ['Inbox', 'Rework', 'Approved'];
}

/* The Status changes the user makes directly, without a decision (park, unpark, reject and reopen in workflow.yaml).
 * Everything else moves when an agent finishes or a decision is made. frontend/src/features/moves.js offers the same.
 */
const USER_STATUS_MOVES = {'Inbox': ['Parked', 'Rejected'], 'Rework': ['Parked'], 'Parked': ['Inbox', 'Rejected'], 'Rejected': ['Inbox']};

function statusMoveError(status, stage, to) {
  if (!(USER_STATUS_MOVES[status] || []).includes(to))
    return 'Status cannot be changed from ' + (status || 'blank') + ' to ' + to + ' here.';
  // Stage 2 and Stage 4 items were parked by a decision, which is where they are picked up again.
  if (status === 'Parked' && to === 'Inbox' && ['Stage 2', 'Stage 4'].includes(stage))
    return 'This item was parked by its decision. Revise that decision to bring it back.';
  return '';
}

// The next unused permanent ID: one more than the highest numeric ID.
function nextItemId(ids) {
  return ids.reduce((top, id) => /^\d+$/.test(String(id).trim()) ? Math.max(top, Number(id)) : top, 0) + 1;
}

// Domains tab rows (Domain, Entities) -> {domain: [entity, ...]}.
function domainMap(values) {
  const headers = (values[0] || []).map(h => String(h).trim());
  const d = headers.indexOf('Domain'), e = headers.indexOf('Entities');
  const map = {};
  values.slice(1).forEach(r => {
    const name = String(r[d] || '').trim();
    if (name) map[name] = String(r[e] || '').split(',').map(x => x.trim()).filter(Boolean);
  });
  return map;
}

/* The values for a new row, or the reasons it can't be added.
 * form: field -> text; domains: domainMap(); options: field -> allowed values.
 */
function itemValues(form, domains, options, ids, today) {
  const f = {};
  ITEM_FIELDS.forEach(k => { f[k] = String(form[k] || '').trim(); });
  f['Agent status'] = f['Agent status'] || 'No action';
  f['Agent type'] = f['Agent type'] || 'Unassigned';
  const errors = [];
  if (!f.Title) errors.push('Give the item a title.');
  const goalError = goalLinkError(f['Goal link']);
  if (goalError) errors.push(goalError);
  if (!domains[f.Domain]) errors.push('Choose a domain from the Domains tab.');
  else if (f.Entity && domains[f.Domain].indexOf(f.Entity) < 0) errors.push(f.Entity + ' is not an entity of ' + f.Domain + '.');
  Object.keys(options).forEach(k => {
    if (f[k] && options[k].length && options[k].indexOf(f[k]) < 0) errors.push(k + ' must be one of: ' + options[k].join(', ') + '.');
  });
  if (f['Agent status'] === 'Ready') {
    if (!EXECUTABLE_AGENT_TYPES.includes(f['Agent type']))
      errors.push('A Ready item needs Agent type Claude Code, Codex, ChatGPT Work or Hermes.');
    if (!f['Next step / Research question']) errors.push('A Ready item needs a Next step / Research question.');
    if (!f['Run location']) errors.push('A Ready item needs a Run location.');
  }
  const locationError = agentLocationError(f['Agent type'], f['Run location']);
  if (locationError) errors.push(locationError);
  if (errors.length) return {errors};
  const values = Object.assign({}, f, {
    'ID': String(nextItemId(ids)), 'Status': 'Inbox', 'Created': today, 'Updated': today,
    'Stage': f['Agent status'] === 'Ready' ? 'Stage 1' : 'Stage 0'
  });
  return {errors, values};
}

// Goal link: blank, or one https address (the goal in the user's own tool).
function goalLinkError(value) {
  const link = String(value || '').trim();
  if (!link) return '';
  if (link.length > 2000 || !/^https:\/\/[^\s]+$/i.test(link)) return 'Goal link must be one https:// address.';
  return '';
}

// The row in header order; columns the form doesn't fill stay empty.
function itemRow(headers, values) {
  return headers.map(h => Object.prototype.hasOwnProperty.call(values, h) ? values[h] : '');
}
