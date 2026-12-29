// Script Properties store only the latest launch request per item. Pipeline and run
// history remain authoritative. Workers never receive executable text from this queue:
// a saved agent location is a path the runner verifies locally before using it.
// Hermes runs in Docker on the computer, so its location is the docker command.
const LOCAL_AGENTS = {'Claude Code': 'claude', 'Codex': 'codex', 'Hermes': 'docker'};
const LOCAL_ONLINE_MS = 90000, LOCAL_PAIRING_MS = 10 * 60000;

function localId_(id) {
  id = String(id);
  if (!/^[1-9]\d{0,9}$/.test(id)) throw Error('Invalid Pipeline ID.');
  return id;
}

function localReady_(item) {
  return item['Agent status'] === 'Ready' && Object.keys(LOCAL_AGENTS).includes(item['Agent type']) &&
    ['', 'Local'].includes(item['Run location']) && item.Status !== 'Awaiting decision';
}

function localLocked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(PropertiesService.getScriptProperties()); }
  finally { lock.releaseLock(); }
}

function localHash_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text))
    .map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

function localDevices_(props) {
  return Object.entries(props.getProperties()).filter(([key]) => key.startsWith('local.device.'))
    .map(([, value]) => JSON.parse(value));
}

function localSaveDevice_(props, device) {
  props.setProperty('local.device.' + device.id, JSON.stringify(device));
}

function localDeviceId_(id) {
  id = String(id || '');
  if (!/^[a-z0-9]{8,40}$/.test(id)) throw Error('Unknown computer.');
  return id;
}

function localStatus_(props, id) {
  const devices = localDevices_(props), now = Date.now();
  return {
    enabled: props.getProperty('LOCAL_RUN_ENABLED') === 'true' && (!!props.getProperty('LOCAL_WORKER_TOKEN') || devices.length > 0),
    online: now - Number(props.getProperty('LOCAL_WORKER_SEEN')) < LOCAL_ONLINE_MS ||
      devices.some(d => now - Number(d.seen || 0) < LOCAL_ONLINE_MS),
    request: JSON.parse(props.getProperty('local.request.' + id) || 'null')
  };
}

function getLocalRunStatus(id) {
  return localStatus_(PropertiesService.getScriptProperties(), localId_(id));
}

// Whether a computer is about to work on the item, or already is.
function localRunOpen_(id) {
  const request = JSON.parse(PropertiesService.getScriptProperties().getProperty('local.request.' + id) || 'null');
  return !!request && !request.closed && ['queued', 'reserved', 'claimed'].includes(request.state);
}

function requestLocalRun(id, previousTicket) {
  id = localId_(id);
  return localLocked_(props => {
    const status = localStatus_(props, id);
    if (!status.enabled) throw Error('Local runs are off. Turn them on and connect a computer on the Computers page.');
    if (status.request && (status.request.ticket !== previousTicket ||
        !['failed', 'released'].includes(status.request.state) && !status.request.closed)) return status;
    const item = getPipelineItem(id);
    if (!localReady_(item)) throw Error('Item must be Ready for a local Claude Code, Codex or Hermes run.');
    if ((item.waitingOn || []).length) throw Error('This item is waiting on #' + item.waitingOn.join(', #') +
      '. It can run once that is Completed, or clear Depends on in the Pipeline sheet.');
    const request = {id, agentType: item['Agent type'], ticket: Utilities.getUuid(), state: 'queued', updated: Date.now()};
    props.setProperty('local.request.' + id, JSON.stringify(request));
    return localStatus_(props, id);
  });
}

/* Owner action for a request the runner left open, for example after it stopped mid-run.
 * It closes only the workspace request; a claimed run record expires on its own in the graph. */
function releaseLocalRun(id, ticket) {
  id = localId_(id);
  return localLocked_(props => {
    const key = 'local.request.' + id;
    const r = JSON.parse(props.getProperty(key) || 'null');
    if (!r || r.ticket !== ticket) throw Error('This request has changed. Refresh and try again.');
    if (!['queued', 'reserved', 'claimed'].includes(r.state)) throw Error('This request is already closed.');
    Object.assign(r, {state: 'released', message: 'Released from the workspace.', updated: Date.now()});
    props.setProperty(key, JSON.stringify(r));
    return localStatus_(props, id);
  });
}

