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
    win('Claude Code or Codex', `<p class="mk-say">run the Ready items${pin(3)}</p>`),
  runner: () => win('Claude Code or Codex', `<p class="mk-say">Connect this computer to my Horology workspace…${pin(1)}</p>`) +
    win('accounts.google.com', `<b class="mk-h">Sign in to clasp</b>${lines(3)}<div class="mk-btns">${btn('Cancel')}${btn('Allow', {main: true, n: 2})}</div>`),
  computer: () => win('Horology · Computers', `<b class="mk-h">Connect a computer</b><div class="mk-group is-hit">${field('Computer name', 'My laptop')}${field('Horology folder', '~/Horology')}${pin(1)}</div><div class="mk-btns is-left">${btn('Create connection command', {main: true, n: 2})}</div>`),
  runs: () => terminal(`<p>$ (the command you copied)${pin(1)}</p><p class="is-ok">Runner connected. Waiting for runs…${pin(2)}</p>`),
  agents: () => win('Horology · Computers', `<b class="mk-h">My laptop</b><div class="mk-list"><span>Claude Code <em class="is-ok">Use</em>${pin(1)}</span><span>Codex <em class="is-ok">Use</em></span></div><div class="mk-list"><span class="is-hit">Local runs <em class="is-ok">On</em>${pin(2)}</span></div>`),
  hermes: () => win('Claude Code or Codex', `<p class="mk-say">Add Hermes to my Horology setup…${pin(2)}</p>
<div class="mk-list"><span>Docker <em class="is-ok">Running</em></span><span>This computer <em class="is-ok">Connected</em>${pin(1)}</span><span>Settings files <em class="is-ok">Created</em></span></div>`),
  keys: () => win('Settings file', `${field('Key', '••••••••••••', 1)}${field('Key', '••••••••••••')}`) + win('Claude Code or Codex', `<p class="mk-say">The keys are in.${pin(2)}</p>`),
  hermesready: () => win('Claude Code or Codex', `<div class="mk-list"><span>Coordinator <em class="is-ok">Running</em>${pin(1)}</span><span>Operator <em class="is-ok">Running</em></span><span>Explorer <em class="is-ok">Running</em></span></div>`) +
    win('Horology · Computers', `<div class="mk-list"><span class="is-hit">Hermes <em class="is-ok">Ready</em>${pin(2)}</span></div>`),
  gcproject: () => win('console.cloud.google.com', `<div class="mk-row is-split"><b class="mk-h">Select a project</b>${btn('New project', {main: true, n: 1})}</div>${field('Project name', 'Horology')}`) +
    win('Billing', `<div class="mk-list"><span>Billing account <em class="is-ok">Linked</em>${pin(2)}</span><span>Budgets &amp; alerts <em class="is-ok">1 budget</em>${pin(3)}</span></div>`),
  gcprompt: () => win('Claude Code or Codex', `<p class="mk-say">Move my Horology document graph to my own Google Cloud…${pin(1)}</p>`) +
    win('accounts.google.com', `<b class="mk-h">Sign in to Google Cloud SDK</b>${lines(3)}<div class="mk-btns">${btn('Cancel')}${btn('Allow', {main: true, n: 2})}</div>`),
  gcsignin: () => win('Google Auth Platform · Audience', `${field('User type', 'External · Testing', 1)}${field('Test users', 'you@example.com', 2)}`) +
    win('Google Auth Platform · Clients', `${field('Application type', 'Web application')}${field('Authorized redirect URI', 'https://document-graph-….run.app/auth/google/callback', 3)}<div class="mk-group is-hit">${field('Client ID', '…apps.googleusercontent.com')}${field('Client secret', '••••••••')}${pin(4)}</div>`),
  gckeys: () => win('openrouter.ai', `<b class="mk-h">API keys</b><div class="mk-btns is-left">${btn('Create key', {main: true, n: 1})}</div>`) +
    win('Settings file', field('OPENROUTER_API_KEY', '••••••••••••', 2)) + terminal(`<p>Paste the client ID</p><p>Paste the client secret${pin(3)}</p>`),
  gcbuild: () => win('Claude Code or Codex', `<p class="mk-say">The keys are saved.${pin(1)}</p><div class="mk-list"><span>Service <em class="is-ok">Running</em></span><span>Without signing in <em class="is-ok">Refused</em>${pin(2)}</span></div><p>https://document-graph-….run.app/mcp</p>`),
  gcshare: () => win('Drive · Share', `<div class="mk-list"><span>Document Index <em>Editor</em>${pin(1)}</span><span>Pipeline <em>Viewer</em>${pin(2)}</span><span>Decision Register <em>Viewer</em></span><span>📁 Research <em>Viewer</em></span></div>`) +
    win('Horology · MCP', `<b class="mk-h">Document graph</b>${field('Address', 'https://document-graph-….run.app/mcp', 3)}<div class="mk-btns">${btn('Save', {main: true})}</div>`) +
    win('Claude Code or Codex', `<div class="mk-list"><span>horology-document-graph <em class="is-ok">Connected</em>${pin(4)}</span></div>`),
  cfaccount: () => win('dash.cloudflare.com', `<div class="mk-list"><span>Workers &amp; Pages</span><span class="is-hit">Zero Trust</span></div>${field('Team name', 'my-team', 2)}<div class="mk-row is-split"><b>Free plan</b>${btn('Choose', {main: true, n: 3})}</div>`),
  cfprompt: () => win('Claude Code or Codex', `<p class="mk-say">Set up Cloudflare Pages for my Horology…${pin(1)}</p>`) +
    win('dash.cloudflare.com', `<b class="mk-h">Allow Wrangler access to your account?</b>${lines(2)}<div class="mk-btns">${btn('Cancel')}${btn('Allow', {main: true, n: 2})}</div>`),
  cflock: () => win('Workers &amp; Pages · Settings', `<div class="mk-row is-split"><b>Access policy</b>${btn('Enable access policy', {main: true, n: 1})}</div>`) +
    win('Access · Public hostname', `${field('Subdomain', '<s>*</s>', 2)}${field('Domain', 'my-pages.pages.dev')}`) +
    win('Access · Applications', `<div class="mk-list"><span>my-pages.pages.dev</span><span>*.my-pages.pages.dev${pin(3)}</span></div>${field('Allow · Emails', 'you@example.com', 4)}`) +
    win('my-pages.pages.dev', `<b class="mk-h">Sign in to continue${pin(5)}</b>${lines(1)}`),
  cftoken: () => win('dash.cloudflare.com · API Tokens', `<div class="mk-row is-split"><b class="mk-h">API Tokens</b>${btn('Create Token', {main: true, n: 1})}</div><div class="mk-list"><span>Cloudflare Pages <em>Edit</em>${pin(2)}</span><span>Access: Apps and Policies <em>Read</em></span></div>`) +
    terminal(`<p>Paste the Cloudflare token${pin(3)}</p>`),
  cfbuild: () => win('Claude Code or Codex', `<p class="mk-say">The token is saved.${pin(1)}</p><div class="mk-list"><span>my-pages.pages.dev <em class="is-ok">Only you</em>${pin(2)}</span><span>*.my-pages.pages.dev <em class="is-ok">Only you</em></span></div>`),
  cftest: () => win('Claude Code or Codex', `<p class="mk-say">Publish a test page.${pin(1)}</p>`) +
    win('test page · private window', `<b class="mk-h">Sign in to continue${pin(2)}</b>${lines(1)}`),
  gwprompt: () => win('Claude Code or Codex', `<p class="mk-say">Add the gateway to my Horology…${pin(1)}</p>`),
  gwsignin: () => win('Google Auth Platform · Clients', `<div class="mk-list"><span>Horology${pin(1)}</span></div>${field('Authorized redirect URI', 'https://mcp-gateway-….run.app/auth/google/callback', 2)}<div class="mk-btns">${btn('Save', {main: true})}</div>`) +
    win('Claude Code or Codex', `<div class="mk-list"><span>Service <em class="is-ok">Running</em></span><span>Without signing in <em class="is-ok">Refused</em>${pin(3)}</span></div>`),
  gwkeys: () => win('API keys', `<div class="mk-list"><span>Tavily <em>Web search</em>${pin(1)}</span><span>Firecrawl <em>Reading pages</em></span></div>`) + terminal(`<p>Paste the Tavily key${pin(2)}</p>`),
  gwconnect: () => win('Horology · MCP', `<b class="mk-h">Your own services</b>${field('Address', 'https://mcp-gateway-….run.app/mcp', 1)}`) +
    win('Claude Code or Codex', `<div class="mk-list"><span>Gateway <em class="is-ok">Connected</em>${pin(2)}</span></div>`),
  update: () => win('Horology', `<div class="mk-row">${btn('↑ Update', {main: true, n: 1})}${btn('Set up')}</div>`) + win('Claude Code or Codex', `<p class="mk-say">Update my Horology workspace…${pin(2)}</p>`),
  script: () => win('accounts.google.com', `<b class="mk-h">Sign in to clasp</b>${lines(3)}<div class="mk-btns">${btn('Cancel')}${btn('Allow', {main: true, n: 1})}</div>`) +
    win('script.google.com/home/usersettings', `<div class="mk-list"><span class="is-hit">Google Apps Script API <em class="is-ok">On</em>${pin(2)}</span></div>`) + win('Project Settings', field('Script ID', '1AbC…xyz', 3)),
  sheets: () => win('Horology · Set up', `<div class="mk-row is-split"><b class="mk-h">Check your Sheets</b>${btn('Check now', {main: true, n: 1})}</div><div class="mk-list"><span>Pipeline · Goals: Owner</span></div><div class="mk-btns is-left">${btn('Add missing', {main: true, n: 2})}</div>`)
}
