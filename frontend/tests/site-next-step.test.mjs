// The Next step cell is free text. The layout must find its parts and never lose a line.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sameAsDone, splitNextStep} from '../src/features/nextStep.js'

test('finds the step, what done means, progress and what is open', () => {
  const s = splitNextStep('Agree a cadence.\nDone when:\n1. It is chosen.\n2. The calendar is drafted.\n\n05/12/2026 progress:\n- Capacity measured.\n- Two writers confirmed.\nStill open: confirm the third writer.')
  assert.equal(s.step, 'Agree a cadence.')
  assert.deepEqual(s.done, ['It is chosen.', 'The calendar is drafted.'])
  assert.deepEqual(s.progress, [{date: '05/12/2026', points: ['Capacity measured.', 'Two writers confirmed.']}])
  assert.deepEqual(s.open, ['confirm the third writer.'])
  assert.ok(sameAsDone([{task: 'It is  chosen.'}, {task: 'The calendar is drafted.'}], s.done))
  assert.ok(!sameAsDone([{task: 'Something else'}], s.done))
})
test('text in another shape is left as it was', () => {
  for (const text of ['Review the setup flow.', 'Compare:\n1. Price\n2. Speed\n\nThen choose.', 'Note: progress is slow.', 'See https://example.org: a list', ''])
    assert.deepEqual(splitNextStep(text), {step: text, done: [], progress: [], open: []})
})
test('no line is dropped, whatever the order', () => {
  const text = 'Done when: the list is agreed\nAnd shared.\n\nA later paragraph.\nConstraints:\n- No budget\nProgress:\nFirst call held.\n2026-12-06 update: second call held.\nRemaining:\n- Prices\nBudget:\n- 40 hours\n07/12/2026 progress:'
  const s = splitNextStep(text), all = JSON.stringify(s)
  for (const part of ['the list is agreed', 'And shared.', 'A later paragraph.', 'Constraints:', 'No budget', 'First call held.', '2026-12-06', 'second call held.', 'Prices', 'Budget:', '40 hours', '07/12/2026']) assert.ok(all.includes(part), part)
  assert.equal(s.progress.length, 3)
  assert.deepEqual(s.open, ['Prices'])
})
