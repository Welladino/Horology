<script setup>
import {computed,onMounted,onUnmounted,ref,watch} from 'vue'
import {call} from '../features/api'
import {getCachedView,setCachedView} from '../features/viewCache'
import {copyText} from '../features/clipboard'
import {GATEWAY,connections,findGateway} from '../features/mcpConnections'
import BaseButton from '../components/ui/BaseButton.vue'
import TextInput from '../components/ui/TextInput.vue'
import MetaChip from '../components/ui/MetaChip.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import IconAction from '../components/ui/IconAction.vue'
import PanelButton from '../components/ui/PanelButton.vue'
import PagePanel from '../components/layout/PagePanel.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import {errorText,toast} from '../composables/useToasts'
import SheetPanel from '../components/layout/SheetPanel.vue'
import PanelClose from '../components/layout/PanelClose.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile} from '../composables/useMobile'
import ConnectSteps from '../components/mcp/ConnectSteps.vue'
import {PhArrowClockwise,PhCopy,PhGraph,PhListChecks,PhPlugs,PhPlugsConnected} from '@phosphor-icons/vue'

// Horology's two services: the document graph every run needs, and the optional gateway. The page keeps each
// address, shows which tools on the owner's computers reach it, and has the commands to connect another.
const emit=defineEmits(['navigate'])
const kept=getCachedView('mcp')
const data=ref(kept?.data||null),devices=ref(kept?.devices||[]),details=ref(kept?.details||{}),reach=ref(kept?.reach||{})
const busy=ref(!kept),refreshing=ref(false),saving=ref(false),error=ref('')
// Every new copy is kept, so coming back shows the services at once.
watch([data,devices,details,reach],()=>{if(data.value)setCachedView('mcp',{data:data.value,devices:devices.value,details:details.value,reach:reach.value})},{deep:true})
let timer=0

const services=computed(()=>{
  if(!data.value)return []
  const graph=data.value.services.find(s=>s.key==='document-graph'),gateway=findGateway(data.value.custom)
  return [{...graph,icon:PhGraph,about:'Horology\'s memory. Agents use it to find earlier work and to claim and record every run.'},
    {url:'',place:'',...gateway,id:gateway?.id||'',key:'gateway',name:'Gateway',localUrl:GATEWAY.localUrl,about:GATEWAY.purpose,icon:PhPlugs,
      // A script from before the list has nowhere to keep it.
      old:!Array.isArray(data.value.custom)}]
})
const rows=service=>devices.value.flatMap(d=>connections(service.key,d,details.value[d.id]).map(row=>({...row,device:d.name,key:d.id+row.tool})))

// When any computer last ran its checks. The connections are as they were then.
const checkedAt=computed(()=>Math.max(0,...Object.values(details.value).flatMap(agents=>Object.values(agents||{}).map(a=>a?.checkedAt||0))))
const checkedText=computed(()=>{if(!checkedAt.value)return 'Press Check now to see which tools are connected.';const m=Math.round((Date.now()-checkedAt.value)/60000);return 'Last checked '+(m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':'on '+new Date(checkedAt.value).toLocaleDateString())+'. The runner and any fixes are on the Computers page.'})
async function loadComputers(full){
  try{
    const before=new Set(waiting.value.map(d=>d.id))
    devices.value=(await call('getLocalAgents')).devices
    const due=devices.value.filter(d=>full||before.has(d.id))
    await Promise.all(due.map(async d=>{details.value[d.id]=(await call('getLocalCheckDetails',d.id)).agents}))
  }catch(e){if(full)toast.error('Could not read your computers. '+errorText(e))}
}
async function load(quiet=false){
  if(!quiet){busy.value=!data.value;refreshing.value=!!data.value}
  try{data.value=await call('getMcpSetup');error.value='';if(!quiet)checkServices()}
  catch(e){if(!quiet||!data.value){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load()}})}}
  finally{busy.value=false}
  if(data.value)await loadComputers(!quiet)
  refreshing.value=false
}
// Every 30 seconds the page refreshes, or every 5 while a computer is checking.
let tick=0
onMounted(()=>{load();timer=setInterval(()=>{tick++;if(tick%6===0)load(true);else if(waiting.value.some(d=>d.online))loadComputers()},5000)})
onUnmounted(()=>clearInterval(timer))

