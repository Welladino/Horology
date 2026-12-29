import test from 'node:test'
import assert from 'node:assert/strict'
import {connections, findGateway} from '../src/features/mcpConnections.js'

const line = (key, level, message = '') => ({key, level, message})
const device = {checks: {'Claude Code': {found: true}, Codex: {found: true}, Hermes: {found: true}}}
const short = rows => rows.map(r => r.tool + ' ' + r.label)

test('each tool shows its own connection to the document graph', () => {
  assert.deepEqual(short(connections('document-graph', device, {
    'Claude Code': {lines: [line('claude.mcp.document-graph', 'ok', 'Connected')]},
    Codex: {lines: [line('codex.mcp.document-graph', 'bad', 'Not added.')]},
    Hermes: {lines: [line('hermes.mcp.default.document-graph-https', 'ok'), line('hermes.mcp.operator.document-graph-https', 'warn', 'Needs you to sign in again.')]}
  })), ['Claude Code Connected', 'Codex Not added', 'Hermes Sign in needed'])
})

test('nothing is called connected before a check, and an agent that is not installed is left out', () => {
  assert.deepEqual(short(connections('document-graph', {checks: {Codex: {found: false}}}, {})), ['Claude Code Not checked'])
})

test('the gateway is not mixed up with the one inside Hermes', () => {
  assert.deepEqual(short(connections('gateway', device, {'Claude Code': {lines: [line('claude.signin', 'ok')]}, Codex: null,
    Hermes: {lines: [line('hermes.gateway', 'ok')]}})), ['Claude Code Not added', 'Codex Not checked'])
})

test('a saved gateway is found by its old id, its name or its address', () => {
  const wiki = {id: 's1', name: 'Wiki', connection: 'wiki', url: 'https://wiki.example.com/mcp'}
  assert.equal(findGateway([wiki]), null)
  assert.equal(findGateway([wiki, {id: 'gateway', name: 'Tools', connection: 'horology', url: 'https://x.example/mcp'}]).id, 'gateway')
  assert.equal(findGateway([wiki, {id: 's2', name: 'Search', connection: 'search', url: 'https://mcp-gateway-1.run.app/mcp'}]).id, 's2')
})
