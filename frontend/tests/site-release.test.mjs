// The site's release check (src/features/release.js) and release.json.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

globalThis.__HOROLOGY_RELEASE__ = 5
const {SITE_RELEASE, UPDATE_PROMPT, releaseState} = await import('../src/features/release.js')
const release = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')).release

test('the site works with the current script release and the one before, not older', () => {
  assert.equal(SITE_RELEASE, 5)
  assert.equal(releaseState(5), 'current')
  assert.equal(releaseState(6), 'current')
  assert.equal(releaseState(4), 'behind')
  assert.equal(releaseState(3), 'too-old')
  assert.equal(releaseState(undefined, 1), 'behind') // scripts before release 1 report no release
  assert.equal(releaseState(undefined, 2), 'too-old')
})

test('the script and the site carry the release in release.json', () => {
  const current = release('../../release.json')
  assert.ok(Number.isInteger(current) && current >= 1)
  const bridge = readFileSync(new URL('../../google_appscript/pipeline-decisions/src/Bridge.js', import.meta.url), 'utf8')
  assert.match(bridge, new RegExp('const HOROLOGY_RELEASE = ' + current + ';'))
  assert.match(readFileSync(new URL('../../docs/RELEASES.md', import.meta.url), 'utf8'), new RegExp('## Release ' + current + ' '))
})

test('the update prompt is the same in the workspace, the site and the agent runbook', () => {
  for (const file of ['../content/setup-guide.md', '../../docs/runbook/setup/agent_setup.md']) {
    const text = readFileSync(new URL(file, import.meta.url), 'utf8')
    assert.ok(text.includes(UPDATE_PROMPT), file)
    assert.match(text, /^## Updating$|^# Keep it up to date$/m)
  }
})
