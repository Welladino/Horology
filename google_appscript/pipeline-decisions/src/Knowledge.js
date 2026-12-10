/* Read-only graph data for the Vue workspace. Sheets remain the source of truth;
 * this endpoint never fetches document contents or writes to any workbook. */
const KNOWLEDGE_LIMITS = {nodes:500, edges:1500, text:240, url:2000};

function getWorkspaceKnowledge(request) {
  return cachedList('workspaceKnowledge', !!(request && request.fresh), buildWorkspaceKnowledge);
}

function buildWorkspaceKnowledge() {
  const warnings = [], nodes = [], edges = [];
  const ids = knowledgeRegisterIds();
  const pipeline = readMaster(ids.PIPELINE_ID,
    ['ID', 'Title', 'Status', 'Type', 'Current decision ID']);
  const register = readMaster(ids.DECISIONS_ID,
    ['Decision ID', 'Pipeline ID', 'Status']);
  let index = {rows:[]};
  if (!ids.DOCUMENTS_ID) warnings.push('Document Index register entry is missing, ambiguous or has an invalid link.');
  else {
    try { index = readKnowledgeDocuments(ids.DOCUMENTS_ID, warnings); }
    catch (error) { warnings.push('Document Index is unavailable; Pipeline and decision records are still shown.'); }
  }
  const itemById = Object.create(null), decisionById = Object.create(null), documentById = Object.create(null), documentByDriveId = Object.create(null);
  const currentDecisionByItem = {};
  // Each item's goal, named from the Goals page, so the drawer can show it and open its trace.
  const goalByKey = Object.create(null);
  try { getGoalsOverview({}).goals.forEach(g => { goalByKey[g.key] = {id: g.id, name: knowledgeText(g.name, 200), tool: g.tool}; }); }
  catch (error) { warnings.push('Goals are unavailable; records are shown without them.'); }

  knowledgeUniqueRows(pipeline.rows, 'ID', warnings, 'Pipeline item').forEach(row => {
    const id = knowledgeText(row.data.ID, 80);
    if (!/^\d+$/.test(id)) { warnings.push('Skipped Pipeline item with malformed ID.'); return; }
    const node = {id:'item:' + id, type:'item', label:knowledgeText(row.data.Title, KNOWLEDGE_LIMITS.text) || 'Untitled item',
      status:knowledgeText(row.data.Status, 80), workType:knowledgeText(row.data.Type, 80) || 'Other', pipelineId:id, url:knowledgeUrl(row.data.URL)};
    const goal = goalByKey[goalKey(goalLink(row.data))];
    if (goal) node.goal = goal;
    nodes.push(node); itemById[id] = node;
    node.dependsOn = dependencyIds(row.data['Depends on']).filter(other => other !== id);
    currentDecisionByItem[id] = knowledgeText(row.data['Current decision ID'], 80);
  });

  knowledgeUniqueRows(register.rows, 'Decision ID', warnings, 'Decision').forEach(row => {
    const id = knowledgeText(row.data['Decision ID'], 80), pipelineId = knowledgeText(row.data['Pipeline ID'], 80);
    if (!/^[A-Za-z0-9._-]{1,80}$/.test(id) || !/^\d+$/.test(pipelineId)) {
      warnings.push('Skipped decision with malformed ID or Pipeline ID.'); return;
    }
    const node = {id:'decision:' + id, type:'decision', recordId:id,
      label:knowledgeText(row.data.Question || row.data['Pipeline title'] || (itemById[pipelineId] && itemById[pipelineId].label), KNOWLEDGE_LIMITS.text) || 'Decision ' + id,
      status:knowledgeText(row.data.Status, 80), pipelineId};
    nodes.push(node); decisionById[id] = {node, pipelineId, links:knowledgeSourceLinks(row.data['Research Links'])};
  });

  index.rows.forEach(doc => {
    if (documentById[doc.id]) return;
    const node = {id:'document:' + doc.id, type:'document', label:doc.title || 'Untitled document',
      status:doc.status, documentType:doc.type || 'Other', url:doc.url, pipelineId:doc.pipelineIds[0] || ''};
    if (doc.changeNote) node.changeNote = doc.changeNote;
    nodes.push(node); documentById[doc.id] = doc;
    if (Object.prototype.hasOwnProperty.call(documentByDriveId, doc.driveId)) {
      documentByDriveId[doc.driveId] = null;
      warnings.push('Multiple Document Index rows refer to the same Drive file; ambiguous evidence links were omitted.');
    } else documentByDriveId[doc.driveId] = doc;
  });

  Object.keys(decisionById).forEach(id => {
    const decision = decisionById[id];
    if (!itemById[decision.pipelineId]) {
      warnings.push('Decision ' + id + ' references a missing or ambiguous Pipeline item.');
    }
    if (itemById[decision.pipelineId]) edges.push({source:itemById[decision.pipelineId].id, target:decision.node.id,
      label:currentDecisionByItem[decision.pipelineId] === id ? 'current decision' : 'decision for'});
    decision.links.forEach(link => {
      const doc = documentByDriveId[link.driveId];
      if (doc) edges.push({source:decision.node.id, target:'document:' + doc.id, label:'evidence'});
    });
  });

  index.rows.forEach(doc => {
    const source = 'document:' + doc.id;
    doc.pipelineIds.forEach(pipelineId => {
      if (itemById[pipelineId]) edges.push({source, target:itemById[pipelineId].id, label:'document for'});
      else warnings.push('Document ' + doc.id + ' references a missing Pipeline item.');
    });
    const predecessor = knowledgeText(doc.supersedesId, 80);
    if (predecessor && documentById[predecessor])
      edges.push({source, target:'document:' + predecessor, label:'supersedes'});
    else if (predecessor) warnings.push('Document ' + doc.id + ' references a missing or unavailable superseded document.');
    doc.basedOn.forEach(other => {
      if (documentById[other] && other !== doc.id) edges.push({source, target:'document:' + other, label:'based on'});
    });
  });

  Object.keys(itemById).forEach(id => {
    const item = itemById[id];
    item.dependsOn.forEach(other => {
      if (itemById[other]) edges.push({source:item.id, target:itemById[other].id, label:'depends on'});
    });
    const waiting = item.dependsOn.filter(other => !itemById[other] || itemById[other].status !== DEPENDENCY_DONE);
    if (waiting.length) item.waitingOn = waiting;
  });

  knowledgeVersions(nodes, edges);

  const boundedNodes = nodes.slice(0, KNOWLEDGE_LIMITS.nodes);
  const nodeIds = new Set(boundedNodes.map(node => node.id));
  const boundedEdges = edges.filter(edge => nodeIds.has(edge.source) && nodeIds.has(edge.target))
    .slice(0, KNOWLEDGE_LIMITS.edges);
  if (nodes.length > KNOWLEDGE_LIMITS.nodes) warnings.push('Graph limited to ' + KNOWLEDGE_LIMITS.nodes + ' nodes.');
  if (edges.length > KNOWLEDGE_LIMITS.edges) warnings.push('Graph limited to ' + KNOWLEDGE_LIMITS.edges + ' edges.');
  return {nodes:boundedNodes, edges:boundedEdges, warnings:knowledgeUnique(warnings).slice(0, 100)};
}

