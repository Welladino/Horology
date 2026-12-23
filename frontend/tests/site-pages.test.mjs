// Reading pages (pages.mjs): the blog and the privacy page, and the top bar every page shares.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {KINDS, generate, readPosts, render, slugify, topBar} from '../pages.mjs'

const out = mkdtempSync(join(tmpdir(), 'horology-pages-')) + '/'
const {files} = generate(out)
test.after(() => rmSync(out, {recursive: true}))
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const all = {...files, 'index.html': index.replace('<!--site-top-->', topBar('home'))}

const ROUTES = new Set(['/', '/demo/', '/app/', '/landing.css'])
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

test('the pages load no script and no inline style, which the site\'s security policy would block', () => {
  for (const [path, html] of Object.entries(all)) {
    assert.ok(!/<script|\sstyle="|\son[a-z]+="/i.test(html), path)
    assert.match(html, /<header class="top">/, path)
  }
  assert.ok(index.includes('<!--site-top-->') && index.includes('<!--site-foot-->'))
})

test('the top bar has Blog and Demo, with GitHub as an icon last', () => {
  const bar = topBar('blog')
  const links = [...bar.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1])
  assert.deepEqual(links, ['/', '/blog/', '/demo/', 'https://github.com/Welladino/Horology'])
  assert.match(bar, /aria-label="Horology on GitHub"[^>]*><svg/)
  assert.match(bar, /href="\/blog\/" aria-current="page"/)
  assert.ok(index.includes('href="/app/">Open workspace</a>'), 'Open workspace is a button in the hero')
})

test('posts have a title, description and kind, and both kinds have posts', () => {
  const posts = readPosts()
  for (const kind of KINDS) assert.ok(posts.some(p => p.kind === kind), kind)
  assert.equal(new Set(posts.map(p => p.slug)).size, posts.length)
})

test('headings get anchors and tables scroll', () => {
  assert.equal(slugify('1. Copy the Pipeline'), '1-copy-the-pipeline')
  const html = render('## A\n\n## A\n\n| x |\n|---|\n| 1 |\n')
  assert.match(html, /id="a"[\s\S]*id="a-1"/)
  assert.match(html, /<div class="table"><table>/)
})
