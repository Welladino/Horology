// The setup steps. Each looks at what is really there, does only what is missing, and returns {status, detail, next}.
import {existsSync, readFileSync} from 'node:fs'
import {isAbsolute, join, relative} from 'node:path'
import {GATEWAY_UP, GRAPH_UP} from './docker.mjs'
import {createPrivate, DB_PASSWORDS, makePrivate, missingKeys, parseEnv, readEnv, redact, replacePrivate, setKeys, sha256} from './files.mjs'

const GRAPH = 'horology-document-graph'
export const AGENTS = {claude: 'Claude Code', codex: 'Codex'}
const WORKSPACE = /^[a-z][a-z0-9-]{0,62}$/
const SCRIPT_ID = /^[A-Za-z0-9_-]{30,}$/

const done = (detail, next = '') => ({status: 'done', detail, next})
const skipped = (detail, next = '') => ({status: 'skipped', detail, next})
const waiting = (detail, next = '') => ({status: 'waiting', detail, next})
const failed = (detail, next = '') => ({status: 'failed', detail, next})

export const mcpUrl = port => `http://127.0.0.1:${port}/mcp`

// Several results become one: the worst status wins.
function combine(results) {
  const status = ['failed', 'waiting', 'done', 'skipped'].find(s => results.some(r => r.status === s)) || 'skipped'
  return {status, detail: results.map(r => r.detail).join(' '), next: results.map(r => r.next).filter(Boolean).join('\n')}
}

async function yes(ctx, question) {
  if (!ctx.world.interactive) return true
  return /^(y|yes|)$/i.test(await ctx.world.ask(question + ' [Y/n] '))
}

const PYTHON = 'Install Python 3 from https://www.python.org/downloads/'
// Runs it, because macOS has a python3 that only offers to install the real one.
const hasPython = async ({world}) => Boolean(world.which('python3', world.env)) &&
  (await world.run('python3', ['--version'], {env: world.env})).code === 0

async function check(ctx) {
  const {world, docker, ports, gateway} = ctx
  if (Number(world.nodeVersion.split('.')[0]) < 20) return failed('Node.js 20 or newer is needed, this computer has ' + world.nodeVersion + '.', 'Update it from https://nodejs.org')
  if (!world.which('docker', world.env)) return failed('Docker is not installed.', 'Install Docker Desktop from https://www.docker.com/products/docker-desktop/ and open it, then run this again.')
  if ((await docker.run(['info', '--format', '{{.ServerVersion}}'])).code !== 0) return failed('Docker is installed but not running.', 'Open Docker Desktop, wait until it says it is running, then run this again.')
  const version = await docker.run(['compose', 'version', '--short'])
  if (version.code !== 0 || Number(/\d+/.exec(version.out)?.[0] || 0) < 2) return failed('Docker Compose version 2 or newer is needed.', 'Update Docker Desktop, then run this again.')
  for (const [port, flag] of [[ports.graph, '--graph-port'], ...(gateway ? [[ports.gateway, '--gateway-port']] : [])]) {
    if (await world.portFree(port)) continue
    const owner = await docker.portOwner(port)
    if (owner.ours) continue
    let free = port + 1
    while (free < 65535 && (Object.values(ports).includes(free) || !await world.portFree(free))) free++
    const who = owner.container ? `the container ${owner.container}, perhaps an earlier manual install. It was left running` : 'another program'
    return failed(`Port ${port} is in use by ${who}.`, `./horology setup ${flag} ${free}`)
  }
  if (!await hasPython(ctx)) return done('Node.js, Docker and the ports are ready. Python 3 is missing, and only the skills step needs it.', PYTHON)
  return done('Node.js, Docker and the ports are ready.')
}

export async function ignoredByGit(ctx, path) {
  const inside = relative(ctx.world.root, path)
  if (inside.startsWith('..') || isAbsolute(inside)) return true
  // 0 = ignored, 1 = not ignored, anything else = not a Git folder or no Git, so nothing can be committed.
  return (await ctx.world.run('git', ['check-ignore', '-q', '--', path], {cwd: ctx.world.root})).code !== 1
}

