const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const data = {'local.device.abc12345': JSON.stringify({id:'abc12345', name:'Mac', seen:Date.now(), tokenHash:'h'})}
const props = {getProperty:key=>data[key] ?? null, setProperty:(key,v)=>data[key]=v, getProperties:()=>data}
const asked = [], down = new Set()
let uuid = 0
const ctx = vm.createContext({PropertiesService:{getScriptProperties:()=>props},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{getUuid:()=>'0000000'+(++uuid)+'-aaaa',computeDigest:()=>[1,2,3],DigestAlgorithm:{SHA_256:1}},
  UrlFetchApp:{fetchAll:reqs=>reqs.map(r=>{if(r.url.includes('no-such-host'))throw Error('DNS error');asked.push(r);return {getResponseCode:()=>down.has(r.url)?503:r.method==='post'?401:200}})},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}})
vm.runInContext(fs.readFileSync(__dirname+'/../src/LocalRuns.js','utf8')+fs.readFileSync(__dirname+'/../src/Mcp.js','utf8')+fs.readFileSync(__dirname+'/../src/Setup.js','utf8'),ctx)
let setup = ctx.getMcpSetup()
assert.equal(setup.services[0].required, true)
assert.equal(setup.computers[0].online, true)
assert.equal(setup.computers[0].graph, null)
// No address is built in, and nobody else's service, email or account is named.
assert.equal(setup.services.map(s=>s.url+s.place).join(''),'')
assert.deepEqual(Object.keys(setup).sort(),['computers','custom','services'])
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
// An address saved in the gateway's old place becomes an ordinary entry, with the connection name it had.
data['mcp.addresses'] = JSON.stringify({'document-graph':'https://graph.example.com/mcp',gateway:'https://gateway.example.com/mcp'})
assert.equal(ctx.getMcpSetup().custom.map(s=>[s.name,s.connection,s.place,s.token].join()).join(),'Gateway,horology,cloud,false')
// The owner adds their own. The connection name is safe for a command, unique, and survives a rename.
setup = ctx.saveMcpService({name:' My  notes! ',url:'https://notes.example.com/v1/mcp',purpose:'Search my notes'})
const notes = setup.custom[1]
assert.deepEqual([notes.name,notes.connection,notes.place,notes.token],['My notes!','my-notes','cloud',false])
assert.equal(JSON.parse(data['mcp.addresses']).gateway,undefined)
assert.equal(setup.custom[0].connection,'horology')
setup = ctx.saveMcpService({id:notes.id,name:'Notebook',url:'http://localhost:9000/mcp',token:true})
assert.deepEqual([setup.custom[1].name,setup.custom[1].connection,setup.custom[1].place,setup.custom[1].token],['Notebook','my-notes','local',true])
assert.equal(ctx.saveMcpService({name:'My notes',url:'https://a.example.com'}).custom[2].connection,'my-notes-2')
assert.equal(ctx.saveMcpService({name:'Horology document graph',url:'https://no-such-host.example/mcp'}).custom[3].connection,'horology-document-graph-2')
for (const bad of ['','notes.example.com','http://notes.example.com/mcp','https://me:pw@a.example.com/mcp','https://a.example.com/$(id)','https://a.example.com/a b','javascript:alert(1)'])
  assert.throws(()=>ctx.saveMcpService({name:'Bad',url:bad}),/full address/,bad)
assert.throws(()=>ctx.saveMcpService({name:'Bad',url:'https://a.example.com/mcp?api_key=abc'}),/Keys and tokens/)
assert.throws(()=>ctx.saveMcpService({name:'',url:'https://a.example.com/mcp'}),/name/)
assert.throws(()=>ctx.saveMcpService({name:'notebook',url:'https://a.example.com/mcp'}),/already/)
assert.throws(()=>ctx.saveMcpService({id:'gone',name:'Gone',url:'https://a.example.com/mcp'}),/no longer/)
// The runner reports its graph sign-in with its checks.
const device = JSON.parse(data['local.device.abc12345'])
ctx.localStoreChecks_(device, {graph:{connected:true, message:'x'.repeat(500)}})
assert.equal(device.graph.connected, true)
assert.equal(device.graph.message.length, 200)
ctx.localStoreChecks_(device, {graph:{connected:'yes'}})
assert.equal(device.graph.connected, false)
// One address that doesn't exist, or a service that is down, doesn't hide the others.
down.add('https://gateway.example.com/mcp')
const checked = ctx.checkMcpServices().services, saved = ctx.getMcpSetup().custom
assert.equal(checked['document-graph'].online, true)
assert.equal(checked.gateway.online, false)
assert.equal(checked[saved[1].id], undefined) // on the owner's computer
assert.equal(checked[saved[2].id].online, true) // it asks for a sign-in, so it's there
assert.equal(checked[saved[3].id].online, false)
assert.ok(asked.some(r=>r.url==='https://graph.example.com/.well-known/oauth-protected-resource/mcp'))
for (const s of saved.slice()) setup = ctx.removeMcpService(s.id)
assert.equal(setup.custom.length,0)
assert.equal(ctx.getMcpSetup().services[0].url,'https://graph.example.com/mcp')
console.log('MCP page addresses, own services, service check and computer graph status passed')
