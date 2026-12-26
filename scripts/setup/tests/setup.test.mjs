import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {graphUrl, main, readSettings, writeSettings} from '../setup.mjs'

const REPO = fileURLToPath(new URL('../../../', import.meta.url))
const NEON = 'postgresql://owner:ownersecret@ep-cool-sun-123.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'

// A temporary repository folder with fake Docker, Claude Code and Codex.
function computer(t, over = {}) {
  const root = mkdtempSync(join(tmpdir(), 'horology-setup-'))
  t.after(() => rmSync(root, {recursive: true, force: true}))
  mkdirSync(join(root, 'ops/local'), {recursive: true})
  copyFileSync(join(REPO, 'ops/local/.env.example'), join(root, 'ops/local/.env.example'))
  const pc = {
    root, calls: [], text: '', programs: ['docker', 'claude', 'codex'], fail: null, logs: '', file: join(root, 'ops/local/.env'),
    say: text => { pc.text += text + '\n' },
    find: name => pc.programs.includes(name) ? name : '',
    run(command, args, {env} = {}) {
      const call = [command, ...args].join(' ')
      pc.calls.push(call); pc.env = env || pc.env
      return {code: pc.fail?.test(call) ? 1 : 0, out: / logs /.test(call) ? pc.logs : ''}
    },
    ...over
  }
  pc.values = () => readSettings(readFileSync(pc.file, 'utf8'))
  // Every run also checks that no secret was printed or passed as an argument.
  pc.go = (...args) => {
    pc.text = ''; pc.calls = []
    const code = main(args, pc)
    if (existsSync(pc.file)) for (const [key, value] of Object.entries(pc.values())) {
      if (/PASSWORD|KEY|_URL/.test(key) && value) assert.ok(!(pc.text + pc.calls.join('\n')).includes(value), key + ' was shown')
    }
    return code
  }
  pc.paste = url => writeFileSync(pc.file, writeSettings(readFileSync(pc.file, 'utf8'), {NEON_DATABASE_URL: url}))
  return pc
}

test('setup asks for the Neon address first, then does the rest, and a rerun keeps the settings', t => {
  const pc = computer(t)
  assert.equal(pc.go('setup'), 2)
  assert.match(pc.text, /console\.neon\.tech/)
  assert.ok(!pc.calls.some(call => / up /.test(call)))
  assert.equal(statSync(pc.file).mode & 0o777, 0o600)
  const passwords = pc.values()
  assert.match(passwords.GRAPH_DB_PASSWORD, /^[0-9a-f]{64}$/)

  pc.paste(NEON)
  assert.equal(pc.go('setup'), 0)
  assert.equal(pc.calls.filter(call => / up -d --build --wait document-graph$/.test(call)).length, 1)
  assert.equal(pc.calls.filter(call => /install\.mjs --agent (claude|codex)$/.test(call)).length, 2)
  assert.match(pc.text, /claude mcp add --scope user --transport http horology-document-graph http:\/\/127\.0\.0\.1:8765\/mcp/)
  assert.match(pc.text, /codex mcp add horology-document-graph --url http:\/\/127\.0\.0\.1:8765\/mcp/)
  assert.equal(pc.values().GRAPH_DB_PASSWORD, passwords.GRAPH_DB_PASSWORD)

  const before = readFileSync(pc.file, 'utf8')
  assert.equal(pc.go('setup'), 0)
  assert.equal(readFileSync(pc.file, 'utf8'), before)
})

test('the graph gets its own login on the pooled host', () => {
  const pooled = 'postgresql://horology_graph:abc@ep-cool-sun-123-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'
  assert.equal(graphUrl(NEON, 'abc'), pooled)
  assert.equal(graphUrl(NEON.replace('-123.', '-123-pooler.'), 'abc'), pooled)
  assert.equal(graphUrl('postgresql://owner:x@localhost:5433/db', 'abc'), 'postgresql://horology_graph:abc@localhost:5433/db')
  for (const wrong of ['', 'psql stuff', 'https://console.neon.tech', 'postgresql://owner@host/db']) assert.equal(graphUrl(wrong, 'abc'), '')
})

test('an address without a password is refused before Docker starts anything', t => {
  const pc = computer(t)
  pc.go('setup'); pc.paste('postgresql://owner@host/db')
  assert.equal(pc.go('setup'), 1)
  assert.match(pc.text, /not a full connection string/)
  assert.ok(!pc.calls.some(call => / up /.test(call)))
})

test('a failed start shows cleaned logs and installs nothing', t => {
  const pc = computer(t)
  pc.go('setup'); pc.paste(NEON)
  pc.fail = / up /
  pc.logs = 'migrate | failed for ' + NEON + ' and ' + pc.values().GRAPH_DB_PASSWORD
  assert.equal(pc.go('setup'), 1)
  assert.match(pc.text, /failed for \*\*\* and \*\*\*/)
  assert.ok(!pc.calls.some(call => call.includes('install.mjs')))
})

test('Docker missing, skills failing, no agents, and stop', t => {
  const pc = computer(t, {programs: []})
  assert.equal(pc.go('setup'), 1)
  assert.match(pc.text, /Docker is not running/)
  assert.ok(!existsSync(pc.file))
  pc.programs = ['docker']
  assert.equal(pc.go('stop'), 1)
  pc.go('setup'); pc.paste(NEON)
  assert.equal(pc.go('setup'), 0)
  assert.match(pc.text, /Neither Claude Code nor Codex/)
  pc.programs = ['docker', 'claude']; pc.fail = /install\.mjs/
  assert.equal(pc.go('setup'), 1)
  assert.match(pc.text, /did not get the skills/)
  assert.equal(pc.go('stop'), 0)
  assert.ok(pc.calls.at(-1).endsWith(' stop'))
})

test('settings in the shell do not reach Compose', t => {
  process.env.NEON_DATABASE_URL = 'fromshell'
  t.after(() => { delete process.env.NEON_DATABASE_URL })
  const pc = computer(t)
  pc.go('setup'); pc.paste(NEON); pc.go('setup')
  assert.ok(!('NEON_DATABASE_URL' in pc.env))
})

test('the horology wrapper runs from any folder and refuses unknown commands', () => {
  const go = (...args) => spawnSync('/bin/sh', [join(REPO, 'horology'), ...args], {cwd: tmpdir(), encoding: 'utf8'})
  assert.equal(go('help').status, 0)
  assert.match(go('help').stdout, /horology setup/)
  assert.equal(go('backup').status, 1)
})