async function env(ctx) {
  const {world, envFile, options, docker} = ctx
  if (!await ignoredByGit(ctx, envFile)) return failed(`Git does not ignore ${envFile}, so passwords could be committed. Nothing was written.`, 'Choose a file outside the repository with --env-file, or add this one to .gitignore.')
  const existed = existsSync(envFile)
  const example = join(world.root, 'ops/local/.env.example')
  const before = existed ? readFileSync(envFile, 'utf8') : existsSync(example) ? readFileSync(example, 'utf8') : ''
  const values = parseEnv(before)
  if (DB_PASSWORDS.some(key => !values[key]) && await docker.volumeExists()) {
    return failed(`A Horology database already exists for ${options.project}, but ${existed ? 'a password is missing from' : 'its settings file is missing:'} ${envFile}. New passwords would not open that database, so nothing was changed.`,
      'Put the original settings file back, or start a separate install with --project NAME.')
  }
  const changes = missingKeys(values)
  if (options.graphPort && values.HOROLOGY_GRAPH_PORT !== String(options.graphPort)) changes.HOROLOGY_GRAPH_PORT = options.graphPort
  if (options.gatewayPort && values.HOROLOGY_GATEWAY_PORT !== String(options.gatewayPort)) changes.HOROLOGY_GATEWAY_PORT = options.gatewayPort
  if (!existed && world.interactive) {
    const name = await world.ask('A short name for your workspace, in lowercase letters, digits and hyphens [my-workspace]: ')
    if (name) changes.HOROLOGY_WORKSPACE = name
  }
  if (!WORKSPACE.test(changes.HOROLOGY_WORKSPACE || values.HOROLOGY_WORKSPACE)) return failed('The workspace name must start with a letter and use only lowercase letters, digits and hyphens.', existed ? 'Correct HOROLOGY_WORKSPACE in ' + envFile : './horology setup')
  if (!existed) {
    createPrivate(envFile, setKeys(before, changes))
    return done('Made new private passwords in ' + envFile + '. Keep this file, it opens your database.')
  }
  makePrivate(envFile)
  if (!Object.keys(changes).length) return done('Your settings file is complete.')
  replacePrivate(envFile, setKeys(before, changes))
  return done('Updated ' + Object.keys(changes).join(', ') + ' in ' + envFile + '. Everything else is as it was.')
}

// Downloads the images, or builds them here when they can't be downloaded.
export async function getImages(ctx) {
  const {world, docker} = ctx
  world.say('  Downloading Horology…')
  const pull = await docker.compose(['pull'])
  let ready = pull.code === 0 && !/must be built from source/i.test(pull.out + pull.err)
  if (ready) {
    const images = await docker.compose(['config', '--images'])
    const names = images.out.trim().split('\n').filter(Boolean)
    ready = images.code === 0 && names.length > 0 && (await docker.run(['image', 'inspect', '--format', '{{.Id}}', ...names])).code === 0
  }
  if (ready) return null
  world.say('  Ready-made images are not available, so they are being built on this computer. This can take several minutes.')
  // A person sees Docker's live progress. Otherwise only the end of it, and only when it fails.
  const build = await docker.compose(['build'], {show: world.interactive})
  if (build.code !== 0 && !world.interactive) world.say(redact((build.out + build.err).trim().split('\n').slice(-20).join('\n'), readEnv(ctx.envFile) || {}))
  return build.code === 0 ? null : failed('Building the images failed. The reason is in the lines above.', 'Check your internet connection and free disk space, then run ./horology setup again.')
}

export async function start(ctx) {
  const {world, docker, ports, gateway} = ctx
  const services = ['migrate', 'document-graph', ...(gateway ? ['gateway'] : [])]
  const problem = async what => {
    const lines = await docker.logs(services)
    if (lines) world.say(lines)
    return failed(what, 'Run ./horology setup again. If it keeps failing, the lines above say why.')
  }
  world.say('  Starting the database and the document graph…')
  const up = await docker.compose(['up', '-d', '--no-build'])
  if (up.code !== 0) {
    world.say(redact(up.err.trim().split('\n').slice(-8).join('\n'), readEnv(ctx.envFile) || {}))
    return problem('The services did not start.')
  }
  if (!await docker.waitFor(ports.graph, GRAPH_UP)) return problem('The document graph started but does not answer.')
  if (gateway && !await docker.waitFor(ports.gateway, GATEWAY_UP)) return problem('The gateway started but does not answer.')
  return null
}

const fingerprint = ctx => sha256(readFileSync(ctx.envFile, 'utf8') + '\0' + ctx.gateway)

export async function running(ctx) {
  const {world, docker, ports, gateway} = ctx
  if (!GRAPH_UP.includes(await world.httpStatus(ports.graph)) || !(await docker.portOwner(ports.graph)).ours) return false
  return !gateway || (GATEWAY_UP.includes(await world.httpStatus(ports.gateway)) && (await docker.portOwner(ports.gateway)).ours)
}

