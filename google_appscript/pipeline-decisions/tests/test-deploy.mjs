// npm run setup / npm run update (scripts/deploy.mjs), with a fake clasp: nothing reaches Apps Script.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {files, setup, update, pickDeployment, parseJson, parseArgs, release, site} from '../scripts/deploy.mjs'

const SCRIPT = '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefghijklmnopq'
const DEPLOY = 'AKfycbTestDeployment_0123456789'

function fakeIo({stored = {}, list = [], push = 'Pushed 20 files.', tests = 0, answer = SCRIPT, login = 'You are logged in as someone.'} = {}) {
  const calls = [], logs = [], disk = {...stored}
  return {
    calls, logs, disk,
    run(command, args) {
      calls.push([command, ...args].join(' '))
      if (command === 'npm') return {code: tests, out: ''}
      const a = args.slice(1).join(' ')
      if (a === 'show-authorized-user') return {code: 0, out: login}
      if (a.startsWith('push')) return {code: 0, out: push}
      if (a === '--json list-deployments') return {code: 0, out: '⠋ Fetching\n' + JSON.stringify(list)}
      if (a.startsWith('--json create-deployment')) return {code: 0, out: JSON.stringify({deploymentId: DEPLOY, versionNumber: 1})}
      if (a.startsWith('--json update-deployment')) return {code: 0, out: JSON.stringify({deploymentId: args[3], versionNumber: 9})}
      return {code: 1, out: 'unexpected ' + a}
    },
    ask: async () => answer,
    log: m => logs.push(m),
    read: path => disk[path] ?? null,
    write: (path, value) => { disk[path] = value },
    exists: path => path in disk
  }
}

test('setup connects the folder, tests, force-pushes and creates the deployment', async () => {
  const io = fakeIo()
  const result = await setup({}, io)
  assert.deepEqual(io.disk[files.clasp], {scriptId: SCRIPT, rootDir: 'src'})
  assert.deepEqual(io.disk[files.deployment], {deploymentId: DEPLOY})
  assert.equal(result.url, 'https://script.google.com/macros/s/' + DEPLOY + '/exec')
  assert.deepEqual(io.calls, ['npx clasp show-authorized-user', 'npm test', 'npx clasp push --force',
    'npx clasp --json list-deployments', 'npx clasp --json create-deployment -d Horology release ' + release()])
  const out = io.logs.join('\n')
  assert.ok(out.includes(site() + '/app/#horology_script=' + encodeURIComponent(result.url)))
  assert.match(out, /checkBridgeAccount/)
})

test('setup reuses a deployment the script already has instead of making a second one', async () => {
  const io = fakeIo({list: [{deploymentId: 'AKfyHEAD'}, {deploymentId: DEPLOY, versionNumber: 3}]})
  await setup({}, io)
  assert.ok(io.calls.includes('npx clasp --json update-deployment ' + DEPLOY + ' -d Horology release ' + release()))
  assert.ok(!io.calls.some(c => c.includes('create-deployment')))
  assert.doesNotMatch(io.logs.join('\n'), /checkBridgeAccount/) // Google already asked for access when it was deployed
})

test('setup stops before pushing when the tests fail, clasp is signed out or the ID is wrong', async () => {
  let io = fakeIo({tests: 1})
  await assert.rejects(setup({}, io), /tests failed/)
  assert.ok(!io.calls.some(c => c.includes('push')))
  await assert.rejects(setup({}, fakeIo({login: 'Not logged in.'})), /npx clasp login/)
  io = fakeIo({answer: 'my-sheet'})
  await assert.rejects(setup({}, io), /Script ID/)
  assert.equal(io.disk[files.clasp], undefined)
})

test('setup will not silently switch a folder that is connected to another script', async () => {
  const io = fakeIo({stored: {[files.clasp]: {scriptId: 'X'.repeat(40), rootDir: 'src'}}})
  await assert.rejects(setup({scriptId: SCRIPT}, io), /already connected/)
  await setup({scriptId: SCRIPT, force: true}, io)
  assert.equal(io.disk[files.clasp].scriptId, SCRIPT)
})

test('update tests, pushes without force and moves the one deployment, keeping its address', async () => {
  const io = fakeIo({stored: {[files.clasp]: {scriptId: SCRIPT}}, list: [{deploymentId: 'AKfyHEAD'}, {deploymentId: DEPLOY, versionNumber: 67}]})
  const result = await update({}, io)
  assert.deepEqual(io.calls, ['npm test', 'npx clasp push', 'npx clasp --json list-deployments',
    'npx clasp --json update-deployment ' + DEPLOY + ' -d Horology release ' + release()])
  assert.deepEqual(result, {deploymentId: DEPLOY, versionNumber: 9})
  assert.deepEqual(io.disk[files.deployment], {deploymentId: DEPLOY})
})

test('update explains a skipped push and a missing setup', async () => {
  const io = fakeIo({stored: {[files.clasp]: {scriptId: SCRIPT}}, push: 'Skipping push.'})
  await assert.rejects(update({}, io), /-- --force/)
  assert.ok(!io.calls.some(c => c.includes('update-deployment')))
  await assert.rejects(update({}, fakeIo()), /npm run setup/)
})

test('choosing the deployment', () => {
  const list = [{deploymentId: 'AKfyHEAD'}, {deploymentId: 'AKfyA', versionNumber: 2}, {deploymentId: 'AKfyB', versionNumber: 5, description: 'old'}]
  assert.equal(pickDeployment(list, 'AKfyB'), 'AKfyB')
  assert.throws(() => pickDeployment(list, ''), /several deployments[\s\S]*AKfyB  @5  old/)
  assert.equal(pickDeployment([{deploymentId: 'AKfyHEAD'}], ''), '')
  assert.deepEqual(parseJson('⠋ working\n[{"a":1}]'), [{a: 1}])
  assert.deepEqual(parseArgs(['--script-id', 'S', '--force']), {scriptId: 'S', force: true})
  assert.throws(() => parseArgs(['--nope']), /Unknown option/)
})
