import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync, writeSync} from 'node:fs'
import {createServer as createWeb} from 'node:http'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {dirname, join} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {main} from '../cli.mjs'
import {parseEnv, redact, setKeys, sha256} from '../files.mjs'
import {httpStatus, portFree, which} from '../world.mjs'

const REPO = fileURLToPath(new URL('../../../', import.meta.url))
const GRAPH_URL = 'http://127.0.0.1:8765/mcp'
const APP_CODEX = '/fake/app/codex'

// A computer with fake Docker, Claude Code and Codex, and a temporary repository folder.
function computer(t, over = {}) {
  const root = mkdtempSync(join(tmpdir(), 'horology-setup-'))
  t.after(() => rmSync(root, {recursive: true, force: true}))
  const pc = {
    root, calls: [], text: '', json: '', programs: {docker: 'docker', claude: 'claude', codex: 'codex', python3: 'python3'}, mcp: {},
    volume: false, up: false, busy: {}, pull: 0, upCode: 0, logs: '', ignored: true, skills: 0, answers: null, dump: 'SQL', dumpCode: 0,
    shellEnv: {}, ...over
  }
  const envFile = pc.envFile = join(root, 'ops/local/.env')
  pc.values = () => parseEnv(readFileSync(envFile, 'utf8'))
  const ok = (out = '') => ({code: 0, out, err: ''})
  const bad = (err = '', code = 1) => ({code, out: '', err})
  const fakeDocker = (args, options) => {
    if (args[0] === 'info') return ok('29')
    if (args[0] === 'compose' && args[1] === 'version') return ok('v2.40.0')
    if (args[0] === 'volume') return pc.volume ? ok('[]') : bad('Error: No such volume: x')
    if (args[0] === 'ps') return ok(pc.busy[args[2].split('=')[1]] ?? (pc.up ? 'g\thorology-local\n' : ''))
    if (args[0] === 'image') return ok('sha')
    const verb = args.find(a => ['pull', 'build', 'up', 'logs', 'config', 'stop', 'exec', 'run', 'ps'].includes(a))
    if (verb === 'pull') return pc.pull ? bad('denied') : ok()
    if (verb === 'config') return ok('a\nb\n')
    if (verb === 'up') { if (pc.upCode) return bad('up failed'); pc.up = pc.volume = true; return ok() }
    if (verb === 'logs') return ok(pc.logs)
    if (verb === 'stop') { pc.up = false; return ok() }
    if (verb === 'exec') { writeSync(options.outFd, pc.dump); return {code: pc.dumpCode, out: '', err: ''} }
    if (verb === 'ps') return ok(args.includes('--services') ? pc.services || '' : pc.up ? 'document-graph: Up\n' : '')
    return ok()
  }
  const client = (name, args) => {
    const key = name + ':' + (args[1] === 'get' ? args[2] : args.at(name === 'claude' ? -2 : 2))
    if (args[1] === 'get') return pc.mcp[key] ? ok(`${args[2]}:\n  URL: ${pc.mcp[key]}\n`) : bad(`No MCP server named "${args[2]}" found.`)
    pc.mcp[key] = args.at(-1)
    return ok()
  }
  const world = json => ({
    root, env: {PATH: '', ...pc.shellEnv}, nodeVersion: '22.0.0', interactive: Boolean(pc.answers), colour: false,
    which: name => pc.programs[name] || '',
    async run(command, args, options = {}) {
      pc.calls.push([command, ...args].join(' '))
      if (command === 'docker') { pc.dockerEnv = options.env; return fakeDocker(args, options) }
      if (command === 'python3') return ok('Python 3.12')
      if (command === 'git') return {code: pc.ignored ? 0 : 1, out: '', err: ''}
      if (command === 'node') return {code: pc.skills, out: '{"ok":true}', err: ''}
      if (command === 'npm' || command === 'npx') return ok('You are logged in')
      return client(command === APP_CODEX ? 'codex' : command, args)
    },
    httpStatus: async port => pc.up ? (port === 8767 ? 401 : 406) : 0,
    portFree: async port => !(port in pc.busy) && !(pc.up && port === 8765),
    sleep: async () => {},
    ask: async question => { pc.text += question; return pc.answers.shift() ?? '' },
    say: text => { pc.text += text + '\n' },
    result: text => { assert.ok(json); pc.json += text }
  })
  // Every run also checks that no secret was printed or passed as an argument.
  pc.go = async (...args) => {
    pc.text = pc.json = ''; pc.calls = []
    const code = await main(args, options => world(options.json))
    if (existsSync(envFile)) {
      for (const [key, value] of Object.entries(pc.values())) {
        if (/PASSWORD|TOKEN|KEY/.test(key) && value.length > 5) assert.ok(!(pc.text + pc.json + pc.calls.join('\n')).includes(value), key + ' was shown')
      }
    }
    return code
  }
  pc.step = name => JSON.parse(pc.json).steps.find(s => s.name === name)
  return pc
}

