// Knowledge: how Pipeline items, decisions and documents link, from Sheet rows. Nothing is stored.
import {buildGoals} from './goals.js'
import {dependencyIds, goalKey, loadPage, plainText as text, tableRows, unique, webUrl} from './rows.js'

const LIMITS = {nodes: 500, edges: 1500, text: 240, url: 2000}
const ID = /^[A-Za-z0-9._-]{1,80}$/
const TRACE_LIMIT = 40

export const loadKnowledge = (call, fresh = false) => loadPage(call, {fresh, build: buildKnowledge,
  tables: ['pipeline', 'goals', 'proposals', 'decisions', 'documents'], old: ['getWorkspaceKnowledge', {fresh}]})

// The rows behind the graph. A Document Index or Goals tab that can't be read leaves a warning, not an empty page.
function knowledgeRows(tables) {
  const warnings = [], index = tables.documents
  let documents = [], goals = []
  if (index.problem) warnings.push({'no-register': 'Document Index register entry is missing, ambiguous or has an invalid link.',
    'no-access': 'Document Index is unavailable; Pipeline and decision records are still shown.', 'no-tab': 'Document Index is unavailable.'}[index.problem])
  else {
    const missing = ['Document ID', 'Title', 'Drive URL', 'Pipeline ID'].filter(column => !index.columns.includes(column))
    if (missing.length) warnings.push('Document Index is missing required columns: ' + missing.join(', ') + '.')
    else documents = index.rows.map(row => Object.fromEntries(Object.entries(row).map(([column, value]) => [column, String(value).trim()])))
  }
  // Goal names come from the Goals page, so an item can show its goal and open its trace.
  try { goals = buildGoals(tables).goals } catch { warnings.push('Goals are unavailable; records are shown without them.') }
  return {warnings, documents, goals, items: tableRows(tables, 'pipeline', 'ID', ['Title', 'Status', 'Type', 'Current decision ID']),
    decisions: tableRows(tables, 'decisions', 'Decision ID', ['Pipeline ID', 'Status'])}
}

export function buildKnowledge(tables) {
  const source = knowledgeRows(tables), warnings = source.warnings, nodes = [], edges = []
  const items = new Map(), decisions = new Map(), documents = new Map(), byDrive = new Map(), current = new Map()
  const goals = new Map(source.goals.map(g => [g.key, {id: g.id, name: text(g.name, 200), tool: g.tool}]))

  for (const row of uniqueRows(source.items, 'ID', warnings, 'Pipeline item')) {
    const id = text(row.ID, 80)
    if (!/^\d+$/.test(id)) { warnings.push('Skipped Pipeline item with malformed ID.'); continue }
    const node = {id: 'item:' + id, type: 'item', label: text(row.Title, LIMITS.text) || 'Untitled item', status: text(row.Status, 80),
      workType: text(row.Type, 80) || 'Other', pipelineId: id, url: webUrl(row.URL),
      dependsOn: dependencyIds(row['Depends on']).filter(other => other !== id)}
    const goal = goals.get(goalKey(row['Goal link']))
    if (goal) node.goal = goal
    nodes.push(node); items.set(id, node); current.set(id, text(row['Current decision ID'], 80))
  }

  for (const row of uniqueRows(source.decisions, 'Decision ID', warnings, 'Decision')) {
    const id = text(row['Decision ID'], 80), pipelineId = text(row['Pipeline ID'], 80)
    if (!ID.test(id) || !/^\d+$/.test(pipelineId)) { warnings.push('Skipped decision with malformed ID or Pipeline ID.'); continue }
    const node = {id: 'decision:' + id, type: 'decision', recordId: id,
      label: text(row.Question || row['Pipeline title'] || items.get(pipelineId)?.label, LIMITS.text) || 'Decision ' + id,
      status: text(row.Status, 80), pipelineId}
    nodes.push(node); decisions.set(id, {node, pipelineId, evidence: linkedFiles(row['Research Links'])})
  }

  for (const doc of readDocuments(source.documents, warnings)) {
    const node = {id: 'document:' + doc.id, type: 'document', label: doc.title || 'Untitled document', status: doc.status,
      documentType: doc.type || 'Other', url: doc.url, pipelineId: doc.pipelineIds[0] || ''}
    if (doc.changeNote) node.changeNote = doc.changeNote
    nodes.push(node); documents.set(doc.id, doc)
    if (byDrive.has(doc.driveId)) {
      byDrive.set(doc.driveId, null)
      warnings.push('Multiple Document Index rows refer to the same Drive file; ambiguous evidence links were omitted.')
    } else byDrive.set(doc.driveId, doc)
  }

  for (const [id, {node, pipelineId, evidence}] of inOrder(decisions)) {
    if (items.has(pipelineId)) edges.push({source: 'item:' + pipelineId, target: node.id, label: current.get(pipelineId) === id ? 'current decision' : 'decision for'})
    else warnings.push('Decision ' + id + ' references a missing or ambiguous Pipeline item.')
    for (const file of evidence) if (byDrive.get(file)) edges.push({source: node.id, target: 'document:' + byDrive.get(file).id, label: 'evidence'})
  }
  for (const doc of documents.values()) {
    const from = 'document:' + doc.id
    for (const id of doc.pipelineIds) {
      if (items.has(id)) edges.push({source: from, target: 'item:' + id, label: 'document for'})
      else warnings.push('Document ' + doc.id + ' references a missing Pipeline item.')
    }
    if (documents.has(doc.supersedesId)) edges.push({source: from, target: 'document:' + doc.supersedesId, label: 'supersedes'})
    else if (doc.supersedesId) warnings.push('Document ' + doc.id + ' references a missing or unavailable superseded document.')
    for (const other of doc.basedOn) if (documents.has(other) && other !== doc.id) edges.push({source: from, target: 'document:' + other, label: 'based on'})
  }
  for (const [, item] of inOrder(items)) {
    for (const other of item.dependsOn) if (items.has(other)) edges.push({source: item.id, target: 'item:' + other, label: 'depends on'})
    const waiting = item.dependsOn.filter(other => items.get(other)?.status !== 'Completed')
    if (waiting.length) item.waitingOn = waiting
  }
  markVersions(nodes, edges)

  const shown = nodes.slice(0, LIMITS.nodes), ids = new Set(shown.map(node => node.id))
  if (nodes.length > LIMITS.nodes) warnings.push('Graph limited to ' + LIMITS.nodes + ' nodes.')
  if (edges.length > LIMITS.edges) warnings.push('Graph limited to ' + LIMITS.edges + ' edges.')
  return {nodes: shown, edges: edges.filter(e => ids.has(e.source) && ids.has(e.target)).slice(0, LIMITS.edges), warnings: unique(warnings).slice(0, 100)}
}

