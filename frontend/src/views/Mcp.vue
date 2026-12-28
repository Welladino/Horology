<script setup>
import {computed,onMounted,onUnmounted,ref} from 'vue'
import {call} from '../features/api'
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
import ConnectSteps from '../components/mcp/ConnectSteps.vue'
import ServiceDialog from '../components/mcp/ServiceDialog.vue'
import {PhArrowClockwise,PhGraph,PhInfo,PhPlugs,PhPlus} from '@phosphor-icons/vue'

// The document graph, and any MCP services the owner adds for themself. This page keeps each address,
// checks the ones on the internet and shows how to add them to Claude and Codex.
const data=ref(null),busy=ref(true),saving=ref(''),error=ref('')
const reach=ref({}),infoOpen=ref(false),address=ref({})
let timer=0

// The one service Horology needs, and the owner's own. A script from before the list has no `custom`.
const required=computed(()=>(data.value?.services||[]).filter(s=>s.required))
const own=computed(()=>(data.value?.custom||[]).map(s=>({...s,key:s.id})))
const all=computed(()=>[...required.value,...own.value])
const canAdd=computed(()=>Array.isArray(data.value?.custom))
const dialog=ref(null)
function saved(next){show(next);reach.value={};checkServices()}
async function remove(service){
  saving.value=service.key
  try{
    show(await call('removeMcpService',service.id));picked.value=''
    toast.success('Removed '+service.name+' from this page. Claude and Codex stay connected until you remove it there.')
  }catch(e){toast.error(errorText(e))}
  finally{saving.value=''}
}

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
  if(checking.value||!all.value.some(s=>s.place==='cloud'))return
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

const setUp=computed(()=>all.value.filter(s=>s.url).length)
const runner=computed(()=>{
  const computers=data.value?.computers||[]
  if(signedIn.value)return {label:'Connected',note:signedIn.value.name+' reaches your document graph'}
  return computers.length?{label:'Not connected',note:computers.find(c=>c.graph?.message)?.graph.message||'Start the runner to check'}:{label:'None',note:'Optional. Add one on the Computers page'}
})
const picked=ref('')
const pickedService=computed(()=>all.value.find(s=>s.key===picked.value)||null)
const dock=computed(()=>[{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||checking.value,run:()=>load()}])
</script>