// The script checks the services, so only ones on the internet can be checked. A service with no
// recent traffic starts from cold, so the first answer can take a few seconds.
const infoOpen=ref(false),checking=ref(false)
async function checkServices(){
  if(checking.value||!services.value.some(s=>s.place==='cloud'))return
  checking.value=true
  try{reach.value=(await call('checkMcpServices')).services}
  catch(e){reach.value={};toast.error('Could not check the services. '+errorText(e))}
  finally{checking.value=false}
}
function serviceState(service){
  if(!service.url)return ['muted','Not set up']
  if(service.place==='local')return ['muted','On your computer']
  const state=reach.value[service.id||service.key]
  if(!state)return checking.value?['active','Checking…']:['muted','Not checked']
  return state.online?['positive','Online']:['negative','Offline']
}
// Check now asks each connected computer's runner to look at its tools' connections.
const waiting=computed(()=>devices.value.filter(d=>d.checkRequested)),asking=ref(false)
const lookingNow=computed(()=>asking.value||waiting.value.some(d=>d.online))
async function checkNow(){
  const online=devices.value.filter(d=>d.online)
  if(!online.length){toast.error('No computer is connected. Start the runner on one, then check again.');return}
  asking.value=true;checkServices()
  try{
    for(const d of online)Object.assign(d,await call('requestLocalCheck',d.id))
    toast.success('The checks start within 30 seconds and take about a minute.')
  }catch(e){toast.error(errorText(e))}
  finally{asking.value=false}
}

const picked=ref(''),draft=ref('')
const service=computed(()=>services.value.find(s=>s.key===picked.value)||null)
function open(s){picked.value=s.key;draft.value=s.url}
async function save(url){
  const s=service.value
  saving.value=true
  try{
    data.value=s.key==='document-graph'?await call('saveMcpAddress',s.key,url)
      :url?await call('saveMcpService',{id:s.id,name:s.id?data.value.custom.find(c=>c.id===s.id).name:GATEWAY.name,url,purpose:GATEWAY.purpose,token:url.startsWith('http:')})
        :s.id?await call('removeMcpService',s.id):data.value
    draft.value=service.value.url;reach.value={}
    toast.success(url?'Saved the '+s.name.toLowerCase()+' address.':'Removed the '+s.name.toLowerCase()+' address. Claude and Codex stay connected until you remove it there.')
    checkServices()
  }catch(e){toast.error(errorText(e))}
  finally{saving.value=false}
}

const dock=computed(()=>[{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||checking.value,run:()=>load()},{label:'Check now',icon:PhListChecks,disabled:lookingNow.value||!devices.value.length,run:checkNow}])
const numbers=computed(()=>{
  const all=services.value.filter(s=>s.url).flatMap(rows),ok=all.filter(r=>r.tone==='positive').length
  return [['Services set up',services.value.filter(s=>s.url).length,'of 2, and the gateway is optional'],['Tools connected',ok,'of '+all.length+' on your computers']]
})
</script>

