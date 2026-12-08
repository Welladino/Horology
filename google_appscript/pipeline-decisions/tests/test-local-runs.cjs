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
vm.runInContext(fs.readFileSync(__dirname+'/../src/LocalRuns.js','utf8')+fs.readFileSync(__dirname+'/../src/Graph.js','utf8'),ctx)
const post = body => ctx.doPost({postData:{contents:JSON.stringify(body)}})
assert.throws(()=>ctx.requestLocalRun('1'),/runs are off/)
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
item['Agent type']='Claude Code'
item['Agent status']='Ready'
item.waitingOn=['42','99']
assert.throws(()=>ctx.requestLocalRun('5'),/waiting on #42, #99/)
item.waitingOn=[]
const stuck = ctx.requestLocalRun('4','').request
while (worker({action:'poll'}).result) {}
assert.equal(ctx.getLocalRunStatus('4').request.state,'reserved')
assert.throws(()=>ctx.releaseLocalRun('4','wrong'),/changed/)
assert.equal(ctx.releaseLocalRun('4',stuck.ticket).request.state,'released')
assert.throws(()=>ctx.releaseLocalRun('4',stuck.ticket),/already closed/)
assert.notEqual(ctx.requestLocalRun('4',stuck.ticket).request.ticket,stuck.ticket)
console.log('Local queue authentication, reservation, eligibility, release and duplicate checks passed')

const beforeHealth = JSON.stringify(data)
assert.equal(worker({action:'health'}).ok,true)
assert.equal(JSON.stringify(data),beforeHealth)
data.LOCAL_RUN_ENABLED='false'
assert.equal(worker({action:'health'}).result.enabled,false)
assert.equal(worker({action:'poll'}).ok,false)
assert.equal(post({action:'health',token:'wrong'}).ok,false)

// Agents page: pairing, per-computer tokens, saved paths and checks.
const crypto = require('node:crypto')
ctx.Utilities.DigestAlgorithm = {SHA_256:'sha256'}
ctx.Utilities.computeDigest = (_, text) => [...crypto.createHash('sha256').update(text).digest()].map(b => b > 127 ? b - 256 : b)
ctx.Utilities.getUuid = () => crypto.randomUUID()
props.deleteProperty = key => { delete data[key] }
ctx.ScriptApp = {getService:()=>({getUrl:()=>'https://script.google.com/macros/s/fixture/exec'})}
data.LOCAL_RUN_ENABLED = 'true'
delete data.LOCAL_WORKER_TOKEN

assert.equal(post({action:'pair',code:'WRONG-CODE'}).ok,false)
const pairing = ctx.createLocalPairingCode('Studio Mac')
assert.match(pairing.code,/^[A-F0-9]{4}-[A-F0-9]{4}$/)
assert.ok(!JSON.stringify(data).includes(pairing.code),'only the code hash is stored')
for (let i = 0; i < 4; i++) assert.equal(post({action:'pair',code:'0000-0000'}).ok,false)
assert.ok(data['local.pairing'],'four wrong tries keep the code')
assert.equal(post({action:'pair',code:'0000-0000'}).ok,false)
assert.equal(data['local.pairing'],undefined,'the fifth wrong try ends the code')
assert.equal(post({action:'pair',code:pairing.code}).ok,false)

const second = ctx.createLocalPairingCode('Studio Mac')
const paired = post({action:'pair',code:second.code.toLowerCase()}).result
assert.equal(paired.name,'Studio Mac')
assert.equal(post({action:'pair',code:second.code}).ok,false,'codes are single use')
assert.ok(!JSON.stringify(data).includes(paired.token),'only the token hash is stored')
const mac = body => post({...body,token:paired.token})
assert.equal(post({action:'next',token:'wrong'}).ok,false)

let agents = ctx.getLocalAgents()
assert.equal(agents.devices.length,1)
assert.equal(agents.devices[0].online,true)
assert.equal(agents.devices[0].tokenHash,undefined,'the page never sees the token hash')
assert.throws(()=>ctx.saveLocalAgentPath(paired.deviceId,'Codex','/bin/sh'),/end in \/codex/)
assert.throws(()=>ctx.saveLocalAgentPath(paired.deviceId,'Codex','codex'),/full path/)
assert.throws(()=>ctx.saveLocalAgentPath(paired.deviceId,'Hermes','/x/hermes'),/Unknown agent/)
ctx.saveLocalAgentPath(paired.deviceId,'Codex','/opt/homebrew/bin/codex')
let next = mac({action:'next',checks:{Codex:{path:'/opt/homebrew/bin/codex',found:true,signedIn:true,version:'codex-cli 1.0'}},detected:{Codex:['/opt/homebrew/bin/codex']}}).result
assert.equal(next.paths.Codex,'/opt/homebrew/bin/codex')
agents = ctx.getLocalAgents()
assert.equal(agents.devices[0].checks.Codex.signedIn,true)
assert.equal(JSON.stringify(agents.devices[0].detected.Codex),'["/opt/homebrew/bin/codex"]')
ctx.saveLocalAgentPath(paired.deviceId,'Codex','~/.local/bin/codex')
assert.equal(ctx.getLocalAgents().devices[0].checks.Codex,undefined,'a new path clears its old check')

item['Agent type']='Codex'; item['Run location']='Local'; item.Status='Researching'; item['Agent status']='Ready'
Object.keys(data).filter(k=>k.startsWith('local.request.')).forEach(k=>delete data[k])
const queued = ctx.requestLocalRun('9').request
next = mac({action:'next'}).result
assert.equal(next.request.ticket,queued.ticket)
assert.equal(mac({action:'report',id:'9',ticket:queued.ticket,state:'claimed',runId:'R-4'}).ok,true)
assert.equal(mac({action:'ping'}).ok,true)

ctx.setLocalRunsEnabled(false)
next = mac({action:'next'}).result
assert.equal(next.enabled,false)
assert.equal(next.request,null,'no work is handed out while local runs are off')
assert.throws(()=>ctx.requestLocalRun('10'),/turn them on/i)
ctx.setLocalRunsEnabled(true)

ctx.disconnectLocalDevice(paired.deviceId)
assert.equal(mac({action:'next'}).ok,false,'a disconnected computer is refused')
assert.equal(ctx.getLocalAgents().devices.length,0)
console.log('Local agents pairing, saved paths, checks and disconnect passed')
