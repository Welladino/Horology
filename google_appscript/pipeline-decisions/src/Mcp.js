/* MCP page. Agents reach the document graph and the gateway through MCP connectors. Each person runs
 * their own copies, on their computer or in their own cloud, so this page keeps the addresses of
 * theirs and checks the ones in the cloud answer. No address is written in the code.
 */
const MCP_SERVICES = [
  {key: 'document-graph', name: 'Document graph', required: true, localUrl: 'http://127.0.0.1:8765/mcp',
    purpose: "Horology's memory. It keeps a searchable record of your workspace's documents and decisions, so agents find what has already been researched before they start. It also records every agent run: an agent claims an item before working on it and records the outcome when it finishes, so two agents never work on the same item. Agents can't run Pipeline items without it."},
  {key: 'gateway', name: 'Gateway', required: false, localUrl: 'http://127.0.0.1:8767/mcp',
    purpose: "Outside tools for specialist agents, with usage limits: web search and page extraction, reading a single web page, and publishing private result pages. Agents still run without it, but they can't search the web or publish pages through Horology. You can add it later."}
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

function getMcpSetup() {
  const props = PropertiesService.getScriptProperties(), saved = mcpAddresses_(props);
  return {
    services: MCP_SERVICES.map(s => Object.assign({}, s, {url: saved[s.key] || '', place: mcpPlace_(saved[s.key])})),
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

/* Whether each cloud service answers. It reads the service's public sign-in metadata, which needs
 * no sign-in. A service with no recent traffic starts from cold, so this can take a few seconds.
 * Google can't reach a service on the owner's computer, so those are not in the result. */
function checkMcpServices() {
  const started = Date.now(), saved = mcpAddresses_(PropertiesService.getScriptProperties());
  const cloud = MCP_SERVICES.filter(s => mcpPlace_(saved[s.key]) === 'cloud');
  const responses = cloud.length ? UrlFetchApp.fetchAll(cloud.map(s => ({
    url: saved[s.key].replace(/\/mcp$/, '') + '/.well-known/oauth-protected-resource/mcp', muteHttpExceptions: true}))) : [];
  const result = {};
  cloud.forEach((s, i) => {
    const code = responses[i].getResponseCode();
    result[s.key] = {online: code >= 200 && code < 300, code: code};
  });
  return {services: result, checkedAt: Date.now(), seconds: Math.round((Date.now() - started) / 1000)};
}
