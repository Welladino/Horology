// The site's reading pages, written as plain HTML when Vite starts or builds (runbook: docs/runbook/setup/landing_page.md).
//   /blog/      content/blog/*.md: how Horology works, written for the site
//   /setup/     content/setup-guide.md: a card for each guide, which has a page of its own (drawings: setup-visuals.mjs)
//   /privacy/   content/privacy.md
// These are written for people trying Horology; the detailed runbooks stay in docs/runbook/ on GitHub, and the setup
// page links to them. When a setup step changes, update content/setup-guide.md with its runbook. The pages load no app code: only landing.css and the fonts. Generated files are ignored by Git.
// index.html gets the same top bar and footer through its <!--site-top--> and <!--site-foot--> markers.
import {Marked} from 'marked'
import {mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync} from 'node:fs'
import {posix} from 'node:path'
import {execFileSync} from 'node:child_process'
import {visuals} from './setup-visuals.mjs'

const FRONT = new URL('./', import.meta.url).pathname
export const GITHUB = 'https://github.com/Welladino/Horology'
export const OUTPUT_DIRS = ['blog', 'setup', 'privacy']
// The guide the setup prompts point agents at. People read it on GitHub.
export const AGENT_GUIDE = 'docs/runbook/setup/agent_setup.md'
// Links to files in the repository use the branch the site was built from, so a page never links to a file that
// only exists on another branch. Cloudflare's build sets WORKERS_CI_BRANCH; locally it is the checked-out branch.
function currentBranch() {
  try {
    const name = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {cwd: new URL('.', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim()
    return name && name !== 'HEAD' ? name : ''
  } catch { return '' }
}
export const REF = process.env.WORKERS_CI_BRANCH || currentBranch() || 'main'
const repoFile = path => GITHUB + '/blob/' + REF + '/' + path
const GUIDE_URL = repoFile(AGENT_GUIDE)

export const escape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const GITHUB_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.9 10.9 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>'

// Also on the workspace's sign-in page, through vite.config.js. Its styles are in top-bar.css.
export function topBar(section = '') {
  const link = (label, href, key) => `<a href="${href}"${key === section ? ' aria-current="page"' : ''}>${label}</a>`
  return `<header class="top">
  <a class="logo" href="/">HOROLOGY</a>
  <nav class="nav" aria-label="Main">${link('Blog', '/blog/', 'blog')}${link('Demo', '/demo/', 'demo')}${link('Set up', '/setup/', 'setup')}<a class="gh" href="${GITHUB}" aria-label="Horology on GitHub" title="GitHub">${GITHUB_ICON}</a><a class="ws" href="/app/"${section === 'app' ? ' aria-current="page"' : ''}>Workspace</a></nav>
</header>`
}

export function footer() {
  return `<footer>
  <span>Horology, by Welladino.</span>
  <nav aria-label="Footer"><a href="/setup/">Set up</a><a href="/demo/">Demo</a><a href="/blog/">Blog</a><a href="/privacy/">Privacy</a><a href="${GITHUB}">GitHub</a></nav>
</footer>`
}

function page({title, description, section, body, scripts = []}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · Horology</title>
<meta name="description" content="${escape(description)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/landing.css">
${scripts.map(src => `<script src="${src}" defer></script>`).join('\n')}
</head>
<body>
${topBar(section)}
<main>
${body}
</main>
${footer()}
</body>
</html>
`
}

// GitHub-style heading anchors, so a post can link to its own sections.
export function slugify(text) {
  return text.toLowerCase().trim().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-')
}

export function frontMatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text)
  if (!m) return {meta: {}, body: text}
  const meta = Object.fromEntries(m[1].split('\n').filter(Boolean).map(line => {
    const i = line.indexOf(':')
    return [line.slice(0, i).trim(), line.slice(i + 1).trim()]
  }))
  return {meta, body: text.slice(m[0].length)}
}

// Markdown to HTML, with heading anchors and tables that scroll on a phone. Posts may hold plain HTML for figures.
export function render(markdown) {
  const seen = new Map()
  const marked = new Marked({gfm: true})
  marked.use({renderer: {
    heading({tokens, depth}) {
      const inner = this.parser.parseInline(tokens)
      let id = slugify(inner)
      const count = seen.get(id) || 0
      seen.set(id, count + 1)
      if (count) id += '-' + count
      return `<h${depth} id="${id}">${inner}</h${depth}>\n`
    }
  }})
  // Only Markdown tables (a bare <table>) get the scrolling wrapper; a post's own HTML table is left alone.
  // Posts link to the repository's main branch; the built page links to the branch the site was built from.
  return marked.parse(markdown).replace(/<table>([\s\S]*?)<\/table>/g, '<div class="table"><table>$1</table></div>')
    .replace(/(https:\/\/github\.com\/Welladino\/Horology\/(?:blob|tree)\/)main\//g, '$1' + REF + '/')
}

export function readPosts(dir = FRONT + 'content/blog/') {
  return readdirSync(dir).filter(f => f.endsWith('.md')).sort().map(file => {
    const {meta, body} = frontMatter(readFileSync(dir + file, 'utf8'))
    if (!meta.title || !meta.description) throw Error(file + ': a post needs a title and description at the top')
    return {slug: file.replace(/^\d+-/, '').replace(/\.md$/, ''), title: meta.title, description: meta.description, body}
  })
}

// One post as a row: number, title, summary and an arrow (as on IronPulse's blog).
const row = (p, n) => `<li><a class="row" href="/blog/${p.slug}/"><span class="row-n" aria-hidden="true">${String(n).padStart(2, '0')}</span><span class="row-b"><span class="row-t">${escape(p.title)}</span><span class="row-s">${escape(p.description)}</span></span><span class="row-go" aria-hidden="true">→</span></a></li>`

function postPage(post, all) {
  // Keep reading: the next two posts, wrapping round to the first.
  const after = [...all.slice(all.indexOf(post) + 1), ...all].filter(p => p !== post).slice(0, 2)
  return page({title: post.title, description: post.description, section: 'blog', body: `<div class="w doc">
<p class="crumbs"><a href="/blog/">Blog</a></p>
<h1>${escape(post.title)}</h1>
<p class="lede">${escape(post.description)}</p>
<article class="prose">
${render(post.body)}
</article>
<section class="more" aria-label="Keep reading"><p class="k">Keep reading</p>
<ol class="rows">${after.map(p => row(p, all.indexOf(p) + 1)).join('')}</ol></section>
${setUpRow}
</div>`})
}

// The way on from any post: the setup page.
const setUpRow = `<a class="go-setup" href="/setup/"><span><span class="k">Ready?</span><b>Set up your own Horology</b></span><span class="row-go" aria-hidden="true">→</span></a>`

function blogIndex(all) {
  return page({title: 'Blog', description: 'How Horology works, why it was built, and what stays yours.', section: 'blog',
    body: `<div class="w doc wide">
<h1>Blog</h1>
<p class="lede">How Horology works, why it was built, and what stays yours. To set up your own, follow the <a href="/setup/">setup guide</a>.</p>
<ol class="rows">${all.map((p, i) => row(p, i + 1)).join('')}</ol>
${setUpRow}
</div>`})
}

const WHO = {agent: 'Your agent', you: 'Your turn', both: 'Together'}

// The guide: content/setup-guide.md. "# " starts a part, which gets its own page, and "## " a step: a row that opens.
// A part has Label:, Where:, Time:, Intro: and Expect:
// lines. The first two parts are the setup everyone does, and the rest are cards under Add later. A step has Who: and Short: for its row, Time: and Visual:.
// Numbered lines are the step's instructions, and the drawing's markers use the same numbers. Button: starter is the
// copy button, Link: "label | address" a button, Prompt: a prompt to copy, Command: "name | command", and Note:, Warn:
// and Done: are boxes. A section without Where: holds questions that open, on the page of the part before it.
const STARTER = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]{20,}\/copy$/
export function readGuide(file = FRONT + 'content/setup-guide.md') {
  const {meta, body} = frontMatter(readFileSync(file, 'utf8'))
  if (meta.starter && !STARTER.test(meta.starter)) throw Error('setup-guide.md: starter must be the public Pipeline\'s link ending in /copy')
  const parts = body.split(/^# /m).slice(1).map(chunk => {
    const [head, ...steps] = chunk.split(/^## /m), lines = head.split('\n'), title = lines.shift().trim()
    const key = name => (lines.find(l => l.startsWith(name + ': ')) || '').slice(name.length + 2).trim()
    const expect = lines.filter(l => l.startsWith('Expect: ')).map(l => l.slice(8).split(' | ').map(t => t.trim()))
    return {title, id: slugify(title), label: key('Label'), where: key('Where'), time: key('Time'), intro: key('Intro'), expect, steps: steps.map(readStep), stuck: null}
  })
  parts.forEach((part, i) => { if (!part.where) parts[i - 1].stuck = part })
  return {meta, parts: parts.filter(part => part.where)}
}
function readStep(chunk) {
  const lines = chunk.split('\n'), title = lines.shift().trim()
  const step = {title, id: slugify(title), who: '', short: '', time: '', visual: '', todo: [], extras: [], text: ''}
  for (const line of lines) {
    const field = /^(Who|Short|Time|Visual|Button|Link|Prompt|Command|Note|Warn|Done): (.+)$/.exec(line), item = /^\d+\. (.+)$/.exec(line)
    if (field && ['Who', 'Short', 'Time', 'Visual'].includes(field[1])) step[field[1].toLowerCase()] = field[2].trim()
    else if (field) step.extras.push({kind: field[1].toLowerCase(), text: field[2].trim()})
    else if (item) step.todo.push(item[1])
    else if (line.trim()) step.text += line + '\n'
  }
  if (step.visual && !visuals[step.visual]) throw Error('setup-guide.md: "' + title + '" names a drawing that does not exist: ' + step.visual)
  if (step.who && !WHO[step.who]) throw Error('setup-guide.md: "' + title + '": unknown who "' + step.who + '"')
  return step
}

const inline = text => new Marked({gfm: true}).parseInline(text)
const copyBox = (id, text, wrap) => `<div class="ag-line${wrap ? ' is-whole' : ''}"><code id="${id}">${escape(text)}</code><button type="button" class="b b1" data-copy="${id}">Copy</button></div>`
function guideExtra(extra, step, n, starter) {
  const {kind, text} = extra
  if (kind === 'button') return starter
    ? `<p class="gs-act"><a class="b b1" href="${starter}" target="_blank" rel="noopener">Copy the Pipeline</a></p>`
    : '<p class="gs-act"><span class="b b-off">Copy the Pipeline</span><small>The starter Pipeline isn\'t public yet. Ask whoever invited you for the link, then choose File, Make a copy.</small></p>'
  if (kind === 'link') {
    const [label, href] = text.split(' | ')
    return `<p class="gs-act"><a class="b b2" href="${escape(href)}" target="_blank" rel="noopener">${escape(label)} ↗</a></p>`
  }
  if (kind === 'prompt') return `<div class="ag-box">${copyBox(step.id + '-prompt', text, true)}</div>`
  if (kind === 'command') {
    const [name, command] = text.split(' | ')
    return `<div class="gs-cmd"><small>${escape(name)}</small><div class="ag-box">${copyBox(step.id + '-command-' + n, command, true)}</div></div>`
  }
  return `<p class="gs-note is-${kind}">${inline(text)}</p>`
}
// One step as a row like the prompt pages' rows. It opens to show the instructions and the drawing.
function guideStep(step, n, starter) {
  return `<li class="is-${step.who}"><details id="${step.id}"${n === 1 ? ' open' : ''}>
<summary><span class="sp-n" aria-hidden="true">${String(n).padStart(2, '0')}</span><span class="sp-b"><b>${escape(step.title)}</b><span>${escape(step.short)}</span></span><span class="gs-side"><span class="sp-who">${WHO[step.who]}</span><small>${escape(step.time)}</small></span></summary>
<div class="gs">
<div class="gs-text">
<ol class="gs-todo">${step.todo.map(t => `<li><span>${inline(t)}</span></li>`).join('')}</ol>
${step.extras.map((e, i) => guideExtra(e, step, i, starter)).join('\n')}
</div>
<div class="gs-viz" aria-hidden="true">${visuals[step.visual]()}</div>
</div>
</details></li>`
}

const tags = expect => `<ul class="sp-tags" aria-label="What to expect">${expect.map(([icon, bold, rest]) => `<li title="${escape(rest || '')}"><i aria-hidden="true">${icon}</i>${escape(bold.replace(/\.$/, ''))}</li>`).join('')}</ul>`

// /setup/: the two guides everyone needs, then the ones to add later.
const MAIN = 2
function partCard(part) {
  return `<a class="sc" href="/setup/${part.id}/">
<span class="sc-n">${escape(part.label)}</span>
<b class="sc-t">${escape(part.title)}</b>
<span class="sc-why">${inline(part.intro)}</span>
<span class="sc-viz"><span class="sc-bar" aria-hidden="true">${part.steps.map(s => `<i class="is-${s.who}"></i>`).join('')}</span><span>${part.steps.length} steps · ${escape(part.time.toLowerCase())}</span></span>
<span class="sc-go" aria-hidden="true">→</span>
</a>`
}
function setupPage() {
  const {meta, parts} = readGuide()
  return page({title: meta.title, description: meta.description, section: 'setup', body: `<div class="su">
<header class="su-intro"><h1>Set up <em>your own.</em></h1><p>Two guides get you going. You get your workspace in the browser first, then your agent sets up your computer. You can stop after the first and carry on another day.</p></header>
<section id="start-here"><h2 class="k">Start here</h2><nav class="scs" aria-label="Start here">
${parts.slice(0, MAIN).map(partCard).join('\n')}
</nav></section>
<section class="sp-more" id="add-later"><h2 class="k">Add later, if you want</h2><nav class="scs" aria-label="Add later">
${parts.slice(MAIN).map(partCard).join('\n')}
</nav></section>
<p class="su-fine">Want to see exactly what your agent follows? Read <a href="${GUIDE_URL}">its instructions</a>. The runbooks on GitHub cover every option, including <a href="${repoFile('docs/runbook/setup/setup.md')}">setup</a>, <a href="${repoFile('docs/runbook/subscription-agents/local_runner.md')}">the computer runner</a>, <a href="${repoFile('docs/runbook/docker/hermes_setup.md')}">Hermes</a> and <a href="${repoFile('docs/runbook/gcp/own_cloud.md')}">Google Cloud</a>.</p>
</div>`})
}

// One guide's page: what to expect, its steps as rows joined by a line, questions, then the way on.
function setupPartPage(part, i, parts, starter) {
  const next = i + 1 < MAIN ? parts[i + 1] : null
  return page({title: part.title, description: part.intro.replace(/\*\*/g, ''), section: 'setup', scripts: ['/copy.js'], body: `<div class="w doc sp gp">
<p class="crumbs"><a href="/setup/">Set up</a> · ${escape(part.label)}</p>
<h1>${escape(part.title)}</h1>
<p class="lede">${inline(part.intro)}</p>
${tags([['⏱', part.time], ...part.expect])}
<section aria-labelledby="steps">
<h2 id="steps">The steps</h2>
<ol class="sp-rows">
${part.steps.map((step, n) => guideStep(step, n + 1, starter)).join('\n')}
</ol>
</section>
${part.stuck ? `<section class="gp-stuck" id="${part.stuck.id}"><h2>${escape(part.stuck.title)}</h2>
${part.stuck.steps.map(q => `<details id="${q.id}"><summary>${escape(q.title)}</summary><p>${inline(q.text.trim())}</p></details>`).join('\n')}</section>` : ''}
<a class="go-setup" href="${next ? '/setup/' + next.id + '/' : '/setup/#add-later'}"><span><span class="k">${next ? escape(next.label) : 'What next'}</span><b>${next ? escape(next.title) : 'See what else you can add'}</b></span><span class="row-go" aria-hidden="true">→</span></a>
</div>`})
}

function privacyPage() {
  const {meta, body} = frontMatter(readFileSync(FRONT + 'content/privacy.md', 'utf8'))
  return page({title: meta.title, description: meta.description, section: '', body: `<div class="w doc">
<h1>${escape(meta.title)}</h1>
<p class="lede">${escape(meta.description)}</p>
<article class="prose">
${render(body)}
</article>
</div>`})
}

// Writes every page and returns them as Vite inputs ({name: absolute path}).
export function generate(out = FRONT) {
  const files = {}
  const write = (path, html) => { mkdirSync(out + posix.dirname(path), {recursive: true}); writeFileSync(out + path, html); files[path] = html }
  ;[...OUTPUT_DIRS, 'articles', 'guides'].forEach(dir => { if (existsSync(out + dir)) rmSync(out + dir, {recursive: true}) })
  const posts = readPosts()
  write('blog/index.html', blogIndex(posts))
  posts.forEach(p => write(`blog/${p.slug}/index.html`, postPage(p, posts)))
  write('setup/index.html', setupPage())
  const guide = readGuide()
  guide.parts.forEach((part, i) => write('setup/' + part.id + '/index.html', setupPartPage(part, i, guide.parts, guide.meta.starter)))
  write('privacy/index.html', privacyPage())
  const inputs = Object.fromEntries(Object.keys(files).map(path => [path.replace(/\/index\.html$/, '').replace(/\//g, '-'), out + path]))
  return {inputs, files}
}

export default function sitePages() {
  return {
    name: 'horology-site-pages',
    config() {
      return {build: {rollupOptions: {input: generate().inputs}}}
    },
    transformIndexHtml(html) {
      return html.replace('<!--site-top-->', topBar('home')).replace('<!--site-foot-->', footer())
    },
    configureServer(server) {
      // Saving a post, the setup page or the privacy page rebuilds the pages and reloads the browser.
      const content = FRONT + 'content'
      server.watcher.add(content)
      server.watcher.on('change', file => { if (file.startsWith(content)) { generate(); server.ws.send({type: 'full-reload'}) } })
    }
  }
}
