const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const path = require('node:path')
const dir = path.join(__dirname, '../src')
let tab = null
const ctx = vm.createContext({SpreadsheetApp:{openById:()=>({getSheetByName:name=>name==='Pages'?tab:null})}})
vm.runInContext(fs.readdirSync(dir).filter(n=>n.endsWith('.js')).sort().map(n=>fs.readFileSync(path.join(dir,n),'utf8')).join('\n') +
  "\nknowledgeRegisterIds = () => ({DOCUMENTS_ID:'index'}); cachedList = (key,fresh,build) => build();",ctx)
const sheet = values => ({getDataRange:()=>({getDisplayValues:()=>values})})

;(async () => {
  const {buildPages} = await import(path.join(__dirname, '../../../frontend/src/features/lists.js'))
  const list = () => buildPages(JSON.parse(JSON.stringify(ctx.getRows({tables:['pages']}).tables)))
  assert.match(list().warnings[0], /no Pages tab/)
  tab = sheet([['Pipeline ID','Document ID','Title','Description','URL','Published','Run ID'],
    ['42','D-7','Editorial cadence','Options compared','https://page.example.com/42/','05/12/2026','R-9'],
    ['43','','Unsafe link','','javascript:alert(1)','06/12/2026',''],
    ['','','','','','','']])
  const result = list()
  assert.equal(result.pages.length, 2)
  assert.equal(result.pages[0].title, 'Editorial cadence')
  assert.equal(result.pages[0].row, 2)
  assert.equal(result.pages[1].url, '')
  assert.equal(result.warnings.length, 0)
  // A row from before the Type column gets its type from its link.
  assert.equal(result.pages[0].type, 'Page')
  tab = sheet([['Title','URL','Type'],
    ['Forecast','https://drive.google.com/file/d/abc/view','Notebook'],
    ['Model','https://docs.google.com/spreadsheets/d/abc/edit',''],
    ['Deck','https://docs.google.com/presentation/d/abc/edit',''],
    ['Export','https://drive.google.com/file/d/abc/view','']])
  assert.deepEqual(list().pages.map(p => p.type), ['Notebook','Sheet','Slides','File'])
  // Columns are found by name, so a reordered tab still reads; a missing URL column is reported.
  tab = sheet([['URL','Title'],['https://a.example.com/','A']])
  assert.equal(list().pages[0].url, 'https://a.example.com/')
  tab = sheet([['Title'],['A']])
  assert.match(list().warnings[0], /missing URL/)
  console.log('Artifacts list passed')
})().catch(error => { console.error(error); process.exit(1) })
