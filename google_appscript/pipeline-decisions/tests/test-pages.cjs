const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
let tab = null
const ctx = vm.createContext({
  knowledgeRegisterIds:()=>({DOCUMENTS_ID:'index'}),
  openBook:()=>({getSheetByName:name=>name==='Pages'?tab:null}),
  cachedList:(key,fresh,build)=>build()})
vm.runInContext(fs.readFileSync(__dirname+'/../src/Pages.js','utf8'),ctx)
const sheet = values => ({getDataRange:()=>({getDisplayValues:()=>values})})

assert.match(ctx.getPublishedPages().warnings[0], /no Pages tab/)
tab = sheet([['Pipeline ID','Document ID','Title','Description','URL','Published','Run ID'],
  ['42','D-7','Editorial cadence','Options compared','https://page.example.com/42/','05/12/2026','R-9'],
  ['43','','Unsafe link','','javascript:alert(1)','06/12/2026',''],
  ['','','','','','','']])
const result = ctx.getPublishedPages()
assert.equal(result.pages.length, 2)
assert.equal(result.pages[0].title, 'Editorial cadence')
assert.equal(result.pages[0].row, 2)
assert.equal(result.pages[1].url, '')
assert.equal(result.warnings.length, 0)
// Columns are found by name, so a reordered tab still reads; a missing URL column is reported.
tab = sheet([['URL','Title'],['https://a.example.com/','A']])
assert.equal(ctx.getPublishedPages().pages[0].url, 'https://a.example.com/')
tab = sheet([['Title'],['A']])
assert.match(ctx.getPublishedPages().warnings[0], /missing URL/)
console.log('Published pages list passed')
