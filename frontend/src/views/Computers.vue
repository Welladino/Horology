<script setup>
import {computed,onMounted,onUnmounted,ref} from 'vue'
import {call} from '../features/api'
import {copyText} from '../features/clipboard'
import BaseButton from '../components/BaseButton.vue'
import TextInput from '../components/TextInput.vue'
import SecondaryBar from '../components/SecondaryBar.vue'
import IconAction from '../components/IconAction.vue'
import LoadingState from '../components/LoadingState.vue'
import EmptyState from '../components/EmptyState.vue'
import {errorText,toast} from '../composables/useToasts'
import {PhArrowClockwise,PhCheck,PhCopy,PhDesktop,PhLinkBreak,PhMagnifyingGlass,PhPlugsConnected} from '@phosphor-icons/vue'

// Connect a computer and tell it where each agent lives. The page never runs anything
// itself: the runner on the computer checks the saved locations and reports back here.
const data=ref(null),busy=ref(true),saving=ref(''),error=ref('')
const FOLDER_KEY='horology.localFolder'
const folder=ref(globalThis.localStorage?.getItem(FOLDER_KEY)||'~/Horology'),computerName=ref('My Mac'),pairing=ref(null)
const drafts=ref({})
let timer=0

async function load(quiet=false){
  if(!quiet)busy.value=!data.value
  try{data.value=await call('getLocalAgents');error.value='';syncDrafts()}
  catch(e){if(!quiet||!data.value){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load()}})}}
  finally{busy.value=false}
}
// Keep what the user is typing; fill in saved paths for fields they have not touched.
function syncDrafts(){for(const device of data.value?.devices||[])for(const agent of data.value.agents){const key=device.id+'|'+agent.name;if(!(key in drafts.value))drafts.value[key]=device.paths?.[agent.name]||''}}
onMounted(()=>{load();timer=setInterval(()=>load(true),15000)})
onUnmounted(()=>clearInterval(timer))

async function run(key,method,...args){
  saving.value=key
  try{return await call(method,...args)}
  catch(e){toast.error(errorText(e));return null}
  finally{saving.value=''}
}
async function toggleRuns(){const next=!data.value.enabled;const result=await run('toggle','setLocalRunsEnabled',next);if(result){data.value=result;toast.success(next?'Local runs are on.':'Local runs are off. Connected computers stop taking new work.')}}
async function createCode(){
  globalThis.localStorage?.setItem(FOLDER_KEY,folder.value.trim())
  const result=await run('pair','createLocalPairingCode',computerName.value.trim())
  if(result){pairing.value=result;load(true)}
}
async function savePath(device,agent){
  const key=device.id+'|'+agent.name
  const result=await run(key,'saveLocalAgentPath',device.id,agent.name,drafts.value[key].trim())
  if(result){Object.assign(device,result);toast.success('Saved. '+device.name+' checks '+agent.name+' at its next check-in.')}
}
function usePath(device,agent,path){drafts.value[device.id+'|'+agent.name]=path;savePath(device,agent)}
async function disconnect(device){
  if(!globalThis.confirm('Disconnect '+device.name+'? It stops taking work at its next check-in. Its runner stops with an error, and you can connect it again with a new code.'))return
  const result=await run('drop-'+device.id,'disconnectLocalDevice',device.id)
  if(result){data.value=result;toast.success(device.name+' is disconnected.')}
}

