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
import {PhArrowClockwise,PhCopy,PhEnvelopeSimple,PhGraph,PhGlobe,PhInfo,PhShareNetwork} from '@phosphor-icons/vue'

const emit=defineEmits(['navigate'])
// Horology's hosted MCP services. Access is approved by the Horology admin; this page checks
// the services are online and sends an access request by email.
const data=ref(null),busy=ref(true),saving=ref(''),error=ref('')
const reach=ref({}),infoOpen=ref(false)
const EMAIL_KEY='horology.accessEmail',WORKSPACE_KEY='horology.accessWorkspace'
const email=ref(globalThis.localStorage?.getItem(EMAIL_KEY)||''),workspace=ref(globalThis.localStorage?.getItem(WORKSPACE_KEY)||'')
// The sheets sent with the request. They start from the workspace's Registers tab and can be changed.
const SHEETS=[['pipeline','Pipeline',true],['decisions','Decision Register',true],['documents','Document Index',true],['agents','Agent Register',false]]
const sheets=ref({pipeline:'',decisions:'',documents:'',agents:''})
const shared=computed(()=>!!data.value?.shared)
function sheetId(value){const text=String(value||'').trim(),link=text.match(/\/spreadsheets\/d\/([\w-]+)/);return link?link[1]:text}
const sheetValid=value=>!sheetId(value)||/^[\w-]{20,100}$/.test(sheetId(value))
let timer=0

async function load(quiet=false){
  if(!quiet)busy.value=!data.value
  try{
    data.value=await call('getMcpSetup');error.value=''
    const request=data.value.request
    if(request&&!email.value)email.value=request.email||''
    if(request&&!workspace.value)workspace.value=request.workspace||''
    const known=Object.assign({},data.value.registers||{},request?.sheets||{})
    SHEETS.forEach(([key])=>{if(!sheets.value[key])sheets.value[key]=known[key]||''})
    if(!quiet)checkServices()
  }
  catch(e){if(!quiet||!data.value){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load()}})}}
  finally{busy.value=false}
}
// The info card closes on Escape or a click anywhere else.
function closeInfo(event){if(event.type==='keydown'?event.key==='Escape':!event.target.closest?.('.mcp-info'))infoOpen.value=false}
onMounted(()=>{load();timer=setInterval(()=>load(true),30000);document.addEventListener('click',closeInfo);document.addEventListener('keydown',closeInfo)})
onUnmounted(()=>{clearInterval(timer);document.removeEventListener('click',closeInfo);document.removeEventListener('keydown',closeInfo)})

// The script checks the services, because a browser check from the workspace frame was unreliable.
// A service with no recent traffic starts from cold, so the first answer can take a few seconds.
const checking=ref(false),checkedAt=ref(0)
async function checkServices(){
  if(checking.value)return
  checking.value=true
  try{const result=await call('checkMcpServices');reach.value=result.services;checkedAt.value=result.checkedAt}
  catch(e){reach.value={};toast.error('Could not check the services: '+errorText(e))}
  finally{checking.value=false}
}
function serviceState(service){
  const state=reach.value[service.key]
  if(!state)return checking.value?['active','Checking…']:['muted','Not checked']
  return state.online?['positive','Online']:['negative','Offline']
}

async function run(key,method,...args){
  saving.value=key
  try{return await call(method,...args)}
  catch(e){toast.error(errorText(e));return null}
  finally{saving.value=''}
}

// The request opens in the founder's own email app, so they see exactly what is sent.
const sheetsReady=computed(()=>SHEETS.every(([key,,required])=>sheetValid(sheets.value[key])&&(!required||!!sheetId(sheets.value[key]))))
const requestReady=computed(()=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(workspace.value.trim())&&sheetsReady.value&&shared.value&&!!data.value?.operatorEmail)
const missing=computed(()=>{
  const out=[]
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))out.push('your Google account')
  if(!/^[a-z0-9][a-z0-9-]{0,39}$/.test(workspace.value.trim()))out.push('a workspace name')
  if(!sheetsReady.value)out.push('your sheet IDs')
  if(!shared.value)out.push('share your sheets on the Set up page')
  return out
})
const requestBody=computed(()=>{
  return ['Please give me access to the Horology document graph and gateway.','',
    'Google account: '+email.value.trim(),'Workspace name: '+workspace.value.trim(),'']
    .concat(SHEETS.map(([key,label])=>label+' ID: '+(sheetId(sheets.value[key])||'(not given)')),['',
    'I have shared my Document Index (Editor), my Pipeline and Decision Register (Viewer) and my document folders (Viewer) with '+(data.value?.syncAccount||'the Horology sync account')+'.','',
    'Sent from the MCP page of my Horology workspace.']).join('\n')
})
const mailto=computed(()=>'mailto:'+encodeURIComponent(data.value?.operatorEmail||'')+'?subject='+encodeURIComponent('Horology MCP access request: '+workspace.value.trim())+'&body='+encodeURIComponent(requestBody.value))
async function requestSent(){
  globalThis.localStorage?.setItem(EMAIL_KEY,email.value.trim());globalThis.localStorage?.setItem(WORKSPACE_KEY,workspace.value.trim())
  const result=await run('request','recordMcpAccessRequest',{email:email.value.trim(),workspace:workspace.value.trim(),
    sheets:Object.fromEntries(SHEETS.map(([key])=>[key,sheetId(sheets.value[key])]))})
  if(result){data.value=result;toast.success('Request recorded. The admin replies when your access is set up.')}
}
async function markGranted(){const result=await run('granted','setMcpAccessStatus','granted');if(result){data.value=result;toast.success('Marked as granted. Connect your AI tools next.')}}

