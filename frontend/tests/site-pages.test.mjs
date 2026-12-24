// Reading pages (pages.mjs): the blog and the privacy page, and the top bar every page shares.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {AGENT_GUIDE, REF, generate, readPosts, readSetup, render, slugify, topBar} from '../pages.mjs'

const out = mkdtempSync(join(tmpdir(), 'horology-pages-')) + '/'
const {files} = generate(out)
test.after(() => rmSync(out, {recursive: true}))
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const all = {...files, 'index.html': index.replace('<!--site-top-->', topBar('home'))}

const ROUTES = new Set(['/', '/demo/', '/app/', '/landing.css', '/home.css'])
const ids = html => new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]))

test('every link on the site goes to a page that exists, and to a heading that exists', () => {
  const problems = []
  for (const [path, html] of Object.entries(all)) {
    for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
      if (/^(https?:|mailto:)/.test(href)) continue
      const [target, anchor] = href.split('#')
      if (!target) { if (!ids(html).has(anchor)) problems.push(`${path}: #${anchor}`); continue }
      if (ROUTES.has(target)) continue
      const page = files[target.replace(/^\//, '') + 'index.html']
      if (!page) problems.push(`${path}: ${href}`)
      else if (anchor && !ids(page).has(anchor)) problems.push(`${path}: ${href} (no such heading)`)
    }
  }
  assert.deepEqual(problems, [])
})

test('the pages load only the site\'s own scripts and no inline style, which the site\'s security policy would block', () => {
  for (const [path, html] of Object.entries(all)) {
    // Two small scripts from the site itself: the setup pages' copy button and the landing page's movement.
    const own = path === 'index.html' ? '<script src="/home.js" defer>' : '<script src="/copy.js" defer>'
    const scripts = (html.match(/<script[^>]*>/gi) || []).filter(tag => tag !== own)
    assert.deepEqual(scripts, [], path)
    assert.ok(!/\sstyle="|\son[a-z]+="/i.test(html), path)
    assert.match(html, /<header class="top">/, path)
  }
  assert.ok(index.includes('<!--site-top-->') && index.includes('<!--site-foot-->'))
})

test('the landing page has every part its script moves', () => {
  const script = readFileSync(new URL('../public/home.js', import.meta.url), 'utf8')
  const parts = [...new Set([...script.matchAll(/\[(data-[a-z]+)\]/g)].map(m => m[1]))]
  assert.ok(parts.length >= 6)
  for (const part of parts) assert.match(index, new RegExp(' ' + part + '[ =>]'), part)
  assert.deepEqual([...index.matchAll(/class="sheet" data-slot="(\d)"/g)].map(m => m[1]).sort().join(''), '01234567', 'one card for each place in the moving row')
  assert.equal((index.match(/ data-line="/g) || []).length, 2)
})

test('the top bar has Blog and Demo, with GitHub as an icon last', () => {
  const bar = topBar('blog')
  const links = [...bar.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1])
  assert.deepEqual(links, ['/', '/blog/', '/demo/', '/setup/', 'https://github.com/Welladino/Horology'])
  assert.match(bar, /aria-label="Horology on GitHub"[^>]*><svg/)
  assert.match(bar, /href="\/blog\/" aria-current="page"/)
  assert.ok(index.includes('href="/app/">Open workspace</a>'), 'Open workspace is a link in the hero')
})

test('posts have a title and description, unique addresses, and a diagram each', () => {
  const posts = readPosts()
  assert.ok(posts.length >= 3)
  for (const p of posts) assert.match(files['blog/' + p.slug + '/index.html'], /<figure class="fig dg[ "]/, p.slug)
  assert.equal(new Set(posts.map(p => p.slug)).size, posts.length)
  // A stray closing tag from a post's HTML would close the article column early.
  for (const p of posts) {
    const html = files['blog/' + p.slug + '/index.html']
    for (const tag of ['div', 'figure', 'section'])
      assert.equal((html.match(new RegExp('<' + tag + '[ >]', 'g')) || []).length, (html.match(new RegExp('</' + tag + '>', 'g')) || []).length, p.slug + ': ' + tag)
  }
})

test('links from posts to the repository point at files that exist', () => {
  for (const p of readPosts())
    for (const [, , path] of p.body.matchAll(/https:\/\/github\.com\/Welladino\/Horology\/(blob|tree)\/main\/([^)"#\s]+)/g))
      assert.ok(existsSync(new URL('../../' + path, import.meta.url)), p.slug + ': ' + path)
})

test('the agent guide covers the whole setup, from git clone to updating, and every way in leads to the setup page', () => {
  const setup = readFileSync(new URL('../../' + AGENT_GUIDE, import.meta.url), 'utf8')
  for (const step of ['git clone https://github.com/Welladino/Horology.git', 'npm run setup', 'checkBridgeAccount', 'installTriggers', 'npm run update'])
    assert.ok(setup.includes(step), step)
  assert.ok(index.includes('href="/setup/">Set up your own</a>'))
  assert.ok(files['blog/index.html'].includes('href="/setup/"'))
  assert.match(all['index.html'].replace('<!--site-foot-->', ''), /href="\/setup\/"/)
})

test('the setup page has a card for each prompt, and each prompt has its own page with the prompt and what happens', () => {
  const {layers} = readSetup(), setup = files['setup/index.html']
  const guide = readFileSync(new URL('../../' + AGENT_GUIDE, import.meta.url), 'utf8')
  assert.ok(layers.length >= 2)
  for (const layer of layers) {
    assert.ok(setup.includes('href="/setup/' + layer.id + '/"'), layer.id + ': a card on /setup/')
    const html = files['setup/' + layer.id + '/index.html']
    assert.ok(html, layer.id + ': its page')
    assert.ok(html.includes('data-copy="' + layer.id + '-prompt"'), layer.id + ': copy button')
    assert.equal((html.match(/<li class="is-/g) || []).length, layer.flow.length, layer.id + ': one row per step')
    assert.ok(!html.slice(html.indexOf('sp-more')).includes('href="/setup/' + layer.id + '/"'), layer.id + ': not listed among the other prompts')
    assert.ok(layer.prompt.includes(AGENT_GUIDE), layer.id + ': the prompt names the agent guide')
    assert.equal(layer.flow.at(-1).who, 'end', layer.id + ': the flow ends with its result')
    const section = layer.prompt.match(/"([^"]+)" section/)
    if (section) assert.ok(guide.includes('\n## ' + section[1] + '\n'), layer.id + ': the guide has a section ' + section[1])
  }
})

test('the starter prompt names the agent guide, which exists, and the setup pages link to it on GitHub', () => {
  const [first] = readSetup().layers
  assert.ok(first.prompt.includes('https://github.com/Welladino/Horology'))
  assert.ok(existsSync(new URL('../../' + AGENT_GUIDE, import.meta.url)))
  assert.ok(!files['setup/agent/index.html'])
  assert.ok(files['setup/index.html'].includes('href="https://github.com/Welladino/Horology/blob/' + REF + '/' + AGENT_GUIDE + '"'))
  assert.ok(existsSync(new URL('../public/copy.js', import.meta.url)))
})

test('blog posts the workspace links to exist', () => {
  for (const view of ['Guide.vue', 'Setup.vue']) {
    const text = readFileSync(new URL('../src/views/' + view, import.meta.url), 'utf8')
    const slugs = [...text.matchAll(/\['([a-z-]+)','[^']+',/g)].map(m => m[1]).concat([...text.matchAll(/\/blog\/([a-z-]+)\//g)].map(m => m[1]))
    for (const slug of slugs.filter(x => x.includes('-'))) assert.ok(files['blog/' + slug + '/index.html'], view + ': ' + slug)
  }
})

test('old addresses redirect to pages that exist', () => {
  const lines = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8').split('\n').filter(l => l && !l.startsWith('#'))
  for (const line of lines) {
    const [, to] = line.split(/\s+/)
    if (to.startsWith('https://github.com/Welladino/Horology/blob/main/')) {
      assert.ok(existsSync(new URL('../../' + to.split('/blob/main/')[1].split('#')[0], import.meta.url)), to)
      continue
    }
    const [target, anchor] = to.split('#')
    const page = files[target.replace(/^\//, '') + 'index.html']
    assert.ok(page, to)
    if (anchor) assert.ok(ids(page).has(anchor), to)
  }
})

test('headings get anchors and tables scroll', () => {
  assert.equal(slugify('1. Copy the Pipeline'), '1-copy-the-pipeline')
  const html = render('## A\n\n## A\n\n| x |\n|---|\n| 1 |\n')
  assert.match(html, /id="a"[\s\S]*id="a-1"/)
  assert.match(html, /<div class="table"><table>/)
})