/* Computers page. These run as the signed-in owner of the owner-only web app. */

function localPublicDevice_(device) {
  const now = Date.now();
  return {id: device.id, name: device.name, pairedAt: device.pairedAt, seen: device.seen || 0,
    online: now - Number(device.seen || 0) < LOCAL_ONLINE_MS, paths: device.paths || {},
    checks: device.checks || {}, detected: device.detected || {}, checkedAt: device.checkedAt || 0,
    graph: device.graph || null, checkRequested: device.checkRequested || 0};
}

/* Check now. The runner's deeper checks for each agent (connections, skills, Hermes's
 * container and profiles) take up to a minute, so they run only when asked. Each agent's
 * list is kept in its own property to stay under the per-property size limit. */
function localDetailsKey_(deviceId, agent) {
  return 'local.details.' + deviceId + '.' + LOCAL_AGENTS[agent];
}

function requestLocalCheck(deviceId) {
  deviceId = localDeviceId_(deviceId);
  return localLocked_(props => {
    const device = JSON.parse(props.getProperty('local.device.' + deviceId) || 'null');
    if (!device) throw Error('Unknown computer.');
    device.checkRequested = Date.now();
    localSaveDevice_(props, device);
    return localPublicDevice_(device);
  });
}

function getLocalCheckDetails(deviceId) {
  deviceId = localDeviceId_(deviceId);
  const props = PropertiesService.getScriptProperties();
  const device = JSON.parse(props.getProperty('local.device.' + deviceId) || 'null');
  if (!device) throw Error('Unknown computer.');
  const agents = {};
  Object.keys(LOCAL_AGENTS).forEach(agent => {
    agents[agent] = JSON.parse(props.getProperty(localDetailsKey_(deviceId, agent)) || 'null');
  });
  return {checkRequested: device.checkRequested || 0, online: Date.now() - Number(device.seen || 0) < LOCAL_ONLINE_MS, agents};
}

function localWebUrl_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (err) { return ''; }
}

function getLocalAgents() {
  const props = PropertiesService.getScriptProperties();
  const pairing = JSON.parse(props.getProperty('local.pairing') || 'null');
  return {enabled: props.getProperty('LOCAL_RUN_ENABLED') === 'true', webUrl: localWebUrl_(),
    agents: Object.keys(LOCAL_AGENTS).map(name => ({name, command: LOCAL_AGENTS[name]})),
    legacyRunner: !!props.getProperty('LOCAL_WORKER_TOKEN'),
    pairingExpires: pairing && pairing.expires > Date.now() ? pairing.expires : 0,
    devices: localDevices_(props).map(localPublicDevice_).sort((a, b) => a.pairedAt - b.pairedAt)};
}

function setLocalRunsEnabled(enabled) {
  return localLocked_(props => { props.setProperty('LOCAL_RUN_ENABLED', enabled === true ? 'true' : 'false'); return getLocalAgents(); });
}