function readDocuments(rows, warnings) {
  const listed = rows.filter(row => row['Document ID']), counts = countBy(listed, 'Document ID'), documents = []
  for (const row of listed) {
    const id = text(row['Document ID'], 80)
    if (!ID.test(id)) { warnings.push('Skipped document with malformed Document ID.'); continue }
    if (counts.get(id) !== 1) { warnings.push('Skipped duplicate Document ID ' + id + '.'); continue }
    const driveId = driveFileId(row['Drive URL'])
    if (!driveId) { warnings.push('Skipped document ' + id + ' with an invalid Drive URL.'); continue }
    const listedIds = String(row['Pipeline ID'] || '').split(',').map(value => text(value, 80)).filter(Boolean)
    const pipelineIds = unique(listedIds.filter(value => /^\d+$/.test(value)))
    if (listedIds.some(value => !/^\d+$/.test(value))) warnings.push('Document ' + id + ' has malformed Pipeline IDs; those links were skipped.')
    documents.push({id, driveId, pipelineIds, title: text(row.Title, LIMITS.text), type: text(row['Document Type'] || row.Type, 80),
      status: text(row['Document Status'] || row['Graph Sync Status'], 80), url: text(row['Drive URL'], LIMITS.url),
      supersedesId: text(row['Supersedes document ID'], 80), changeNote: text(row['Change note'], 600),
      basedOn: unique(String(row['Based on'] || '').split(/[,;\s]+/).filter(part => ID.test(part)))})
  }
  return documents
}

// Versions and what is built on an older one, from the supersedes, based on and evidence edges.
// A document gets replacedBy (the newest document that supersedes it, following chains) and supersedes. A document
// or decision built on a replaced document gets olderSources: [{source, newer}] node ids, unless it also lists the
// newest version, is itself replaced, or is a later version of that source.
function markVersions(nodes, edges) {
  const byId = new Map(nodes.map(node => [node.id, node])), newerOf = new Map(), uses = new Map()
  for (const {source, target, label} of edges) {
    if (label === 'supersedes') { newerOf.set(target, source); byId.get(source).supersedes = target }
    if (label === 'based on' || label === 'evidence') uses.set(source, [...(uses.get(source) || []), target])
  }
  // Every later version of id, oldest first; stops when versions go round in a circle.
  const later = id => { const chain = []; let next = newerOf.get(id); while (next && !chain.includes(next)) { chain.push(next); if (next === id) break; next = newerOf.get(next) } return chain }
  for (const id of newerOf.keys()) byId.get(id).replacedBy = later(id).at(-1)
  for (const [id, used] of uses) {
    if (byId.get(id).replacedBy) continue // a replaced record is history; its newer version is what counts
    const older = used.filter(source => { const newer = byId.get(source).replacedBy; return newer && !later(source).includes(id) && !used.includes(newer) })
    if (older.length) byId.get(id).olderSources = older.map(source => ({source, newer: byId.get(source).replacedBy}))
  }
}

/* One goal traced through its work, for the trace page's five lanes: the goal, its proposals, the Pipeline items
 * linked to it (or made from its proposals), their decisions, and their documents. */
