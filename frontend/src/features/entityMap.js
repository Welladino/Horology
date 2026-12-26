/* The entity map, from the Document Index's tabs: Entities and Entity types (written by the sync) and the two map
 * tabs (written when a computer loads relationships). Only entities on a link or among the most mentioned are kept.
 * Each carries the domains of the documents naming it, and the types come in the Entity types tab's order. */
import {loadPage, plainText, tableRows, webUrl} from './rows.js'

export async function loadEntityMap(call) {
  // Always read fresh: these tabs change when the sync or a computer finishes, not when this page writes.
  const [map, task] = await Promise.all([loadPage(call, {fresh: true, build: buildEntityMap, old: ['getEntityMap'],
    tables: ['documents', 'entities', 'entityTypes', 'entityLinks', 'entitySources']}), call('getGraphTask')])
  return {...map, task}
}

const entityId = value => { const id = Number(value); return Number.isInteger(id) && id > 0 ? id : null }
const cell = (value, max = 200) => plainText(value, max)

export function buildEntityMap(tables) {
  if (tables.documents.problem) tableRows(tables, 'documents', 'Title') // stops with why it can't be read
  const byUrl = new Map(), byTitle = new Map(), nodes = {}, links = []
  for (const row of tables.documents.rows) {
    const domain = cell(row.Domain, 80), url = webUrl(row['Drive URL']), title = cell(row.Title, 300)
    if (domain && url) byUrl.set(url, domain)
    if (domain && title) byTitle.set(title, domain)
  }
  const node = (id, name, bucket) => nodes[id] ||= {id, name: name || 'Entity ' + id, bucket: bucket || 'other', documents: 0, domains: [], sources: []}
  for (const r of tables.entityLinks.rows) {
    const from = entityId(r['From ID']), to = entityId(r['To ID'])
    if (!from || !to || from === to) continue
    node(from, cell(r.From), cell(r['From bucket'], 60))
    node(to, cell(r.To), cell(r['To bucket'], 60))
    links.push({source: from, target: to, relation: cell(r.Relation, 80), passages: Number(r.Passages) || 0})
  }
  const entities = tables.entities.rows.filter(r => entityId(r['Entity ID']) && !/merged|rejected/i.test(r.Status || ''))
    .sort((a, b) => (Number(b.Documents) || 0) - (Number(a.Documents) || 0))
  entities.forEach((r, i) => {
    const id = entityId(r['Entity ID'])
    if (!nodes[id] && i >= 150) return
    const entry = node(id)
    Object.assign(entry, {name: cell(r.Name) || entry.name, bucket: cell(r.Bucket, 60) || entry.bucket,
      documents: Number(r.Documents) || 0, aliases: cell(r.Aliases, 300)})
  })
  for (const r of tables.entitySources.rows) {
    const entry = nodes[entityId(r['Entity ID'])]
    if (!entry) continue
    const title = cell(r.Document, 300), url = webUrl(r['Drive URL']), domain = byUrl.get(url) || byTitle.get(title)
    if (domain && !entry.domains.includes(domain)) entry.domains.push(domain)
    if (entry.sources.length < 5) entry.sources.push({title, type: cell(r['Document type'], 80), url})
  }
  const types = {entity: [], relation: []}
  for (const r of tables.entityTypes.rows) {
    const list = types[String(r.Kind || '').trim().toLowerCase()], name = cell(r.Name, 60)
    if (name && list && !list.includes(name)) list.push(name)
  }
  return {nodes: Object.values(nodes), links, total: entities.length, hasLinks: !tables.entityLinks.problem, types}
}
