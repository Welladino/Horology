// The site's reading pages, written as plain HTML when Vite starts or builds (runbook: docs/runbook/setup/landing_page.md).
//   /articles/        content/articles/*.md, written for the site
//   /guides/          built from the runbooks in docs/runbook/ (GUIDES below), so the site and the runbooks never disagree
//   /privacy/         content/privacy.md
// The pages load no app code: only landing.css and the fonts. Generated files are ignored by Git.
// index.html gets the same top bar and footer through its <!--site-top--> and <!--site-foot--> markers.
import {Marked} from 'marked'
import {mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync} from 'node:fs'
import {posix} from 'node:path'

const FRONT = new URL('./', import.meta.url).pathname
const REPO = new URL('../', import.meta.url).pathname
export const GITHUB = 'https://github.com/Welladino/Horology'
const BLOB = GITHUB + '/blob/main/'
const TREE = GITHUB + '/tree/main/'
export const OUTPUT_DIRS = ['articles', 'guides', 'privacy']

// The setup guides. source: the runbook a guide is built from, relative to the repository root.
export const GUIDES = [
  {slug: 'apps-script', n: 1, title: 'Apps Script, Sheets and Drive', source: 'docs/runbook/setup/setup.md',
    summary: 'Copy the Pipeline, deploy your own script with npm run setup, and finish the workspace on its Set up page.'},
  {slug: 'mcp', n: 2, title: 'MCP services', source: null,
    summary: 'The document graph and the gateway, run on your own computer or your own Google Cloud.'},
  {slug: 'hermes', n: 3, title: 'Hermes', source: 'docs/runbook/docker/hermes_setup.md',
    summary: 'The optional local agent runtime, with its Coordinator, Operator and Explorer profiles.'},
  {slug: 'local-agents', n: 4, title: 'Local agents', source: 'docs/runbook/subscription-agents/local_runner.md',
    summary: 'Connect a computer from the Computers page, so Request run starts Claude Code, Codex or Hermes on it.'},
  {slug: 'how-it-works', n: 0, title: 'How Horology works', source: 'docs/runbook/setup/how-horology-works.md',
    summary: 'Reference: the sheets, folders and agents, and how a piece of work moves through them.'}
]

const MCP_PENDING = `
<p>Horology needs two MCP services of your own: the <b>document graph</b>, which remembers what has been researched and decided and records each agent run, and the <b>gateway</b>, which gives agents a few fixed tools such as capped web search, with the provider keys kept inside the service.</p>
<p>The guide for running your own copy, on your computer with Docker or on your own Google Cloud, is being rewritten and will appear here. Until then, the current runbooks are on GitHub:</p>
<ul>
<li><a href="${BLOB}docs/runbook/mcp/document_graph_server.md">Document graph server</a></li>
<li><a href="${BLOB}docs/runbook/mcp/gateway_server.md">Gateway server</a></li>
<li><a href="${BLOB}docs/runbook/gcp/mcp_deployment.md">Deploying to Google Cloud</a></li>
</ul>
<p>Why MCP is part of Horology: <a href="/articles/why-mcp/">read the article</a>.</p>`

export const escape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const NAV = [['How it works', '/#how', 'home'], ['Articles', '/articles/', 'articles'], ['Guides', '/guides/', 'guides'],
  ['Demo', '/demo/', 'demo'], ['GitHub', GITHUB, 'github']]

export function topBar(section = '') {
  const links = NAV.map(([label, href, key]) =>
    `<a href="${href}"${key === section ? ' aria-current="page"' : ''}>${label}</a>`).join('')
  return `<header class="top">
  <div class="w">
    <a class="logo" href="/">HOROLOGY</a>
    <nav class="nav" aria-label="Main">${links}</nav>
    <a class="b b1 b-sm open" href="/app/">Open workspace</a>
    <details class="menu"><summary aria-label="Menu"><span class="bars" aria-hidden="true"></span></summary>
      <nav aria-label="Menu">${links}<a class="b b1" href="/app/">Open workspace</a></nav>
    </details>
  </div>
</header>`
}

