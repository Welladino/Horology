<script setup>
import {computed,onMounted,onUnmounted,ref} from 'vue'
import {call} from '../features/api'
import {copyText} from '../features/clipboard'
import BaseButton from '../components/ui/BaseButton.vue'
import TextInput from '../components/ui/TextInput.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import IconAction from '../components/ui/IconAction.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import {errorText,toast} from '../composables/useToasts'
import SheetPanel from '../components/layout/SheetPanel.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {isMobile} from '../composables/useMobile'
import {PhArrowClockwise,PhCopy,PhGraph,PhGlobe,PhInfo} from '@phosphor-icons/vue'

// The owner's own MCP services, on their computer or in their cloud. This page keeps each address,
// checks the ones in the cloud and shows how to add them to Claude and Codex.
const data=ref(null),busy=ref(true),saving=ref(''),error=ref('')
const reach=ref({}),infoOpen=ref(false),address=ref({})
let timer=0

function show(next){
  // Keep an address that is being typed when the page refreshes itself.
  const before=data.value
  next.services.forEach(s=>{
    const saved=before?.services.find(x=>x.key===s.key)?.url
    if(address.value[s.key]===undefined||address.value[s.key]===saved)address.value[s.key]=s.url
  })
  data.value=next
}
async function load(quiet=false){
  if(!quiet)busy.value=!data.value
  try{show(await call('getMcpSetup'));error.value='';if(!quiet)checkServices()}
  catch(e){if(!quiet||!data.value){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load()}})}}
  finally{busy.value=false}
}
// The info card closes on Escape or a click anywhere else.
function closeInfo(event){if(event.type==='keydown'?event.key==='Escape':!event.target.closest?.('.mcp-info'))infoOpen.value=false}
onMounted(()=>{load();timer=setInterval(()=>load(true),30000);document.addEventListener('click',closeInfo);document.addEventListener('keydown',closeInfo)})
onUnmounted(()=>{clearInterval(timer);document.removeEventListener('click',closeInfo);document.removeEventListener('keydown',closeInfo)})

// The script checks the services, so only ones on the internet can be checked. A service with no
// recent traffic starts from cold, so the first answer can take a few seconds.
const checking=ref(false),checkedAt=ref(0)
async function checkServices(){
  if(checking.value||!data.value?.services.some(s=>s.place==='cloud'))return
  checking.value=true
  try{const result=await call('checkMcpServices');reach.value=result.services;checkedAt.value=result.checkedAt}
  catch(e){reach.value={};toast.error('Could not check the services. '+errorText(e))}
  finally{checking.value=false}
}
const signedIn=computed(()=>(data.value?.computers||[]).find(c=>c.graph?.connected))
function serviceState(service){
  if(!service.url)return ['muted','Not set up']
  if(service.place==='local')return service.key==='document-graph'&&signedIn.value?['positive','Connected']:['muted','On your computer']
  const state=reach.value[service.key]
  if(!state)return checking.value?['active','Checking…']:['muted','Not checked']
  return state.online?['positive','Online']:['negative','Offline']
}
async function save(service,url){
  saving.value=service.key
  try{
    const next=await call('saveMcpAddress',service.key,url)
    delete reach.value[service.key];delete address.value[service.key];show(next)
    toast.success(url?'Saved the '+service.name.toLowerCase()+' address.':'Removed the '+service.name.toLowerCase()+' address.')
    checkServices()
  }catch(e){toast.error(errorText(e))}
  finally{saving.value=''}
}

const setUp=computed(()=>(data.value?.services||[]).filter(s=>s.url).length)
const runner=computed(()=>{
  const computers=data.value?.computers||[]
  if(signedIn.value)return {label:'Connected',note:signedIn.value.name+' reaches your document graph'}
  return computers.length?{label:'Not connected',note:computers.find(c=>c.graph?.message)?.graph.message||'Start the runner to check'}:{label:'None',note:'Optional. Add one on the Computers page'}
})
const connection=key=>key==='gateway'?'horology':'horology-document-graph'
// The gateway on a computer checks a token its setup script makes. The document graph there has none.
const needsToken=s=>s.key==='gateway'&&s.place==='local'
const claudeCommand=s=>'claude mcp add --scope user --transport http '+connection(s.key)+' '+s.url+(needsToken(s)?' --header "Authorization: Bearer YOUR_GATEWAY_TOKEN"':'')
const codexCommand=s=>s.place==='local'?'codex mcp add '+connection(s.key)+' --url '+s.url+(needsToken(s)?' --bearer-token-env-var HOROLOGY_GATEWAY_TOKEN':''):'codex mcp login '+connection(s.key)+' --oauth-client-registration dcr'
const picked=ref('')
const pickedService=computed(()=>(data.value?.services||[]).find(s=>s.key===picked.value)||null)
const dock=computed(()=>[{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||checking.value,run:()=>load()}])
</script>

