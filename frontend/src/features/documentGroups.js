// The Documents page's groups: the Pipeline item each document was written for, newest item first.
import {problem} from './graphSync.js'

export const FIX = 'Needs a fix', DIGESTS = 'Digests', LOOSE = 'Not tied to an item'
const OPEN_ITEMS = 8

const isDigest = row => /\bdigest\b/i.test(row.type) || /\bdigest\b/i.test(row.title)

/* rows: Document Index rows from getGraphSync. nodes: the records from knowledge.js, or none while they load.
 * Returns [{name, rows, open}], where open says whether the group starts open: the ones to fix and the newest items. */
export function documentGroups(rows, nodes = []) {
  const byId = new Map(nodes.map(node => [node.id, node])), fix = [], digests = [], loose = [], items = new Map()
  for (const row of rows) {
    const item = byId.get('document:' + row.id)?.pipelineId
    if (problem(row)) fix.push(row)
    else if (item) items.set(item, [...(items.get(item) || []), row])
    else (isDigest(row) ? digests : loose).push(row)
  }
  const newest = list => [...list].sort((a, b) => b.id.localeCompare(a.id, undefined, {numeric: true}))
  const work = [...items].sort(([a], [b]) => Number(b) - Number(a)).map(([id, list], index) => {
    const title = byId.get('item:' + id)?.label
    return {name: '#' + id + (title ? ' ' + title : ''), rows: newest(list), open: index < OPEN_ITEMS}
  })
  return [{name: FIX, rows: newest(fix), open: true}, ...work, {name: DIGESTS, rows: newest(digests), open: false},
    {name: LOOSE, rows: newest(loose), open: !work.length}].filter(group => group.rows.length)
}

// What to know about a document's versions, for its row.
export function versionNote(row, nodes = []) {
  const node = nodes.find(n => n.id === 'document:' + row.id), short = id => id.replace(/^[^:]+:/, '')
  return node?.replacedBy ? 'Replaced by ' + short(node.replacedBy) : node?.olderSources?.length ? 'Built on an older version of ' + short(node.olderSources[0].source) : ''
}
