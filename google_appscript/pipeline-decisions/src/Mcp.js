/* MCP page. Agents reach Horology's hosted services, the document graph and the gateway,
 * through MCP connectors. Access is approved by the Horology admin, so this page describes
 * the services, checks they are online and records an access request.
 */
const MCP_SERVICES = [
  {key: 'document-graph', name: 'Document graph', required: true,
    url: 'https://document-graph-366292507424.us-central1.run.app/mcp',
    purpose: "Horology's memory. It keeps a searchable record of your workspace's documents and decisions, so agents find what has already been researched before they start. It also records every agent run: an agent claims an item before working on it and records the outcome when it finishes, so two agents never work on the same item. Agents can't run Pipeline items without it."},
  {key: 'gateway', name: 'Gateway', required: false,
    url: 'https://mcp-gateway-366292507424.us-central1.run.app/mcp',
    purpose: "Outside tools for specialist agents, with usage limits: web search and page extraction, reading a single web page, and publishing private result pages. Agents still run without it, but they can't search the web or publish pages through Horology."}
];
/* The document graph's sync reads each workspace's sheets and document folders as this account.
 * A user shares their sheets and folders with it; it is not a secret. */
const MCP_SYNC_ACCOUNT = 'document-graph-sync@horology-dev.iam.gserviceaccount.com';
const MCP_SHEETS = ['pipeline', 'decisions', 'documents', 'agents'];
/* Horology's admin mailbox, where access requests go. */
const MCP_ADMIN_EMAIL = 'updates_horology@welladino.com';

function mcpEmail_(value) {
  const email = String(value || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Enter a valid email address.');
  return email.slice(0, 200);
}

function mcpWorkspaceName_(value) {
  const name = String(value || '').trim().toLowerCase();
  if (name && !/^[a-z0-9][a-z0-9-]{0,39}$/.test(name)) throw Error('Use lowercase letters, digits and hyphens for the workspace name.');
  return name;
}

function mcpRegisters_() {
  try {
    const ids = knowledgeRegisterIds();
    return {pipeline: ids.PIPELINE_ID || '', decisions: ids.DECISIONS_ID || '', documents: ids.DOCUMENTS_ID || '',
      agents: ids.AGENTS_ID || ''};
  } catch (err) {
    return {pipeline: '', decisions: '', documents: '', agents: '', error: err.message};
  }
}

/* A sheet ID, or a sheet link from which the ID is taken. */
function mcpSheetId_(value) {
  const text = String(value || '').trim(), link = text.match(/\/spreadsheets\/d\/([\w-]+)/);
  const id = link ? link[1] : text;
  if (id && !/^[\w-]{20,100}$/.test(id)) throw Error('A sheet ID looks wrong. Paste the sheet link or the long part between /d/ and /edit.');
  return id;
}

function getMcpSetup() {
  const props = PropertiesService.getScriptProperties();
  return {
    services: MCP_SERVICES.map(s => Object.assign({}, s)),
    syncAccount: MCP_SYNC_ACCOUNT,
    operatorEmail: MCP_ADMIN_EMAIL,
    request: JSON.parse(props.getProperty('mcp.request') || 'null'),
    shared: setupShared_(props).done === true,
    registers: mcpRegisters_(),
    computers: localDevices_(props).map(d => ({name: d.name || 'Computer', graph: d.graph || null,
      online: Date.now() - Number(d.seen || 0) < LOCAL_ONLINE_MS}))
  };
}

/* Whether each service answers. It reads the service's public sign-in metadata, which needs
 * no sign-in. A service with no recent traffic starts from cold, so this can take a few seconds. */
function checkMcpServices() {
  const started = Date.now();
  const responses = UrlFetchApp.fetchAll(MCP_SERVICES.map(s => ({
    url: s.url.replace(/\/mcp$/, '') + '/.well-known/oauth-protected-resource/mcp', muteHttpExceptions: true})));
  const result = {};
  MCP_SERVICES.forEach((s, i) => {
    const code = responses[i].getResponseCode();
    result[s.key] = {online: code >= 200 && code < 300, code: code};
  });
  return {services: result, checkedAt: Date.now(), seconds: Math.round((Date.now() - started) / 1000)};
}

/* The request itself goes by the founder's own email client; this only remembers that it was sent. */
function recordMcpAccessRequest(request) {
  request = request || {};
  const sheets = {};
  MCP_SHEETS.forEach(key => { sheets[key] = mcpSheetId_((request.sheets || {})[key]); });
  const saved = {email: mcpEmail_(request.email), workspace: mcpWorkspaceName_(request.workspace),
    sheets: sheets, shared: request.shared === true || setupShared_(PropertiesService.getScriptProperties()).done === true, requestedAt: Date.now(), status: 'requested'};
  if (!saved.email || !saved.workspace) throw Error('Enter your Google account email and a workspace name.');
  if (!sheets.pipeline || !sheets.decisions || !sheets.documents) throw Error('Enter your Pipeline, Decision Register and Document Index IDs.');
  PropertiesService.getScriptProperties().setProperty('mcp.request', JSON.stringify(saved));
  return getMcpSetup();
}

function setMcpAccessStatus(status) {
  if (!['requested', 'granted'].includes(status)) throw Error('Unknown access status.');
  const props = PropertiesService.getScriptProperties();
  const saved = JSON.parse(props.getProperty('mcp.request') || 'null') || {requestedAt: 0};
  saved.status = status;
  props.setProperty('mcp.request', JSON.stringify(saved));
  return getMcpSetup();
}