<template>
  <SecondaryBar title="MCP" subtitle="Your own services that your AI tools connect to."><IconAction label="Refresh" :disabled="busy || checking" @click="load()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <div class="page-content agents-page">
    <LoadingState v-if="busy && !data" title="Loading services" />
    <EmptyState v-else-if="error && !data" title="Services could not load" description="The notification has the details."><BaseButton @click="load()">Try again</BaseButton></EmptyState>
    <template v-else-if="data">
      <template v-if="isMobile">
        <p class="ph-text">Your own services that your agents connect to. Start with the document graph.</p>
        <PhoneRow v-for="service in data.services" :key="service.key" :title="service.name" :detail="service.purpose" :badge="serviceState(service)[1]" :tone="serviceState(service)[0]" @click="picked=service.key"/>
      </template>
      <template v-else><div class="metrics mcp-metrics">
        <div><span class="metric-label mcp-metric-label">Services set up <span class="mcp-info"><button type="button" class="mcp-info-button" aria-label="About these services" :aria-expanded="infoOpen" aria-controls="mcp-info-card" @click="infoOpen=!infoOpen"><PhInfo :size="15" aria-hidden="true"/></button><span v-if="infoOpen" id="mcp-info-card" class="mcp-info-card" role="note"><b>On your computer</b><span>Agents on the same computer can use the service. Cloud agents can't reach it, and this page can't check it.</span><b>In your cloud</b><span>Agents anywhere can use it after you sign in. Online means the service is answering. It doesn't tell you whether Claude or Codex is connected to it.</span></span></span></span><strong>{{setUp}}</strong><small>of {{data.services.length}}{{checkedAt ? ' · checked '+new Date(checkedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : ''}}</small></div>
        <div><span class="metric-label">Connected computer</span><strong>{{runner.label}}</strong><small>{{runner.note}}</small></div>
      </div>

      <section v-for="service in data.services" :key="service.key" class="mcp-card" :aria-label="service.name">
        <header class="mcp-card-head">
          <span class="mcp-icon" aria-hidden="true"><PhGraph v-if="service.key==='document-graph'" :size="19"/><PhGlobe v-else :size="19"/></span>
          <div><h2>{{service.name}} <span class="mcp-tag">{{service.required ? 'Required' : 'Optional'}}</span> <span v-if="service.place" class="mcp-tag">{{service.place==='local' ? 'On your computer' : 'In your cloud'}}</span></h2><p>{{service.purpose}}</p></div>
          <span :class="['status-badge','status-badge--'+serviceState(service)[0]]"><span class="status-dot"></span>{{serviceState(service)[1]}}</span>
        </header>
        <div class="mcp-steps">
          <label class="mcp-address-label" :for="'mcp-'+service.key">Address</label>
          <div class="mcp-address"><TextInput :id="'mcp-'+service.key" v-model="address[service.key]" :placeholder="service.localUrl" spellcheck="false"/><BaseButton variant="primary" :disabled="saving===service.key || (address[service.key]||'').trim()===service.url" @click="save(service,(address[service.key]||'').trim())">Save</BaseButton></div>
          <p v-if="!service.url" class="mcp-hint">Running it on this computer? <button type="button" class="agents-link" :disabled="saving===service.key" @click="save(service,service.localUrl)">Use {{service.localUrl}}</button></p>
          <dl v-else>
            <dt>Claude Code</dt><dd><code>{{claudeCommand(service)}}</code> <button type="button" class="agents-link" @click="copyText(claudeCommand(service),'Command')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></dd>
            <template v-if="service.place==='cloud'"><dt>Claude</dt><dd>Open Settings, then Connectors, choose <b>Add custom connector</b>, paste the address and sign in with Google.</dd></template>
            <dt>Codex</dt><dd><template v-if="service.place==='cloud'">Install the Horology plugins with this address, then sign in from Terminal. </template><code>{{codexCommand(service)}}</code> <button type="button" class="agents-link" @click="copyText(codexCommand(service),'Command')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></dd>
          </dl>
          <p v-if="needsToken(service)" class="mcp-hint">The gateway on your computer asks for the token its setup script made. Put it in the command yourself. Never paste it into a chat.</p>
        </div>
      </section></template>
    </template>
  </div>
  <SheetPanel v-if="isMobile && pickedService" :label="pickedService.name" open @close="picked=''">
    <dl class="panel-facts"><dt>State</dt><dd>{{serviceState(pickedService)[1]}}</dd><dt>Needed</dt><dd>{{pickedService.required ? 'Yes, for every run' : 'Optional'}}</dd></dl>
    <label class="panel-field">Address<TextInput v-model="address[pickedService.key]" :placeholder="pickedService.localUrl" spellcheck="false"/></label>
    <div class="ph-acts"><BaseButton variant="primary" :disabled="saving===pickedService.key || (address[pickedService.key]||'').trim()===pickedService.url" @click="save(pickedService,(address[pickedService.key]||'').trim())">Save</BaseButton><BaseButton v-if="!pickedService.url" :disabled="saving===pickedService.key" @click="save(pickedService,pickedService.localUrl)">Use my computer's</BaseButton></div>
    <template v-if="pickedService.url">
      <p v-if="needsToken(pickedService)" class="ph-text">The gateway on your computer asks for the token its setup script made. Put it in the command yourself.</p>
      <h3 class="ph-h">In Claude Code</h3><pre class="ph-code">{{claudeCommand(pickedService)}}</pre>
      <div class="ph-acts"><BaseButton @click="copyText(claudeCommand(pickedService),'Command')">Copy command</BaseButton></div>
      <template v-if="pickedService.place==='cloud'"><h3 class="ph-h">In Claude</h3><p class="ph-text">Open Settings, then Connectors, add a custom connector, paste the address and sign in with Google.</p></template>
      <h3 class="ph-h">In Codex</h3><pre class="ph-code">{{codexCommand(pickedService)}}</pre>
      <div class="ph-acts"><BaseButton @click="copyText(codexCommand(pickedService),'Command')">Copy command</BaseButton></div>
    </template>
  </SheetPanel>
  <MobileDock label="MCP options" :actions="dock"/>
