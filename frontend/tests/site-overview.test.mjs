import test from 'node:test'
import assert from 'node:assert/strict'
import {buildOverview, runsToCheck, RUN_CHECKS} from '../src/features/overview.js'

const now = new Date(2026, 11, 30, 15)
const item = (ID, Status, more = {}) => ({ID, Title: 'Item ' + ID, Status, 'Agent type': 'Codex', 'Run location': 'Local', waitingOn: [], Updated: '29/12/2026', ...more})
const goal = more => ({key: 'k', id: 'g1', name: 'Launch', state: 'open', due: '', attention: '', items: [1, 2], counts: {done: 1}, ...more})
const rows = (result, name) => (result.groups.find(([n]) => n === name) || [, []])[1]

test('a decision shows the open work it holds up', () => {
  const parts = {items: [item('42', 'Awaiting decision'), item('43', 'Researching', {waitingOn: ['42']}), item('44', 'Completed', {waitingOn: ['42']})],
    decisions: [{id: '7', pipelineId: '42', title: 'Calendar', question: 'Which cadence?'}]}
  const [row] = rows(buildOverview(parts, now), 'Decide')
  assert.deepEqual([row.title, row.detail, row.to], ['Which cadence?', '#43 waits on it', ['Decisions', '7']])
  assert.equal(rows(buildOverview(parts, now), 'Fix').length, 0)
})

test('an item waiting for a decision that does not exist is something to fix, once decisions have loaded', () => {
  const items = [item('42', 'Awaiting decision')]
  assert.equal(rows(buildOverview({items, decisions: []}, now), 'Fix')[0].title, 'No decision to review')
  assert.equal(buildOverview({items}, now).needs, 0)
})

test('only proposals still waiting are shown', () => {
  const proposal = (id, status) => ({id, label: 'P-' + id, title: 'T' + id, status, source: 'strategist', goalName: '', kind: 'Gap'})
  assert.deepEqual(rows(buildOverview({goals: {goals: [], proposals: [proposal('1', 'Proposed'), proposal('2', 'Approved')]}}, now), 'Approve').map(r => r.to), [['Goals', 'proposals', '1']])
})

test('goals are watched when due soon, late or stalled, and not when done', () => {
  const details = goals => rows(buildOverview({goals: {goals, proposals: []}}, now), 'Goals to watch').map(r => r.detail)
  assert.deepEqual(details([goal({due: '10/01/2027'}), goal({due: '29/12/2026'}), goal({due: '30/12/2026'}), goal({attention: 'Nothing in progress'}),
    goal({due: '01/03/2027'}), goal({state: 'done', due: '29/12/2026'})]), ['Due in 11 days', 'Past its due date', 'Due today', 'Nothing in progress'])
})

test('an offline computer matters only while local runs are on, and a missing agent never does', () => {
  const device = {id: 'd', name: 'Mac', online: false, graph: {connected: true}, checks: {Codex: {found: false}}}
  const checks = {d: {Codex: {lines: [{level: 'bad', label: 'Signed in', message: ''}]}, Hermes: {lines: [{level: 'warn', label: 'Graph', message: 'Needs you to sign in again.'}]}, 'Claude Code': null}}
  const titles = enabled => rows(buildOverview({local: {enabled, devices: [device]}, checks}, now), 'Fix').map(r => r.title)
  assert.deepEqual(titles(false), ['Hermes needs you to sign in again'])
  assert.deepEqual(titles(true), ['Mac is offline', 'Hermes needs you to sign in again'])
})

test('failed and stopped runs show, and closed or healthy ones do not', () => {
  const run = (state, more = {}, online = true) => ({online, request: {state, updated: Date.now(), ...more}})
  const items = ['1', '2', '3', '4', '5'].map(id => item(id, 'In progress'))
  const runs = {1: run('failed', {message: 'Timed out'}), 2: run('claimed', {}, false), 3: run('claimed'), 4: run('review', {closed: true}), 5: run('review')}
  assert.deepEqual(rows(buildOverview({items, runs}, now), 'Fix').map(r => r.title + ' ' + r.to[1]),
    ['A run failed 1', 'A run has stopped responding 2', 'A run ended without a clear result 5'])
})

test('runs are asked about only for local items that could have one, newest first', () => {
  const items = [item('1', 'Researching', {Updated: '01/12/2026'}), item('2', 'Approved', {'Agent status': 'Ready'}), item('3', 'Researching', {'Run location': 'Cloud'}),
    item('4', 'Researching', {'Agent type': 'Manual'}), item('5', 'Completed'), item('6', 'Awaiting decision', {'Agent status': 'Ready'})]
  assert.deepEqual(runsToCheck(items).map(r => r.ID), ['2', '1'])
  assert.equal(runsToCheck(Array.from({length: 40}, (_, i) => item(String(i), 'In progress'))).length, RUN_CHECKS)
})

test('finished work is this week only and does not count as needing the user', () => {
  const result = buildOverview({items: [item('1', 'Completed'), item('2', 'Completed', {Updated: '20/12/2026'}), item('3', 'In progress')]}, now)
  assert.deepEqual([result.needs, rows(result, 'Finished this week').map(r => r.key), rows(result, 'In progress').length], [0, ['item1'], 1])
})

test('work built on an older document is something to fix, unless its item is finished', () => {
  const olderSources = [{source: 'document:32', newer: 'document:36'}]
  const knowledge = {nodes: [{id: 'document:36', type: 'document', label: 'Payments, 2026 rates'},
    {id: 'document:33', type: 'document', label: 'Plan', pipelineId: '43', olderSources},
    {id: 'decision:7', type: 'decision', label: 'Which provider?', pipelineId: '43', olderSources},
    {id: 'document:34', type: 'document', label: 'Old plan', pipelineId: '44', olderSources},
    {id: 'document:35', type: 'document', label: 'Loose note', pipelineId: '', olderSources}]}
  const fixes = rows(buildOverview({items: [item('43', 'Researching'), item('44', 'Completed')], knowledge}, now), 'Fix')
  assert.deepEqual(fixes.map(r => [r.title, r.detail, r.to]), [
    ['Document 33 uses an older version', 'Now replaced by Payments, 2026 rates', ['Knowledge', 'documents', 'document:33']],
    ['Decision 7 uses an older version', 'Now replaced by Payments, 2026 rates', ['Decisions', '7']],
    ['Document 35 uses an older version', 'Now replaced by Payments, 2026 rates', ['Knowledge', 'documents', 'document:35']]])
})
