// ./horology setup|status|stop|update|backup|help. Exit codes: 0 done, 1 failed, 2 waiting on a person.
import {existsSync, realpathSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs as parse} from 'node:util'
import {docker, GRAPH_UP} from './docker.mjs'
import {DEFAULTS, readEnv, readState, redact, replacePrivate, writeThenRename} from './files.mjs'
import {ABOUT, AGENTS, connection, getImages, ignoredByGit, mcpUrl, remember, start, STEPS} from './steps.mjs'
import {realWorld} from './world.mjs'

const COMPOSE = 'docker compose -p horology-local --env-file ops/local/.env -f ops/local/compose.yaml'
export const HELP = `./horology <command> [options]

  setup    Set Horology up on this computer. Run it again at any time, it continues where it stopped.
  status   Show what is running and connected.
  stop     Stop the services. Your data is kept.
  update   Get the newest images, update the database and restart.
  backup   Save a copy of the database in ops/local/backups/.
  help     Show this text.

Options
  --yes                Ask nothing. Steps that need you are reported as waiting.
  --json               Print one JSON result, for programs. Other text goes to stderr.
  --with-gateway       Also run the optional gateway for web research and other tools.
  --skip a,b           Leave out steps: ${Object.keys(STEPS).join(', ')}
  --only a,b           Run only these steps.
  --project NAME       A name for this install (default horology-local).
  --graph-port N       Port for the document graph (default 8765).
  --gateway-port N     Port for the gateway (default 8767).
  --env-file PATH      Settings file (default ops/local/.env).
  --state-file PATH    Progress file (default ops/local/.state.json).

Restore a backup
  This replaces the data in the database with the backup, so make a new backup first.
  On a new computer, run ./horology setup first. It makes the database logins the backup needs.
  Run these from this folder, with your own backup file name:
    ${COMPOSE} --profile gateway stop document-graph gateway
    ${COMPOSE} exec -T postgres psql -U horology_owner -d horology -v ON_ERROR_STOP=1 --single-transaction < ops/local/backups/FILE.sql
    ./horology setup --only services

Exit codes: 0 done, 1 failed, 2 waiting for you.`

const COMMANDS = {setup, status, stop, update, backup}

export function parseOptions(argv) {
  const {values, positionals} = parse({args: argv, allowPositionals: true, options: {
    yes: {type: 'boolean'}, json: {type: 'boolean'}, help: {type: 'boolean', short: 'h'}, 'with-gateway': {type: 'boolean'},
    skip: {type: 'string'}, only: {type: 'string'}, project: {type: 'string'}, 'graph-port': {type: 'string'},
    'gateway-port': {type: 'string'}, 'env-file': {type: 'string'}, 'state-file': {type: 'string'}
  }})
  const command = values.help || !positionals.length ? 'help' : positionals[0]
  if (positionals.length > 1 || (command !== 'help' && !Object.hasOwn(COMMANDS, command))) throw Error('Unknown command: ' + positionals.join(' ') + '. See ./horology help')
  const steps = name => {
    const list = (values[name] ?? '').split(',').map(s => s.trim()).filter(Boolean)
    for (const step of list) if (!Object.hasOwn(STEPS, step)) throw Error(`Unknown step ${step} in --${name}. The steps are ${Object.keys(STEPS).join(', ')}.`)
    return list
  }
  return {
    command, yes: values.yes, json: values.json, gateway: values['with-gateway'], skip: steps('skip'), only: steps('only'),
    project: values.project, graphPort: port(values['graph-port'], '--graph-port'), gatewayPort: port(values['gateway-port'], '--gateway-port'),
    envFile: values['env-file'], stateFile: values['state-file']
  }
}

function port(value, name) {
  if (value === undefined) return undefined
  if (!/^\d{4,5}$/.test(value) || Number(value) < 1024 || Number(value) > 65535) throw Error(name + ' must be a number from 1024 to 65535.')
  return Number(value)
}