const writeEnv = (pc, text) => { mkdirSync(dirname(pc.envFile), {recursive: true}); writeFileSync(pc.envFile, text) }

test('a fresh setup does everything but the Google sign-in, and a rerun changes nothing', async t => {
  const pc = computer(t)
  assert.equal(await pc.go('setup', '--yes', '--json'), 2)
  const report = JSON.parse(pc.json)
  assert.equal(report.ok, false)
  assert.deepEqual(report.steps.map(s => [s.name, s.status]), [['check', 'done'], ['env', 'done'], ['services', 'done'], ['connect', 'done'], ['skills', 'done'], ['script', 'waiting'], ['finish', 'done']])
  for (const step of report.steps) assert.deepEqual(Object.keys(step), ['name', 'status', 'detail', 'next'])
  assert.match(pc.step('script').next, /npm run setup -- --script-id <SCRIPT_ID>/)
  assert.deepEqual(pc.mcp, {'claude:horology-document-graph': GRAPH_URL, 'codex:horology-document-graph': GRAPH_URL})
  assert.equal(statSync(pc.envFile).mode & 0o777, 0o600)
  assert.equal(statSync(join(pc.root, 'ops/local/.state.json')).mode & 0o777, 0o600)
  const values = pc.values()
  assert.match(values.POSTGRES_PASSWORD, /^[0-9a-f]{64}$/)
  assert.deepEqual(JSON.parse(values.GATEWAY_TOKEN_HASHES), [sha256(values.GATEWAY_TOKEN)])

  const before = readFileSync(pc.envFile, 'utf8')
  assert.equal(await pc.go('setup', '--yes', '--json'), 2)
  assert.equal(readFileSync(pc.envFile, 'utf8'), before)
  assert.ok(!pc.calls.some(c => / (up|pull|build)( |$)| mcp add /.test(c)), pc.calls.join('\n'))
})

test('exit code 0 when a deployment already exists, and it is never redeployed', async t => {
  const pc = computer(t)
  const folder = join(pc.root, 'google_appscript/pipeline-decisions')
  mkdirSync(folder, {recursive: true})
  writeFileSync(join(folder, '.horology.json'), '{"deploymentId":"AKfyTest"}')
  assert.equal(await pc.go('setup', '--yes', '--json'), 0)
  assert.equal(JSON.parse(pc.json).ok, true)
  assert.ok(!pc.calls.some(c => c.startsWith('npm')))
})

test('a failed start shows cleaned logs, stops, and a rerun resumes with the same passwords', async t => {
  const pc = computer(t, {upCode: 1})
  writeEnv(pc, 'POSTGRES_PASSWORD=supersecretvalue\n')
  pc.logs = 'migrate | postgresql://horology_owner:supersecretvalue@postgres failed, password supersecretvalue'
  assert.equal(await pc.go('setup', '--yes', '--json'), 1)
  assert.match(pc.text, /\*\*\*@postgres failed/)
  assert.equal(pc.step('services').status, 'failed')
  assert.equal(pc.step('connect').status, 'skipped')
  assert.deepEqual(pc.mcp, {})
  const before = readFileSync(pc.envFile, 'utf8')
  pc.upCode = 0; pc.volume = true
  assert.equal(await pc.go('setup', '--yes', '--json'), 2)
  assert.equal(pc.step('services').status, 'done')
  assert.equal(readFileSync(pc.envFile, 'utf8'), before)
})