function knowledgeRegisterIds() {
  const book = openBook(DECISIONS_CONFIG.WEB_PIPELINE_SHEET_ID), tab = book.getSheetByName('Registers');
  if (!tab) throw Error('The Pipeline has no Registers tab.');
  const values = tab.getDataRange().getDisplayValues(), headers = (values[0] || []).map(h => String(h).trim());
  const name = headers.indexOf('Register'), link = headers.indexOf('Location');
  if (name < 0 || link < 0) throw Error('The Registers tab needs Register and Location columns.');
  const documents = values.slice(1).filter(row => /document index/i.test(String(row[name] || '')));
  const documentId = documents.length === 1 ? knowledgeSpreadsheetId(documents[0][link]) : '';
  const agents = values.slice(1).filter(row => /agent register/i.test(String(row[name] || '')));
  const agentsId = agents.length === 1 ? knowledgeSpreadsheetId(agents[0][link]) : '';
  return {PIPELINE_ID:book.getId(), DECISIONS_ID:registerIdFrom(values, /decision register/i), DOCUMENTS_ID:documentId, AGENTS_ID:agentsId};
}

function knowledgeSpreadsheetId(value) {
  const match = String(value || '').match(/https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/i);
  return match ? match[1] : '';
}

function readKnowledgeDocuments(spreadsheetId, warnings) {
  const book = openBook(spreadsheetId), sheet = book.getSheetByName('Document Index');
  if (!sheet) { warnings.push('Document Index is unavailable.'); return {rows:[]}; }
  const values = sheet.getDataRange().getDisplayValues(), headers = (values[0] || []).map(h => String(h).trim());
  const required = ['Document ID', 'Title', 'Drive URL', 'Pipeline ID'];
  const missing = required.filter(header => !headers.includes(header));
  if (missing.length) { warnings.push('Document Index is missing required columns: ' + missing.join(', ') + '.'); return {rows:[]}; }
  const records = values.slice(1).map(cells => Object.fromEntries(headers.map((header, i) =>
    [header, String(cells[i] == null ? '' : cells[i]).trim()]))).filter(row => row['Document ID']);
  const counts = Object.create(null);
  records.forEach(row => { const id = knowledgeText(row['Document ID'], 80); counts[id] = (counts[id] || 0) + 1; });
  const rows = [];
  records.forEach(row => {
    const id = knowledgeText(row['Document ID'], 80);
    if (!/^[A-Za-z0-9._-]{1,80}$/.test(id)) { warnings.push('Skipped document with malformed Document ID.'); return; }
    if (counts[id] !== 1) { warnings.push('Skipped duplicate Document ID ' + id + '.'); return; }
    const url = knowledgeDriveUrl(row['Drive URL']), driveId = knowledgeDriveId(row['Drive URL']);
    if (!url || !driveId) { warnings.push('Skipped document ' + id + ' with an invalid Drive URL.'); return; }
    const pipelineIds = knowledgeUnique(row['Pipeline ID'].split(',').map(value => knowledgeText(value, 80))
      .filter(value => /^\d+$/.test(value)));
    const badIds = row['Pipeline ID'].split(',').map(value => knowledgeText(value, 80)).filter(value => value && !/^\d+$/.test(value));
    if (badIds.length) warnings.push('Document ' + id + ' has malformed Pipeline IDs; those links were skipped.');
    rows.push({id, title:knowledgeText(row.Title, KNOWLEDGE_LIMITS.text), type:knowledgeText(row['Document Type'] || row.Type, 80), status:knowledgeText(row['Document Status'] || row['Graph Sync Status'], 80),
      url, driveId, pipelineIds, supersedesId:knowledgeText(row['Supersedes document ID'], 80),
      basedOn:knowledgeIdList(row['Based on']),
      changeNote:knowledgeText(row['Change note'], 600)});
  });
  return {rows};
}