function context(options, world) {
  const envFile = options.envFile ? resolve(options.envFile) : join(world.root, 'ops/local/.env')
  const stateFile = options.stateFile ? resolve(options.stateFile) : join(world.root, 'ops/local/.state.json')
  const state = readState(stateFile)
  const project = options.project ?? state.project ?? 'horology-local'
  if (!/^[a-z0-9][a-z0-9_-]{0,62}$/.test(project)) throw Error('--project must use only lowercase letters, digits, hyphens and underscores.')
  // Progress recorded for another project says nothing about this one.
  const mine = state.project === project ? state : {}
  const values = readEnv(envFile) || {}
  const ports = {
    graph: options.graphPort ?? port(values.HOROLOGY_GRAPH_PORT || DEFAULTS.HOROLOGY_GRAPH_PORT, 'HOROLOGY_GRAPH_PORT'),
    gateway: options.gatewayPort ?? port(values.HOROLOGY_GATEWAY_PORT || DEFAULTS.HOROLOGY_GATEWAY_PORT, 'HOROLOGY_GATEWAY_PORT')
  }
  if (ports.graph === ports.gateway) throw Error('The document graph and the gateway need different ports.')
  const ctx = {world, envFile, ports, state: mine, options: {...options, project}, gateway: Boolean(options.gateway || mine.gateway)}
  ctx.save = changes => {
    ctx.state = {...ctx.state, ...changes}
    replacePrivate(stateFile, JSON.stringify(ctx.state, null, 2) + '\n')
  }
  ctx.docker = docker(ctx)
  return ctx
}

const MARKS = {done: ['✓', 32], skipped: ['–', 2], waiting: ['!', 33], failed: ['✗', 31]}

function show(world, step) {
  const [mark, colour] = MARKS[step.status]
  world.say((world.colour ? `\x1b[${colour}m${mark}\x1b[0m` : mark) + ' ' + step.detail)
  if (step.next) world.say(step.next.split('\n').map(line => '    ' + line).join('\n'))
}

async function setup(ctx) {
  const {world, options} = ctx
  const chosen = Object.keys(STEPS).filter(name => (!options.only.length || options.only.includes(name)) && !options.skip.includes(name))
  world.say('This sets Horology up on this computer:\n' + chosen.map((name, i) => `  ${i + 1}. ${ABOUT[name]}`).join('\n') +
    '\n\nThe services run on this computer only, and your passwords stay in ' + ctx.envFile +
    '\nYou can stop with Ctrl+C and run it again later.\n')
  if (world.interactive && !/^(y|yes|)$/i.test(await world.ask('Start? [Y/n] '))) {
    return [{name: chosen[0] || 'setup', status: 'waiting', detail: 'Nothing was changed.', next: './horology setup'}]
  }
  const steps = []
  let stopped = ''
  for (const name of Object.keys(STEPS)) {
    let step
    if (!chosen.includes(name)) step = {status: 'skipped', detail: 'Left out as you asked.', next: ''}
    else if (stopped) step = {status: 'skipped', detail: `Not started, because "${ABOUT[stopped]}" failed.`, next: ''}
    else {
      world.say(ABOUT[name])
      try { step = await STEPS[name](ctx) } catch (error) {
        step = {status: 'failed', detail: redact(error.message, readEnv(ctx.envFile) || {}), next: './horology setup'}
      }
      show(world, step)
      // Only the first three are needed by what follows them.
      if (step.status === 'failed' && ['check', 'env', 'services'].includes(name)) stopped = name
    }
    steps.push({name, ...step})
  }
  return steps
}

async function status(ctx) {
  const {world, ports} = ctx
  const steps = []
  const add = (name, state, detail, next = '') => { steps.push({name, status: state, detail, next}); show(world, steps.at(-1)) }
  if (!existsSync(ctx.envFile)) {
    add('services', 'waiting', 'Horology is not set up on this computer yet.', './horology setup')
    return steps
  }
  ctx.gateway = true // so the gateway is listed too, if it is running
  const list = await ctx.docker.compose(['ps', '--format', '{{.Service}}: {{.Status}}'])
  const containers = list.out.trim().split('\n').filter(Boolean)
  if (list.code !== 0) add('services', 'failed', 'Docker did not answer.', 'Open Docker Desktop, then run ./horology status again.')
  else if (!containers.length) add('services', 'waiting', 'The services are stopped.', './horology setup')
  else add('services', 'done', 'Running services. ' + containers.join(', '))
  const up = GRAPH_UP.includes(await world.httpStatus(ports.graph)) && list.code === 0 && (await ctx.docker.portOwner(ports.graph)).ours
  if (up) add('graph', 'done', 'The document graph answers at ' + mcpUrl(ports.graph))
  else add('graph', 'waiting', 'Your document graph does not answer.', './horology setup')
  for (const program of Object.keys(AGENTS)) {
    if (!world.which(program, world.env)) { add(program, 'skipped', AGENTS[program] + ' is not on this computer.'); continue }
    const now = await connection(ctx, program, 'horology-document-graph', mcpUrl(ports.graph))
    if (now === 'same') add(program, 'done', AGENTS[program] + ' is connected.')
    else add(program, 'waiting', AGENTS[program] + (now === 'different' ? ' uses a document graph at another address.' : ' is not connected.'), './horology setup --only connect')
  }
  return steps
}

