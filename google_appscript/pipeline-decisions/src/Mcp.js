/* MCP page. Agents reach the document graph, and any services the owner adds, through MCP connectors.
 * Each person runs their own copies, on their computer or in their own cloud, so this page keeps the
 * addresses of theirs and checks the ones on the internet answer. No address is written in the code.
 */
const MCP_SERVICES = [
  {key: 'document-graph', name: 'Document graph', required: true, connection: 'horology-document-graph', localUrl: 'http://127.0.0.1:8765/mcp',
    purpose: "Horology's memory. It keeps a searchable record of your workspace's documents and decisions, so agents find what has already been researched before they start. It also records every agent run: an agent claims an item before working on it and records the outcome when it finishes, so two agents never work on the same item. Agents can't run Pipeline items without it."}
];
const MCP_LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?\/mcp$/;
const MCP_CLOUD = /^https:\/\/[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?\/mcp$/i;

function mcpAddresses_(props) {
  return JSON.parse(props.getProperty('mcp.addresses') || '{}');
}

/* Where a service runs, from its address: 'local', 'cloud' or '' when there is none. */
function mcpPlace_(url) {
  return !url ? '' : MCP_LOCAL.test(url) ? 'local' : 'cloud';
}

function mcpUrl_(value) {
  const url = String(value || '').trim().replace(/\/+$/, '');
  if (url && (url.length > 300 || !(MCP_LOCAL.test(url) || MCP_CLOUD.test(url)))) {
    throw Error('Enter an address that ends in /mcp. It starts with https://, or http://127.0.0.1 for a service on your computer.');
  }
  return url;
}

/* The services the owner added, in the Script Property mcp.custom: {id, name, url, purpose, token, connection}.
 * `connection` is the name Claude and Codex know a service by. It is set once, so renaming a service
 * here doesn't break a connection. The page used to have a fixed place for Horology's gateway; an
 * address saved there becomes an ordinary entry. Tokens are never stored. */
const MCP_CUSTOM_MAX = 20;
const MCP_CUSTOM_URL = /^(https:\/\/[a-z0-9]([a-z0-9.-]*[a-z0-9])?|http:\/\/(127\.0\.0\.1|localhost))(:\d{1,5})?(\/[\w.~\/-]*)?$/i;

function mcpCustom_(props) {
  const saved = props.getProperty('mcp.custom');
  if (saved) return JSON.parse(saved);
  const url = mcpAddresses_(props).gateway;
  return url ? [{id: 'gateway', name: 'Gateway', url: url, connection: 'horology', token: mcpCustomPlace_(url) === 'local',
    purpose: 'Capped web search, page reading and private page publishing.'}] : [];
}

function mcpCustomPlace_(url) {
  return /^http:/i.test(url) ? 'local' : 'cloud';
}

/* Adds one of the owner's services, or changes the one with this id. */
function saveMcpService(request) {
  const given = request || {}, id = String(given.id || '');
  const name = String(given.name || '').replace(/\s+/g, ' ').trim(), purpose = String(given.purpose || '').replace(/\s+/g, ' ').trim();
  const url = String(given.url || '').trim();
  if (!name || name.length > 60) throw Error('Give the service a name of up to 60 characters.');
  if (purpose.length > 300) throw Error('Keep what it is for under 300 characters.');
  if (/[?#]/.test(url)) throw Error('Leave out everything from the ? or # in the address. Keys and tokens don\'t belong here.');
  if (url.length > 300 || !MCP_CUSTOM_URL.test(url)) {
    throw Error('Enter the service\'s full address. It starts with https://, or http://127.0.0.1 for a service on your computer.');
  }
  return mcpChangeCustom_(list => {
    const existing = list.find(s => s.id === id);
    if (id && !existing) throw Error('That service is no longer in the list. Refresh the page.');
    if (list.some(s => s !== existing && s.name.toLowerCase() === name.toLowerCase())) throw Error('You already have a service with that name.');
    const fields = {name: name, url: url, purpose: purpose, token: given.token === true};
    if (existing) return list.map(s => s === existing ? Object.assign({}, s, fields) : s);
    if (list.length >= MCP_CUSTOM_MAX) throw Error('You can keep up to ' + MCP_CUSTOM_MAX + ' services here.');
    return list.concat(Object.assign({id: 's' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), connection: mcpConnection_(name, list)}, fields));
  });
}

/* Takes a service off the page. Claude and Codex keep their connection until the owner removes it there. */
function removeMcpService(id) {
  return mcpChangeCustom_(list => list.filter(s => s.id !== String(id)));
}

function mcpChangeCustom_(change) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties(), addresses = mcpAddresses_(props);
    props.setProperty('mcp.custom', JSON.stringify(change(mcpCustom_(props))));
    if (addresses.gateway) { // now in the list
      delete addresses.gateway;
      props.setProperty('mcp.addresses', JSON.stringify(addresses));
    }
  } finally {
    lock.releaseLock();
  }
  return getMcpSetup();
}

