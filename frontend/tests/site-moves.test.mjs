// The Status, Agent and Agent status choices on the Pipeline list are the ones the script accepts.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import vm from 'node:vm'
import {agentChoices, agentFields, agentMoves, locationsOf, statusMoves} from '../src/features/moves.js'

const src = new URL('../../google_appscript/pipeline-decisions/src/', import.meta.url)
const ctx = vm.createContext({})
vm.runInContext(readdirSync(src).filter(n => n.endsWith('.js')).sort().map(n => readFileSync(new URL(n, src), 'utf8')).join('\n'), ctx)
const STATUSES = ['Inbox', 'Parked', 'Researching', 'In progress', 'Awaiting decision', 'Approved', 'Rework', 'Completed', 'Rejected']
const STAGES = ['Stage 0', 'Stage 1', 'Stage 2', 'Stage 3', 'Stage 4']

test('every Status choice is one the script saves, and none is missing', () => {
  for (const Status of STATUSES) for (const Stage of STAGES) {
    const {moves, why} = statusMoves({Status, Stage})
    assert.deepEqual(moves.map(m => m.to).sort(), STATUSES.filter(to => to !== Status && !ctx.statusMoveError(Status, Stage, to)).sort(), Status + ' ' + Stage)
    if (!moves.length) assert.ok(why)
  }
})
test('Ready and Plan are offered only where the script lets an item run', () => {
  for (const Type of ['Research', 'Fix']) for (const Status of STATUSES) {
    const {moves, why} = agentMoves({Status, Type, Stage: 'Stage 1'})
    assert.equal(moves.some(m => m.to === 'Ready'), ctx.readyStatuses(Type).includes(Status), Type + ' ' + Status)
    if (!moves.length) assert.ok(why)
  }
  assert.deepEqual(agentMoves({Status: 'Inbox', Stage: 'Stage 0', 'Agent status': 'Ready'}).moves.map(m => m.to), ['No action'])
  assert.deepEqual(agentMoves({Status: 'In progress', Type: 'Fix', Stage: 'Stage 3', 'Agent status': 'Ready'}).moves, [])
})
test('each agent is offered only the places it can run', () => {
  for (const agent of ['Claude Code', 'Codex', 'ChatGPT Work', 'Hermes']) for (const place of ['Local', 'Cloud'])
    assert.equal(locationsOf(agent).includes(place), !ctx.agentLocationError(agent, place), agent + ' ' + place)
})
test('every agent choice is one the script saves, with a place that agent can run', () => {
  for (const place of ['', 'Local', 'Cloud']) for (const {to} of agentChoices({Status: 'Inbox', 'Run location': place}).moves) {
    assert.ok(ctx.ITEM_OPTIONS?.['Agent type'].includes(to) ?? vm.runInContext('ITEM_OPTIONS', ctx)['Agent type'].includes(to), to)
    const saved = {'Run location': place, ...agentFields({'Run location': place}, to)}
    assert.equal(ctx.agentLocationError(to, saved['Run location']), '', to + ' ' + place)
  }
  assert.deepEqual(agentFields({'Run location': 'Cloud'}, 'Codex'), {'Agent type': 'Codex'})
})
test('a Ready item keeps an agent that can run it, and a working item keeps its agent', () => {
  assert.deepEqual(agentChoices({Status: 'Approved', 'Agent status': 'Ready', 'Agent type': 'Codex'}).moves.map(m => m.to), ['Claude Code', 'ChatGPT Work', 'Hermes'])
  for (const Status of ['Researching', 'In progress', 'Completed', 'Rejected']) {
    const {moves, why} = agentChoices({Status, Type: 'Research'}); assert.deepEqual(moves, []); assert.ok(why)
  }
  assert.ok(agentChoices({Status: 'Awaiting decision'}).moves.length)
})