test('later runs fill only what is missing and keep the person\'s lines', async t => {
  const pc = computer(t)
  writeEnv(pc, '# mine\nPOSTGRES_PASSWORD=keepthisone\nGRAPH_DB_PASSWORD=\nOTHER=x y\nOPENROUTER_API_KEY=mykey123\n')
  chmodSync(pc.envFile, 0o644)
  await pc.go('setup', '--yes', '--only', 'env', '--graph-port', '9001')
  const text = readFileSync(pc.envFile, 'utf8')
  assert.match(text, /^# mine\nPOSTGRES_PASSWORD=keepthisone\nGRAPH_DB_PASSWORD=[0-9a-f]{64}\nOTHER=x y\nOPENROUTER_API_KEY=mykey123\n/)
  assert.match(text, /^HOROLOGY_GRAPH_PORT=9001$/m)
  assert.equal(statSync(pc.envFile).mode & 0o777, 0o600)
})

test('a database without its settings file stops setup', async t => {
  const pc = computer(t, {volume: true})
  assert.equal(await pc.go('setup', '--yes', '--json'), 1)
  assert.match(pc.step('env').detail, /already exists/)
  assert.ok(!existsSync(pc.envFile))
})

test('nothing is written when Git would not ignore the settings file', async t => {
  const pc = computer(t, {ignored: false})
  assert.equal(await pc.go('setup', '--yes'), 1)
  assert.ok(!existsSync(pc.envFile))
})

test('a port used by an older container or another program is named and left alone', async t => {
  const pc = computer(t, {busy: {8765: 'old-graph\t\n', 8766: ''}})
  assert.equal(await pc.go('setup', '--yes', '--json'), 1)
  assert.match(pc.step('check').detail, /8765.*old-graph/)
  assert.match(pc.step('check').next, /--graph-port 8768/)
  assert.ok(!pc.calls.some(c => /\b(stop|rm|kill|down)\b/.test(c)))
  pc.busy = {8765: ''}
  assert.equal(await pc.go('setup', '--yes', '--json'), 1)
  assert.match(pc.step('check').detail, /another program/)
})

test('a connector at another address is not overwritten', async t => {
  const pc = computer(t, {mcp: {'claude:horology-document-graph': 'https://example.com/mcp'}})
  await pc.go('setup', '--yes', '--json')
  assert.equal(pc.step('connect').status, 'waiting')
  assert.match(pc.step('connect').next, /claude mcp remove/)
  assert.equal(pc.mcp['claude:horology-document-graph'], 'https://example.com/mcp')
  assert.equal(pc.mcp['codex:horology-document-graph'], GRAPH_URL)
})

test('images are built when they cannot be downloaded, even if older ones are here', async t => {
  const pc = computer(t, {pull: 1})
  await pc.go('setup', '--yes')
  assert.ok(pc.calls.some(c => c.endsWith(' build')))
  assert.match(pc.text, /several minutes/)
  assert.ok(pc.calls.findIndex(c => c.endsWith(' build')) < pc.calls.findIndex(c => / up /.test(c)))
})

test('the gateway command shows a placeholder, never the token', async t => {
  const pc = computer(t)
  await pc.go('setup', '--yes', '--json', '--with-gateway')
  assert.equal(pc.step('connect').status, 'waiting')
  assert.match(pc.step('connect').next, /Bearer <GATEWAY_TOKEN>/)
  assert.ok(pc.calls.some(c => c.includes('--profile gateway up')))
})

test('a person can say no, and settings in the shell do not reach Compose', async t => {
  const pc = computer(t, {answers: ['', 'my-team', 'n', 'n', 'n', 'n', ''], shellEnv: {POSTGRES_PASSWORD: 'fromshell', COMPOSE_PROFILES: 'gateway'}})
  assert.equal(await pc.go('setup'), 2)
  assert.deepEqual(pc.mcp, {})
  assert.equal(pc.values().HOROLOGY_WORKSPACE, 'my-team')
  assert.ok(!pc.calls.some(c => c.startsWith('node')))
  assert.ok(!pc.dockerEnv.POSTGRES_PASSWORD && !pc.dockerEnv.COMPOSE_PROFILES)
})

test('Codex inside the ChatGPT app is used for connecting and for skills', async t => {
  const pc = computer(t, {programs: {docker: 'docker', codex: APP_CODEX, python3: 'python3'}})
  await pc.go('setup', '--yes', '--json')
  assert.equal(pc.mcp['codex:horology-document-graph'], GRAPH_URL)
  assert.ok(pc.calls.some(c => c.startsWith('node ') && c.endsWith('--bin ' + APP_CODEX)))
  assert.equal(which('codex', {PATH: '', HOROLOGY_NO_APP_CODEX: '1'}), '')
})

test('missing programs, and skills that fail or do not apply', async t => {
  const pc = computer(t, {programs: {docker: 'docker', python3: 'python3'}})
  await pc.go('setup', '--yes', '--json')
  assert.equal(pc.step('connect').status, 'skipped')
  pc.programs = {docker: 'docker', claude: 'claude'}
  await pc.go('setup', '--yes', '--json')
  assert.match(pc.step('check').detail, /Python 3 is missing/)
  assert.equal(pc.step('skills').status, 'waiting')
  pc.programs.python3 = 'python3'; pc.skills = 3
  await pc.go('setup', '--yes', '--json')
  assert.equal(pc.step('skills').status, 'skipped')
  pc.skills = 1
  assert.equal(await pc.go('setup', '--yes', '--json'), 1)
})

test('backup, status, stop and update', async t => {
  const pc = computer(t)
  assert.equal(await pc.go('status', '--json'), 2)
  await pc.go('setup', '--yes')
  assert.equal(await pc.go('status', '--json'), 0)
  assert.equal(await pc.go('backup'), 0)
  const folder = join(pc.root, 'ops/local/backups')
  const [file, ...rest] = readdirSync(folder)
  assert.deepEqual(rest, [])
  assert.match(file, /\.sql$/)
  assert.equal(statSync(join(folder, file)).mode & 0o777, 0o600)
  pc.dumpCode = 1
  assert.equal(await pc.go('backup'), 1)
  assert.equal(readdirSync(folder).length, 1)
  assert.equal(await pc.go('update', '--yes'), 0)
  const verbs = pc.calls.map(c => / (pull|run|up)( |$)/.exec(c)?.[1]).filter(Boolean)
  assert.deepEqual(verbs, ['pull', 'run', 'up'])
  assert.ok(!pc.calls.some(c => c.includes('--profile gateway up')))
  pc.services = 'postgres\ngateway\n'
  await pc.go('update', '--yes')
  assert.ok(pc.calls.some(c => c.includes('--profile gateway up')))
  assert.equal(await pc.go('stop'), 0)
  assert.ok(pc.calls.some(c => c.includes('--profile gateway stop')))
  assert.equal(await pc.go('status', '--json'), 2)
})

test('wrong options are refused before anything runs', async t => {
  const pc = computer(t)
  for (const args of [['--project', 'Bad;name'], ['--graph-port', '80'], ['--graph-port', '8767'], ['--only', 'nope'], ['--nope']]) {
    assert.equal(await pc.go('setup', '--json', ...args), 1)
    assert.equal(JSON.parse(pc.json).ok, false)
  }
  assert.deepEqual(pc.calls, [])
})

test('settings text helpers', () => {
  assert.equal(setKeys('', {A: 1}), 'A=1\n')
  assert.deepEqual(parseEnv("A='[\"x\"]'\nB= # note\nC=1 # note\n"), {A: '["x"]', B: '', C: '1'})
  assert.equal(redact('Bearer abc x', {}), 'Bearer *** x')
})

test('the address is probed with an empty POST', async () => {
  const server = createWeb((request, response) => { if (request.method === 'POST') response.writeHead(400).end() })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const {port} = server.address()
  assert.equal(await httpStatus(port), 400)
  await new Promise(resolve => server.close(resolve))
  assert.equal(await httpStatus(port), 0)
})

test('a listening port is seen as busy', async () => {
  const server = createServer()
  await new Promise(resolve => server.listen(0, resolve))
  const {port} = server.address()
  assert.equal(await portFree(port), false)
  await new Promise(resolve => server.close(resolve))
  assert.equal(await portFree(port), true)
})

test('the horology wrapper runs from any folder and explains an old or missing Node', t => {
  const folder = mkdtempSync(join(tmpdir(), 'horology-wrapper-'))
  t.after(() => rmSync(folder, {recursive: true, force: true}))
  const go = (args, PATH) => spawnSync('/bin/sh', [join(REPO, 'horology'), ...args], {cwd: folder, encoding: 'utf8', env: {PATH}})
  const help = go(['help'], process.env.PATH)
  assert.equal(help.status, 0)
  assert.match(help.stdout, /Restore a backup/)
  const json = go(['nope', '--json'], process.env.PATH)
  assert.equal(json.status, 1)
  assert.equal(JSON.parse(json.stdout).ok, false)
  // Node has an --env-file option of its own, which must not see ours.
  const envFile = go(['status', '--json', '--env-file', join(folder, 'none'), '--state-file', join(folder, 'state')], process.env.PATH)
  assert.equal(envFile.status, 2, envFile.stderr)
  assert.match(JSON.parse(envFile.stdout).steps[0].detail, /not set up/)
  symlinkSync('/usr/bin/dirname', join(folder, 'dirname'))
  assert.match(go(['help'], folder).stderr, /needs Node.js 20/)
  writeFileSync(join(folder, 'node'), '#!/bin/sh\n[ "$1" = -v ] && echo v18.0.0 || echo 18\n', {mode: 0o755})
  const old = go(['help'], folder)
  assert.equal(old.status, 1)
  assert.match(old.stderr, /has v18.0.0/)
})
