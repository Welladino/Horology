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
// The guide the setup prompt points agents at; the site shows it at /setup/agent/.
export const AGENT_GUIDE = 'docs/runbook/setup/agent_setup.md'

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

// The setup guide: content/setup.md, in IronPulse's setup style. "## " starts a step, with Short:, Time: and Visual:
// under it; "# When you're set up" starts the extras below the steps. The page shows one step at a time with CSS
// :target alone (no script): each step carries the step row, with itself lit and the earlier ones ticked.
const KEY = /^(Short|Time|Visual): (.*)$/
export function readSetup(file = FRONT + 'content/setup.md') {
  const {meta, body} = frontMatter(readFileSync(file, 'utf8'))
  const parse = chunk => chunk.split(/^## /m).slice(1).map(sc => {
    const lines = sc.split('\n'), title = lines.shift().trim(), info = {}
    while (lines.length && KEY.test(lines[0])) { const [, k, v] = lines.shift().match(KEY); info[k.toLowerCase()] = v.trim() }
    return {title, id: slugify(title), ...info, body: lines.join('\n').trim()}
  })
  const [main, after = ''] = body.split(/^# .*$/m)
  const steps = parse(main), extras = parse(after)
  for (const s of steps) if (!s.short || !s.time || !VISUALS[s.visual]) throw Error('setup.md: step "' + s.title + '" needs Short:, Time: and a known Visual:')
  return {meta, steps, extras}
}

// Drawings of the screens met during setup: only the parts to find, with numbers matching the step's instructions.
// Plain HTML and CSS, so they don't go stale with every small change Google makes. Styles: landing.css (.mk-*).
const pin = n => `<i class="mk-pin" aria-hidden="true">${n}</i>`
const win = (url, body, cls = '') => `<div class="mk-win${cls ? ' ' + cls : ''}"><div class="mk-bar" aria-hidden="true"><i></i><i></i><i></i><span>${url}</span></div><div class="mk-body">${body}</div></div>`
const term = (rows, cls = '') => win('Terminal', `<div class="mk-term">${rows.join('')}</div>`, 'is-term' + (cls ? ' ' + cls : ''))
const cmd = (text, n) => `<p><span class="mk-ps">$</span> ${text}${n ? pin(n) : ''}</p>`
const out = text => `<p class="mk-out">${text}</p>`
const lines = n => `<span class="mk-lines" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`
const grid = '<div class="mk-grid" aria-hidden="true"></div>'
const VISUALS = {
  'terminal-clone': () => term([cmd('git clone https://github.com/Welladino/Horology.git', 2), out("Cloning into 'Horology'… done."),
    cmd('cd Horology/google_appscript/pipeline-decisions'), cmd('npm install'), out('added 112 packages in 4s')], 'is-tall'),
  'sheet-copy': () => win('docs.google.com/spreadsheets', `<div class="mk-menubar"><span class="is-hit">File${pin(2)}</span><span>Edit</span><span>View</span><span>Insert</span><span>Extensions</span></div>
<div class="mk-menu"><span>New</span><span>Open</span><span class="is-hit">Make a copy</span><span>Download</span></div>${grid}`) +
    win('docs.google.com/spreadsheets/…/copy', `<div class="mk-dialog"><b>Copy document</b><span class="mk-field"><small>Name</small>Copy of Horology — Pipeline</span><div class="mk-btns"><span class="mk-btn">Cancel</span><span class="mk-btn is-main is-hit">Make a copy</span></div></div>`, 'is-small'),
  'script-id': () => win('script.google.com/…/settings', `<div class="mk-split"><div class="mk-side" aria-hidden="true"><span></span><span></span><span class="is-hit">⚙${pin(1)}</span></div>
<div class="mk-main"><b class="mk-h">Project Settings</b>${lines(2)}<b class="mk-h2">IDs</b><div class="mk-id is-hit"><span><small>Script ID</small><code>1AbC…9xYz</code></span><span class="mk-btn">Copy</span></div></div></div>`) +
    term([cmd('npx clasp login'), out('You are logged in as you@example.com.'), cmd('npm run setup'), `<p>? Script ID: <b>1AbC…9xYz</b>${pin(3)}</p>`, out('✓ Published Horology release 1')]),
  'editor-run': () => win('script.google.com/…/edit', `<div class="mk-tools"><span class="mk-btn is-hit">▶ Run</span><span class="mk-btn">Debug</span><span class="mk-select is-hit">checkBridgeAccount ▾${pin(1)}</span></div>
<div class="mk-code" aria-hidden="true">${lines(4)}</div><div class="mk-log"><small>Execution log</small><p>The script runs as you@example.com. Owner check passes.</p></div>`) +
    win('docs.google.com/spreadsheets', `<div class="mk-menubar"><span>File</span><span>Edit</span><span>View</span><span class="is-hit">Extensions${pin(3)}</span></div>
<div class="mk-menu is-right"><span>Add-ons</span><span>Apps Script</span><span class="is-hit">Horology › Open Horology workspace</span></div>`, 'is-small'),
  'workspace-setup': () => win('…/app/#setup', `<div class="mk-app"><b>HOROLOGY</b><span class="mk-pill is-hit">Set up 2/5${pin(1)}</span></div>
<ul class="mk-checks"><li class="is-done"><i>✓</i>Copy your registers</li><li class="is-done"><i>✓</i>Add your folders</li><li class="is-hit"><i>3</i>Install the Horology skills${pin(2)}</li><li><i>4</i>Share with Horology</li><li><i>5</i>Request MCP access${pin(3)}</li><li><i>6</i>Connect a computer <small>Optional</small></li></ul>`, 'is-tall')
}

