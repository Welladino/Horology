// The item status shown before a revision is saved has to be the one the script writes.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {itemAfter} from '../src/features/outcomes.js'

test('every outcome matches the script', () => {
  const rules = readFileSync(new URL('../../google_appscript/pipeline-decisions/src/Rules.js', import.meta.url), 'utf8')
  const found = [...rules.matchAll(/"(\w+)\|([^"]+)": \{"transition": "[^"]+", "Status": "([^"]+)"/g)]
  assert.equal(found.length, 12)
  for (const [, action, stage, status] of found) assert.equal(itemAfter(action, stage), status, action + ' at ' + stage)
})