<template>
  <SecondaryBar title="MCP" subtitle="The services your AI tools connect to."><IconAction label="Refresh" :disabled="busy || checking" @click="load()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <div class="page-content agents-page">
    <LoadingState v-if="busy && !data" title="Loading services" />
    <EmptyState v-else-if="error && !data" title="Services could not load" description="The notification has the details."><BaseButton @click="load()">Try again</BaseButton></EmptyState>
    <template v-else-if="data">
      <template v-if="isMobile">
        <p class="ph-text">Services your agents connect to. Start with the document graph.</p>
        <PhoneRow v-for="service in required" :key="service.key" :title="service.name" :detail="service.purpose" :badge="serviceState(service)[1]" :tone="serviceState(service)[0]" @click="picked=service.key"/>
        <h2 class="ph-title">Your own services</h2>
        <PhoneRow v-for="service in own" :key="service.key" :title="service.name" :detail="service.purpose || service.url" :badge="serviceState(service)[1]" :tone="serviceState(service)[0]" @click="picked=service.key"/>
        <p v-if="!canAdd" class="ph-text">Update your workspace script to add your own services.</p>
        <p v-else-if="!own.length" class="ph-text">Optional. Add any other MCP service your agents use.</p>
        <div v-if="canAdd" class="ph-acts"><BaseButton @click="dialog.open()">Add service</BaseButton></div>
      </template>
      <template v-else><div class="metrics mcp-metrics">
        <div><span class="metric-label mcp-metric-label">Services set up <span class="mcp-info"><button type="button" class="mcp-info-button" aria-label="About these services" :aria-expanded="infoOpen" aria-controls="mcp-info-card" @click="infoOpen=!infoOpen"><PhInfo :size="15" aria-hidden="true"/></button><span v-if="infoOpen" id="mcp-info-card" class="mcp-info-card" role="note"><b>On your computer</b><span>Agents on the same computer can use the service. Cloud agents can't reach it, and this page can't check it.</span><b>On the internet</b><span>Agents anywhere can use it after you sign in. Online means the service is answering. It doesn't tell you whether Claude or Codex is connected to it.</span></span></span></span><strong>{{setUp}}</strong><small>{{own.length ? own.length+' of your own' : 'None of your own yet'}}{{checkedAt ? ' · checked '+new Date(checkedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : ''}}</small></div>
        <div><span class="metric-label">Connected computer</span><strong>{{runner.label}}</strong><small>{{runner.note}}</small></div>
      </div>

      <section v-for="service in required" :key="service.key" class="mcp-card" :aria-label="service.name">
        <header class="mcp-card-head">
          <span class="mcp-icon" aria-hidden="true"><PhGraph :size="19"/></span>
          <div><h2>{{service.name}} <span class="mcp-tag">Required</span> <span v-if="service.place" class="mcp-tag">{{service.place==='local' ? 'On your computer' : 'In your cloud'}}</span></h2><p>{{service.purpose}}</p></div>
          <span :class="['status-badge','status-badge--'+serviceState(service)[0]]"><span class="status-dot"></span>{{serviceState(service)[1]}}</span>
        </header>
        <div class="mcp-steps">
          <label class="mcp-address-label" :for="'mcp-'+service.key">Address</label>
          <div class="mcp-address"><TextInput :id="'mcp-'+service.key" v-model="address[service.key]" :placeholder="service.localUrl" spellcheck="false"/><BaseButton variant="primary" :disabled="saving===service.key || (address[service.key]||'').trim()===service.url" @click="save(service,(address[service.key]||'').trim())">Save</BaseButton></div>
          <p v-if="!service.url" class="mcp-hint">Running it on this computer? <button type="button" class="agents-link" :disabled="saving===service.key" @click="save(service,service.localUrl)">Use {{service.localUrl}}</button></p>
          <ConnectSteps v-else :service="service"/>
        </div>
      </section>

      <header class="mcp-own-head"><div><h2>Your own services</h2><p>Optional. Any other MCP service your agents use. Only you see this list.</p></div><BaseButton v-if="canAdd" @click="dialog.open()"><PhPlus :size="15" aria-hidden="true"/> Add service</BaseButton></header>
      <p v-if="!canAdd" class="mcp-empty">Update your workspace script to add your own services.</p>
      <p v-else-if="!own.length" class="mcp-empty">Nothing here yet. Add a service to keep its address and connection commands in one place.</p>
      <section v-for="service in own" :key="service.key" class="mcp-card" :aria-label="service.name">
        <header class="mcp-card-head">
          <span class="mcp-icon" aria-hidden="true"><PhPlugs :size="19"/></span>
          <div><h2>{{service.name}} <span v-if="service.place==='local'" class="mcp-tag">On your computer</span></h2><p v-if="service.purpose">{{service.purpose}}</p></div>
          <span :class="['status-badge','status-badge--'+serviceState(service)[0]]"><span class="status-dot"></span>{{serviceState(service)[1]}}</span>
        </header>
        <div class="mcp-steps">
          <p class="mcp-own-url"><code>{{service.url}}</code><button type="button" class="agents-link" @click="dialog.open(service)">Edit</button><button type="button" class="agents-link" :disabled="saving===service.key" @click="remove(service)">Remove</button></p>
          <ConnectSteps :service="service"/>
        </div>
      </section></template>
    </template>
  </div>
  <SheetPanel v-if="isMobile && pickedService" :label="pickedService.name" open @close="picked=''">
    <dl class="panel-facts"><dt>State</dt><dd>{{serviceState(pickedService)[1]}}</dd><dt>Needed</dt><dd>{{pickedService.required ? 'Yes, for every run' : 'Optional'}}</dd></dl>
    <template v-if="pickedService.required">
    <label class="panel-field">Address<TextInput v-model="address[pickedService.key]" :placeholder="pickedService.localUrl" spellcheck="false"/></label>
    <div class="ph-acts"><BaseButton variant="primary" :disabled="saving===pickedService.key || (address[pickedService.key]||'').trim()===pickedService.url" @click="save(pickedService,(address[pickedService.key]||'').trim())">Save</BaseButton><BaseButton v-if="!pickedService.url" :disabled="saving===pickedService.key" @click="save(pickedService,pickedService.localUrl)">Use my computer's</BaseButton></div>
    </template>
    <template v-else>
      <p v-if="pickedService.purpose" class="ph-text">{{pickedService.purpose}}</p>
      <pre class="ph-code">{{pickedService.url}}</pre>
      <div class="ph-acts"><BaseButton @click="dialog.open(pickedService)">Edit</BaseButton><BaseButton :disabled="saving===pickedService.key" @click="remove(pickedService)">Remove</BaseButton></div>
    </template>
    <ConnectSteps v-if="pickedService.url" :service="pickedService"/>
  </SheetPanel>
  <ServiceDialog ref="dialog" @saved="saved"/>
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
.mcp-address{display:flex;align-items:center;gap:8px}.mcp-address>:first-child{flex:1;min-width:0}
.mcp-address-label{display:block;margin-bottom:6px;font-size:12px;font-weight:600;color:#c7c7ce}
.mcp-metrics>div{overflow:visible}
.mcp-metric-label{display:inline-flex;align-items:center;gap:6px}
.mcp-info{position:relative;display:inline-flex;margin:-4px 0}
.mcp-info-button{display:grid;place-items:center;width:22px;height:22px;padding:0;border:1px solid #4a4a52;border-radius:50%;background:transparent;color:#d9d9de}
.mcp-info-button:hover,.mcp-info-button[aria-expanded=true]{background:#f4e3a1;border-color:#f4e3a1;color:#2b2410}
.mcp-info-card{position:absolute;top:calc(100% + 8px);left:-8px;z-index:30;display:grid;gap:4px;width:min(320px,80vw);padding:13px 15px;border:1px solid #e6cf72;border-radius:10px;background:#fbefc0;color:#3a3214;font-size:12px;font-weight:400;line-height:1.5;text-transform:none;letter-spacing:0;box-shadow:0 10px 26px #0009}
.mcp-info-card b{margin-top:4px;color:#2b2410;font-size:12px}.mcp-info-card b:first-child{margin-top:0}
@media(max-width:600px){.mcp-card-head{flex-wrap:wrap;align-items:flex-start}.mcp-card-head>div{flex:1 1 calc(100% - 60px)}.mcp-card-head>:last-child:not(div){margin-left:48px}}
.mcp-own-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:30px 0 14px}.mcp-own-head h2{margin:0;font-size:16px}.mcp-own-head p{margin:4px 0 0;color:#a3a3ad;font-size:13px}.mcp-own-head .button{flex:none}
.mcp-empty{margin:0;padding:20px;border:1px dashed #3b3b42;border-radius:12px;color:#a3a3ad;font-size:13px}
.mcp-own-url{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:0}.mcp-own-url code{overflow-wrap:anywhere}
</style>
