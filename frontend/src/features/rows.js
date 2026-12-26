// Rows from the Sheets. The script sends the cells of the tabs a page needs (getRows in Rows.js) and the page is
// worked out here, in the browser. No imports in these files except each other, so Node can test them.

const NAMES = {pipeline: "The Pipeline's Master tab", goals: "The Pipeline's Goals tab", proposals: "The Pipeline's Proposals tab",
  locations: "The Pipeline's Locations tab", decisions: "The Decision Register's Master tab", documents: 'The Document Index',
  pages: "The Document Index's Pages tab", watchers: "The Agent Register's Watchers tab"}
const PROBLEMS = {'no-register': ' has no link on the Registers tab.', 'no-access': ' could not be opened.', 'no-tab': ' is missing.'}

// Scripts that don't know getRows. Each still works its pages out itself, so its own function is called instead.
const olderScripts = new WeakSet()

/* A page's data: build(tables) from the rows, or the whole answer from an older script.
 * old: [function name, ...arguments] on scripts from before getRows. */
export async function loadPage(call, {tables, fresh = false, build, old}) {
  if (!olderScripts.has(call)) {
    let answer
    try { answer = await call('getRows', {tables, fresh}) }
    catch (error) {
      if (error?.code !== 'unknown-function') throw error
      olderScripts.add(call)
    }
    if (answer) return build(answer.tables)
  }
  return call(...old)
}

/* The rows of one table that have a value in key. Stops when the tab can't be read or lacks a needed column.
 * optional: a workbook without the tab gives no rows. */
export function tableRows(tables, name, key, needed = [], {optional = false} = {}) {
  const table = tables[name]
  if (table.problem === 'no-tab' && optional) return []
  if (table.problem) throw Error(NAMES[name] + PROBLEMS[table.problem])
  const missing = [key, ...needed].filter(column => !table.columns.includes(column))
  if (missing.length) throw Error(NAMES[name] + ' has no ' + missing.join(', ') + ' column.')
  return table.rows.filter(row => String(row[key] ?? '').trim())
}

export const str = value => String(value || '')
export function plainText(value, max) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}
export function webUrl(value) { const url = plainText(value, 2000); return /^https:\/\/[^\s<>"']+$/i.test(url) ? url : '' }
export function unique(values) { return [...new Set(values)] }

// One line of text for a list row: whitespace collapsed and cut at a word near max characters.
export function snippet(value, max) {
  const line = str(value).replace(/\s+/g, ' ').trim()
  if (line.length <= max) return line
  const cut = line.slice(0, max), space = cut.lastIndexOf(' ')
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–—-]+$/, '') + '…'
}

// Depends on: Pipeline IDs that must be Completed before an item runs (workflow.yaml dependencies).
export function dependencyIds(value) {
  return unique(str(value).split(/[,;\s]+/).map(part => part.replace(/^#/, '')).filter(part => /^\d+$/.test(part)))
}

// One key per goal: the link without its fragment, query or trailing slash, so small copy differences of the
// same task group together. The script's goalKey (Goals.js) follows the same rule.
export function goalKey(link) { return str(link).trim().replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase() }
