import test from 'node:test'
import assert from 'node:assert/strict'
import {documentGroups, versionNote} from '../src/features/documentGroups.js'

const row = (id, more = {}) => ({id, title: 'Doc ' + id, type: 'Research', included: true, status: 'synced', ...more})
const doc = (id, pipelineId = '', more = {}) => ({id: 'document:' + id, type: 'document', pipelineId, ...more})
const nodes = [{id: 'item:9', label: 'Nine'}, {id: 'item:85', label: 'Market test'}, doc('1', '9'), doc('2', '85'), doc('10', '85'), doc('3', '99')]

test('documents are grouped by their item, newest item and newest document first', () => {
  const groups = documentGroups([row('1'), row('2'), row('10'), row('3')], nodes)
  assert.deepEqual(groups.map(g => [g.name, g.rows.map(r => r.id)]), [['#99', ['3']], ['#85 Market test', ['10', '2']], ['#9 Nine', ['1']]])
})

test('digests fold into one closed group, and documents without an item come last', () => {
  const groups = documentGroups([row('20', {title: 'Horology digest, 29 Dec'}), row('21', {type: 'Digest'}), row('22'), row('2')], nodes)
  assert.deepEqual(groups.map(g => [g.name, g.rows.length, g.open]), [['#85 Market test', 1, true], ['Digests', 2, false], ['Not tied to an item', 1, false]])
})

test('a document the sync could not read is listed first, once', () => {
  const groups = documentGroups([row('2', {status: 'error'}), row('10')], nodes)
  assert.deepEqual(groups.map(g => [g.name, g.rows.map(r => r.id)]), [['Needs a fix', ['2']], ['#85 Market test', ['10']]])
})

test('only the newest items start open, and nothing is hidden when no item is known', () => {
  const many = Array.from({length: 10}, (_, i) => i + 1)
  const groups = documentGroups(many.map(n => row(String(n))), many.map(n => doc(String(n), String(n))))
  assert.deepEqual(groups.map(g => g.open), [true, true, true, true, true, true, true, true, false, false])
  assert.deepEqual(documentGroups([row('1')]).map(g => [g.name, g.open]), [['Not tied to an item', true]])
})

test('a row says when it was replaced or is built on an older version', () => {
  const versions = [doc('32', '', {replacedBy: 'document:36'}), doc('33', '', {olderSources: [{source: 'document:32', newer: 'document:36'}]}), doc('36')]
  assert.deepEqual(['32', '33', '36'].map(id => versionNote(row(id), versions)), ['Replaced by 36', 'Built on an older version of 32', ''])
})