const graphService=computed(()=>(data.value?.services||[]).find(s=>s.key==='document-graph'))
const accessState=computed(()=>{
  const request=data.value?.request,signedIn=(data.value?.computers||[]).some(c=>c.graph?.connected)
  if(signedIn||request?.status==='granted')return {label:'Granted',note:signedIn?'A connected computer is signed in':'Marked as granted'}
  if(request?.status==='requested')return {label:'Requested',note:'Sent '+new Date(request.requestedAt).toLocaleDateString()}
  return {label:'Not requested',note:'Request it in the panel'}
})
const servicesUp=computed(()=>(data.value?.services||[]).filter(s=>reach.value[s.key]?.online).length)
const codexLogin=key=>'codex mcp login '+(key==='gateway'?'horology':'horology-document-graph')+' --oauth-client-registration dcr'
// Phones: the side panel is a sheet, opened from the dock.
const panelOpen=ref(false),picked=ref('')
const pickedService=computed(()=>(data.value?.services||[]).find(s=>s.key===picked.value)||null)
const dock=computed(()=>[{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||checking.value,run:()=>{load();checkServices()}},{label:'Request access',icon:PhEnvelopeSimple,disabled:!data.value,run:()=>{panelOpen.value=true}}])
</script>

<template>
  <SecondaryBar title="MCP" subtitle="The Horology services your AI tools connect to."><IconAction label="Refresh" :disabled="busy || checking" @click="load();checkServices()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <div class="page-content agents-page">
    <LoadingState v-if="busy && !data" title="Loading services" />
    <EmptyState v-else-if="error && !data" title="Services could not load" description="The notification has the details."><BaseButton @click="load()">Try again</BaseButton></EmptyState>
    <div v-else-if="data" class="detail-split">
      <div class="detail-split-main">
        <template v-if="isMobile">
          <p class="ph-text">Services your agents connect to. Your access is {{accessState.label.toLowerCase()}}.</p>
          <PhoneRow v-for="service in data.services" :key="service.key" :title="service.name" :detail="service.purpose" :badge="serviceState(service)[1]" :tone="serviceState(service)[0]" @click="picked=service.key"/>
          <div v-if="!data.shared" class="ph-note"><span>Share your sheets with Horology before you ask for access.</span><BaseButton @click="emit('navigate','Setup')">Set up</BaseButton></div>
        </template>
        <template v-else><div class="metrics mcp-metrics">
          <div><span class="metric-label mcp-metric-label">Services online <span class="mcp-info"><button type="button" class="mcp-info-button" aria-label="About these services" :aria-expanded="infoOpen" aria-controls="mcp-info-card" @click="infoOpen=!infoOpen"><PhInfo :size="15" aria-hidden="true"/></button><span v-if="infoOpen" id="mcp-info-card" class="mcp-info-card" role="note"><b>What Online means</b><span>Online means the service is up and answering. It doesn't tell you whether Claude or Codex is connected to it. You do that in the app itself by adding the connector and signing in with the Google account the admin approved.</span><b>Coming soon</b><span>You'll also be able to run these services on your own computer.</span></span></span></span><strong>{{checkedAt ? servicesUp : '—'}}</strong><small>{{checking ? 'Checking…' : checkedAt ? 'of '+data.services.length+' · checked '+new Date(checkedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : 'of '+data.services.length}}</small></div>
          <div><span class="metric-label">Your access</span><strong>{{accessState.label}}</strong><small>{{accessState.note}}</small></div>
        </div>

        <section class="mcp-card mcp-share-step" aria-label="Share your sheets with Horology">
          <header class="mcp-card-head">
            <span class="mcp-icon" aria-hidden="true"><PhShareNetwork :size="19"/></span>
            <div><h2>Share your sheets with Horology <span class="mcp-tag">{{data.shared ? 'Done' : 'Before you request'}}</span></h2><p>{{data.shared ? 'Set up found Horology\'s sync account on your sheets and domain folders.' : 'The document graph reads your sheets as Horology\'s sync account. The Set up page shows what to share and with which access.'}}</p></div>
            <BaseButton @click="emit('navigate','Setup')">Open Set up</BaseButton>
          </header>
        </section>

        <section v-for="service in data.services" :key="service.key" class="mcp-card" :aria-label="service.name">
          <header class="mcp-card-head">
            <span class="mcp-icon" aria-hidden="true"><PhGraph v-if="service.key==='document-graph'" :size="19"/><PhGlobe v-else :size="19"/></span>
            <div><h2>{{service.name}} <span class="mcp-tag">{{service.required ? 'Required' : 'Optional'}}</span> <span class="mcp-tag">Cloud</span></h2><p>{{service.purpose}}</p></div>
            <span :class="['status-badge','status-badge--'+serviceState(service)[0]]"><span class="status-dot"></span>{{serviceState(service)[1]}}</span>
          </header>
          <div class="mcp-steps">
            <div class="mcp-url"><span>Connector URL</span><code>{{service.url}}</code><button type="button" class="agents-link" @click="copyText(service.url,'URL')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></div>
            <dl>
              <dt>Claude</dt><dd>claude.ai → Settings → Connectors → <b>Add custom connector</b>, paste the URL and sign in with Google. Claude Code on your computer uses the same connector.</dd>
              <dt>Codex</dt><dd>Install the Horology plugins, then sign in from Terminal: <code>{{codexLogin(service.key)}}</code> <button type="button" class="agents-link" @click="copyText(codexLogin(service.key),'Command')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></dd>
            </dl>
          </div>
        </section></template>

      </div>

      <SheetPanel class="detail-panel" label="Request access" :open="panelOpen" @close="panelOpen=false">
        <div class="detail-panel-inner">
          <header class="detail-panel-head"><span class="eyebrow">ACCESS</span><h2>Request access</h2></header>
          <div class="detail-panel-body">
            <section class="panel-section">
              <p class="panel-hint">The Horology admin approves each user. To ask for access, share your sheets from the Set up page, fill in the details below and send the request by email. It goes to {{data.operatorEmail}}.</p>
              <label class="panel-field">Your Google account<TextInput v-model="email" type="email" placeholder="you@example.com" spellcheck="false"/></label>
              <label class="panel-field">Workspace name<TextInput v-model="workspace" placeholder="acme" spellcheck="false" maxlength="40"/><span class="panel-hint agents-field-hint">Lowercase letters, digits and hyphens.</span></label>
            </section>
            <section class="panel-section">
              <span class="eyebrow">YOUR SHEET IDS</span>
              <p class="panel-hint">The admin sets up your workspace with these. We fill these in from your Registers tab. To change one, paste the sheet's link or its ID.</p>
              <label v-for="[key,label,required] in SHEETS" :key="key" class="panel-field">{{label}}{{required ? '' : ' (optional)'}}<TextInput v-model="sheets[key]" class="mcp-id-input" placeholder="Sheet link or ID" spellcheck="false" :aria-invalid="!sheetValid(sheets[key])"/><span v-if="!sheetValid(sheets[key])" class="panel-hint panel-hint--attention agents-field-hint">This doesn't look like a sheet ID.</span></label>
              <p v-if="data.registers.error" class="panel-hint panel-hint--attention">{{data.registers.error}}</p>
              <p v-if="!shared" class="panel-hint panel-hint--attention">Share your sheets first. The Set up page shows how.</p>
            </section>
            <section v-if="data.request" class="panel-section" role="status">
              <span class="eyebrow">LAST REQUEST</span>
              <p class="panel-hint">{{data.request.status==='granted' ? 'Access granted' : 'Requested'}}{{data.request.requestedAt ? ' · sent '+new Date(data.request.requestedAt).toLocaleString() : ''}}</p>
              <BaseButton v-if="data.request.status!=='granted'" :disabled="saving==='granted'" @click="markGranted">I've been given access</BaseButton>
            </section>
          </div>
          <footer class="detail-panel-foot">
            <a v-if="requestReady" class="button button--primary" :href="mailto" target="_blank" rel="noopener" @click="requestSent"><PhEnvelopeSimple :size="15" aria-hidden="true"/> Email the request</a>
            <BaseButton v-else variant="primary" disabled :title="'Still needed: '+missing.join(', ')"><PhEnvelopeSimple :size="15" aria-hidden="true"/> Email the request</BaseButton>
          </footer>
        </div>
      </SheetPanel>
    </div>
  </div>
  <SheetPanel v-if="isMobile && pickedService" :label="pickedService.name" open @close="picked=''">
    <dl class="panel-facts"><dt>State</dt><dd>{{serviceState(pickedService)[1]}}</dd><dt>Needed</dt><dd>{{pickedService.required ? 'Yes, for every run' : 'Optional'}}</dd></dl>
    <p class="ph-text">Online means the service is up and answering. You connect to it in Claude or Codex, with the Google account the admin approved.</p>
    <h3 class="ph-h">Connector address</h3><pre class="ph-code">{{pickedService.url}}</pre>
    <div class="ph-acts"><BaseButton variant="primary" @click="copyText(pickedService.url,'URL')">Copy address</BaseButton></div>
    <h3 class="ph-h">In Claude</h3><p class="ph-text">Open Settings, then Connectors, add a custom connector, paste the address and sign in with Google.</p>
    <h3 class="ph-h">In Codex</h3><p class="ph-text">Install the Horology plugins, then sign in from Terminal.</p><pre class="ph-code">{{codexLogin(pickedService.key)}}</pre>
    <div class="ph-acts"><BaseButton @click="copyText(codexLogin(pickedService.key),'Command')">Copy command</BaseButton></div>
  </SheetPanel>
  <MobileDock label="MCP options" :actions="dock"/>
</template>

<style scoped>
.mcp-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
.mcp-card{background:#1a1a1e;border:1px solid #2c2c33;border-radius:12px;margin-bottom:16px;overflow:hidden;color:#e4e4e7}
.mcp-card-head{display:flex;align-items:flex-start;gap:12px;padding:14px 18px;border-bottom:1px solid #2c2c33}
.mcp-card-head>div{flex:1;min-width:0}
.mcp-share-step .mcp-card-head{border-bottom:0;align-items:center}
.mcp-card-head h2{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0;font-size:15px}
.mcp-card-head p{margin:3px 0 0;color:#aaaab4;font-size:12px}
.mcp-icon{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:9px;background:#26262c;color:#c9bfff}
.mcp-tag{border:1px solid #5a5a64;border-radius:999px;padding:1px 8px;font-size:10px;font-weight:700;color:#e4e4e7}
.mcp-steps{padding:12px 18px 14px;font-size:13px}
.mcp-url{display:flex;align-items:center;gap:10px;font-size:12px;color:#8e8e98}
.mcp-url code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e4e4e7}
.mcp-steps dl{display:grid;grid-template-columns:70px 1fr;gap:8px 12px;margin:12px 0 0}
.mcp-steps dt{color:#8e8e98;font-size:12px;font-weight:700}
.mcp-steps dd{margin:0;color:#c7c7ce;font-size:12px;line-height:1.55}
.mcp-steps dd code{font-size:11px;color:#e4e4e7;background:#0c0c0e;border:1px solid #2c2c33;border-radius:5px;padding:1px 5px}
.mcp-metrics>div{overflow:visible}
.mcp-metric-label{display:inline-flex;align-items:center;gap:6px}
.mcp-info{position:relative;display:inline-flex}
.mcp-info-button{display:grid;place-items:center;width:22px;height:22px;padding:0;border:1px solid #4a4a52;border-radius:50%;background:transparent;color:#d9d9de}
.mcp-info-button:hover,.mcp-info-button[aria-expanded=true]{background:#f4e3a1;border-color:#f4e3a1;color:#2b2410}
.mcp-info-card{position:absolute;top:calc(100% + 8px);left:-8px;z-index:30;display:grid;gap:4px;width:min(320px,80vw);padding:13px 15px;border:1px solid #e6cf72;border-radius:10px;background:#fbefc0;color:#3a3214;font-size:12px;font-weight:400;line-height:1.5;text-transform:none;letter-spacing:0;box-shadow:0 10px 26px #0009}
.mcp-info-card b{margin-top:4px;color:#2b2410;font-size:12px}.mcp-info-card b:first-child{margin-top:0}
.mcp-id-input{font-family:ui-monospace,Menlo,monospace;font-size:11px}
.agents-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:2px 0;color:#c9bfff;font-size:12px;font-weight:600}
.agents-link:hover{text-decoration:underline}
.agents-field-hint{font-weight:400}
.detail-panel-foot a.button{display:inline-flex;align-items:center;gap:7px;text-decoration:none}
@media(max-width:700px){.mcp-steps dl{grid-template-columns:1fr}}
@media(max-width:600px){.mcp-card-head{flex-wrap:wrap;align-items:flex-start}.mcp-card-head>div{flex:1 1 calc(100% - 60px)}.mcp-card-head>:last-child:not(div){margin-left:48px}}
</style>