export function goalTrace(overview, knowledge, goalId, pages = []) {
  const goal = overview.goals.find(g => g.id === goalId)
  if (!goal) throw Error('That goal is no longer linked from any Pipeline item. Refresh the Goals page.')
  const byId = new Map(knowledge.nodes.map(node => [node.id, node])), edges = [], from = 'goal:' + goal.id
  const add = (source, target, kind, label) => edges.push({source, target, kind, label})
  const itemIds = new Set(goal.items.map(item => 'item:' + item.id))
  for (const id of itemIds) add(from, id, 'goal', 'serves this goal')
  const proposals = overview.proposals.filter(p => p.goalLink && goalKey(p.goalLink) === goal.key).slice(0, TRACE_LIMIT).map(p => {
    const id = 'proposal:' + p.id, item = 'item:' + p.pipelineId
    add(from, id, 'goal', 'proposed for this goal')
    if (p.pipelineId && byId.has(item)) { itemIds.add(item); add(id, item, 'proposal', p.kind === 'Missing link' ? 'linked this item' : 'became this item') }
    return {id, type: 'proposal', recordId: p.id, label: p.title, status: p.status, kind: p.kind, pipelineId: p.pipelineId}
  })
  const items = [...itemIds].map(id => byId.get(id)).filter(Boolean).slice(0, TRACE_LIMIT), decisions = [], documents = new Map()
  for (const e of knowledge.edges) {
    if (!e.label.includes('decision') || !itemIds.has(e.source) || !byId.has(e.target) || decisions.length >= TRACE_LIMIT) continue
    decisions.push(byId.get(e.target)); add(e.source, e.target, 'item', e.label)
  }
  const decisionIds = new Set(decisions.map(d => d.id))
  for (const e of knowledge.edges) {
    const forItem = e.label === 'document for' && itemIds.has(e.target)
    if (!forItem && !(e.label === 'evidence' && decisionIds.has(e.source))) continue
    const [record, doc] = forItem ? [e.target, e.source] : [e.source, e.target]
    if (byId.has(doc) && documents.size < TRACE_LIMIT) documents.set(doc, byId.get(doc))
    if (documents.has(doc)) add(record, doc, 'doc', e.label)
  }
  // Artifacts made for these items or their documents. The lane is there only when the caller sends pages.
  const published = pages.map(p => ({page: p, record: itemIds.has('item:' + p.pipelineId) ? 'item:' + p.pipelineId : 'document:' + p.documentId}))
    .filter(({record}) => itemIds.has(record) || documents.has(record)).slice(0, TRACE_LIMIT)
  for (const {page, record} of published) add(documents.has('document:' + page.documentId) ? 'document:' + page.documentId : record, 'page:' + page.row, 'page', 'artifact')
  const card = n => ({id: n.id, type: n.type, recordId: n.recordId || n.pipelineId || '', label: n.label, status: n.status || '',
    documentType: n.documentType || '', url: n.url || '', pipelineId: n.pipelineId || ''})
  const summary = {id: goal.id, name: goal.name, tool: goal.tool, link: goal.link, due: goal.due, state: goal.state, done: goal.counts.done, total: goal.items.length}
  const nodes = [{id: from, type: 'goal', label: goal.name, status: goal.state, tool: goal.tool, link: goal.link, due: goal.due, done: summary.done, total: summary.total},
    ...proposals, ...[...items, ...decisions, ...documents.values()].map(card),
    ...published.map(({page}) => ({id: 'page:' + page.row, type: 'page', label: page.title || page.url, status: '', url: page.url, published: page.published, artifactType: page.type}))]
  const present = new Set(nodes.map(node => node.id))
  return {goal: summary, nodes, edges: edges.filter(e => present.has(e.source) && present.has(e.target))}
}

// Names the evidence links that are Document Index documents. A link it can't match keeps just its URL.
export function nameEvidence(links, knowledge) {
  const byDrive = new Map(knowledge.nodes.filter(node => node.type === 'document').map(node => [driveFileId(node.url), node]))
  return (links || []).map(url => {
    const node = driveFileId(url) && byDrive.get(driveFileId(url))
    return node ? {url, title: node.label, type: node.documentType || '', recordId: node.id} : {url}
  })
}

function driveFileId(value) {
  const url = text(value, LIMITS.url)
  if (!/^https:\/\/(?:docs|drive)\.google\.com\//i.test(url)) return ''
  const match = url.match(/\/d\/([A-Za-z0-9_-]{10,})|[?&]id=([A-Za-z0-9_-]{10,})/)
  return match ? match[1] || match[2] : ''
}
function linkedFiles(value) {
  return unique((String(value || '').match(/https:\/\/[^\s<>"']+/g) || []).map(link => driveFileId(link.replace(/[),.;]+$/, ''))).filter(Boolean))
}
// By number, then the rest as listed, so links keep the order of the IDs whatever the sheet's order.
function inOrder(map) { return Object.entries(Object.fromEntries(map)) }
function countBy(rows, field) {
  const counts = new Map()
  for (const row of rows) { const id = text(row[field], 80); if (id) counts.set(id, (counts.get(id) || 0) + 1) }
  return counts
}
function uniqueRows(rows, field, warnings, label) {
  const counts = countBy(rows, field)
  return rows.filter(row => {
    if (counts.get(text(row[field], 80)) === 1) return true
    warnings.push('Skipped missing or duplicate ' + label + ' ID.')
    return false
  })
}
