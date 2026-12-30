import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildLinks} from '../src/features/links.js'
import {DIGESTS_FOLDER, USUAL_FOLDERS, usualFolders} from '../src/features/usualFolders.js'

test('a notebook shows as an artifact of its item, with its type', () => {
  const item = {id: 'item:99', type: 'item', pipelineId: '99', label: 'Simulation'}
  const page = {row: 2, pipelineId: '99', documentId: '120', title: 'Layout', type: 'Notebook', published: '30/12/2026', url: 'https://drive.google.com/file/d/a/view'}
  const lane = buildLinks({nodes: [item], edges: []}, [page]).lanes('item', '99').find(l => l.type === 'page')
  assert.equal(lane.label, 'Artifacts')
  assert.equal(lane.cards[0].sub, 'Notebook · 30/12/2026')
})

test('every new area gets a place for artifacts and their files', () => {
  const outputs = USUAL_FOLDERS.filter(f => f.type === 'Agent output').map(f => f.name)
  assert.ok(outputs.includes('Synthesis') && outputs.includes('Assets'))
  assert.ok(USUAL_FOLDERS.every(f => f.purpose.length <= 200 && f.name.length <= 60))
})

test('Digests is offered only while the workspace has no digests folder', () => {
  assert.ok(usualFolders([]).includes(DIGESTS_FOLDER))
  assert.ok(usualFolders([{name: '01_Digests (Example)', example: true}]).includes(DIGESTS_FOLDER))
  assert.ok(!usualFolders([{name: '03_Digests'}]).includes(DIGESTS_FOLDER))
})
