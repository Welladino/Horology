// ./horology check|database|setup|stop|help. Exit codes: 0 done, 1 failed, 2 waiting for the person.
import {randomBytes} from 'node:crypto'
import {chmodSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {find, isMain, python, runnable, start} from './programs.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const PASSWORDS = ['GRAPH_DB_PASSWORD', 'GATEWAY_DB_PASSWORD', 'CRON_SWEEP_RO_PASSWORD'] // each is needed by a migration
const HERMES_NETWORK = 'horology_default' // shared with docker-compose.yml and scripts/ops/hermes/bootstrap.sh
const CODEX_IN_APP = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'

export const HELP = `./horology check      Show what this computer still needs. Changes nothing.
./horology database   Save your Neon connection string. Run it in your own terminal: it asks for it, hidden.
./horology setup      Start Horology's document graph on this computer and install the skills.
                      Run it again after "git pull" or after changing scripts/ops/local/.env.
./horology stop       Stop it, and the gateway if you run it. Your data stays in Neon.

In PowerShell on Windows, type .\\horology.cmd instead of ./horology.`

export function readSettings(text) {
  const values = {}
  for (const line of text.split(/\r?\n/)) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim())
    if (match) values[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, '$2')
  }
  return values
}

// Changes only the named lines; the rest of the file stays as the person wrote it.
export function writeSettings(text, changes) {
  for (const [key, value] of Object.entries(changes)) {
    const line = new RegExp(`^${key}=.*$`, 'm')
    text = line.test(text) ? text.replace(line, () => `${key}=${value}`) : text.replace(/\n*$/, `\n${key}=${value}\n`)
  }
  return text
}

// The document graph's own restricted login, on Neon's pooled host. '' when the pasted text is not a Postgres address.
export function graphUrl(owner, password) {
  let url
  try { url = new URL(owner) } catch { return '' }
  if (!/^postgres(ql)?:$/.test(url.protocol) || !url.hostname || !url.password) return ''
  url.username = 'horology_graph'
  url.password = password
  if (url.hostname.endsWith('.neon.tech')) url.hostname = url.hostname.replace(/^([^.]+?)(-pooler)?\./, '$1-pooler.')
  return url.href
}