const one = (ctx, name, state, detail, next = '') => {
  const step = {name, status: state, detail, next}
  show(ctx.world, step)
  return [step]
}
const notSetUp = ctx => one(ctx, ctx.options.command, 'failed', 'The settings file is missing: ' + ctx.envFile, './horology setup')

async function stop(ctx) {
  if (!existsSync(ctx.envFile)) return notSetUp(ctx)
  ctx.gateway = true // so the gateway stops too, if it was ever started
  const result = await ctx.docker.compose(['stop'])
  return result.code === 0 ? one(ctx, 'stop', 'done', 'The services are stopped. Your data is kept.', 'Start them again with ./horology setup')
    : one(ctx, 'stop', 'failed', 'The services could not be stopped.', 'Check that Docker is running.')
}

async function saveBackup(ctx) {
  const path = join(ctx.world.root, 'ops/local/backups', new Date().toISOString().replace(/[:.]/g, '-') + '.sql')
  if (!await ignoredByGit(ctx, path)) throw Error('Git does not ignore ops/local/backups/, so no backup was written there.')
  let problem = ''
  const good = await writeThenRename(path, async fd => {
    const result = await ctx.docker.compose(['exec', '-T', 'postgres', 'pg_dump', '-U', 'horology_owner', '-d', 'horology', '--clean', '--if-exists'], {outFd: fd})
    problem = redact(result.err.trim(), readEnv(ctx.envFile) || {})
    return result.code === 0
  })
  if (!good) throw Error('The backup failed, and no file was kept. ' + (problem || 'Check that the services are running.'))
  return path
}

async function backup(ctx) {
  if (!existsSync(ctx.envFile)) return notSetUp(ctx)
  return one(ctx, 'backup', 'done', 'Saved ' + await saveBackup(ctx), 'It holds your private data. ./horology help says how to restore it.')
}

async function update(ctx) {
  const {world} = ctx
  if (!existsSync(ctx.envFile)) return notSetUp(ctx)
  if (!world.interactive) world.say('Tip: ./horology backup saves a copy of the database before an update.')
  else if (/^(y|yes|)$/i.test(await world.ask('Save a backup of the database first? [Y/n] '))) world.say('Saved ' + await saveBackup(ctx))
  if (!ctx.gateway) {
    // A running gateway is updated with the rest; one that was never asked for is not started.
    ctx.gateway = true
    const running = await ctx.docker.compose(['ps', '--services'])
    ctx.gateway = running.out.split(/\s+/).includes('gateway')
  }
  const problem = await getImages(ctx)
  if (problem) { show(world, problem); return [{name: 'update', ...problem}] }
  world.say('  Updating the database…')
  const migrate = await ctx.docker.compose(['run', '--rm', '-T', 'migrate'])
  if (migrate.code !== 0) {
    world.say(redact((migrate.out + migrate.err).trim().split('\n').slice(-15).join('\n'), readEnv(ctx.envFile) || {}))
    return one(ctx, 'update', 'failed', 'The database update failed. The reason is above.', './horology update')
  }
  const failure = await start(ctx)
  if (failure) { show(world, failure); return [{name: 'update', ...failure}] }
  remember(ctx)
  return one(ctx, 'update', 'done', 'Horology is up to date and running.', 'Refresh the skills with ./horology setup --only skills')
}

export async function main(argv, makeWorld = realWorld) {
  const json = argv.includes('--json')
  let world = makeWorld({json}), steps
  try {
    const options = parseOptions(argv)
    if (options.command === 'help') { world.say(HELP); if (json) world.result(JSON.stringify({ok: true, steps: []})); return 0 }
    world = makeWorld(options)
    steps = await COMMANDS[options.command](context(options, world))
  } catch (error) {
    steps = [{name: 'horology', status: 'failed', detail: error.message, next: './horology help'}]
    world.say(error.message)
  }
  const has = state => steps.some(step => step.status === state)
  const code = has('failed') ? 1 : has('waiting') ? 2 : 0
  if (json) world.result(JSON.stringify({ok: code === 0, steps}))
  else if (code === 2) world.say('\nSome steps are waiting for you. They are marked with ! above.')
  return code
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2))
