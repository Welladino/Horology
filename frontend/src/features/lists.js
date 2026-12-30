// The Pipeline list, the folder tree and the Artifacts list, from Sheet rows.
import {dependencyIds, loadPage, snippet, str, tableRows} from './rows.js'

const LIST_FIELDS = ['ID', 'Title', 'Domain', 'Entity', 'Type', 'Status', 'Stage', 'Review stage', 'Agent status', 'Agent type',
  'Run location', 'Current decision ID', 'Updated', 'Created']
const TEXT_FIELDS = ['Summary / Why', 'Next step / Research question', 'Revisit trigger']

export const loadPipeline = (call, fresh) =>
  loadPage(call, {tables: ['pipeline'], fresh, build: buildPipeline, old: ['getPipelineOverview', {fresh}]})
export const loadFolders = (call, fresh) => loadPage(call, {tables: ['locations'], fresh, old: ['getFolderOverview', {fresh}],
  build: tables => { const rows = locationRows(tables); return {count: rows.length, tree: folderTree(rows)} }})
export const loadPages = (call, fresh) =>
  loadPage(call, {tables: ['pages'], fresh, build: buildPages, old: ['getPublishedPages', {fresh}]})

/* Every Pipeline row with the fields the list shows, a one-line summary, the open items it waits on, and searchText:
 * everything search looks in, long text included. An ID on more than one row is reported, not fixed. */
export function buildPipeline(tables) {
  const items = tableRows(tables, 'pipeline', 'ID', ['Title', 'Domain', 'Entity', 'Type', 'Status', 'Stage', 'Agent status',
    'Agent type', 'Run location', ...TEXT_FIELDS])
  const id = item => str(item.ID).trim(), status = new Map(items.map(item => [id(item), str(item.Status)])), count = new Map()
  items.forEach(item => count.set(id(item), (count.get(id(item)) || 0) + 1))
  // Rows that share an ID share what they wait on.
  const waiting = new Map()
  for (const item of items) for (const other of dependencyIds(item['Depends on']))
    if (other !== id(item) && status.get(other) !== 'Completed') waiting.set(id(item), [...(waiting.get(id(item)) || []), other])
  const rows = items.map(item => ({...Object.fromEntries(LIST_FIELDS.map(field => [field, str(item[field])])),
    waitingOn: waiting.get(id(item)) || [], summary: snippet(item['Summary / Why'] || item['Next step / Research question'], 180),
    searchText: [...LIST_FIELDS, ...TEXT_FIELDS].map(field => str(item[field])).join('\n').toLowerCase()}))
  return {rows, duplicateIds: [...count.keys()].filter(key => count.get(key) > 1)}
}

// Whether every word of the query is somewhere in the row.
export function matchesSearch(row, query) {
  return query.toLowerCase().split(/\s+/).filter(Boolean).every(word => row.searchText.includes(word))
}

function locationRows(tables) {
  return tableRows(tables, 'locations', 'Domain', ['Entity', 'Kind', 'Parent', 'Name', 'Type', 'Location', 'Purpose'])
}

/* Nest the Locations rows: one node per Root folder, children in sheet order. A row's parent is the row with the
 * same Domain whose Name matches its Parent, in the same Entity, except an Entity folder, whose parent is the Root
 * folder. Rows whose parent can't be found go to `unplaced`, so nothing is hidden. */
export function folderTree(rows) {
  const clean = value => str(value).trim(), key = (...parts) => parts.map(clean).join('|')
  const nodes = rows.map(r => ({domain: clean(r.Domain), entity: clean(r.Entity), kind: clean(r.Kind), name: clean(r.Name),
    type: clean(r.Type), purpose: clean(r.Purpose), url: clean(r.Location), children: []}))
  const byKey = new Map(rows.map((r, i) => [key(r.Domain, r.Entity, r.Name), nodes[i]])), roots = [], unplaced = []
  rows.forEach((r, i) => {
    if (nodes[i].kind === 'Root folder') { roots.push(nodes[i]); return }
    const parent = clean(r.Parent) && byKey.get(key(r.Domain, nodes[i].kind === 'Entity folder' ? '' : r.Entity, r.Parent))
    if (parent && parent !== nodes[i]) parent.children.push(nodes[i]); else unplaced.push(nodes[i])
  })
  return {roots, unplaced}
}

// Artifacts: what agents made for the user to open, such as a page, notebook or Sheet. They are rows on the Document
// Index's Pages tab, which keeps its first name so older scripts and workspaces still read it. Its Type column came
// later, so a row without one is worked out from its link.
export function artifactType(type, url) {
  if (type) return type
  if (/^https:\/\/docs\.google\.com\/spreadsheets\//i.test(url)) return 'Sheet'
  if (/^https:\/\/docs\.google\.com\/presentation\//i.test(url)) return 'Slides'
  return /^https:\/\/(drive|docs)\.google\.com\//i.test(url) ? 'File' : 'Page'
}
export function buildPages({pages: table}) {
  if (table.problem === 'no-tab') return {pages: [], warnings: ['The Document Index has no Pages tab yet. Check your Sheets on the Set up page adds it.']}
  if (table.problem === 'no-register') return {pages: [], warnings: ['No Document Index row on the Registers tab.']}
  if (table.problem) throw Error('The Document Index could not be opened.')
  const missing = ['Title', 'URL'].filter(column => !table.columns.includes(column))
  if (missing.length) return {pages: [], warnings: ['The Pages tab is missing ' + missing.join(' and ') + '.']}
  const pages = table.rows.map((row, i) => {
    const cell = column => str(row[column]).trim(), url = cell('URL')
    // Only https links are shown as links; anything else is listed without one.
    return {listed: !!(cell('Title') || url), row: i + 2, pipelineId: cell('Pipeline ID'), documentId: cell('Document ID'), title: cell('Title'), type: artifactType(cell('Type'), url),
      description: cell('Description'), url: /^https:\/\/[^\s]+$/i.test(url) ? url : '', published: cell('Published'), runId: cell('Run ID')}
  }).filter(page => page.listed).map(({listed, ...page}) => page)
  return {pages, warnings: []}
}
