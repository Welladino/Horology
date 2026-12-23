// The slim icon plugin (icons.mjs) and the size budget (size-budget.mjs).
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {usedIcons, iconModule} from '../icons.mjs'
import {measure} from '../size-budget.mjs'

const src = new URL('../src', import.meta.url).pathname

test('every icon the source imports has regular, bold and fill SVGs', () => {
  const names = usedIcons(src)
  assert.ok(names.includes('PhArrowClockwise') && names.length > 20)
  const code = iconModule(names) // throws when an SVG is missing
  for (const name of names) assert.match(code, new RegExp(`export const ${name} = `))
  assert.ok(!code.includes('duotone') && !code.includes('"thin"'))
})

test('an icon name with no SVG fails the build', () => {
  assert.throws(() => iconModule(['PhNoSuchIconAnywhere']), /no regular SVG/)
})

test('multi-word and numbered icon names map to Phosphor file names', () => {
  assert.match(iconModule(['PhNumberCircleOne', 'PhArrowUpRight']), /export const PhNumberCircleOne/)
})

function site(files) {
  const dist = mkdtempSync(join(tmpdir(), 'horology-size-'))
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(dist, path, '..'), {recursive: true})
    writeFileSync(join(dist, path), body)
  }
  return dist
}
const noise = n => Array.from({length: n}, (_, i) => ((i * 2654435761) >>> 0).toString(36)).join('')

test('the size budget counts what a page loads first, compressed', () => {
  const dist = site({
    'index.html': '<script type="module" src="/assets/main.js"></script><link rel="stylesheet" href="/assets/main.css">',
    'assets/main.js': noise(4000), 'assets/main.css': 'a{}', 'assets/Later.js': noise(20000)
  })
  const {pages, problems} = measure(dist, {pages: {}, pageDefault: 10000, fileRaw: 500000})
  assert.deepEqual(pages[0].parts.map(([name]) => name), ['index.html', 'assets/main.js', 'assets/main.css'])
  assert.equal(problems.length, 1)
  assert.match(problems[0], /index.html: first load/)
})

test('the size budget refuses one oversized file, even one loaded later', () => {
  const dist = site({'index.html': '<p>hi</p>', 'assets/Later.js': 'x'.repeat(600)})
  const {problems} = measure(dist, {pages: {}, pageDefault: 10000, fileRaw: 500})
  assert.deepEqual(problems, ['assets/Later.js: 0.6 kB before compression; the limit for one file is 0.5 kB'])
})