// The connection string inside whatever was pasted. Neon also offers it wrapped in a psql command.
export const pastedUrl = text => /postgres(?:ql)?:\/\/[^\s'"]+/.exec(String(text))?.[0] || ''

// A question whose answer never shows on the screen. null when nobody is at the keyboard, as when an agent runs this.
function askHidden(question) {
  const {stdin, stdout} = process
  if (!stdin.isTTY || !stdout.isTTY) return Promise.resolve(null)
  return new Promise(resolve => {
    let text = ''
    const finish = value => { stdin.off('data', read); stdin.setRawMode(false); stdin.pause(); stdout.write('\n'); resolve(value) }
    const read = chunk => {
      for (const key of chunk) {
        if (key === '\r' || key === '\n') return finish(text)
        if (key === '\u0003' || key === '\u0004') return finish('')
        text = key === '\u007f' || key === '\b' ? text.slice(0, -1) : text + key
      }
    }
    stdout.write(question)
    stdin.setEncoding('utf8'); stdin.setRawMode(true); stdin.resume(); stdin.on('data', read)
  })
}

export const computer = {
  root: ROOT,
  say: text => console.log(text),
  ask: askHidden,
  node: Number(process.versions.node.split('.')[0]),
  python,
  find(name) {
    if (find(name)) return name
    return name === 'codex' && !process.env.HOROLOGY_NO_APP_CODEX && runnable(CODEX_IN_APP) ? CODEX_IN_APP : ''
  },
  // Argument arrays only, never a shell. show: the program writes straight to the screen.
  run(command, args, {show = false, env = process.env} = {}) {
    const done = start(command, args, {cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', show ? 'inherit' : 'pipe', show ? 'inherit' : 'pipe']})
    return {code: done.status ?? 1, out: (done.stdout || '') + (done.stderr || '')}
  }
}

const AGENTS = [['claude', 'Claude Code'], ['codex', 'Codex']]

// Everything the install needs, looked at together so nobody finds out one program at a time.
function tools(pc) {
  const docker = pc.find('docker'), agents = AGENTS.filter(([name]) => pc.find(name)).map(([, title]) => title)
  return [
    ['Git', !!pc.find('git'), 'Install it from https://git-scm.com/downloads'],
    ['Node.js 22 or newer', pc.node >= 22, 'Install it from https://nodejs.org'],
    ['Python 3', !!pc.python(), 'Install it from https://www.python.org/downloads/'],
    ['Docker, open and running', !!docker && pc.run('docker', ['info']).code === 0,
      docker ? 'Open Docker Desktop and wait until it says it is running' : 'Install Docker Desktop from https://www.docker.com/products/docker-desktop/ and open it'],
    ['Claude Code or Codex' + (agents.length ? ` (${agents.join(' and ')})` : ''), !!agents.length, 'Install one of them, then sign in']
  ]
}

export async function main(argv, pc = computer) {
  const [command = 'help', ...extra] = argv
  if (extra.length || !['check', 'database', 'setup', 'stop', 'help', '--help', '-h'].includes(command)) { pc.say(`Unknown command: ${argv.join(' ')}\n\n${HELP}`); return 1 }
  if (!['check', 'database', 'setup', 'stop'].includes(command)) { pc.say(HELP); return 0 }

  // The two overrides are for scripts/ci/check_install.sh, so a check never touches a real install.
  const file = process.env.HOROLOGY_ENV_FILE || join(pc.root, 'scripts/ops/local/.env')
  const project = process.env.HOROLOGY_PROJECT || 'horology-local'
  // Compose prefers the shell's variables over the settings file, so ours are taken out of the shell's.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(COMPOSE_|HOROLOGY_|NEON_|GRAPH_|GATEWAY_|CRON_SWEEP_|OPENROUTER_)/.test(key)))
  const hermes = existsSync(file) && /^yes$/i.test(readSettings(readFileSync(file, 'utf8')).HOROLOGY_HERMES || '')
  const files = ['compose.yaml', ...(hermes ? ['compose.hermes.yaml'] : [])].flatMap(name => ['-f', join(pc.root, 'scripts/ops/local', name)])
  const compose = (args, show, settings = file) => pc.run('docker', ['compose', '-p', project, '--env-file', settings, ...files, ...args], {show, env})

  const needs = tools(pc), docker = needs.find(([name]) => name.startsWith('Docker'))
  if (command === 'check') {
    for (const [name, ok, fix] of needs) pc.say(`${ok ? 'Ready   ' : 'Missing '} ${name}${ok ? '' : '. ' + fix + '.'}`)
    const string = existsSync(file) && !!readSettings(readFileSync(file, 'utf8')).NEON_DATABASE_URL
    const running = string && docker[1] && !!compose(['ps', '--status', 'running', '-q', 'document-graph']).out.trim()
    pc.say(`${string ? 'Ready   ' : 'To do   '} Database connection string saved${string ? '' : '. Run ./horology database in your own terminal.'}`)
    pc.say(`${running ? 'Ready   ' : 'To do   '} Document graph running${running ? '' : '. Run ./horology setup.'}`)
    return needs.every(([, ok]) => ok) ? 0 : 1
  }
  // Saving the string and stopping need only Docker. Setup needs everything but an agent, which it reports at the end.
  const missing = command === 'setup' ? needs.slice(0, 4).filter(([, ok]) => !ok) : docker[1] ? [] : [docker]
  if (missing.length) {
    pc.say(`This computer still needs:\n${missing.map(([name, , fix]) => `  ${name}. ${fix}.`).join('\n')}\n\nThen run ./horology ${command} again.`)
    return 1
  }
  if (command === 'stop') {
    if (!existsSync(file)) { pc.say('Horology is not set up on this computer.'); return 1 }
    return compose(['--profile', 'gateway', 'stop'], true).code === 0 ? 0 : 1
  }

  // 1. Settings
  let text = readFileSync(existsSync(file) ? file : join(pc.root, 'scripts/ops/local/.env.example'), 'utf8')
  // check: looks at the new file before it replaces the old one.
  const save = (changes, check = () => true) => {
    const next = writeSettings(text, changes)
    try {
      writeFileSync(file + '.new', next, {mode: 0o600})
      if (!check(file + '.new')) return false
      renameSync(file + '.new', file)
      text = next
      return true
    } finally { rmSync(file + '.new', {force: true}) }
  }
  const values = readSettings(text)
  save(Object.fromEntries(PASSWORDS.filter(key => !values[key]).map(key => [key, randomBytes(32).toString('hex')])))
  chmodSync(file, 0o600)
  if (command === 'database') {
    const pasted = await pc.ask('Paste your Neon connection string and press Enter. It stays hidden: ')
    if (pasted === null) { pc.say('Run ./horology database in your own terminal window. The connection string holds a password, so it should not pass through an agent.'); return 2 }
    const owner = pastedUrl(pasted), own = graphUrl(owner, readSettings(text).GRAPH_DB_PASSWORD)
    if (!own) { pc.say('Nothing was saved. That is not a full connection string. It starts with postgresql:// and includes a password. In Neon, choose Connect, show the password and copy it again.'); return 1 }
    pc.say('Checking that it opens your database. The first time takes a minute or two.')
    // The build and the sign-in are separate, so a build problem isn't reported as a wrong password.
    let built = true
    const works = save({NEON_DATABASE_URL: owner, GRAPH_DATABASE_URL: own}, candidate => {
      const build = compose(['build', '-q', 'migrate'], false, candidate)
      if (build.code !== 0) { built = false; pc.say(hide(build.out, readSettings(readFileSync(candidate, 'utf8')))); return false }
      return compose(['run', '--rm', '-T', '--no-deps', 'migrate', 'python', 'migrate.py', '--check'], false, candidate).code === 0
    })
    if (!works) { pc.say(built ? 'Nothing was saved. Neon did not accept it. Copy the connection string again and check your internet connection.' : 'Nothing was saved. Docker could not build the check. The reason is above.'); return 1 }
    pc.say('It works and is saved on this computer. Next, run ./horology setup, or tell your agent to carry on.')
    return 0
  }
  if (!values.NEON_DATABASE_URL) {
    pc.say(`Horology keeps its records in your own Neon database.\n\n1. Create a project at https://console.neon.tech\n2. Choose Connect and copy the connection string.\n3. Run ./horology database in your own terminal and paste it there.\n4. Run ./horology setup again.`)
    return 2
  }
  const graph = graphUrl(values.NEON_DATABASE_URL, readSettings(text).GRAPH_DB_PASSWORD)
  if (!graph) { pc.say(`NEON_DATABASE_URL in ${file} is not a full connection string. It starts with postgresql:// and includes a password.`); return 1 }
  save({GRAPH_DATABASE_URL: graph})

  // 2. Tables and the document graph
  pc.say('Starting the document graph. The first build can take a few minutes.')
  if (hermes && pc.run('docker', ['network', 'inspect', HERMES_NETWORK]).code !== 0) pc.run('docker', ['network', 'create', HERMES_NETWORK])
  if (compose(['up', '-d', '--build', '--wait', 'document-graph'], true).code !== 0) {
    pc.say('\n' + hide(compose(['logs', '--no-color', '--tail', '15', 'migrate', 'document-graph']).out, readSettings(text)))
    pc.say(`The document graph did not start. The reason is above. If the port is in use, change HOROLOGY_GRAPH_PORT in ${file}.`)
    return 1
  }

  // 3. Skills
  const agents = AGENTS.map(([name, title]) => ({name, title, bin: pc.find(name)})).filter(agent => agent.bin)
  let failed = false
  for (const {name, title, bin} of agents) {
    const done = pc.run(process.execPath, [join(pc.root, 'scripts/ops/skills/install.mjs'), '--agent', name, ...(bin === name ? [] : ['--bin', bin])])
    if (done.code === 0) pc.say(`${title} has the Horology skills. Start a new session to use them.`)
    else { failed = true; pc.say(`${title} did not get the skills.\n${done.out.trim()}`) }
  }

  // 4. What is left for the person
  const url = `http://127.0.0.1:${values.HOROLOGY_GRAPH_PORT || 8765}/mcp`
  const connect = {claude: bin => `${bin} mcp add --scope user --transport http horology-document-graph ${url}`, codex: bin => `${bin} mcp add horology-document-graph --url ${url}`}
  pc.say(`\nThe document graph is running at ${url}`)
  if (agents.length) pc.say(`\nConnect your agents, once:\n${agents.map(({name, bin}) => '  ' + connect[name](bin)).join('\n')}`)
  else pc.say('\nNeither Claude Code nor Codex is on this computer. Install one, then run this again.')
  pc.say('\nThen open Horology and save the address above on the MCP page.')
  return failed ? 1 : 0
}

function hide(text, values) {
  for (const [key, value] of Object.entries(values)) if (/PASSWORD|KEY|URL/.test(key) && value.length > 5) text = text.replaceAll(value, '***')
  return text.trim()
}

if (isMain(import.meta.url)) process.exitCode = await main(process.argv.slice(2))
