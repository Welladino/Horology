// The site's reading pages, written as plain HTML when Vite starts or builds (runbook: docs/runbook/setup/landing_page.md).
//   /blog/      content/blog/*.md: how Horology works, written for the site
//   /setup/     content/setup.md: setting up your own Horology, from git clone to the first run
//   /privacy/   content/privacy.md
// These are written for people trying Horology; the detailed runbooks stay in docs/runbook/ on GitHub, and the setup
// page links to them. When a setup step changes, update content/setup.md with its runbook. The pages load no app code: only landing.css and the fonts. Generated files are ignored by Git.
// index.html gets the same top bar and footer through its <!--site-top--> and <!--site-foot--> markers.
import {Marked} from 'marked'
import {mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync} from 'node:fs'
import {posix} from 'node:path'

const FRONT = new URL('./', import.meta.url).pathname
export const GITHUB = 'https://github.com/Welladino/Horology'
export const OUTPUT_DIRS = ['blog', 'setup', 'privacy']

export const escape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const GITHUB_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.9 10.9 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>'

export function topBar(section = '') {
  const link = (label, href, key) => `<a href="${href}"${key === section ? ' aria-current="page"' : ''}>${label}</a>`
  return `<header class="top">
  <a class="logo" href="/">HOROLOGY</a>
  <nav class="nav" aria-label="Main">${link('Blog', '/blog/', 'blog')}${link('Demo', '/demo/', 'demo')}<a class="gh" href="${GITHUB}" aria-label="Horology on GitHub" title="GitHub">${GITHUB_ICON}</a></nav>
</header>`
}

export function footer() {
  return `<footer>
  <span>Horology, by Welladino.</span>
  <nav aria-label="Footer"><a href="/setup/">Set up</a><a href="/blog/">Blog</a><a href="/privacy/">Privacy</a><a href="${GITHUB}">GitHub</a></nav>
</footer>`
}

function page({title, description, section, body}) {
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
  return marked.parse(markdown).replace(/<table>/g, '<div class="table"><table>').replace(/<\/table>/g, '</table></div>')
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
  return page({title: 'Blog', description: 'How Horology works: the Pipeline, the agents, your decisions and what stays yours.', section: 'blog',
    body: `<div class="w doc wide">
<h1>Blog</h1>
<p class="lede">How Horology works: the Pipeline, the agents, your decisions and what stays yours. To set up your own, follow the <a href="/setup/">setup guide</a>.</p>
<ol class="rows">${all.map((p, i) => row(p, i + 1)).join('')}</ol>
${setUpRow}
</div>`})
}