export function footer() {
  return `<footer>
  <div class="w">
    <span>Horology, by Welladino.</span>
    <nav aria-label="Footer"><a href="/articles/">Articles</a><a href="/guides/">Guides</a><a href="/privacy/">Privacy</a><a href="${GITHUB}">GitHub</a></nav>
  </div>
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

// GitHub's heading anchors, so links written for GitHub (#1-copy-the-pipeline…) work on the site too.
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

// A link in a runbook: to another guide's runbook it stays on the site, anything else in the repository goes to GitHub.
export function rewriteLink(href, source) {
  if (!href || /^([a-z]+:|#|\/\/)/i.test(href) || !source) return href
  const [path, anchor] = href.split('#')
  const resolved = posix.normalize(posix.join(posix.dirname(source), path))
  const guide = GUIDES.find(g => g.source === resolved)
  if (guide) return '/guides/' + guide.slug + '/' + (anchor ? '#' + anchor : '')
  if (resolved.startsWith('..')) return href
  return (path.endsWith('/') ? TREE : BLOB) + resolved + (anchor ? '#' + anchor : '')
}

// Markdown to HTML: GitHub-style heading anchors, tables that scroll on a phone, and Mermaid diagrams
// replaced by a link to GitHub, which draws them (drawing them here would need a large script).
export function render(markdown, {source = null} = {}) {
  const seen = new Map(), headings = []
  const marked = new Marked({gfm: true})
  marked.use({
    walkTokens(token) { if (token.type === 'link' || token.type === 'image') token.href = rewriteLink(token.href, source) },
    renderer: {
      heading({tokens, depth}) {
        const inner = this.parser.parseInline(tokens)
        let id = slugify(inner)
        const count = seen.get(id) || 0
        seen.set(id, count + 1)
        if (count) id += '-' + count
        if (depth === 2) headings.push({id, text: inner.replace(/<[^>]+>/g, '')})
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`
      },
      code({text, lang}) {
        if (lang === 'mermaid') {
          return source ? `<p class="diagram"><a href="${BLOB}${source}">See this diagram on GitHub</a></p>\n` : ''
        }
        return `<pre><code>${escape(text)}</code></pre>\n`
      }
    }
  })
  const html = marked.parse(markdown).replace(/<table>/g, '<div class="table"><table>').replace(/<\/table>/g, '</table></div>')
  return {html, headings}
}