function setupPage() {
  const {meta, steps, extras} = readSetup()
  const two = n => String(n).padStart(2, '0')
  const stage = at => `<nav class="su-stage" aria-label="Setup steps"><ol>${steps.map((s, i) =>
    `<li><a href="#${s.id}"${i === at ? ' class="is-on" aria-current="step"' : i < at ? ' class="is-done"' : ''}><i aria-hidden="true">${i < at ? '✓' : two(i + 1)}</i><span><b>${escape(s.title)}</b><small>${escape(s.short)}</small></span></a></li>`).join('')}</ol></nav>`
  const sections = steps.map((s, i) => `<section class="su-step" id="${s.id}" aria-labelledby="${s.id}-h">
${stage(i)}
<div class="su-pane">
<div class="su-text">
<span class="su-label">Step ${i + 1} of ${steps.length} · ${escape(s.time)}</span>
<h2 id="${s.id}-h">${escape(s.title)}</h2>
<div class="su-md">
${render(s.body)}
</div>
<div class="su-nav">${i ? `<a class="b b2" href="#${steps[i - 1].id}">← Back</a>` : '<span></span>'}${i < steps.length - 1 ? `<a class="b b1" href="#${steps[i + 1].id}">Next: ${escape(steps[i + 1].title)} →</a>` : `<a class="b b1" href="#after">When you're set up ↓</a>`}</div>
</div>
<figure class="su-visual" aria-label="What ${escape(s.title.toLowerCase())} looks like">${VISUALS[s.visual]()}</figure>
</div>
</section>`).join('\n')
  const cards = extras.map(e => `<details class="su-extra" id="${e.id}"><summary><b>${escape(e.title)}</b><small>${escape(e.short || '')}</small></summary><div class="su-md">${render(e.body)}</div></details>`).join('\n')
  const quote = t => escape(t).replace(/(https:\/\/\S+|docs\/\S+\.md)/g, '<code>$1</code>')
  const agent = `<section class="ag" aria-labelledby="ag-h">
<div class="ag-main">
<h2 id="ag-h">Set up with your agent</h2>
<p class="ag-lede">About 30 minutes, mostly waiting. You need Claude Code or Codex on your computer; your subscription covers it.</p>
<div class="ag-tabs" role="radiogroup" aria-label="Your agent">
<input type="radio" name="agent" id="ag-claude" checked><label for="ag-claude">Claude Code</label>
<input type="radio" name="agent" id="ag-codex"><label for="ag-codex">Codex</label>
<div class="ag-prompt">
<small>Starter prompt</small>
<p id="ag-prompt">${quote(meta.prompt)}</p>
<div class="ag-row"><button type="button" class="b b1" data-copy="ag-prompt">Copy prompt</button><span class="ag-where ag-for-claude">Paste it into Claude Code: in Terminal, type <code>claude</code>.</span><span class="ag-where ag-for-codex">Paste it into Codex: in Terminal, type <code>codex</code>.</span></div>
</div>
</div>
<ol class="ag-how">
<li><span><b>Open your agent</b> in Terminal and paste the prompt.</span></li>
<li><span><b>Do what it asks.</b> It tells you when, and what to click.</span></li>
<li><span><b>It ends with a test run:</b> a first item in your Pipeline, waiting in Decisions for you.</span></li>
</ol>
<div class="ag-you"><h3>What only you do</h3><ul>
<li>Sign in to Google when the browser opens.</li>
<li>Turn on the Apps Script API: one switch.</li>
<li>Allow access the first time your workspace opens.</li>
<li>Name your areas of work, and press a few buttons in the workspace.</li>
</ul></div>
<a class="ag-read" href="/setup/agent/"><span><b>What your agent will do</b><small>Read the steps it follows, before you start.</small></span><span aria-hidden="true">→</span></a>
</div>
<figure class="ag-chat" aria-label="An example of setting up with an agent">
<div class="mk-bar" aria-hidden="true"><i></i><i></i><i></i><span>Terminal · claude</span></div>
<div class="ag-msgs">
<p class="ag-m is-you">Set up Horology for me. Clone https://github.com/Welladino/Horology …</p>
<p class="ag-tool">git clone … Horology <b>✓</b><br>node -v → v22.12.0 <b>✓</b><br>npm install <b>✓ 112 packages</b></p>
<p class="ag-m">The code is in <b>~/Horology</b>. Next I'll connect to your Google account. A browser window will open.</p>
<p class="ag-m is-ask"><b>Your turn:</b> sign in with the Google account you want Horology in, then press <b>Allow</b>. Tell me when it says you're logged in.</p>
<p class="ag-m is-you">done</p>
<p class="ag-m is-ask"><b>Your turn:</b> I've opened the Apps Script settings. Turn on <b>Google Apps Script API</b>, then say go.</p>
<p class="ag-m is-you">go</p>
<p class="ag-tool">npm run setup <b>✓ release 1 published</b><br>ping /exec → {"ok":true,"release":1} <b>✓</b></p>
<p class="ag-m">Your script is live. Next: open your workspace for the first time.</p>
</div>
<figcaption class="ag-progress"><span class="is-done">Code</span><span class="is-done">Google sign-in</span><span class="is-done">Script</span><span class="is-now">Workspace</span><span>Agents</span><span>Folders</span><span>First run</span></figcaption>
</figure>
</section>`
  return page({title: meta.title, description: meta.description, section: 'setup', scripts: ['/copy.js'], body: `<div class="su">
<header class="su-intro"><p class="k">Setup</p><h1>Set up <em>your own.</em></h1><p>${escape(meta.description)}</p></header>
${agent}
<section class="su-manual" aria-labelledby="su-manual-h">
<h2 id="su-manual-h">Prefer to do it yourself?</h2>
<p>The same setup by hand, in five steps, each with a picture of the screen. About 40 minutes.</p>
<div class="su-steps">
${sections}
</div>
</section>
<section class="su-after" id="after">
<h2>When you're set up</h2>
<div class="su-extras">
${cards}
</div>
<p class="su-fine">The runbooks on GitHub cover every option and how to recover from problems: <a href="${GITHUB}/blob/main/docs/runbook/setup/setup.md">setup</a>, <a href="${GITHUB}/blob/main/docs/runbook/subscription-agents/site_bridge.md">the site bridge</a>, <a href="${GITHUB}/blob/main/docs/runbook/subscription-agents/local_runner.md">the computer runner</a> and <a href="${GITHUB}/blob/main/docs/runbook/docker/hermes_setup.md">Hermes</a>.</p>
</section>
</div>`})
}

// The agent guide, for people to read before they paste the prompt. Its links are relative to docs/runbook/setup/
// in the repository, so on the site they point at GitHub; links within the page stay.
function agentPage() {
  const md = readFileSync(FRONT + '../' + AGENT_GUIDE, 'utf8')
  const base = GITHUB + '/blob/main/' + AGENT_GUIDE
  const body = md.replace(/^# .+\n/, '').replace(/\]\((?!https?:|#|\/)([^)]+)\)/g, (_, href) => '](' + new URL(href, base).href + ')')
  return page({title: 'What your agent will do', description: 'The steps an agent follows to set up Horology for you.', section: 'setup', body: `<div class="w doc">
<p class="crumbs"><a href="/setup/">Set up</a> · <a href="${base}">${escape(AGENT_GUIDE)}</a></p>
<h1>What your agent will do</h1>
<p class="lede">The starter prompt points your agent at this file in the code it downloads, so the steps always match the release you install. This is the same file, here for you to read first.</p>
<article class="prose">
${render(body)}
</article>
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
  write('setup/agent/index.html', agentPage())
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
      // Saving a post, the setup page, the agent guide or the privacy page rebuilds the pages and reloads the browser.
      const content = FRONT + 'content'
      server.watcher.add(content)
      const guide = FRONT + '../' + AGENT_GUIDE
      server.watcher.add(guide)
      server.watcher.on('change', file => { if (file.startsWith(content) || file === guide) { generate(); server.ws.send({type: 'full-reload'}) } })
    }
  }
}