// The setup guide: content/setup.md, laid out like the workspace's Set up page. "# " starts a phase and "## " a step;
// lines such as "Time:" and "Done when:" right under a heading describe it. Steps are numbered across the phases
// that have no "Numbered: no", and match the workspace's step numbers.
export function readSetup(file = FRONT + 'content/setup.md') {
  const {meta, body} = frontMatter(readFileSync(file, 'utf8'))
  const keys = text => {
    const lines = text.split('\n'), info = {}
    while (lines.length && /^[A-Z][a-z ]+: /.test(lines[0])) { const [, k, v] = lines.shift().match(/^([A-Za-z ]+): (.*)$/); info[k.toLowerCase()] = v.trim() }
    return {info, rest: lines.join('\n').trim()}
  }
  const [intro, ...chunks] = body.split(/^# /m)
  let n = 0
  const phases = chunks.map(chunk => {
    const [head, ...stepChunks] = chunk.split(/^## /m)
    const nl = head.indexOf('\n'), {info} = keys(head.slice(nl + 1).trim())
    const title = head.slice(0, nl).trim(), numbered = info.numbered !== 'no' && !/^When /.test(title)
    const steps = stepChunks.map(sc => {
      const i = sc.indexOf('\n'), {info: s, rest} = keys(sc.slice(i + 1).trim())
      const stepTitle = sc.slice(0, i).trim()
      if (!s.time || !s['done when']) throw Error('setup.md: step "' + stepTitle + '" needs Time: and Done when:')
      return {title: stepTitle, id: slugify(stepTitle), n: numbered ? ++n : null, time: s.time, when: s['done when'],
        workspace: s.where === 'workspace', optional: s.optional === 'yes', body: rest}
    })
    return {title, line: info.line || '', numbered, steps}
  })
  return {meta, intro: intro.trim(), phases}
}

const FLAG = '<svg viewBox="0 0 256 256" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M42.76 50A8 8 0 0 0 40 56v168a8 8 0 0 0 16 0v-44.23c26.79-21.16 49.87-9.75 76.45 3.41 16.4 8.11 34.06 16.85 53 16.85 13.93 0 28.54-4.75 43.82-18a8 8 0 0 0 2.76-6V56a8 8 0 0 0-13.27-6c-28 24.23-51.72 12.49-79.21-1.12C111.07 34.76 78.78 18.79 42.76 50ZM216 172.25c-26.79 21.16-49.87 9.74-76.45-3.41-25-12.35-52.81-26.13-83.55-8.4V59.67c26.79-21.16 49.87-9.75 76.45 3.4 25 12.35 52.82 26.13 83.55 8.4Z"/></svg>'
const mark = s => `<span class="su-mark${s.n ? '' : ' plain'}" aria-hidden="true">${s.n || '·'}</span>`
const tag = s => s.optional ? '<span class="su-tag">Optional</span>' : ''

function setupPage() {
  const {meta, intro, phases} = readSetup()
  const steps = phases.flatMap(ph => ph.steps.map(s => ({...s, phase: ph.title})))
  const numbered = steps.filter(s => s.n), first = numbered[0]
  const rail = phases.map(ph => `<p class="su-group">${escape(ph.title)}</p>
${ph.steps.map(s => `<a class="su-step" href="#${s.id}">${mark(s)}<span><b>${escape(s.title)}${tag(s)}</b><small>${escape(s.time)}</small></span></a>`).join('\n')}`).join('\n')
  const cards = phases.map(ph => `<section class="su-phase"><h3>${escape(ph.title)}</h3>${ph.line ? `<p>${escape(ph.line)}</p>` : ''}<ol>
${ph.steps.map(s => `<li><a href="#${s.id}">${mark(s)}<span><b>${escape(s.title)}${tag(s)}</b><small>${escape(s.time)}</small></span><span class="su-go" aria-hidden="true">→</span></a></li>`).join('\n')}</ol></section>`).join('\n')
  const sections = steps.map(s => `<section class="su-sec" id="${s.id}">
<header class="su-head"><span class="su-num">${s.n ? 'Step ' + s.n : 'After setup'}${s.optional ? ' · optional' : ''} · ${escape(s.phase)}</span><h2>${escape(s.title)}</h2>${s.workspace ? '<span class="su-chip">In your workspace</span>' : ''}</header>
<dl class="su-meta"><div><dt>Time</dt><dd>${escape(s.time)}</dd></div><div><dt>Done when</dt><dd>${escape(s.when)}</dd></div></dl>
${s.workspace ? `<p class="su-where">You'll do this on your workspace's <b>Set up</b> page, as step ${s.n}. It checks the step for you.</p>` : ''}
<div class="prose su-body">
${render(s.body)}
</div>
</section>`).join('\n')
  return page({title: meta.title, description: meta.description, section: 'setup', body: `<div class="su">
<header class="su-bar"><div><h1>${escape(meta.title)}</h1><p>${escape(meta.description)}</p></div><span class="su-count">${numbered.length} steps · about an hour</span></header>
<div class="su-layout">
<nav class="su-rail" aria-label="Setup steps">
<a class="su-step" href="#overview"><span class="su-icon">${FLAG}</span><span><b>Overview</b><small>What you'll set up and why</small></span></a>
${rail}
</nav>
<div class="su-main">
<section class="su-sec su-intro" id="overview">
<h2>Welcome to Horology</h2>
<div class="su-lead">${render(intro)}</div>
<div class="su-phases">
${cards}
</div>
<a class="su-btn" href="#${first.id}">Start with step 1 <span aria-hidden="true">→</span></a>
</section>
${sections}
<section class="su-sec su-more">
<h2>More detail</h2>
<p>The runbooks on GitHub cover every option and how to recover from problems: <a href="${GITHUB}/blob/main/docs/runbook/setup/setup.md">setup</a>, <a href="${GITHUB}/blob/main/docs/runbook/subscription-agents/local_runner.md">the computer runner</a>, <a href="${GITHUB}/blob/main/docs/runbook/docker/hermes_setup.md">Hermes</a> and <a href="${GITHUB}/blob/main/docs/runbook/subscription-agents/site_bridge.md">the site bridge</a>.</p>
</section>
</div>
</div>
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
      // Saving a post, the setup guide or the privacy page rebuilds the pages and reloads the browser.
      const content = FRONT + 'content'
      server.watcher.add(content)
      server.watcher.on('change', file => { if (file.startsWith(content)) { generate(); server.ws.send({type: 'full-reload'}) } })
    }
  }
}