/* A name Claude and Codex accept (letters, digits and hyphens) that nothing here uses yet. */
function mcpConnection_(name, list) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-$/, '') || 'my-service';
  const taken = MCP_SERVICES.concat(list).map(s => s.connection);
  let connection = base;
  for (let n = 2; taken.includes(connection); n++) connection = base + '-' + n;
  return connection;
}

function getMcpSetup() {
  const props = PropertiesService.getScriptProperties(), saved = mcpAddresses_(props);
  return {
    services: MCP_SERVICES.map(s => Object.assign({}, s, {url: saved[s.key] || '', place: mcpPlace_(saved[s.key])})),
    custom: mcpCustom_(props).map(s => Object.assign({}, s, {place: mcpCustomPlace_(s.url)})),
    computers: localDevices_(props).map(d => ({name: d.name || 'Computer', graph: d.graph || null,
      online: Date.now() - Number(d.seen || 0) < LOCAL_ONLINE_MS}))
  };
}

/* Saves the address of one of the owner's services; an empty address removes it. */
function saveMcpAddress(key, value) {
  if (!MCP_SERVICES.some(s => s.key === key)) throw Error('Unknown service.');
  const url = mcpUrl_(value), props = PropertiesService.getScriptProperties(), saved = mcpAddresses_(props);
  if (url) saved[key] = url; else delete saved[key];
  props.setProperty('mcp.addresses', JSON.stringify(saved));
  return getMcpSetup();
}

/* Whether each service on the internet answers. The document graph is asked for its public sign-in
 * metadata. A service the owner added gets an empty request with no key, and any reply except "not
 * found" or a server error means it's there; most reply that you must sign in. A service with no
 * recent traffic starts from cold, so this can take a few seconds. Google can't reach a service on
 * the owner's computer, so those are not in the result. */
function checkMcpServices() {
  const started = Date.now(), props = PropertiesService.getScriptProperties(), saved = mcpAddresses_(props);
  const own = MCP_SERVICES.filter(s => mcpPlace_(saved[s.key]) === 'cloud').map(s => ({key: s.key, ok: code => code >= 200 && code < 300,
    request: {url: saved[s.key].replace(/\/mcp$/, '') + '/.well-known/oauth-protected-resource/mcp', muteHttpExceptions: true}}));
  const custom = mcpCustom_(props).filter(s => mcpCustomPlace_(s.url) === 'cloud').map(s => ({key: s.id, ok: code => code < 500 && code !== 404,
    request: {url: s.url, method: 'post', contentType: 'application/json', payload: '{}', followRedirects: false, muteHttpExceptions: true,
      headers: {Accept: 'application/json, text/event-stream'}}}));
  const checks = own.concat(custom), codes = mcpCodes_(checks.map(c => c.request)), result = {};
  checks.forEach((c, i) => { result[c.key] = {online: codes[i] > 0 && c.ok(codes[i]), code: codes[i]}; });
  return {services: result, checkedAt: Date.now(), seconds: Math.round((Date.now() - started) / 1000)};
}

/* Each request's status code, or 0 when nothing answered. One address that doesn't exist makes
 * fetchAll fail for all of them, so then they are asked one at a time. */
function mcpCodes_(requests) {
  if (!requests.length) return [];
  try {
    return UrlFetchApp.fetchAll(requests).map(r => r.getResponseCode());
  } catch (e) {
    return requests.map(r => {
      try { return UrlFetchApp.fetchAll([r])[0].getResponseCode(); } catch (x) { return 0; }
    });
  }
}