export function remember(ctx) {
  ctx.save({project: ctx.options.project, gateway: ctx.gateway, started: fingerprint(ctx)})
}

async function services(ctx) {
  if (!existsSync(ctx.envFile)) return failed('The settings file is missing: ' + ctx.envFile, './horology setup')
  const where = 'at ' + mcpUrl(ctx.ports.graph)
  if (ctx.state.started === fingerprint(ctx) && await running(ctx)) return done('The document graph is already running ' + where)
  const problem = await getImages(ctx) || await start(ctx)
  if (problem) return problem
  remember(ctx)
  return done('The document graph is running ' + where)
}

// 'none', 'same', 'different' or 'unknown': what a program already has under this connector name.
export async function connection(ctx, program, name, url) {
  const result = await ctx.world.run(ctx.world.which(program, ctx.world.env), ['mcp', 'get', name], {cwd: ctx.world.root, env: ctx.world.env})
  const text = result.out + result.err
  if (result.code !== 0) return /no mcp server|not found/i.test(text) ? 'none' : 'unknown'
  const found = /https?:\/\/[^\s"',]+/.exec(text)?.[0]
  const plain = address => address.replace('//localhost', '//127.0.0.1').replace(/\/$/, '')
  return found && plain(found) === plain(url) ? 'same' : 'different'
}

const addArgs = {
  claude: (name, url) => ['mcp', 'add', '--scope', 'user', '--transport', 'http', name, url],
  codex: (name, url) => ['mcp', 'add', name, '--url', url]
}

async function connectGraph(ctx, program) {
  const label = AGENTS[program], url = mcpUrl(ctx.ports.graph), command = ctx.world.which(program, ctx.world.env)
  const add = [command, ...addArgs[program](GRAPH, url)].join(' ')
  const now = await connection(ctx, program, GRAPH, url)
  if (now === 'same') return done(label + ' is already connected.')
  if (now === 'different') return waiting(`${label} already has ${GRAPH} at another address, which was left alone.`, `To use this one instead:\n${command} mcp remove ${GRAPH}\n${add}`)
  if (now === 'unknown') return waiting(`${label} could not say which connectors it has, so nothing was changed.`, add)
  if (!await yes(ctx, `Connect ${label} to your document graph?`)) return skipped(label + ' was not connected.', add)
  const result = await ctx.world.run(command, addArgs[program](GRAPH, url), {cwd: ctx.world.root, env: ctx.world.env})
  return result.code === 0 ? done(label + ' is connected. Restart it if it is open.') : failed(label + ' did not accept the connection.', add)
}

async function connectGateway(ctx, program) {
  const url = mcpUrl(ctx.ports.gateway)
  if (await connection(ctx, program, 'horology', url) === 'same') return done(AGENTS[program] + ' has the gateway.')
  // The token would be visible in the process list, so the person adds it.
  return waiting(`${AGENTS[program]} needs the gateway added by you, because it uses a private token. The token is GATEWAY_TOKEN in ${ctx.envFile}.`,
    program === 'claude'
      ? `claude mcp add --scope user --transport http horology ${url} --header "Authorization: Bearer <GATEWAY_TOKEN>"`
      : `${ctx.world.which(program, ctx.world.env)} mcp add horology --url ${url} --bearer-token-env-var HOROLOGY_GATEWAY_TOKEN\nThen set HOROLOGY_GATEWAY_TOKEN to that token wherever you start Codex.`)
}

const installed = ctx => Object.keys(AGENTS).filter(program => ctx.world.which(program, ctx.world.env))

async function connect(ctx) {
  const programs = installed(ctx)
  if (!programs.length) return skipped('Neither Claude Code nor Codex is on this computer.', 'Install one, then run ./horology setup again.')
  const results = []
  for (const program of programs) {
    results.push(await connectGraph(ctx, program))
    if (ctx.gateway) results.push(await connectGateway(ctx, program))
  }
  return combine(results)
}

async function skills(ctx) {
  const programs = installed(ctx)
  if (!programs.length) return skipped('Neither Claude Code nor Codex is on this computer.')
  if (!await hasPython(ctx)) return waiting('Python 3 is needed to install the skills.', PYTHON + '\nThen run ./horology setup --only skills')
  const installer = join(ctx.world.root, 'scripts/ops/skills/install.mjs')
  const results = []
  for (const program of programs) {
    const label = AGENTS[program]
    const bin = ctx.world.which(program, ctx.world.env)
    const command = `node scripts/ops/skills/install.mjs --agent ${program}` + (bin === program ? '' : ' --bin ' + bin)
    if (!await yes(ctx, `Install or refresh the Horology skills in ${label}? This also turns back on any Horology skill you switched off.`)) { results.push(skipped(label + ' skills were not installed.', command)); continue }
    ctx.world.say(`  Installing skills in ${label}…`)
    const result = await ctx.world.run('node', [installer, '--agent', program, '--json', ...(bin === program ? [] : ['--bin', bin])], {cwd: ctx.world.root, env: ctx.world.env})
    if (result.code === 0) results.push(done(label + ' has the Horology skills, and any you had switched off are on again. Start a new session to use them.'))
    else if (result.code === 3) results.push(skipped(label + ' is not on this computer.'))
    else {
      let detail = ''
      try { detail = ' ' + redact(JSON.parse(result.out).detail || '', readEnv(ctx.envFile) || {}) } catch { /* no report */ }
      results.push(failed(`${label} skills were not installed.${detail}`, command))
    }
  }
  return combine(results)
}

const readJson = path => { try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return null } }