</template>

<style scoped>
.mcp-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
.mcp-card{background:#1a1a1e;border:1px solid #2c2c33;border-radius:12px;margin-bottom:16px;overflow:hidden;color:#e4e4e7}
.mcp-card-head{display:flex;align-items:flex-start;gap:12px;padding:14px 18px;border-bottom:1px solid #2c2c33}
.mcp-card-head>div{flex:1;min-width:0}
.mcp-card-head h2{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0;font-size:15px}
.mcp-card-head p{margin:3px 0 0;color:#aaaab4;font-size:12px}
.mcp-icon{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:9px;background:#26262c;color:#c9bfff}
.mcp-tag{border:1px solid #5a5a64;border-radius:999px;padding:1px 8px;font-size:10px;font-weight:700;color:#e4e4e7}
.mcp-steps{padding:12px 18px 14px;font-size:13px}
.mcp-url{display:flex;align-items:center;gap:10px;font-size:12px;color:#8e8e98}
.mcp-url code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e4e4e7}
.mcp-address{display:flex;align-items:center;gap:8px}.mcp-address>:first-child{flex:1;min-width:0}
.mcp-address-label{display:block;margin-bottom:6px;font-size:12px;font-weight:600;color:#c7c7ce}
.mcp-hint{margin:8px 0 0;color:#aaaab4;font-size:12px;line-height:1.55}
.mcp-steps dl{display:grid;grid-template-columns:90px 1fr;gap:8px 12px;margin:12px 0 0}
.mcp-steps dt{color:#8e8e98;font-size:12px;font-weight:700}
.mcp-steps dd{margin:0;color:#c7c7ce;font-size:12px;line-height:1.55}
.mcp-steps dd code{font-size:11px;color:#e4e4e7;background:#0c0c0e;border:1px solid #2c2c33;border-radius:5px;padding:1px 5px}
.mcp-metrics>div{overflow:visible}
.mcp-metric-label{display:inline-flex;align-items:center;gap:6px}
.mcp-info{position:relative;display:inline-flex;margin:-4px 0}
.mcp-info-button{display:grid;place-items:center;width:22px;height:22px;padding:0;border:1px solid #4a4a52;border-radius:50%;background:transparent;color:#d9d9de}
.mcp-info-button:hover,.mcp-info-button[aria-expanded=true]{background:#f4e3a1;border-color:#f4e3a1;color:#2b2410}
.mcp-info-card{position:absolute;top:calc(100% + 8px);left:-8px;z-index:30;display:grid;gap:4px;width:min(320px,80vw);padding:13px 15px;border:1px solid #e6cf72;border-radius:10px;background:#fbefc0;color:#3a3214;font-size:12px;font-weight:400;line-height:1.5;text-transform:none;letter-spacing:0;box-shadow:0 10px 26px #0009}
.mcp-info-card b{margin-top:4px;color:#2b2410;font-size:12px}.mcp-info-card b:first-child{margin-top:0}
.agents-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:2px 0;color:#c9bfff;font-size:12px;font-weight:600}
.agents-link:hover{text-decoration:underline}
@media(max-width:700px){.mcp-steps dl{grid-template-columns:1fr}}
@media(max-width:600px){.mcp-card-head{flex-wrap:wrap;align-items:flex-start}.mcp-card-head>div{flex:1 1 calc(100% - 60px)}.mcp-card-head>:last-child:not(div){margin-left:48px}}
</style>
