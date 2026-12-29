// What each tool on the owner's computers says about its connection to one Horology service. The runner
// looks when Check now is pressed. Its own document graph sign-in is on the Computers page.
export const GATEWAY = {name: 'Gateway', localUrl: 'http://127.0.0.1:8767/mcp', purpose: 'Web search, page reading and private pages for your agents, with a spending limit.'}

// The script keeps the gateway in the owner's own list of services, under whatever name it was given.
export const findGateway = custom => (custom || []).find(s => s.id === 'gateway') ||
  (custom || []).find(s => /gateway/i.test(s.name + ' ' + s.connection) || /\/\/mcp-gateway-|:8767\//.test(s.url)) || null

const NEEDLE = {'document-graph': 'document-graph', gateway: 'mcp-gateway'}
const TONES = {ok: ['positive', 'Connected'], warn: ['attention', 'Sign in needed'], bad: ['negative', 'Not connected']}
const WORST = ['ok', 'note', 'warn', 'bad']

function fromLines(lines) {
  const worst = [...lines].sort((a, b) => WORST.indexOf(b.level) - WORST.indexOf(a.level))[0]
  if (/^Not added/.test(worst.message)) return {tone: 'muted', label: 'Not added', note: ''}
  const [tone, label] = TONES[worst.level] || TONES.ok
  return {tone, label, note: worst.level === 'ok' ? '' : worst.message}
}

/* `details` is each agent's last checks, as getLocalCheckDetails gives them. An agent that isn't installed is left out. */
export function connections(service, device, details) {
  const rows = []
  for (const [agent, prefix] of [['Claude Code', 'claude'], ['Codex', 'codex'], ['Hermes', 'hermes']]) {
    const checked = details?.[agent], lines = checked?.lines || []
    if (device.checks?.[agent]?.found === false) continue
    const found = lines.filter(l => prefix === 'hermes' ? l.key.startsWith('hermes.mcp.') && l.key.split('.').slice(3).join('.').includes(NEEDLE[service] === 'mcp-gateway' ? 'gateway' : NEEDLE[service])
      : l.key === prefix + '.mcp.' + NEEDLE[service])
    if (found.length) rows.push({tool: agent, ...fromLines(found)})
    else if (prefix === 'hermes') continue
    else if (lines.some(l => l.key === prefix + '.mcp')) rows.push({tool: agent, tone: 'muted', label: 'Not checked', note: 'It did not answer. Try Check now again.'})
    else rows.push({tool: agent, tone: 'muted', label: checked ? 'Not added' : 'Not checked', note: ''})
  }
  return rows
}
