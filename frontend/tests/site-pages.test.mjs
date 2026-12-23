// Reading pages (pages.mjs): guides built from the runbooks, articles and the privacy page.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, readFileSync, existsSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {GUIDES, generate, readArticles, rewriteLink, render, slugify} from '../pages.mjs'

const repo = new URL('../../', import.meta.url).pathname
const out = mkdtempSync(join(tmpdir(), 'horology-pages-')) + '/'
const {files} = generate(out)
test.after(() => rmSync(out, {recursive: true}))

const ROUTES = new Set(['/', '/demo/', '/app/', '/landing.css'])
const ids = html => new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]))

test('every guide is built from a runbook that exists', () => {
  for (const g of GUIDES.filter(g => g.source)) assert.ok(existsSync(repo + g.source), g.source)
  assert.deepEqual(GUIDES.filter(g => g.n).map(g => g.n).sort(), [1, 2, 3, 4])
})

test('every link on the site goes to a page that exists, and to a heading that exists', () => {
  const problems = []
  for (const [path, html] of Object.entries(files)) {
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
  for (const [path, html] of Object.entries(files)) {
    assert.ok(!/<script|\sstyle="|\son[a-z]+="/i.test(html), path)
    assert.match(html, /<header class="top">/, path)
  }
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.ok(index.includes('<!--site-top-->') && index.includes('<!--site-foot-->'))
})

test('runbook links stay on the site for guides and go to GitHub for the rest', () => {
  const src = 'docs/runbook/setup/setup.md'
  assert.equal(rewriteLink('../subscription-agents/local_runner.md#tests', src), '/guides/local-agents/#tests')
  assert.equal(rewriteLink('skills.md', src), 'https://github.com/Welladino/Horology/blob/main/docs/runbook/setup/skills.md')
  assert.equal(rewriteLink('../../../RELEASES.md', src), 'https://github.com/Welladino/Horology/blob/main/RELEASES.md')
  assert.equal(rewriteLink('../mcp/', src), 'https://github.com/Welladino/Horology/tree/main/docs/runbook/mcp/')
  assert.equal(rewriteLink('#checklist', src), '#checklist')
  assert.equal(rewriteLink('https://example.com', src), 'https://example.com')
})

test('headings get GitHub\'s anchors, and diagrams become a link to GitHub', () => {
  assert.equal(slugify('1. Copy the Pipeline and open your workspace'), '1-copy-the-pipeline-and-open-your-workspace')
  assert.equal(slugify('Turn on <code>installTriggers</code> → done'), 'turn-on-installtriggers--done')
  const {html, headings} = render('## A\n\n## A\n\n```mermaid\nflowchart LR\n```\n\n| x |\n|---|\n| 1 |\n', {source: 'docs/x.md'})
  assert.deepEqual(headings.map(h => h.id), ['a', 'a-1'])
  assert.ok(!html.includes('flowchart'))
  assert.match(html, /See this diagram on GitHub/)
  assert.match(html, /<div class="table"><table>/)
})

test('every article has a title and description, and no runbook diagram is left as code', () => {
  assert.equal(readArticles().length, 5)
  for (const [path, html] of Object.entries(files)) assert.ok(!html.includes('language-mermaid'), path)
})
