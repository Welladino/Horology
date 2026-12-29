// Splits the plain text of a Next step cell into the step itself, what "done" means, dated progress and what is still
// open. The text is written by people and agents, so anything it doesn't recognise stays where it was and nothing is dropped.
const LIST = /^\s*(?:\d{1,3}[.)]|[-*•])\s+/
const DONE = /^(done when|definition of done|acceptance criteria|answered when)\s*:\s*(.*)$/i
const PROGRESS = /^((?:\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})\s*(?:progress|update)?|(?:progress|update)(?:\s*(?:on|,|\()?\s*(?:\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})\)?)?)\s*:\s*(.*)$/i
const OPEN = /^(still open|open questions?|remaining|still to do)\s*:\s*(.*)$/i
const DATE = /\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2}/

export function splitNextStep(text) {
  const out = {step: '', done: [], progress: [], open: []}, step = []
  let into = null, gap = false
  for (const raw of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) { gap = true; if (!into) step.push(''); continue }
    const done = line.match(DONE), progress = !done && line.match(PROGRESS), open = !done && !progress && line.match(OPEN)
    if (done) into = out.done
    else if (open) into = out.open
    else if (progress) { const entry = {date: progress[1].match(DATE)?.[0] || '', points: []}; out.progress.push(entry); into = entry.points }
    // A new paragraph or another heading ends a section. It belongs to the step.
    else if (into && !LIST.test(raw) && (gap || line.endsWith(':'))) { into = null; step.push('') }
    gap = false
    const found = done || progress || open
    if (found) { if (found[2]) into.push(found[2]) }
    else if (!into) step.push(raw)
    else if (LIST.test(raw) || !into.length) into.push(line.replace(LIST, ''))
    else into[into.length - 1] += '\n' + line
  }
  out.step = step.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  out.progress = out.progress.filter(entry => entry.points.length || entry.date)
  return out
}
const plain = value => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()
// Older items have no Steps rows, so their steps are read from the numbered lines of this same text. Those already show here.
export const sameAsDone = (steps, done) => !!steps?.length && steps.every(s => done.some(d => plain(d) === plain(s.task)))
