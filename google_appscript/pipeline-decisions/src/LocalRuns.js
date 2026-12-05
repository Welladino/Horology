// Script Properties store only the latest launch request per item. Pipeline and run
// history remain authoritative. Workers never receive executable text from this queue.
function localId_(id) {
  id = String(id);
  if (!/^[1-9]\d{0,9}$/.test(id)) throw Error('Invalid Pipeline ID.');
  return id;
}

function localReady_(item) {
  return item['Agent status'] === 'Ready' && ['Claude Code', 'Codex'].includes(item['Agent type']) &&
    ['', 'Local'].includes(item['Run location']) && item.Status !== 'Awaiting decision';
}

function localLocked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(PropertiesService.getScriptProperties()); }
  finally { lock.releaseLock(); }
}

function localStatus_(props, id) {
  return {
    enabled: props.getProperty('LOCAL_RUN_ENABLED') === 'true' && !!props.getProperty('LOCAL_WORKER_TOKEN'),
    online: Date.now() - Number(props.getProperty('LOCAL_WORKER_SEEN')) < 90000,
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
    if (!status.enabled) throw Error('Local worker is disabled.');
    if (status.request && (status.request.ticket !== previousTicket ||
        !['failed', 'released'].includes(status.request.state) && !status.request.closed)) return status;
    const item = getPipelineItem(id);
    if (!localReady_(item)) throw Error('Item must be Ready for a local Claude Code or Codex run.');
    const request = {id, agentType: item['Agent type'], ticket: Utilities.getUuid(), state: 'queued', updated: Date.now()};
    props.setProperty('local.request.' + id, JSON.stringify(request));
    return localStatus_(props, id);
  });
}

// Owner-only web app, with a second secret specific to the outbound worker.
// No automatic retry of a reserved ticket: interruption requires reconciliation.
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const result = localLocked_(props => {
      const token = props.getProperty('LOCAL_WORKER_TOKEN');
      if (!token || token !== body.token) throw Error('Worker unavailable.');
      // Non-mutating connection check: no ticket reservation or heartbeat update.
      if (body.action === 'health') {
        const states = Object.entries(props.getProperties())
          .filter(([key]) => key.startsWith('local.request.')).map(([,value]) => JSON.parse(value).state);
        return {enabled:props.getProperty('LOCAL_RUN_ENABLED') === 'true',
          queued:states.filter(state => state === 'queued').length,
          active:states.filter(state => ['reserved','claimed'].includes(state)).length};
      }
      if (props.getProperty('LOCAL_RUN_ENABLED') !== 'true') throw Error('Worker unavailable.');
      props.setProperty('LOCAL_WORKER_SEEN', String(Date.now()));
      if (body.action === 'poll') {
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
    return localJson_({ok:true, result});
  } catch (err) { return localJson_({ok:false, error:err.message}); }
}

function localJson_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
