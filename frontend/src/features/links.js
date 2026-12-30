// What each Pipeline item is connected to: its goal, decisions, documents and artifacts. Worked out from the
// rows Knowledge and Artifacts already load, so nothing new is read or stored.
const none = () => ({goal: null, decisions: [], documents: [], pages: []})

export function buildLinks(knowledge, pages = []) {
  const nodes = new Map(knowledge.nodes.map(node => [node.id, node])), items = new Map(), byDocument = new Map(), byDecision = new Map()
  const of = id => { if (!items.has(id)) items.set(id, none()); return items.get(id) }
  const add = (list, node) => { if (node && !list.includes(node)) list.push(node) }
  for (const node of nodes.values()) if (node.type === 'item') of(node.pipelineId).goal = node.goal || null
  for (const node of nodes.values()) if (node.type === 'decision') { byDecision.set(node.id, node.pipelineId); add(of(node.pipelineId).decisions, node) }
  for (const {source, target, label} of knowledge.edges) {
    const [item, document] = label === 'document for' ? [nodes.get(target)?.pipelineId, source] : label === 'evidence' ? [byDecision.get(source), target] : []
    if (!item || !nodes.has(document)) continue
    add(of(item).documents, nodes.get(document))
    byDocument.set(document, [...new Set([...(byDocument.get(document) || []), item])])
  }
  for (const page of pages) {
    const ids = page.pipelineId ? [page.pipelineId] : byDocument.get('document:' + page.documentId) || []
    ids.forEach(id => add(of(id).pages, page))
  }
  const item = id => items.get(String(id)) || none()
  return {
    item,
    node: id => nodes.get(id),
    // The items a document belongs to, first the ones it was written for.
    itemsOf: documentId => (byDocument.get(documentId) || []).map(id => nodes.get('item:' + id)).filter(Boolean),
    // The five lanes shown on an item or a decision. The record you are on is marked `here`.
    lanes(kind, id) {
      const pipelineId = kind === 'item' ? String(id) : byDecision.get('decision:' + id) || '', linked = item(pipelineId), here = kind + ':' + id
      const card = (type, node, sub, extra) => ({type, id: node.id, title: node.label, sub, status: node.status || '', here: node.id === here, ...extra})
      const own = nodes.get('item:' + pipelineId)
      return [
        {type: 'goal', label: 'Goal', cards: linked.goal ? [{type: 'goal', id: linked.goal.id, title: linked.goal.name, sub: linked.goal.tool, status: ''}] : []},
        {type: 'item', label: 'Pipeline', cards: own ? [card('item', own, '#' + own.pipelineId, {recordId: own.pipelineId})] : []},
        {type: 'decision', label: 'Decisions', cards: linked.decisions.map(d => card('decision', d, 'Decision ' + d.recordId, {recordId: d.recordId}))},
        {type: 'document', label: 'Documents', cards: linked.documents.map(d => card('document', d, [d.id.replace(/^document:/, ''), d.documentType].filter(Boolean).join(' · '), {url: d.url, status: ''}))},
        {type: 'page', label: 'Artifacts', cards: linked.pages.map(p => ({type: 'page', id: 'page:' + p.row, title: p.title || p.url, sub: [p.type, p.published].filter(Boolean).join(' · '), status: '', url: p.url}))}]
    }
  }
}