<template>
  <SecondaryBar title="MCP" subtitle="The services your agents use, and which tools are connected to them."><BaseButton v-if="data && devices.length" type="button" variant="primary" class="button--ink" :disabled="lookingNow" @click="checkNow"><PhListChecks :size="16" aria-hidden="true"/> {{lookingNow ? 'Checking…' : 'Check now'}}</BaseButton><PanelButton v-if="data" :open="infoOpen" @click="infoOpen=true"/><IconAction label="Refresh" :disabled="busy || checking" @click="load()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <PagePanel v-if="data && !isMobile" v-model:open="infoOpen" title="MCP" subtitle="The services your agents use, and which tools are connected to them." :numbers="numbers"><template #about><p><b>On your computer</b>Agents on the same computer can use the service. Cloud agents can't reach it, and this page can't check it.</p><p><b>Online</b>The service is answering on the internet. The list under it shows which of your tools are connected.</p><p><b>Claude and ChatGPT apps</b>This page can't see their connections. Look in each app's own settings.</p></template></PagePanel>
  <div class="page-content agents-page">
    <p v-if="refreshing" class="hint" role="status">Updating services…</p>
    <LoadingState v-if="busy && !data" title="Loading services" />
    <EmptyState v-else-if="error && !data" title="Services could not load" description="The notification has the details."><BaseButton @click="load()">Try again</BaseButton></EmptyState>
    <div v-else-if="data" class="detail-split" :class="{'no-panel':!service}">
      <div class="detail-split-main">
        <section v-for="s in services" :key="s.key" class="mcp-card" :aria-label="s.name">
          <header class="mcp-head">
            <span class="mcp-icon" aria-hidden="true"><component :is="s.icon" :size="19"/></span>
            <div><h2>{{s.name}} <MetaChip :value="s.required ? 'Required' : 'Optional'"/></h2><p>{{s.about}}</p></div>
            <span :class="['status-badge','status-badge--'+serviceState(s)[0]]"><span class="status-dot"></span>{{serviceState(s)[1]}}</span>
          </header>
          <template v-if="s.url">
            <div class="mcp-url"><code>{{s.url}}</code><BaseButton type="button" variant="primary" @click="copyText(s.url,'Address')"><PhCopy :size="15" aria-hidden="true"/> Copy</BaseButton><BaseButton type="button" variant="primary" @click="open(s)"><PhPlugsConnected :size="15" aria-hidden="true"/> Connect</BaseButton></div>
            <ul v-if="rows(s).length" class="mcp-rows" :aria-label="'Connected to '+s.name">
              <li v-for="row in rows(s)" :key="row.key"><span class="mcp-tool"><b>{{row.tool}}</b><small>{{row.device}}</small></span><span :class="['status-badge','status-badge--'+row.tone]"><span class="status-dot"></span>{{row.label}}</span><small v-if="row.note" class="mcp-note">{{row.note}}</small></li>
            </ul>
            <p class="mcp-foot">{{devices.length ? checkedText : 'Connect a computer to see which of its tools reach this service.'}} <BaseButton type="button" variant="primary" @click="emit('navigate','Computers')">Open Computers</BaseButton></p>
          </template>
          <p v-else-if="s.old" class="mcp-foot">Update your workspace script to add the gateway.</p>
          <p v-else class="mcp-foot">{{s.required ? 'Agents can\'t run Pipeline items without it.' : 'You can add it any time.'}} <BaseButton type="button" variant="primary" @click="open(s)">Set it up</BaseButton></p>
        </section>
      </div>

      <SheetPanel v-if="service" :key="service.key" class="detail-panel" :label="service.name" open @close="picked=''">
        <div class="detail-panel-inner">
          <header class="detail-panel-head"><span class="eyebrow">{{service.required ? 'REQUIRED' : 'OPTIONAL'}}</span><h2>{{service.name}}</h2><PanelClose @click="picked=''"/></header>
          <div class="detail-panel-body dark-fields">
            <section class="panel-section">
              <form class="mcp-form" @submit.prevent="save(draft.trim())">
                <label class="panel-field">Address<TextInput v-model="draft" :placeholder="service.localUrl" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false"/></label>
                <div class="mcp-acts"><BaseButton variant="primary" :disabled="saving || draft.trim()===service.url">Save</BaseButton><BaseButton v-if="!service.url" type="button" :disabled="saving" @click="save(service.localUrl)">Use this computer's</BaseButton><a v-if="!service.url" class="button" :href="service.required ? '/setup/connect-your-agent/' : '/setup/add-the-gateway/'" target="_blank" rel="noopener">Open the guide</a></div>
                <p class="panel-hint">{{service.url ? 'Clear it and save to take the service off this page.' : 'This computer\'s address is '+service.localUrl+'.'}}</p>
              </form>
            </section>
            <ConnectSteps v-if="service.url" :service="service"/>
          </div>
        </div>
      </SheetPanel>
    </div>
  </div>
  <MobileDock label="MCP options" :actions="dock"/>
</template>

<style scoped>
.mcp-card{background:#1a1a1e;border:1px solid #2c2c33;border-radius:12px;margin-bottom:16px;overflow:hidden;color:#e4e4e7}
.mcp-head{display:flex;align-items:center;gap:12px;padding:14px 18px}
.mcp-head>div{flex:1;min-width:0}
.mcp-head h2{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0;font-size:15px}
.mcp-head p{margin:3px 0 0;color:#aaaab4;font-size:12.5px}
.mcp-icon{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:9px;background:#26262c;color:#c9bfff}
.mcp-url{display:flex;align-items:center;gap:8px;padding:11px 18px;border-top:1px solid #2c2c33;background:#16161a}
.mcp-url code{flex:1;min-width:0;overflow-wrap:anywhere;color:#e4e4e7;font-size:12px}
.mcp-rows{margin:0;padding:0;list-style:none}
.mcp-rows li{display:grid;grid-template-columns:minmax(0,1fr) 150px minmax(0,1.5fr);align-items:center;gap:14px;min-height:48px;padding:8px 18px;border-top:1px solid #2c2c33}
.mcp-rows .status-badge{justify-self:start}
.mcp-tool{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;font-size:14px}.mcp-rows small{color:#aaaab4;font-size:12px}
.mcp-foot{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0;padding:11px 18px;border-top:1px solid #2c2c33;color:#aaaab4;font-size:12.5px}
.mcp-form{display:grid;gap:9px}.mcp-form .panel-hint{margin:0}.mcp-acts{display:flex;flex-wrap:wrap;gap:8px}.mcp-acts a{text-decoration:none}
@media(max-width:850px){.mcp-card:first-child{margin-top:14px}.mcp-head{flex-wrap:wrap;align-items:flex-start;padding:14px}.mcp-head>div{flex:1 1 calc(100% - 60px)}.mcp-head>.status-badge{margin-left:48px}.mcp-head p,.mcp-foot{font-size:14px;line-height:1.45}
.mcp-url{flex-wrap:wrap;padding:12px 14px}.mcp-url code{flex-basis:100%}
.mcp-rows li{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:10px 14px}.mcp-note{grid-column:1/-1}.mcp-tool{display:grid}.mcp-foot{padding:12px 14px}}
</style>