function guidePage(guide) {
  let title = guide.title, lede = guide.summary, html, headings = [], note = ''
  if (guide.source) {
    const text = readFileSync(REPO + guide.source, 'utf8')
    const body = text.replace(/^# .*\n+/, '')
    ;({html, headings} = render(body, {source: guide.source}))
    note = `<p class="source">Built from <a href="${BLOB}${guide.source}">${guide.source}</a> in the Horology repository.</p>`
  } else {
    html = MCP_PENDING
  }
  const toc = headings.length > 2
    ? `<nav class="toc" aria-label="On this page"><b>On this page</b>${headings.map(h => `<a href="#${h.id}">${escape(h.text)}</a>`).join('')}</nav>`
    : ''
  return page({title, description: lede, section: 'guides', body: `<div class="w doc${toc ? ' has-toc' : ''}">
<p class="crumbs"><a href="/guides/">Guides</a></p>
<h1>${escape(title)}</h1>
<p class="lede">${escape(lede)}</p>
${toc}
<article class="prose">
${html}
${note}
</article>
</div>`})
}

function guidesIndex() {
  const setup = GUIDES.filter(g => g.n).sort((a, b) => a.n - b.n)
  const card = g => `<a class="card" href="/guides/${g.slug}/">${g.n ? `<span class="k">Part ${g.n}</span>` : '<span class="k">Reference</span>'}<b>${escape(g.title)}</b><span>${escape(g.summary)}</span></a>`
  return page({title: 'Guides', description: 'Set up your own Horology: Apps Script, MCP, Hermes and local agents.', section: 'guides',
    body: `<div class="w doc">
<h1>Set up your own Horology</h1>
<p class="lede">Each person runs their own copy: the script in your Google account, your own MCP services, and the agents on your own subscriptions. Start with part 1; parts 3 and 4 are optional.</p>
<p class="note">Everything starts from one copy of the code: <code>git clone ${GITHUB}.git</code></p>
<div class="cards">${setup.map(card).join('')}</div>
<h2 class="sub">Reference</h2>
<div class="cards">${GUIDES.filter(g => !g.n).map(card).join('')}</div>
</div>`})
}

export function readArticles(dir = FRONT + 'content/articles/') {
  return readdirSync(dir).filter(f => f.endsWith('.md')).sort().map(file => {
    const {meta, body} = frontMatter(readFileSync(dir + file, 'utf8'))
    const slug = file.replace(/^\d+-/, '').replace(/\.md$/, '')
    if (!meta.title || !meta.description) throw Error(file + ': an article needs a title and description at the top')
    return {slug, title: meta.title, description: meta.description, kind: meta.kind || 'How it works', body}
  })
}

function articlePage(article, all) {
  const i = all.indexOf(article), next = all[i + 1]
  const {html} = render(article.body)
  return page({title: article.title, description: article.description, section: 'articles', body: `<div class="w doc">
<p class="crumbs"><a href="/articles/">Articles</a> · ${escape(article.kind)}</p>
<h1>${escape(article.title)}</h1>
<p class="lede">${escape(article.description)}</p>
<article class="prose">
${html}
</article>
${next ? `<a class="next" href="/articles/${next.slug}/"><span class="k">Next</span><b>${escape(next.title)}</b></a>` : `<a class="next" href="/guides/"><span class="k">Ready to start?</span><b>Set up your own Horology</b></a>`}
</div>`})
}

function articlesIndex(all) {
  return page({title: 'Articles', description: 'What Horology is, how work moves through it, and what stays yours.', section: 'articles',
    body: `<div class="w doc">
<h1>Articles</h1>
<p class="lede">What Horology is, how a piece of work moves through it, and what stays in your own account.</p>
<div class="cards">${all.map(a => `<a class="card" href="/articles/${a.slug}/"><span class="k">${escape(a.kind)}</span><b>${escape(a.title)}</b><span>${escape(a.description)}</span></a>`).join('')}</div>
</div>`})
}

function privacyPage() {
  const {meta, body} = frontMatter(readFileSync(FRONT + 'content/privacy.md', 'utf8'))
  return page({title: meta.title, description: meta.description, section: '', body: `<div class="w doc">
<h1>${escape(meta.title)}</h1>
<p class="lede">${escape(meta.description)}</p>
<article class="prose">
${render(body).html}
</article>
</div>`})
}

// Writes every page and returns them as Vite inputs ({name: absolute path}).
export function generate(out = FRONT) {
  const files = {}
  const write = (path, html) => { mkdirSync(out + posix.dirname(path), {recursive: true}); writeFileSync(out + path, html); files[path] = html }
  OUTPUT_DIRS.forEach(dir => { if (existsSync(out + dir)) rmSync(out + dir, {recursive: true}) })
  const articles = readArticles()
  write('articles/index.html', articlesIndex(articles))
  articles.forEach(a => write(`articles/${a.slug}/index.html`, articlePage(a, articles)))
  write('guides/index.html', guidesIndex())
  GUIDES.forEach(g => write(`guides/${g.slug}/index.html`, guidePage(g)))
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
      // Edits to an article, the privacy page or a guide's runbook rebuild the pages and reload the browser.
      const watched = [FRONT + 'content', ...GUIDES.filter(g => g.source).map(g => REPO + g.source)]
      server.watcher.add(watched)
      server.watcher.on('change', file => {
        if (watched.some(w => file.startsWith(w))) { generate(); server.ws.send({type: 'full-reload'}) }
      })
    }
  }
}