// A short, single-use code links one computer. It is shown once and only its hash is kept.
function createLocalPairingCode(name) {
  name = String(name || '').trim().slice(0, 60) || 'My Mac';
  return localLocked_(props => {
    const raw = Utilities.getUuid().replace(/-/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const code = raw.slice(0, 4) + '-' + raw.slice(4);
    const expires = Date.now() + LOCAL_PAIRING_MS;
    props.setProperty('local.pairing', JSON.stringify({hash: localHash_(code), expires, name}));
    return {code, expires, name, webUrl: localWebUrl_()};
  });
}

// Only an absolute path to an executable named for the agent is accepted. The runner
// checks it again on the computer before running anything.
function localCheckedPath_(agent, path) {
  if (!LOCAL_AGENTS[agent]) throw Error('Unknown agent.');
  path = String(path || '').trim();
  if (!path) return '';
  if (path.length > 300 || !/^(\/|~\/)[^\0\n\r]*$/.test(path)) throw Error('Enter the full path, starting with / or ~/.');
  if (path.split('/').pop() !== LOCAL_AGENTS[agent]) throw Error('The path must end in /' + LOCAL_AGENTS[agent] + '.');
  return path;
}

function saveLocalAgentPath(deviceId, agent, path) {
  deviceId = localDeviceId_(deviceId);
  path = localCheckedPath_(agent, path);
  return localLocked_(props => {
    const device = JSON.parse(props.getProperty('local.device.' + deviceId) || 'null');
    if (!device) throw Error('Unknown computer.');
    device.paths = Object.assign({}, device.paths, {[agent]: path});
    if (device.checks) delete device.checks[agent];
    localSaveDevice_(props, device);
    return localPublicDevice_(device);
  });
}

function disconnectLocalDevice(deviceId) {
  deviceId = localDeviceId_(deviceId);
  return localLocked_(props => {
    props.deleteProperty('local.device.' + deviceId);
    Object.keys(LOCAL_AGENTS).forEach(agent => props.deleteProperty(localDetailsKey_(deviceId, agent)));
    return getLocalAgents();
  });
}

/* Runner endpoint. Owner-only web app, with a second secret specific to each computer.
 * No automatic retry of a reserved ticket: interruption requires reconciliation. */

function localAuth_(props, token) {
  if (!token) return null;
  const legacy = props.getProperty('LOCAL_WORKER_TOKEN');
  if (legacy && token === legacy) return {legacy: true};
  const hash = localHash_(token);
  return localDevices_(props).find(d => d.tokenHash === hash) || null;
}

function localTouch_(props, device) {
  if (device.legacy) props.setProperty('LOCAL_WORKER_SEEN', String(Date.now()));
  else { device.seen = Date.now(); localSaveDevice_(props, device); }
}

function localRunnerView_(device) {
  return {paths: device.legacy ? {} : device.paths || {}, name: device.name || ''};
}

function localStoreDetails_(props, device, agent, lines) {
  const clean = (value, size) => String(value == null ? '' : value).slice(0, size);
  const levels = ['ok', 'warn', 'bad', 'note'];
  const list = (Array.isArray(lines) ? lines : []).slice(0, 20).filter(l => l && typeof l === 'object').map(l => ({
    key: clean(l.key, 60), group: clean(l.group, 40), label: clean(l.label, 80),
    level: levels.includes(l.level) ? l.level : 'bad', message: clean(l.message, 140)}));
  props.setProperty(localDetailsKey_(device.id, agent), JSON.stringify({checkedAt: Date.now(), lines: list}));
  return list.filter(l => l.level === 'warn' || l.level === 'bad').length;
}

function localStoreChecks_(device, body, props) {
  const clean = (value, size) => String(value == null ? '' : value).slice(0, size);
  // Whether this computer is signed in to the document graph, as the runner last found it.
  if (!device.legacy && body.graph && typeof body.graph === 'object')
    device.graph = {connected: body.graph.connected === true, message: clean(body.graph.message, 200), checkedAt: Date.now()};
  if (device.legacy || !body.checks || typeof body.checks !== 'object') return;
  // The row shows "N to fix" from the last Check now until the next one.
  const previous = device.checks || {};
  device.checks = {};
  device.detected = {};
  Object.keys(LOCAL_AGENTS).forEach(agent => {
    const check = body.checks[agent];
    if (check && typeof check === 'object') device.checks[agent] = {path: clean(check.path, 300),
      found: check.found === true, signedIn: check.signedIn === true, version: clean(check.version, 80),
      message: clean(check.message, 200), toFix: previous[agent] && previous[agent].toFix || 0};
    const found = body.detected && Array.isArray(body.detected[agent]) ? body.detected[agent] : [];
    device.detected[agent] = found.slice(0, 5).map(path => clean(path, 300));
    if (body.deep === true && props) {
      const toFix = localStoreDetails_(props, device, agent, check && check.details);
      if (device.checks[agent]) device.checks[agent].toFix = toFix;
    }
  });
  device.checkedAt = Date.now();
  if (body.deep === true) device.checkRequested = 0;
}

function localQueuedRequest_(props) {
  const rows = Object.entries(props.getProperties())
    .filter(([key]) => key.startsWith('local.request.')).map(([,value]) => JSON.parse(value))
    .filter(r => r.state === 'queued').sort((a,b) => a.updated - b.updated);
  if (!rows.length) return null;
  const r = rows[0];
  r.state = 'reserved';
  r.updated = Date.now();
  props.setProperty('local.request.' + r.id, JSON.stringify(r));
  return r;
}

function localPair_(props, body) {
  const pairing = JSON.parse(props.getProperty('local.pairing') || 'null');
  const code = String(body.code || '').trim().toUpperCase();
  if (!pairing || pairing.expires < Date.now() || localHash_(code) !== pairing.hash) {
    // Five wrong tries end the code, so it cannot be guessed.
    if (pairing && (pairing.tries = (pairing.tries || 0) + 1) < 5) props.setProperty('local.pairing', JSON.stringify(pairing));
    else props.deleteProperty('local.pairing');
    return {error: 'This connection code is wrong or has expired. Create a new one on the Computers page.'};
  }
  props.deleteProperty('local.pairing');
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const device = {id: Utilities.getUuid().replace(/-/g, '').slice(0, 16).toLowerCase(),
    name: pairing.name, tokenHash: localHash_(token), pairedAt: Date.now(), seen: Date.now(), paths: {}};
  localSaveDevice_(props, device);
  return {deviceId: device.id, name: device.name, token};
}

/* Computer runner requests. doPost (Bridge.js) sends everything that isn't a site call here. */
function localDoPost_(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const result = localLocked_(props => {
      if (body.action === 'pair') {
        return localPair_(props, body);
      }
      const device = localAuth_(props, body.token);
      if (!device) throw Error('Worker unavailable.');
      // Non-mutating connection check: no ticket reservation or heartbeat update.
      if (body.action === 'health') {
        const states = Object.entries(props.getProperties())
          .filter(([key]) => key.startsWith('local.request.')).map(([,value]) => JSON.parse(value).state);
        return {enabled:props.getProperty('LOCAL_RUN_ENABLED') === 'true', name: device.name || '',
          graphUrl: mcpAddresses_(props)['document-graph'] || '',
          queued:states.filter(state => state === 'queued').length,
          active:states.filter(state => ['reserved','claimed'].includes(state)).length};
      }
      // Checks and check-ins are accepted while runs are off, so the Computers page shows
      // the computer and its agents before local runs are turned on.
      if (body.action === 'checks' || body.action === 'ping') {
        localStoreChecks_(device, body, props);
        localTouch_(props, device);
        return localRunnerView_(device);
      }
      const enabled = props.getProperty('LOCAL_RUN_ENABLED') === 'true';
      if (body.action === 'next') {
        localStoreChecks_(device, body, props);
        localTouch_(props, device);
        const checkNow = !device.legacy && !!device.checkRequested;
        // Graph tasks (sync, entity map) run no agent, so they don't wait for local runs to be on.
        return Object.assign(localRunnerView_(device), {enabled, checkNow, request: enabled ? localQueuedRequest_(props) : null,
          graphTask: graphTakeTask_(props)});
      }
      if (body.action === 'graph-report' || body.action === 'graph-map') {
        localTouch_(props, device);
        return graphReport_(props, body);
      }
      if (!enabled) throw Error('Worker unavailable.');
      localTouch_(props, device);
      if (body.action === 'poll') return localQueuedRequest_(props);
      const id = localId_(body.id), key = 'local.request.' + id;
      const r = JSON.parse(props.getProperty(key) || 'null');
      if (!r || r.ticket !== body.ticket) throw Error('Unknown ticket.');
      if (body.action === 'read') return getPipelineItem(id);
      const transitions = {reserved: ['claimed','released','failed','review'], claimed: ['review','failed','released']};
      if (body.action !== 'report' || !(transitions[r.state] || []).includes(body.state))
        throw Error('Invalid request transition.');
      if (body.runId && !/^R-[1-9]\d*$/.test(body.runId)) throw Error('Invalid run ID.');
      Object.assign(r, {state: body.state, runId: body.runId || r.runId || '',
        closed: body.state === 'review' && body.closed === true,
        sessionLink: String(body.sessionLink || '').slice(0,500),
        kanbanTask: /^t_[0-9a-f]{6,32}$/.test(String(body.kanbanTask || '')) ? body.kanbanTask : (r.kanbanTask || ''),
        message: String(body.message || '').slice(0,400), updated: Date.now()});
      props.setProperty(key, JSON.stringify(r));
      return r;
    });
    if (result && result.error && body.action === 'pair') return localJson_({ok:false, error:result.error});
    return localJson_({ok:true, result});
  } catch (err) { return localJson_({ok:false, error:err.message}); }
}

function localJson_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
