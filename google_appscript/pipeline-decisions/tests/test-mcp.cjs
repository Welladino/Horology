const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const data = {'local.device.abc12345': JSON.stringify({id:'abc12345', name:'Mac', seen:Date.now(), tokenHash:'h'})}
const props = {getProperty:key=>data[key] ?? null, setProperty:(key,v)=>data[key]=v, getProperties:()=>data}
const asked = []
const ctx = vm.createContext({PropertiesService:{getScriptProperties:()=>props},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{computeDigest:()=>[1,2,3],DigestAlgorithm:{SHA_256:1}},
  UrlFetchApp:{fetchAll:reqs=>reqs.map((r,i)=>(asked.push(r.url),{getResponseCode:()=>i===0?200:503}))},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}})
vm.runInContext(fs.readFileSync(__dirname+'/../src/LocalRuns.js','utf8')+fs.readFileSync(__dirname+'/../src/Mcp.js','utf8')+fs.readFileSync(__dirname+'/../src/Setup.js','utf8'),ctx)
let setup = ctx.getMcpSetup()
assert.equal(setup.services[0].required, true)
assert.equal(setup.computers[0].online, true)
assert.equal(setup.computers[0].graph, null)
// No address is built in, and nobody else's service, email or account is named.
assert.equal(setup.services.map(s=>s.url+s.place).join(''),'')
assert.deepEqual(Object.keys(setup).sort(),['computers','services'])
assert.equal(JSON.stringify(ctx.checkMcpServices().services),'{}')
assert.equal(asked.length,0)
// The owner saves their own: this computer over http, anywhere else over https.
assert.throws(()=>ctx.saveMcpAddress('other','https://graph.example.com/mcp'),/Unknown/)
for (const bad of ['graph.example.com/mcp','http://graph.example.com/mcp','https://graph.example.com/','http://127.0.0.1.example.com/mcp','https://me:pw@graph.example.com/mcp','javascript:alert(1)//mcp'])
  assert.throws(()=>ctx.saveMcpAddress('document-graph',bad),/ends in \/mcp/,bad)
setup = ctx.saveMcpAddress('document-graph',' http://127.0.0.1:8765/mcp/ ')
assert.equal(setup.services[0].url,'http://127.0.0.1:8765/mcp')
assert.equal(setup.services[0].place,'local')
assert.equal(JSON.stringify(ctx.checkMcpServices().services),'{}') // Google can't reach this computer
assert.equal(ctx.saveMcpAddress('document-graph','').services[0].url,'')
ctx.saveMcpAddress('document-graph','https://graph.example.com/mcp')
assert.equal(ctx.saveMcpAddress('gateway','https://gateway.example.com/mcp').services[1].place,'cloud')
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
assert.equal(asked[0],'https://graph.example.com/.well-known/oauth-protected-resource/mcp')
console.log('MCP page addresses, service check and computer graph status passed')