// Document IDs in a Based on cell ("12, 29" or "D-12; D-29"), each at most once.
function knowledgeIdList(value) {
  return knowledgeUnique(String(value || '').split(/[,;\s]+/).map(part => knowledgeText(part, 80))
    .filter(part => /^[A-Za-z0-9._-]{1,80}$/.test(part)));
}

// Versions and what is built on an older one, from the supersedes, based on and evidence edges.
// A document node gets replacedBy (the newest document that supersedes it, following chains) and
// supersedes; a document or decision built on a replaced document gets olderSources:
// [{source, newer}] node ids, unless it also lists the newest version, is itself replaced, or is a later
// version of that source. Nothing is stored.
function knowledgeVersions(nodes, edges) {
  const byId = Object.create(null), newerOf = Object.create(null);
  nodes.forEach(node => { byId[node.id] = node; });
  edges.filter(edge => edge.label === 'supersedes').forEach(edge => {
    newerOf[edge.target] = edge.source;
    byId[edge.source].supersedes = edge.target;
  });
  const newest = id => { const seen = {}; while (newerOf[id] && !seen[id]) { seen[id] = true; id = newerOf[id]; } return id; };
  Object.keys(newerOf).forEach(id => { byId[id].replacedBy = newest(id); });
  const uses = Object.create(null);
  edges.filter(edge => edge.label === 'based on' || edge.label === 'evidence').forEach(edge => {
    (uses[edge.source] = uses[edge.source] || []).push(edge.target);
  });
  // Later versions of id (id itself included): a version built on an earlier one isn't flagged.
  const inChain = (source, id) => { const seen = {}; while (source && !seen[source]) { if (source === id) return true; seen[source] = true; source = newerOf[source]; } return false; };
  Object.keys(uses).forEach(id => {
    if (byId[id].replacedBy) return;  // a replaced record is history; its newer version is what counts
    const used = uses[id], older = used.filter(source => byId[source].replacedBy &&
      !inChain(source, id) && !used.includes(byId[source].replacedBy));
    if (older.length) byId[id].olderSources = older.map(source => ({source, newer:byId[source].replacedBy}));
  });
}

function knowledgeUniqueRows(rows, field, warnings, label) {
  const counts = Object.create(null);
  rows.forEach(row => { const id = knowledgeText(row.data[field], 80); if (id) counts[id] = (counts[id] || 0) + 1; });
  return rows.filter(row => {
    const id = knowledgeText(row.data[field], 80);
    if (!id || counts[id] !== 1) { warnings.push('Skipped missing or duplicate ' + label + ' ID.'); return false; }
    return true;
  });
}

function knowledgeDriveUrl(value) {
  const url = knowledgeText(value, KNOWLEDGE_LIMITS.url);
  return /^https:\/\/(?:docs|drive)\.google\.com\//i.test(url) && knowledgeDriveId(url) ? url : '';
}

function knowledgeUrl(value) {
  const url = knowledgeText(value, KNOWLEDGE_LIMITS.url);
  return /^https:\/\/[^\s<>"']+$/i.test(url) ? url : '';
}

function knowledgeDriveId(value) {
  const url = knowledgeText(value, KNOWLEDGE_LIMITS.url);
  if (!/^https:\/\/(?:docs|drive)\.google\.com\//i.test(url)) return '';
  const match = url.match(/\/d\/([A-Za-z0-9_-]{10,})|[?&]id=([A-Za-z0-9_-]{10,})/);
  return match ? (match[1] || match[2]) : '';
}

function knowledgeSourceLinks(value) {
  const seen = {}, out = [];
  (String(value || '').match(/https:\/\/[^\s<>"']+/g) || []).forEach(link => {
    const driveId = knowledgeDriveId(link.replace(/[),.;]+$/, ''));
    if (driveId && !seen[driveId]) { seen[driveId] = true; out.push({driveId}); }
  });
  return out;
}

function knowledgeText(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function knowledgeUnique(values) { return values.filter((value, i) => values.indexOf(value) === i); }
