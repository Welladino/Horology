// npm run setup / npm run update for the Pipeline's Apps Script (runbook: docs/runbook/setup/setup.md).
//
//   npm run setup [-- --script-id <ID>] [-- --force]
//     Before the first update: connects this folder to your Pipeline's script (.clasp.json), runs the tests, pushes
//     the code and moves the web app deployment you made in Google to it, or creates one (access Anyone, from
//     src/appsscript.json). It then prints the address and a link that opens it on the Horology site.
//   npm run update [-- --deployment <ID>] [-- --force]
//     Runs the tests, pushes, and moves the existing deployment to a new version, so its address stays the same.
//
// The deployment ID is kept in .horology.json beside .clasp.json; both are ignored by Git.
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline/promises'
import {fileURLToPath} from 'node:url'
import {isMain, start} from '../../../scripts/setup/programs.mjs'

const here = fileURLToPath(new URL('..', import.meta.url))
export const files = {clasp: here + '.clasp.json', deployment: here + '.horology.json'}
const SCRIPT_ID = /^[A-Za-z0-9_-]{30,}$/
const DEPLOYMENT_ID = /^AKfy[A-Za-z0-9_-]+$/
const API_SETTINGS = 'https://script.google.com/home/usersettings'

export const release = () => JSON.parse(readFileSync(new URL('../../../release.json', import.meta.url), 'utf8')).release
export const site = () => /const BRIDGE_SITE = '([^']+)'/.exec(readFileSync(here + 'src/Bridge.js', 'utf8'))[1]
export const execUrl = id => 'https://script.google.com/macros/s/' + id + '/exec'
export const siteLink = (base, url) => base + '/app/#horology_script=' + encodeURIComponent(url)

// The first JSON value in clasp's output (a spinner may print before it).
export function parseJson(text) {
  const start = String(text).search(/[[{]/)
  if (start < 0) throw Error('clasp printed no JSON: ' + String(text).trim())
  return JSON.parse(String(text).slice(start))
}

// The web app deployment to update: the saved one, else the only versioned deployment (not @HEAD).
export function pickDeployment(list, saved) {
  if (saved && list.some(d => d.deploymentId === saved)) return saved
  const versioned = list.filter(d => d.versionNumber)
  if (versioned.length === 1) return versioned[0].deploymentId
  if (!versioned.length) return ''
  throw Error('This script has several deployments. Choose one with --deployment <ID>:\n' +
    versioned.map(d => '  ' + d.deploymentId + '  @' + d.versionNumber + (d.description ? '  ' + d.description : '')).join('\n'))
}

export function claspProblem(output) {
  if (/Apps Script API/i.test(output)) return 'Turn on the Apps Script API at ' + API_SETTINGS + ', wait a minute, then run this again.'
  if (/invalid_grant|invalid_rapt|not logged in|login/i.test(output)) return 'Sign clasp in again with: npx clasp login'
  return ''
}

function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return null }
}

