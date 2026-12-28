// Drawings of the screens met during setup, for the guide in pages.mjs. They are simplified on purpose, with only the
// parts to find and numbered markers that match the step's instructions. They are HTML rather than screenshots, so
// they stay sharp and don't go out of date with every small change Google makes. Styles: landing.css (.mk-*).
// The page hides them from screen readers, because the instructions say the same.
const pin = n => `<i class="mk-pin">${n}</i>`
const hit = (html, n) => `<span class="is-hit">${html}${n ? pin(n) : ''}</span>`
const btn = (html, {main, n} = {}) => `<span class="mk-btn${main ? ' is-main' : ''}${n ? ' is-hit' : ''}">${html}${n ? pin(n) : ''}</span>`
const win = (url, html) => `<div class="mk-win"><div class="mk-bar"><i></i><i></i><i></i><span>${url}</span></div><div class="mk-body">${html}</div></div>`
const lines = n => `<span class="mk-lines">${'<i></i>'.repeat(n)}</span>`
const field = (label, value, n) => `<span class="mk-field${n ? ' is-hit' : ''}"><small>${label}</small>${value}${n ? pin(n) : ''}</span>`
const terminal = html => `<div class="mk-win mk-term"><div class="mk-bar"><i></i><i></i><i></i><span>Terminal</span></div><div class="mk-body">${html}</div></div>`
const sheetMenu = (items, n) => `<div class="mk-menubar"><span>File</span><span>Edit</span><span>View</span>${hit('Extensions', n)}</div><div class="mk-menu">${items}</div>`

export const visuals = {
  copy: () => win('docs.google.com/spreadsheets/…/copy', `<div class="mk-dialog"><b>Copy document</b>
<p>Would you like to make a copy of Horology — Pipeline?</p><p class="mk-soft">The attached Apps Script file will also be copied.</p>
<div class="mk-btns">${btn('Make a copy', {main: true, n: 2})}</div></div>`),
  deploy: () => win('docs.google.com/spreadsheets', sheetMenu(`<span>Add-ons</span>${hit('Apps Script')}`, 1)) +
    win('script.google.com/…/edit', `<div class="mk-row">${btn('Deploy ▾', {main: true, n: 2})}</div>
<div class="mk-dialog"><b>New deployment</b>${field('Select type', '⚙ Web app', 3)}
<div class="mk-group is-hit">${field('Execute as', 'Me')}${field('Who has access', 'Anyone')}${pin(4)}</div>
<div class="mk-btns">${btn('Cancel')}${btn('Deploy', {main: true})}</div></div>`),
  allow: () => win('script.google.com/…/edit', `<div class="mk-dialog"><b>New deployment</b><p>The Web app requires you to authorize access to your data.</p><div class="mk-btns">${btn('Authorize access', {main: true, n: 1})}</div></div>`) +
    win('accounts.google.com', `<b class="mk-h">⚠ Google hasn't verified this app</b>${lines(2)}<div class="mk-row is-split">${hit('Advanced', 2)}${btn('Back to safety', {main: true})}</div><p>${hit('Go to Horology (unsafe)')}</p>`) +
    win('accounts.google.com', `<b class="mk-h">Choose what it can access</b><p>${hit('☑ Select all', 3)}</p>${lines(3)}<div class="mk-btns">${btn('Cancel')}${btn('Continue', {main: true})}</div>`),
  open: () => win('docs.google.com/spreadsheets', sheetMenu(`${hit('Horology')}<span class="mk-sub">${hit('Open Horology workspace', 1)}</span>`) +
    `<div class="mk-dialog"><b>Open Horology workspace</b><div class="mk-btns is-left">${btn('Open workspace ↗', {main: true, n: 2})}</div></div>`) +
    win('Horology', `<b class="mk-h">Open your workspace</b>${field('Web app address', 'https://script.google.com/…/exec')}<div class="mk-btns is-left">${btn('Sign in with Google', {main: true, n: 3})}</div>`),
  create: () => win('Horology', `<b class="mk-h">Set up</b><b>01 Get your own files</b>${lines(2)}<div class="mk-btns is-left">${btn('Create my workspace', {main: true, n: 1})}</div>`) +
    `<div class="mk-tree"><b>Your Drive</b><span>📁 Horology</span><span class="is-in">📁 01_Registers</span><span class="is-in">📁 02_Templates</span></div>` +
    win('Horology', `<p class="is-ok">✓ Get your own files</p><b>02 Add an area you work on</b><div class="mk-btns is-left">${btn('Open Folders', {main: true, n: 2})}</div>`),
  connect: () => win('Settings', `<b class="mk-h">Connectors</b>${pin(1)}<div class="mk-list"><span class="is-hit">Google Drive <em>Connect</em>${pin(2)}</span><span class="is-hit">Google Sheets <em>Connect</em></span></div>`),
  prompt: () => win('Claude Code or Codex', `<p class="mk-say">Set up Horology on this computer. My workspace is already open…${pin(1)}</p>
<div class="mk-list"><span>Git <em class="is-ok">Ready</em></span><span>Node.js 22 or newer <em class="is-ok">Ready</em></span><span>Python 3 <em class="is-ok">Ready</em></span><span class="is-hit">Docker <em>Missing</em>${pin(2)}</span></div>`),
  database: () => win('console.neon.tech', `<div class="mk-row is-split"><b class="mk-h">my-horology</b>${btn('Connect', {main: true, n: 2})}</div>${field('Connection string', 'postgresql://••••••••')}`) +
    terminal(`<p>$ ./horology database</p><p>Paste your Neon connection string and press Enter. It stays hidden: ${pin(3)}</p><p class="is-ok">It works and is saved on this computer.</p>`),
  finish: () => win('Claude Code or Codex', `<p class="mk-say">The database is saved.${pin(1)}</p><p class="is-ok">The document graph is running.</p>`) +
    win('Horology · MCP', `<b class="mk-h">Document graph</b><p>Running it on this computer?</p><p>${hit('Use http://127.0.0.1:8765/mcp', 2)}</p>`),
  first: () => win('Horology · Pipeline', `<div class="mk-row">${btn('New item', {main: true, n: 1})}</div>
<div class="mk-group is-hit">${field('Agent type', 'Claude Code')}${field('Agent status', 'Ready')}${pin(2)}</div>`) +
    win('Claude Code or Codex', `<p class="mk-say">run the Ready items${pin(3)}</p>`)
}
