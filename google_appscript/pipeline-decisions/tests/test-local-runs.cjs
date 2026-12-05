const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const data = {}, item = {'Agent status':'Ready','Agent type':'Claude Code','Run location':'Local'}
const props = {getProperty:key=>data[key] ?? null, setProperty:(key,v)=>data[key]=v, getProperties:()=>data}
let number = 0, locked = false
const ctx = vm.createContext({ PropertiesService:{getScriptProperties:()=>props},
  LockService:{getScriptLock:()=>({waitLock(){assert(!locked);locked=true},releaseLock(){locked=false}})},
  Utilities:{getUuid:()=>String(++number)},getPipelineItem:()=>item,
  ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}})
vm.runInContext(fs.readFileSync(__dirname+'/../src/LocalRuns.js','utf8'),ctx)
const post = body => ctx.doPost({postData:{contents:JSON.stringify(body)}})
assert.throws(()=>ctx.requestLocalRun('1'),/disabled/)
Object.assign(data,{LOCAL_RUN_ENABLED:'true',LOCAL_WORKER_TOKEN:'fixture'})
item['Agent status']='No action'
assert.throws(()=>ctx.requestLocalRun('1'),/Ready/)
item['Agent status']='Ready'
const r = ctx.requestLocalRun('1','').request
assert.equal(r.agentType,'Claude Code')
assert.equal(ctx.requestLocalRun('1','').request.ticket,r.ticket)
assert.equal(post({action:'poll'}).ok,false)
const worker = body => post({...body,token:'fixture'})
assert.equal(worker({action:'poll'}).result.ticket,r.ticket)
assert.equal(worker({action:'poll'}).result,null)
assert.equal(worker({action:'report',id:'1',ticket:'wrong',state:'released'}).ok,false)
assert.equal(worker({...r,action:'report',state:'released'}).ok,true)
assert.equal(ctx.requestLocalRun('1','').request.state,'released')
assert.notEqual(ctx.requestLocalRun('1',r.ticket).request.ticket,r.ticket)

item['Agent type']='Codex'
item['Run location']=''
const codex = ctx.requestLocalRun('2').request
assert.equal(codex.agentType,'Codex')
item['Agent type']='Claude Code'
assert.equal(ctx.getLocalRunStatus('2').request.agentType,'Codex')
assert.equal(worker({action:'poll'}).result.agentType,'Claude Code')
assert.equal(worker({action:'poll'}).result.agentType,'Codex')

item['Agent type']='Codex'
item['Run location']='Cloud'
assert.throws(()=>ctx.requestLocalRun('3'),/local Claude Code or Codex/)
item['Run location']='Local'
item.Status='Awaiting decision'
assert.throws(()=>ctx.requestLocalRun('3'),/Ready/)
item.Status='Researching'
item['Agent type']='Hermes'
assert.throws(()=>ctx.requestLocalRun('3'),/Ready/)
console.log('Local queue authentication, reservation, eligibility and duplicate checks passed')

const beforeHealth = JSON.stringify(data)
assert.equal(worker({action:'health'}).ok,true)
assert.equal(JSON.stringify(data),beforeHealth)
data.LOCAL_RUN_ENABLED='false'
assert.equal(worker({action:'health'}).result.enabled,false)
assert.equal(worker({action:'poll'}).ok,false)
assert.equal(post({action:'health',token:'wrong'}).ok,false)
