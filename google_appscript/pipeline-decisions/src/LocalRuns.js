// Script Properties store only the latest launch request per item. Pipeline and run
// history remain authoritative. Workers never receive executable text from this queue:
// a saved agent location is a path the runner verifies locally before using it.
const LOCAL_AGENTS = {'Claude Code': 'claude', 'Codex': 'codex'};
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

function requestLocalRun(id, previousTicket) {
  id = localId_(id);
  return localLocked_(props => {
    const status = localStatus_(props, id);
    if (!status.enabled) throw Error('Local runs are off. Turn them on and connect a computer on the Computers page.');
    if (status.request && (status.request.ticket !== previousTicket ||
        !['failed', 'released'].includes(status.request.state) && !status.request.closed)) return status;
    const item = getPipelineItem(id);
    if (!localReady_(item)) throw Error('Item must be Ready for a local Claude Code or Codex run.');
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
    graph: device.graph || null};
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
  return localLocked_(props => { props.deleteProperty('local.device.' + deviceId); return getLocalAgents(); });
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

function localStoreChecks_(device, body) {
  const clean = (value, size) => String(value == null ? '' : value).slice(0, size);
  // Whether this computer is signed in to the document graph, as the runner last found it.
  if (!device.legacy && body.graph && typeof body.graph === 'object')
    device.graph = {connected: body.graph.connected === true, message: clean(body.graph.message, 200), checkedAt: Date.now()};
  if (device.legacy || !body.checks || typeof body.checks !== 'object') return;
  device.checks = {};
  device.detected = {};
  Object.keys(LOCAL_AGENTS).forEach(agent => {
    const check = body.checks[agent];
    if (check && typeof check === 'object') device.checks[agent] = {path: clean(check.path, 300),
      found: check.found === true, signedIn: check.signedIn === true, version: clean(check.version, 80),
      message: clean(check.message, 200)};
    const found = body.detected && Array.isArray(body.detected[agent]) ? body.detected[agent] : [];
    device.detected[agent] = found.slice(0, 5).map(path => clean(path, 300));
  });
  device.checkedAt = Date.now();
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

function doPost(e) {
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
          queued:states.filter(state => state === 'queued').length,
          active:states.filter(state => ['reserved','claimed'].includes(state)).length};
      }
      // Checks and check-ins are accepted while runs are off, so the Computers page shows
      // the computer and its agents before local runs are turned on.
      if (body.action === 'checks' || body.action === 'ping') {
        localStoreChecks_(device, body);
        localTouch_(props, device);
        return localRunnerView_(device);
      }
      const enabled = props.getProperty('LOCAL_RUN_ENABLED') === 'true';
      if (body.action === 'next') {
        localStoreChecks_(device, body);
        localTouch_(props, device);
        // Graph tasks (sync, entity map) run no agent, so they don't wait for local runs to be on.
        return Object.assign(localRunnerView_(device), {enabled, request: enabled ? localQueuedRequest_(props) : null,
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
