import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {cmdLine, find, python, start} from '../programs.mjs'
import {graphUrl, main, pastedUrl, readSettings, writeSettings} from '../setup.mjs'

const REPO = fileURLToPath(new URL('../../../', import.meta.url))
const WINDOWS = process.platform === 'win32'
const NEON = 'postgresql://owner:ownersecret@ep-cool-sun-123.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'

// A temporary repository folder with fake Docker, Claude Code and Codex.
function computer(t, over = {}) {
  const root = mkdtempSync(join(tmpdir(), 'horology-setup-'))
  t.after(() => rmSync(root, {recursive: true, force: true}))
  mkdirSync(join(root, 'scripts/ops/local'), {recursive: true})
  copyFileSync(join(REPO, 'scripts/ops/local/.env.example'), join(root, 'scripts/ops/local/.env.example'))
  const pc = {
    root, calls: [], text: '', programs: ['git', 'python3', 'docker', 'claude', 'codex'], node: 22, answer: null, fail: null, logs: '', file: join(root, 'scripts/ops/local/.env'),
    say: text => { pc.text += text + '\n' },
    ask: async () => pc.answer,
    python: () => pc.find('python3'),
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
  pc.go = async (...args) => {
    pc.text = ''; pc.calls = []
    const code = await main(args, pc)
    if (existsSync(pc.file)) for (const [key, value] of Object.entries(pc.values())) {
      if (/PASSWORD|KEY|_URL/.test(key) && value) assert.ok(!(pc.text + pc.calls.join('\n')).includes(value), key + ' was shown')
    }
    return code
  }
  pc.paste = url => writeFileSync(pc.file, writeSettings(readFileSync(pc.file, 'utf8'), {NEON_DATABASE_URL: url}))
  return pc
}

test('setup asks for the Neon address first, then does the rest, and a rerun keeps the settings', async t => {
  const pc = computer(t)
  assert.equal(await pc.go('setup'), 2)
  assert.match(pc.text, /console\.neon\.tech/)
  assert.ok(!pc.calls.some(call => / up /.test(call)))
  if (!WINDOWS) assert.equal(statSync(pc.file).mode & 0o777, 0o600) // Windows keeps it private through the user's own folder
  const passwords = pc.values()
  assert.match(passwords.GRAPH_DB_PASSWORD, /^[0-9a-f]{64}$/)

  pc.paste(NEON)
  assert.equal(await pc.go('setup'), 0)
  assert.equal(pc.calls.filter(call => / up -d --build --wait document-graph$/.test(call)).length, 1)
  assert.equal(pc.calls.filter(call => /install\.mjs --agent (claude|codex)$/.test(call)).length, 2)
  assert.match(pc.text, /claude mcp add --scope user --transport http horology-document-graph http:\/\/127\.0\.0\.1:8765\/mcp/)
  assert.match(pc.text, /codex mcp add horology-document-graph --url http:\/\/127\.0\.0\.1:8765\/mcp/)
  assert.equal(pc.values().GRAPH_DB_PASSWORD, passwords.GRAPH_DB_PASSWORD)

  const before = readFileSync(pc.file, 'utf8')
  assert.equal(await pc.go('setup'), 0)
  assert.equal(readFileSync(pc.file, 'utf8'), before)
})

test('Hermes on this computer is joined only when the settings say so', async t => {
  const pc = computer(t)
  await pc.go('setup'); pc.paste(NEON)
  await pc.go('setup')
  assert.ok(!pc.calls.some(call => /compose\.hermes|docker network/.test(call)))

  writeFileSync(pc.file, writeSettings(readFileSync(pc.file, 'utf8'), {HOROLOGY_HERMES: 'yes'}))
  pc.fail = /network inspect/ // Hermes has not been set up yet
  assert.equal(await pc.go('setup'), 0)
  const network = pc.calls.indexOf('docker network create horology_default')
  const up = pc.calls.findIndex(call => /compose\.yaml -f \S+compose\.hermes\.yaml up -d/.test(call))
  assert.ok(network >= 0 && up > network)
  pc.fail = null
  await pc.go('setup')
  assert.ok(!pc.calls.some(call => /network create/.test(call)))
  await pc.go('stop')
  assert.match(pc.calls.at(-1), /compose\.hermes\.yaml --profile gateway stop$/)
})

test('the graph gets its own login on the pooled host', () => {
  const pooled = 'postgresql://horology_graph:abc@ep-cool-sun-123-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'
  assert.equal(graphUrl(NEON, 'abc'), pooled)
  assert.equal(graphUrl(NEON.replace('-123.', '-123-pooler.'), 'abc'), pooled)
  assert.equal(graphUrl('postgresql://owner:x@localhost:5433/db', 'abc'), 'postgresql://horology_graph:abc@localhost:5433/db')
  for (const wrong of ['', 'psql stuff', 'https://console.neon.tech', 'postgresql://owner@host/db']) assert.equal(graphUrl(wrong, 'abc'), '')
})

test('an address without a password is refused before Docker starts anything', async t => {
  const pc = computer(t)
  await pc.go('setup'); pc.paste('postgresql://owner@host/db')
  assert.equal(await pc.go('setup'), 1)
  assert.match(pc.text, /not a full connection string/)
  assert.ok(!pc.calls.some(call => / up /.test(call)))
})

test('a failed start shows cleaned logs and installs nothing', async t => {
  const pc = computer(t)
  await pc.go('setup'); pc.paste(NEON)
  pc.fail = / up /
  pc.logs = 'migrate | failed for ' + NEON + ' and ' + pc.values().GRAPH_DB_PASSWORD
  assert.equal(await pc.go('setup'), 1)
  assert.match(pc.text, /failed for \*\*\* and \*\*\*/)
  assert.ok(!pc.calls.some(call => call.includes('install.mjs')))
})

test('Docker missing, skills failing, no agents, and stop', async t => {
  const pc = computer(t, {programs: []})
  assert.equal(await pc.go('setup'), 1)
  assert.match(pc.text, /Git\..*\n.*Python 3\..*\n.*Docker/)
  assert.ok(!existsSync(pc.file))
  pc.programs = ['git', 'python3', 'docker']
  assert.equal(await pc.go('stop'), 1)
  await pc.go('setup'); pc.paste(NEON)
  assert.equal(await pc.go('setup'), 0)
  assert.match(pc.text, /Neither Claude Code nor Codex/)
  pc.programs = ['git', 'python3', 'docker', 'claude']; pc.fail = /install\.mjs/
  assert.equal(await pc.go('setup'), 1)
  assert.match(pc.text, /did not get the skills/)
  assert.equal(await pc.go('stop'), 0)
  assert.ok(pc.calls.at(-1).endsWith(' stop'))
})

test('database saves a string only once it opens the database, and never shows it', async t => {
  const pc = computer(t)
  assert.equal(await pc.go('database'), 2) // an agent ran it: nobody can type
  assert.match(pc.text, /your own terminal/)
  pc.answer = 'my password is hunter2'
  assert.equal(await pc.go('database'), 1)
  assert.match(pc.text, /Nothing was saved/)
  pc.answer = "psql '" + NEON + "'"
  pc.fail = /migrate\.py --check/
  assert.equal(await pc.go('database'), 1)
  assert.equal(pc.values().NEON_DATABASE_URL, '')
  assert.ok(!(pc.text + pc.calls.join()).includes('ownersecret'))
  pc.fail = null
  assert.equal(await pc.go('database'), 0)
  assert.equal(pc.values().NEON_DATABASE_URL, NEON)
  assert.ok(pc.calls.some(call => call.includes('.env.new') && call.endsWith('--check')))
  assert.ok(!existsSync(pc.file + '.new'))
  // A later mistake keeps the string that works.
  pc.answer = NEON.replace('ownersecret', 'wrong'); pc.fail = /--check/
  assert.equal(await pc.go('database'), 1)
  assert.equal(pc.values().NEON_DATABASE_URL, NEON)
  pc.fail = null
  assert.equal(await pc.go('setup'), 0)
  assert.equal(pastedUrl(''), '')
})

test('check lists everything at once and changes nothing', async t => {
  const pc = computer(t, {programs: ['git'], node: 20})
  assert.equal(await pc.go('check'), 1)
  assert.equal(pc.text.match(/^Missing /gm).length, 4)
  assert.equal(pc.text.match(/^To do /gm).length, 2)
  assert.ok(!existsSync(pc.file))
})

test('programs are found under their Windows names, and unsafe text never reaches cmd.exe', t => {
  const folder = mkdtempSync(join(tmpdir(), 'horology-path-'))
  t.after(() => rmSync(folder, {recursive: true, force: true}))
  for (const name of ['npx', 'npx.cmd', 'docker.exe']) writeFileSync(join(folder, name), '', {mode: 0o755})
  const windows = {path: 'C:\\nowhere;' + folder, windows: true}
  assert.equal(find('npx', windows), join(folder, 'npx.cmd'))
  assert.equal(find('docker', windows), join(folder, 'docker.exe'))
  assert.equal(find('git', windows), '')
  assert.equal(cmdLine('C:\\Program Files\\npx.cmd', ['clasp', 'a & b']), '""C:\\Program Files\\npx.cmd" "clasp" "a & b""')
  assert.throws(() => cmdLine('npx.cmd', ['%PATH%']))
  assert.throws(() => cmdLine('npx.cmd', ['a" & calc']))
  // Windows' own python3 only opens the Store, so the first one that answers is used.
  const run = program => program === 'python3' ? {status: 9009, stdout: ''} : {status: 0, stdout: 'Python 3.12.1'}
  assert.equal(python(run, name => name), 'python')
})

test('settings in the shell do not reach Compose', async t => {
  process.env.NEON_DATABASE_URL = 'fromshell'
  t.after(() => { delete process.env.NEON_DATABASE_URL })
  const pc = computer(t)
  await pc.go('setup'); pc.paste(NEON); await pc.go('setup')
  assert.ok(!('NEON_DATABASE_URL' in pc.env))
})

test('the horology wrapper runs from any folder and refuses unknown commands', () => {
  const go = (...args) => WINDOWS ? start(join(REPO, 'horology.cmd'), args, {cwd: tmpdir(), encoding: 'utf8'})
    : spawnSync('/bin/sh', [join(REPO, 'horology'), ...args], {cwd: tmpdir(), encoding: 'utf8'})
  assert.equal(go('help').status, 0)
  assert.match(go('help').stdout, /horology setup/)
  assert.equal(go('backup').status, 1)
})
