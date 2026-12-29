// A list's filters change only when the user presses Show, and a group can have more than one choice.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {picked, useFilters} from '../src/composables/useFilters.js'

test('choices wait for Show, and closing the pop-up drops them', () => {
  const f = useFilters('All items')
  f.open = true
  f.toggle('Status', 'Inbox'); f.toggle('Status', 'Parked'); f.draft.quick = 'Ready to run'
  assert.equal(f.on, 0)
  assert.equal(f.draftOn, 3)
  f.open = false
  f.open = true
  assert.equal(f.draftOn, 0)
  f.toggle('Status', 'Inbox'); f.toggle('Status', 'Parked')
  f.apply()
  assert.equal(f.open, false)
  assert.equal(f.on, 2)
  f.open = true
  f.toggle('Status', 'Inbox')
  assert.deepEqual(f.applied.picks.Status, ['Inbox', 'Parked'])
  f.clearDraft()
  assert.equal(f.on, 2)
  f.apply()
  assert.equal(f.on, 0)
})

test('a row matches any choice in a group, and every group has to match', () => {
  const f = useFilters('')
  f.set({picks: {Status: ['Inbox', 'Parked'], Domain: ['Product']}})
  const shows = (status, domain) => picked(f.applied, 'Status', [status]) && picked(f.applied, 'Domain', [domain])
  assert.ok(shows('Inbox', 'Product'))
  assert.ok(shows('Parked', 'Product'))
  assert.ok(!shows('Completed', 'Product'))
  assert.ok(!shows('Inbox', 'Editorial'))
  f.set()
  assert.ok(shows('Completed', 'Editorial'))
})