// Commands are built here so the code and address never pass through anything but this page.
const quote=text=>"'"+String(text).replace(/'/g,"'\\''")+"'"
const cdFolder=computed(()=>{const value=folder.value.trim()||'~/Horology';return value.startsWith('~/')?'cd ~/'+quote(value.slice(2)):'cd '+quote(value)})
const runner='HOROLOGY_WORKER_ENABLE=1 .venv/bin/python scripts/ops/local_worker/poll.py --google-clasp-auth ~/.clasprc.json'
const pairCommand=computed(()=>pairing.value?cdFolder.value+' && '+runner+' --pair '+pairing.value.code+' --url '+quote(pairing.value.webUrl||data.value?.webUrl||''):'')
const startCommand=computed(()=>cdFolder.value+' && '+runner)
const expiresAt=computed(()=>pairing.value?new Date(pairing.value.expires).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'')

const copy=copyText
function finderPrompt(agent){
  const command=agent.command
  return 'Find where the '+agent.name+' command-line program ('+command+') is installed on this Mac. '+
    'Run "type -a '+command+'"; if it is an alias or a shell function, follow it to the real file. '+
    'Also look in ~/.local/bin, ~/.claude/local, /opt/homebrew/bin, /usr/local/bin and the npm global bin folder. '+
    'Do not change anything. Reply with only the full path to the executable file, then the output of running it with --version.'
}

// The runner reports whether it can sign in to the document graph, which every run needs to claim and record its work.
function graphState(device){
  if(!device.graph)return {tone:'muted',label:'Document graph: not reported',note:'Restart the runner to report it.'}
  if(device.graph.connected)return {tone:'positive',label:'Document graph: signed in',note:''}
  return {tone:'attention',label:'Document graph: sign-in needed',note:'Restart the runner in Terminal and open the sign-in link it prints.'}
}
function agentState(device,agent){
  const check=device.checks?.[agent.name]
  if(!check)return {tone:'muted',label:device.online?'Checking…':'Not checked yet'}
  if(!check.found)return {tone:'negative',label:'Not found'}
  if(!check.signedIn)return {tone:'attention',label:'Not signed in'}
  return {tone:'positive',label:'Ready'}
}
// Summary row above the computers.
const summary=computed(()=>{
  const devices=data.value?.devices||[],checks=devices.flatMap(d=>Object.values(d.checks||{}))
  const ready=checks.filter(c=>c.found&&c.signedIn).length,attention=checks.filter(c=>!c.found||!c.signedIn)
  return {devices:devices.length,online:devices.filter(d=>d.online).length,ready,checked:checks.length,attention:attention.length,
    attentionNote:attention.length?attention.length+(attention.length===1?' agent is':' agents are')+' not ready':'Nothing to fix'}
})
const ago=time=>{if(!time)return 'never';const s=Math.round((Date.now()-time)/1000);return s<60?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':new Date(time).toLocaleDateString()}
</script>

<template>
  <SecondaryBar title="Computers" subtitle="Connect a computer to run Claude Code or Codex, and choose where each is installed."><IconAction label="Refresh" :disabled="busy" @click="load()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <div class="page-content agents-page">
    <LoadingState v-if="busy" label="Loading agents…"/>
    <EmptyState v-else-if="error && !data" title="Computers could not load" description="The notification has the details."><BaseButton @click="load()">Try again</BaseButton></EmptyState>
    <div v-else-if="data" class="detail-split">
      <div class="detail-split-main">
        <div class="metrics agents-metrics">
          <div><span class="metric-label">Computers</span><strong>{{summary.devices}}</strong><small>{{summary.online}} connected now</small></div>
          <div><span class="metric-label">Agents ready</span><strong>{{summary.ready}}</strong><small>of {{summary.checked}} checked</small></div>
          <div><span class="metric-label">Needs attention</span><strong>{{summary.attention}}</strong><small>{{summary.attentionNote}}</small></div>
          <div><span class="metric-label">Local runs</span><strong>{{data.enabled ? 'On' : 'Off'}}</strong><small>{{data.enabled ? 'Taking queued work' : 'No work is taken'}}</small></div>
        </div>
        <p v-if="data.legacyRunner" class="agents-note">A runner set up the older way, with a shared token, is also allowed. Connect it with a code to see it here.</p>

        <section v-for="device in data.devices" :key="device.id" class="agents-device" :aria-label="device.name">
          <header class="agents-device-head">
            <span class="agents-device-icon" aria-hidden="true"><PhDesktop :size="19"/></span>
            <div><h2>{{device.name}}</h2><p><span class="dot" :class="{online:device.online}"></span>{{device.online ? 'Connected' : 'Not connected'}} · last check-in {{ago(device.seen)}} · connected {{new Date(device.pairedAt).toLocaleDateString([], {day:'numeric',month:'short'})}}</p>
              <p class="agents-graph" :title="device.graph?.message || ''"><span :class="['status-badge','status-badge--'+graphState(device).tone]"><span class="status-dot"></span>{{graphState(device).label}}</span>{{graphState(device).note}}</p></div>
            <BaseButton :disabled="saving==='drop-'+device.id" @click="disconnect(device)"><PhLinkBreak :size="15" aria-hidden="true"/> Disconnect</BaseButton>
          </header>
          <table class="agents-table">
            <thead><tr><th scope="col">Agent</th><th scope="col">Status</th><th scope="col">Version</th><th scope="col">Location</th></tr></thead>
            <tbody>
              <tr v-for="agent in data.agents" :key="agent.name">
                <th scope="row">{{agent.name}}</th>
                <td><span :class="['status-badge','status-badge--'+agentState(device,agent).tone]"><span class="status-dot"></span>{{agentState(device,agent).label}}</span></td>
                <td class="agents-version">{{device.checks?.[agent.name]?.version || '—'}}</td>
                <td>
                  <form class="agents-path" @submit.prevent="savePath(device,agent)">
                    <label class="sr-only" :for="'path-'+device.id+agent.command">{{agent.name}} location</label>
                    <TextInput :id="'path-'+device.id+agent.command" v-model="drafts[device.id+'|'+agent.name]" :placeholder="'/full/path/to/'+agent.command" spellcheck="false" autocomplete="off"/>
                    <BaseButton :disabled="saving===device.id+'|'+agent.name || (drafts[device.id+'|'+agent.name]||'')===(device.paths?.[agent.name]||'')"><PhCheck :size="15" aria-hidden="true"/> Save</BaseButton>
                  </form>
                  <p v-if="device.checks?.[agent.name]?.message" class="agents-message">{{device.checks[agent.name].message}}</p>
                  <p v-else-if="device.checks?.[agent.name]?.found && !device.paths?.[agent.name]" class="agents-message">Found at {{device.checks[agent.name].path}}. Save it to always use this one.</p>
                  <div class="agents-row-foot">
                    <template v-for="path in device.detected?.[agent.name]||[]" :key="path"><button v-if="path!==device.paths?.[agent.name]" type="button" class="agents-chip-button" @click="usePath(device,agent,path)">Use {{path}}</button></template>
                    <button type="button" class="agents-link" @click="copy(finderPrompt(agent),'Prompt')"><PhMagnifyingGlass :size="14" aria-hidden="true"/> Copy a prompt to find it</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <footer class="agents-device-foot"><span>Command to restart the runner</span><code>{{startCommand}}</code><button type="button" class="agents-link" @click="copy(startCommand,'Command')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></footer>
        </section>
        <div v-if="!data.devices.length" class="agents-empty"><PhDesktop :size="22" aria-hidden="true"/><h2>No computer connected yet</h2><p>Create a connection command in the panel and run it once in Terminal on the computer that has Claude Code or Codex.</p></div>
      </div>

      <aside class="detail-panel" aria-label="Connect a computer">
        <div class="detail-panel-inner">
          <header class="detail-panel-head"><span class="eyebrow">LOCAL RUNS</span><h2>Connect a computer</h2></header>
          <div class="detail-panel-body">
            <section class="panel-section agents-switch">
              <div><b id="runs-label">Local runs</b><p class="panel-hint">{{data.enabled ? 'On. Request run queues work for a connected computer.' : 'Off. Connected computers report their agents but take no work.'}}</p></div>
              <button type="button" role="switch" class="agents-toggle" :aria-checked="data.enabled" aria-labelledby="runs-label" :disabled="saving==='toggle'" @click="toggleRuns"><span></span></button>
            </section>
            <section class="panel-section">
              <span class="eyebrow">NEW CONNECTION</span>
              <label class="panel-field">Computer name<TextInput v-model="computerName" maxlength="60"/></label>
              <label class="panel-field">Horology folder on that computer<TextInput v-model="folder" placeholder="~/Horology" spellcheck="false"/><span class="panel-hint agents-field-hint">The folder you cloned the repository into, with its .venv set up.</span></label>
            </section>
            <section v-if="pairing" class="panel-section" role="status">
              <span class="eyebrow">RUN ONCE IN TERMINAL</span>
              <pre class="agents-command"><code>{{pairCommand}}</code></pre>
              <p class="panel-hint">Code {{pairing.code}} works once and expires at {{expiresAt}}. The first time, it prints a link to sign in to the document graph. Keep the window open; the computer appears here within a minute.</p>
            </section>
            <p v-else class="panel-hint">Creates a one-time command to run in Terminal on the computer that has Claude Code or Codex. It uses your clasp sign-in for Google (~/.clasprc.json).</p>
          </div>
          <footer class="detail-panel-foot">
            <template v-if="pairing"><BaseButton variant="primary" @click="copy(pairCommand,'Command')"><PhCopy :size="15" aria-hidden="true"/> Copy command</BaseButton><BaseButton :disabled="saving==='pair'" @click="createCode">New code</BaseButton></template>
            <BaseButton v-else variant="primary" :disabled="saving==='pair'" @click="createCode"><PhPlugsConnected :size="15" aria-hidden="true"/> Create connection command</BaseButton>
          </footer>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.agents-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
.agents-note{margin:0 0 16px;color:#8e8e98;font-size:12px}
.agents-device{background:#1a1a1e;border:1px solid #2c2c33;border-radius:12px;margin-bottom:16px;overflow:hidden;color:#e4e4e7}
.agents-device-head{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid #2c2c33}
.agents-device-head>div{flex:1;min-width:0}
.agents-device-head h2{margin:0;font-size:15px}
.agents-device-head p{display:flex;align-items:center;gap:7px;margin:2px 0 0;color:#aaaab4;font-size:12px}
.agents-device-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:9px;background:#26262c;color:#c9bfff}
.agents-table{width:100%;border-collapse:collapse}
.agents-table thead th{text-align:left;color:#8e8e98;font-size:10px;letter-spacing:.1em;text-transform:uppercase;font-weight:700;padding:10px 18px;border-bottom:1px solid #2c2c33}
.agents-table thead th:nth-child(1){width:17%}.agents-table thead th:nth-child(2){width:15%}.agents-table thead th:nth-child(3){width:17%}
.agents-table tbody th,.agents-table td{padding:13px 18px;border-bottom:1px solid #232328;vertical-align:top;text-align:left}
.agents-table tbody th{font-size:14px;padding-top:20px}
.agents-table tbody td:nth-child(2),.agents-table tbody td:nth-child(3){padding-top:20px}
.agents-table tbody tr:last-child>*{border-bottom:0}
.agents-version{color:#aaaab4;font-size:12px}
.agents-path{display:flex;gap:8px}
.agents-path :deep(.text-input){flex:1;min-width:0;font-family:ui-monospace,Menlo,monospace;font-size:12px}
.agents-message{margin:7px 0 0;color:#aaaab4;font-size:12px}
.agents-row-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:7px}
.agents-chip-button{border:1px solid #3a3a42;background:#23232a;color:#e4e4e7;border-radius:999px;padding:3px 10px;font-size:11px;font-family:ui-monospace,Menlo,monospace}
.agents-chip-button:hover{background:#2e2e36}
.agents-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:2px 0;color:#c9bfff;font-size:12px;font-weight:600}
.agents-link:hover{text-decoration:underline}
.agents-device-foot{display:grid;grid-template-columns:1fr auto;align-items:center;gap:6px 10px;padding:11px 18px 13px;background:#16161a;border-top:1px solid #2c2c33;font-size:12px;color:#8e8e98}
.agents-device-foot code{grid-column:1/-1;grid-row:2;padding:9px 11px;background:#0c0c0e;border:1px solid #2c2c33;border-radius:8px;white-space:pre-wrap;word-break:break-all;line-height:1.55;color:#e4e4e7;font-size:11px}
.agents-graph{display:flex!important;align-items:center;flex-wrap:wrap;gap:8px!important;margin-top:7px!important}
.agents-empty{display:grid;justify-items:center;gap:6px;padding:56px 20px;border:1px dashed #3a3a42;border-radius:12px;color:#aaaab4;text-align:center}
.agents-empty h2{margin:6px 0 0;font-size:15px;color:#f0f0f3}.agents-empty p{margin:0;max-width:420px;font-size:13px}
.agents-switch{display:flex;align-items:center;justify-content:space-between;gap:14px}
.agents-switch b{font-size:13px;color:#f0f0f3}
.agents-toggle{position:relative;flex:none;width:40px;height:23px;border:0;border-radius:999px;background:#52525b;padding:0}
.agents-toggle span{position:absolute;left:3px;top:3px;width:17px;height:17px;border-radius:50%;background:#fff;transition:transform .15s}
.agents-toggle[aria-checked=true]{background:#4ade80}
.agents-toggle[aria-checked=true] span{transform:translateX(17px)}
.agents-field-hint{font-weight:400}
.agents-command{margin:0;padding:11px 12px;background:#0c0c0e;border:1px solid #2c2c33;border-radius:8px;white-space:pre-wrap;word-break:break-all;font-size:11px;line-height:1.55;color:#e4e4e7}
@media(max-width:1100px){.agents-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){.agents-table thead{display:none}.agents-table,.agents-table tbody{display:block}.agents-table tr{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:14px 18px;border-bottom:1px solid #232328}.agents-table tr:last-child{border-bottom:0}.agents-table tbody tr>*{display:block;padding:0!important;border:0}.agents-table tbody td:last-child{flex-basis:100%}}
@media(prefers-reduced-motion:reduce){.agents-toggle span{transition:none}}
</style>
