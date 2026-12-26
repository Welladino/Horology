// ./horology setup|stop|help. Exit codes: 0 done, 1 failed, 2 waiting for the person.
import {spawnSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {accessSync, chmodSync, constants, existsSync, readFileSync, realpathSync, renameSync, writeFileSync} from 'node:fs'
import {delimiter, join} from 'node:path'
import {fileURLToPath} from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const PASSWORDS = ['GRAPH_DB_PASSWORD', 'GATEWAY_DB_PASSWORD', 'CRON_SWEEP_RO_PASSWORD'] // each is needed by a migration
const CODEX_IN_APP = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'

export const HELP = `./horology setup   Start Horology's document graph on this computer and install the skills.
                   Run it again after "git pull" or after changing ops/local/.env.
./horology stop    Stop it. Your data stays in Neon.`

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

const runnable = path => { try { accessSync(path, constants.X_OK); return true } catch { return false } }

export const computer = {
  root: ROOT,
  say: text => console.log(text),
  find(name) {
    if ((process.env.PATH || '').split(delimiter).some(folder => folder && runnable(join(folder, name)))) return name
    return name === 'codex' && !process.env.HOROLOGY_NO_APP_CODEX && runnable(CODEX_IN_APP) ? CODEX_IN_APP : ''
  },
  // Argument arrays only, never a shell. show: the program writes straight to the screen.
  run(command, args, {show = false, env = process.env} = {}) {
    const done = spawnSync(command, args, {cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', show ? 'inherit' : 'pipe', show ? 'inherit' : 'pipe']})
    return {code: done.status ?? 1, out: (done.stdout || '') + (done.stderr || '')}
  }
}

export function main(argv, pc = computer) {
  const [command = 'help', ...extra] = argv
  if (extra.length || !['setup', 'stop', 'help', '--help', '-h'].includes(command)) { pc.say(`Unknown command: ${argv.join(' ')}\n\n${HELP}`); return 1 }
  if (!['setup', 'stop'].includes(command)) { pc.say(HELP); return 0 }

  // The two overrides are for scripts/ci/check_install.sh, so a check never touches a real install.
  const file = process.env.HOROLOGY_ENV_FILE || join(pc.root, 'ops/local/.env')
  const project = process.env.HOROLOGY_PROJECT || 'horology-local'
  // Compose prefers the shell's variables over the settings file, so ours are taken out of the shell's.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(COMPOSE_|HOROLOGY_|NEON_|GRAPH_|GATEWAY_|CRON_SWEEP_|OPENROUTER_)/.test(key)))
  const compose = (args, show) => pc.run('docker', ['compose', '-p', project, '--env-file', file, '-f', join(pc.root, 'ops/local/compose.yaml'), ...args], {show, env})

  if (!pc.find('docker') || pc.run('docker', ['info']).code !== 0) {
    pc.say('Docker is not running. Install or open Docker Desktop (https://www.docker.com/products/docker-desktop/), then run this again.')
    return 1
  }
  if (command === 'stop') {
    if (!existsSync(file)) { pc.say('Horology is not set up on this computer.'); return 1 }
    return compose(['stop'], true).code === 0 ? 0 : 1
  }

  // 1. Settings
  let text = readFileSync(existsSync(file) ? file : join(pc.root, 'ops/local/.env.example'), 'utf8')
  const save = changes => {
    text = writeSettings(text, changes)
    writeFileSync(file + '.new', text, {mode: 0o600})
    renameSync(file + '.new', file)
  }
  const values = readSettings(text)
  save(Object.fromEntries(PASSWORDS.filter(key => !values[key]).map(key => [key, randomBytes(32).toString('hex')])))
  chmodSync(file, 0o600)
  if (!values.NEON_DATABASE_URL) {
    pc.say(`Horology keeps its records in your own Neon database.\n\n1. Create a project at https://console.neon.tech\n2. Choose Connect and copy the connection string.\n3. Paste it after NEON_DATABASE_URL= in ${file}\n4. Run ./horology setup again.`)
    return 2
  }
  const graph = graphUrl(values.NEON_DATABASE_URL, readSettings(text).GRAPH_DB_PASSWORD)
  if (!graph) { pc.say(`NEON_DATABASE_URL in ${file} is not a full connection string. It starts with postgresql:// and includes a password.`); return 1 }
  save({GRAPH_DATABASE_URL: graph})

  // 2. Tables and the document graph
  pc.say('Starting the document graph. The first build can take a few minutes.')
  if (compose(['up', '-d', '--build', '--wait', 'document-graph'], true).code !== 0) {
    pc.say('\n' + hide(compose(['logs', '--no-color', '--tail', '15', 'migrate', 'document-graph']).out, readSettings(text)))
    pc.say(`The document graph did not start. The reason is above. If the port is in use, change HOROLOGY_GRAPH_PORT in ${file}.`)
    return 1
  }

  // 3. Skills
  const agents = [['claude', 'Claude Code'], ['codex', 'Codex']].map(([name, title]) => ({name, title, bin: pc.find(name)})).filter(agent => agent.bin)
  let failed = false
  for (const {name, title, bin} of agents) {
    const done = pc.run('node', [join(pc.root, 'scripts/ops/skills/install.mjs'), '--agent', name, ...(bin === name ? [] : ['--bin', bin])])
    if (done.code === 0) pc.say(`${title} has the Horology skills. Start a new session to use them.`)
    else { failed = true; pc.say(`${title} did not get the skills. They need Python 3.\n${done.out.trim()}`) }
  }

  // 4. What is left for the person
  const url = `http://127.0.0.1:${values.HOROLOGY_GRAPH_PORT || 8765}/mcp`
  const connect = {claude: bin => `${bin} mcp add --scope user --transport http horology-document-graph ${url}`, codex: bin => `${bin} mcp add horology-document-graph --url ${url}`}
  pc.say(`\nThe document graph is running at ${url}`)
  if (agents.length) pc.say(`\nConnect your agents, once:\n${agents.map(({name, bin}) => '  ' + connect[name](bin)).join('\n')}`)
  else pc.say('\nNeither Claude Code nor Codex is on this computer. Install one, then run this again.')
  pc.say(`\nThen set up your Pipeline's script (docs/runbook/setup/setup.md) and save the address above on the MCP page.`)
  return failed ? 1 : 0
}

function hide(text, values) {
  for (const [key, value] of Object.entries(values)) if (/PASSWORD|KEY|URL/.test(key) && value.length > 5) text = text.replaceAll(value, '***')
  return text.trim()
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2))
