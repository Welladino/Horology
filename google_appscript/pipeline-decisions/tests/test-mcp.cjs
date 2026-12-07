const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const data = {'local.device.abc12345': JSON.stringify({id:'abc12345', name:'Mac', seen:Date.now(), tokenHash:'h'})}
const props = {getProperty:key=>data[key] ?? null, setProperty:(key,v)=>data[key]=v, getProperties:()=>data}
const ctx = vm.createContext({PropertiesService:{getScriptProperties:()=>props},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{computeDigest:()=>[1,2,3],DigestAlgorithm:{SHA_256:1}},
  UrlFetchApp:{fetchAll:reqs=>reqs.map((r,i)=>({getResponseCode:()=>i===0?200:503}))},
  knowledgeRegisterIds:()=>({PIPELINE_ID:'p',DECISIONS_ID:'d',DOCUMENTS_ID:'',AGENTS_ID:'a'}),
  ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}})
vm.runInContext(fs.readFileSync(__dirname+'/../src/LocalRuns.js','utf8')+fs.readFileSync(__dirname+'/../src/Mcp.js','utf8')+fs.readFileSync(__dirname+'/../src/Setup.js','utf8'),ctx)
let setup = ctx.getMcpSetup()
assert.equal(setup.services[0].required, true)
assert.equal(JSON.stringify(setup.registers), JSON.stringify({pipeline:'p',decisions:'d',documents:'',agents:'a'}))
assert.equal(setup.computers[0].online, true)
assert.equal(setup.computers[0].graph, null)
assert.match(setup.operatorEmail,/^[^@\s]+@[^@\s]+\.[a-z]+$/)
assert.equal(typeof ctx.setMcpOperatorEmail,'undefined')
assert.throws(()=>ctx.recordMcpAccessRequest({email:'me@example.com',workspace:'Has Spaces'}),/lowercase/)
assert.throws(()=>ctx.recordMcpAccessRequest({email:'',workspace:'acme'}),/Enter your/)
assert.match(setup.syncAccount,/@.*iam\.gserviceaccount\.com$/)
const id = n => String(n).repeat(30)
assert.throws(()=>ctx.recordMcpAccessRequest({email:'me@example.com',workspace:'acme',sheets:{pipeline:id(1)}}),/Pipeline, Decision Register and Document Index/)
assert.throws(()=>ctx.recordMcpAccessRequest({email:'me@example.com',workspace:'acme',sheets:{pipeline:'short',decisions:id(2),documents:id(3)}}),/looks wrong/)
const sent = ctx.recordMcpAccessRequest({email:'me@example.com',workspace:'acme',shared:true,
  sheets:{pipeline:'https://docs.google.com/spreadsheets/d/'+id(1)+'/edit#gid=0',decisions:id(2),documents:id(3)}}).request
assert.equal(sent.status,'requested')
assert.equal(sent.shared,true)
// A pasted link is reduced to its ID, and the optional Agent Register may be blank.
assert.equal(JSON.stringify(sent.sheets),JSON.stringify({pipeline:id(1),decisions:id(2),documents:id(3),agents:''}))
assert.equal(ctx.setMcpAccessStatus('granted').request.status,'granted')
assert.throws(()=>ctx.setMcpAccessStatus('other'),/Unknown/)
// The runner reports its graph sign-in with its checks.
const device = JSON.parse(data['local.device.abc12345'])
ctx.localStoreChecks_(device, {graph:{connected:true, message:'x'.repeat(500)}})
assert.equal(device.graph.connected, true)
assert.equal(device.graph.message.length, 200)
ctx.localStoreChecks_(device, {graph:{connected:'yes'}})
assert.equal(device.graph.connected, false)
const checked = ctx.checkMcpServices()
assert.equal(checked.services['document-graph'].online, true)
assert.equal(checked.services.gateway.online, false)
console.log('MCP page setup, access request and computer graph status passed')