async function script(ctx) {
  const {world} = ctx
  const folder = join(world.root, 'google_appscript/pipeline-decisions')
  if (readJson(join(folder, '.horology.json'))?.deploymentId) return done('Your Apps Script is already deployed.', 'To move it to newer code: cd google_appscript/pipeline-decisions && npm run update')
  const connected = Boolean(readJson(join(folder, '.clasp.json'))?.scriptId)
  const next = 'cd google_appscript/pipeline-decisions && npm install && npx clasp login && npm run setup' + (connected ? '' : ' -- --script-id <SCRIPT_ID>')
  const guide = [
    '1. Copy the starter Pipeline into your own Google Drive.',
    '2. In your copy, open Extensions > Apps Script, then Project Settings, and find the Script ID.',
    '3. Turn on the Apps Script API at https://script.google.com/home/usersettings',
    '4. Sign in to Google with clasp, the tool that sends the code (clasp login).'
  ].join('\n')
  if (!world.interactive) return waiting('Your Google Sheet needs its script, and only you can sign in to Google.', guide + '\nThen run:\n' + next)
  world.say(guide)
  let scriptId = ''
  if (!connected) {
    scriptId = await world.ask('Script ID (press Enter to do this later): ')
    if (!scriptId) return waiting('The Apps Script is left for later.', next)
    if (!SCRIPT_ID.test(scriptId)) return waiting('That does not look like a Script ID. It is a long code in Project Settings.', './horology setup --only script')
  } else if (!await yes(ctx, 'Send the code to your Apps Script now?')) return waiting('The Apps Script is left for later.', next)
  const go = (command, args) => world.run(command, args, {cwd: folder, env: world.env, show: true, input: true})
  if ((await go('npm', ['install'])).code !== 0) return failed('npm install failed in ' + folder, './horology setup --only script')
  const user = await world.run('npx', ['clasp', 'show-authorized-user'], {cwd: folder, env: world.env})
  if (!/You are logged in/i.test(user.out + user.err)) {
    world.say('  Your browser opens so you can sign in to Google.')
    if ((await go('npx', ['clasp', 'login'])).code !== 0) return waiting('The Google sign-in was not finished.', './horology setup --only script')
  }
  const result = await go('npm', ['run', 'setup', ...(scriptId ? ['--', '--script-id', scriptId] : [])])
  return result.code === 0 ? done('Your Apps Script is deployed. Follow the two steps printed above in its editor.') : failed('The Apps Script was not deployed. The reason is above.', './horology setup --only script')
}

async function finish(ctx) {
  return done('Two pages in your Horology workspace complete the setup.',
    `MCP page: save ${mcpUrl(ctx.ports.graph)} as the document graph address. It works only on this computer.\n` +
    'Set up page: run the checks and follow anything it marks as missing.\n' +
    `Tracking agent runs works now. Searching documents also needs an OpenRouter key: type it after OPENROUTER_API_KEY= in ${ctx.envFile}, then run ./horology setup --only services`)
}

export const STEPS = {check, env, services, connect, skills, script, finish}
export const ABOUT = {
  check: 'Check this computer', env: 'Make private passwords', services: 'Start the database and document graph',
  connect: 'Connect Claude Code and Codex', skills: 'Install the Horology skills', script: 'Set up your Google Sheet script', finish: 'Finish in your workspace'
}