// io: the outside world, replaced in tests.
export const realIo = {
  run(command, args, {capture = false} = {}) {
    const result = start(command, args, {cwd: here, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit'})
    return {code: result.status ?? 1, out: (result.stdout || '') + (result.stderr || '')}
  },
  async ask(question) {
    const rl = createInterface({input: process.stdin, output: process.stdout})
    try { return (await rl.question(question)).trim() } finally { rl.close() }
  },
  log: message => console.log(message),
  read: readJson,
  write: (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n'),
  exists: existsSync
}

const clasp = (io, args, capture = true) => io.run('npx', ['clasp', ...args], {capture})

function check(io, result, what) {
  if (result.code === 0) return result.out
  throw Error(what + ' failed.\n' + result.out.trim() + (claspProblem(result.out) ? '\n\n' + claspProblem(result.out) : ''))
}

function tests(io) {
  io.log('\nRunning the tests…')
  if (io.run('npm', ['test']).code !== 0) throw Error('The tests failed, so nothing was pushed. Fix them or pull the latest code, then run this again.')
}

function push(io, force) {
  io.log('Pushing the code…')
  const out = check(io, clasp(io, ['push', ...(force ? ['--force'] : [])]), 'clasp push')
  if (/Skipping push/i.test(out)) {
    throw Error('clasp did not push: the script\'s settings (appsscript.json) in Apps Script differ from this repository, ' +
      'for example after changing access in the Deploy dialog. Run the same command with -- --force to replace them with the repository\'s.')
  }
}

function deployments(io) {
  return parseJson(check(io, clasp(io, ['--json', 'list-deployments']), 'Listing deployments'))
}

export async function setup(options = {}, io = realIo) {
  const current = io.read(files.clasp)
  if (current?.scriptId && options.scriptId && current.scriptId !== options.scriptId && !options.force) {
    throw Error('This folder is already connected to script ' + current.scriptId + '. To connect another, run with -- --force.')
  }
  if (!/You are logged in/i.test(clasp(io, ['show-authorized-user']).out)) throw Error('clasp is not signed in. Run: npx clasp login')
  let scriptId = options.scriptId || (options.force ? '' : current?.scriptId) || ''
  if (!scriptId) {
    io.log('Open your copied Pipeline, then Extensions → Apps Script → Project Settings, and copy the Script ID.')
    scriptId = await io.ask('Script ID: ')
  }
  if (!SCRIPT_ID.test(scriptId)) throw Error('That doesn\'t look like a Script ID: it is a long code from Apps Script → Project Settings.')
  io.write(files.clasp, {scriptId, rootDir: 'src'})
  io.log('Connected this folder to script ' + scriptId + ' (.clasp.json).')
  tests(io)
  // A fresh copy keeps the Starter Pack's settings, so the repository's appsscript.json replaces them.
  push(io, true)
  const n = release()
  let deploymentId = pickDeployment(deployments(io), io.read(files.deployment)?.deploymentId)
  const reused = !!deploymentId
  if (deploymentId) {
    io.log('Updating the existing deployment…')
    check(io, clasp(io, ['--json', 'update-deployment', deploymentId, '-d', 'Horology release ' + n]), 'Updating the deployment')
  } else {
    io.log('Creating the web app deployment…')
    deploymentId = parseJson(check(io, clasp(io, ['--json', 'create-deployment', '-d', 'Horology release ' + n]), 'Creating the deployment')).deploymentId
  }
  if (!DEPLOYMENT_ID.test(String(deploymentId))) throw Error('clasp returned an unexpected deployment ID: ' + deploymentId)
  io.write(files.deployment, {deploymentId})
  const url = execUrl(deploymentId)
  io.log([
    '', 'Done: release ' + n + ' is deployed.', '',
    'Web app address:', '  ' + url, '',
    ...(reused ? ['The address is the one you already use. From now on, update with: npm run update', '', 'Open the workspace:'] : [
      'Finish in the Apps Script editor (https://script.google.com/d/' + scriptId + '/edit), once:',
      '  Choose checkBridgeAccount in the function list and Run; allow the access Google asks for.',
      'Then reload your Pipeline and choose Extensions → Horology → Open Horology workspace once,',
      'so the script records its Pipeline. Its button opens the workspace, or use this link:']),
    '  ' + siteLink(site(), url)
  ].join('\n'))
  return {scriptId, deploymentId, url}
}

export async function update(options = {}, io = realIo) {
  const current = io.read(files.clasp)
  if (!current?.scriptId) throw Error('This folder is not connected to a script yet. Run: npm run setup')
  tests(io)
  push(io, options.force)
  const saved = io.read(files.deployment)?.deploymentId
  const deploymentId = options.deployment || pickDeployment(deployments(io), saved)
  if (!deploymentId) throw Error('This script has no web app deployment yet. Run: npm run setup')
  const n = release()
  io.log('Moving deployment ' + deploymentId + ' to the new code…')
  const result = parseJson(check(io, clasp(io, ['--json', 'update-deployment', deploymentId, '-d', 'Horology release ' + n]), 'Updating the deployment'))
  if (deploymentId !== saved) io.write(files.deployment, {deploymentId})
  io.log('\nDone: your workspace script is release ' + n + (result.versionNumber ? ' (Apps Script version ' + result.versionNumber + ')' : '') +
    '. Its address is unchanged. Open the Set up page to check whether this release needs new tabs or columns.')
  return {deploymentId, versionNumber: result.versionNumber}
}

export function parseArgs(argv) {
  const options = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--force') options.force = true
    else if (argv[i] === '--script-id') options.scriptId = argv[++i]
    else if (argv[i] === '--deployment') options.deployment = argv[++i]
    else throw Error('Unknown option ' + argv[i])
  }
  return options
}

if (isMain(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2)
  const action = {setup, update}[command]
  if (!action) { console.error('Usage: node scripts/deploy.mjs setup|update [options]'); process.exit(2) }
  action(parseArgs(rest)).catch(error => { console.error('\n' + error.message); process.exit(1) })
}
