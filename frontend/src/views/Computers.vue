<script setup>
import {computed,onMounted,onUnmounted,ref,watch} from 'vue'
import {call} from '../features/api'
import {getCachedView,setCachedView} from '../features/viewCache'
import {copyText} from '../features/clipboard'
import BaseButton from '../components/ui/BaseButton.vue'
import TextInput from '../components/ui/TextInput.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import IconAction from '../components/ui/IconAction.vue'
import PanelButton from '../components/ui/PanelButton.vue'
import PagePanel from '../components/layout/PagePanel.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import {errorText,toast} from '../composables/useToasts'
import SheetPanel from '../components/layout/SheetPanel.vue'
import PanelClose from '../components/layout/PanelClose.vue'
import MetaChip from '../components/ui/MetaChip.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile} from '../composables/useMobile'
import {PhArrowClockwise,PhArrowSquareOut,PhCaretRight,PhCopy,PhDesktop,PhFolderOpen,PhLinkBreak,PhPlugsConnected} from '@phosphor-icons/vue'

// Connect a computer and tell it where each agent lives. The page never runs anything
// itself: the runner on the computer checks the saved locations and reports back here.
const data=ref(getCachedView('agents')||null),busy=ref(!data.value),refreshing=ref(false),saving=ref(''),error=ref('')
const FOLDER_KEY='horology.localFolder'
const folder=ref(globalThis.localStorage?.getItem(FOLDER_KEY)||'~/Horology'),computerName=ref('My Mac'),pairing=ref(null)
const drafts=ref({}),infoOpen=ref(false)
// Each computer's own Horology folder, for its start command. One without its own uses the folder last connected with.
const FOLDERS_KEY='horology.localFolders'
const readFolders=()=>{try{return JSON.parse(globalThis.localStorage?.getItem(FOLDERS_KEY)||'{}')||{}}catch{return {}}}
const folders=ref(readFolders()),shared=ref(folder.value)
const folderOf=id=>folders.value[id]??shared.value
function setFolder(id,value){folders.value={...folders.value,[id]:value};globalThis.localStorage?.setItem(FOLDERS_KEY,JSON.stringify(folders.value))}
let timer=0

async function load(quiet=false){
  if(!quiet){busy.value=!data.value;refreshing.value=!!data.value}
  try{data.value=await call('getLocalAgents');error.value='';syncDrafts();await keepRunsOn()}
  catch(e){if(!quiet||!data.value){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load()}})}}
  finally{busy.value=false;refreshing.value=false}
}
// Every new copy is kept, so coming back shows the computers at once.
watch(data,value=>{if(value)setCachedView('agents',value)})
// Keep what the user is typing; fill in saved paths for fields they have not touched.
function syncDrafts(){for(const device of data.value?.devices||[])for(const agent of data.value.agents){const key=device.id+'|'+agent.name;if(!(key in drafts.value))drafts.value[key]=device.paths?.[agent.name]||''}}
// Every 15 seconds the page refreshes; while Check now is waiting, the open checklist refreshes every 5.
let tick=0
onMounted(()=>{syncDrafts();load();timer=setInterval(()=>{tick++;if(tick%3===0)load(true);if(selected.value&&(tick%3===0||details.value?.checkRequested))loadDetails()},5000)})
onUnmounted(()=>{here=false;clearInterval(timer)})

async function run(key,method,...args){
  saving.value=key
  try{return await call(method,...args)}
  catch(e){toast.error(errorText(e));return null}
  finally{saving.value=''}
}
// The script takes run requests only while its own setting is on. There is nothing to choose, so it is turned on as soon
// as there is a computer. Stopping the runner is what stops new work.
async function keepRunsOn(){
  if(data.value.enabled||!(data.value.devices.length||data.value.legacyRunner))return
  try{data.value=await call('setLocalRunsEnabled',true)}catch{/* the next refresh tries again */}
}

// Whether the runner is running. A browser can't look at a computer, but the runner reports to the workspace every 30
// seconds, or every 60 during a run. A check waits for a new report, so an old one never counts as an answer.
const CHECK_SECONDS=75
const checkingRunner=ref(false),silent=ref({})
const running=device=>device.online&&silent.value[device.id]!==device.seen
const runningOn=computed(()=>(data.value?.devices||[]).filter(running))
const lastSeen=computed(()=>Math.max(0,...(data.value?.devices||[]).map(d=>d.seen||0)))
const nameList=devices=>devices.map(d=>d.name).join(', ').replace(/, ([^,]*)$/,' and $1')
let here=true
async function checkRunner(){
  if(checkingRunner.value)return
  checkingRunner.value=true
  const before=Object.fromEntries(data.value.devices.map(d=>[d.id,d.seen||0])),end=Date.now()+CHECK_SECONDS*1000
  const quiet=()=>data.value.devices.filter(d=>d.id in before&&(d.seen||0)<=before[d.id])
  let problem=''
  while(here&&quiet().length&&Date.now()<end){
    await new Promise(done=>setTimeout(done,5000))
    if(!here)return
    try{data.value=await call('getLocalAgents');problem=''}catch(e){problem=errorText(e)}
  }
  checkingRunner.value=false
  if(problem){toast.error('Could not check the runner. '+problem);return}
  const none=quiet(),replied=data.value.devices.filter(d=>d.id in before&&!none.includes(d))
  silent.value={...silent.value,...Object.fromEntries(none.map(d=>[d.id,d.seen]))}
  if(replied.length)toast.success('The runner is running on '+nameList(replied)+'.')
  if(none.length)toast.warning('No answer from '+nameList(none)+'. Start the runner there, then check again.')
}
async function createCode(){
  // The computers already here keep the folder they had.
  for(const device of data.value.devices)if(!(device.id in folders.value))setFolder(device.id,shared.value)
  shared.value=folder.value.trim();globalThis.localStorage?.setItem(FOLDER_KEY,shared.value)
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

// One side panel at a time, closed until it is asked for: an agent on a computer, the runner's start command, or a
// new connection. Phones show it as a sheet. The runner fills an agent's checks only when Check now is pressed.
const connectOpen=ref(false),runnerFor=ref('')
const runnerDevice=computed(()=>data.value?.devices.find(d=>d.id===runnerFor.value)||null)
function openConnect(){closePanels();connectOpen.value=true}
function openRunner(device){closePanels();runnerFor.value=device.id}
function closePanels(){connectOpen.value=false;runnerFor.value='';closeChecks()}
const selected=ref(null),details=ref(null)
const selectedDevice=computed(()=>data.value?.devices.find(d=>d.id===selected.value?.deviceId)||null)
const selectedAgent=computed(()=>data.value?.agents.find(a=>a.name===selected.value?.agent)||null)
const selectedLines=computed(()=>details.value?.agents?.[selected.value?.agent]||null)
const groups=computed(()=>{const out=[];for(const line of selectedLines.value?.lines||[]){let g=out.find(x=>x.name===line.group);if(!g)out.push(g={name:line.group,lines:[]});g.lines.push(line)}return out})
const checking=computed(()=>!!(details.value?.checkRequested||selectedDevice.value?.checkRequested))
async function loadDetails(){
  if(!selected.value)return
  try{details.value=await call('getLocalCheckDetails',selected.value.deviceId)}
  catch(e){toast.error(errorText(e))}
}
function openChecks(device,agent){closePanels();selected.value={deviceId:device.id,agent:agent.name};details.value=null;loadDetails()}
function closeChecks(){selected.value=null;details.value=null}
async function checkNow(){
  const device=selectedDevice.value
  const result=await run('check-'+device.id,'requestLocalCheck',device.id)
  if(result){Object.assign(device,result);await loadDetails()
    toast.success(device.online?device.name+' starts the checks within 30 seconds. They take about a minute.':device.name+' is not connected. The checks run when its runner starts.')}
}

// Fix text for each check, kept here so the runner only reports results. Commands are copied, never run.
const HERMES='docker exec -it --user hermes horology-hermes /opt/hermes/.venv/bin/hermes'
const DASHBOARD='http://localhost:9119'
// The program as this computer runs it: the saved location, else the one the runner found.
function program(command){
  const device=selectedDevice.value,agent=selected.value?.agent
  const path=device?.paths?.[agent]||device?.checks?.[agent]?.path||''
  return path?(/^[\w./~-]+$/.test(path)?path:quote(path)):command
}
function fixFor(line){
  if(line.level==='ok'||line.level==='note')return null
  const k=line.key,bootstrap=cdFolder(folderOf(selected.value?.deviceId))+' && ./scripts/ops/hermes/bootstrap.sh'
  if(k==='hermes.docker')return {text:'Start Docker Desktop. If Hermes was never set up on this computer, or its container is gone, run the Hermes bootstrap in your Horology folder.',command:bootstrap}
  if(['hermes.profiles','hermes.gateway','hermes.skills'].includes(k))return {text:'Run the Hermes bootstrap in your Horology folder. It copies the profiles and the Horology skills from this folder and restarts Hermes.',command:bootstrap}
  if(k.startsWith('hermes.mcp.')){
    const profile=k.split('.')[2],name=line.label.split(' · ').slice(1).join(' · ')
    if(line.level==='warn')return {text:'Sign this connection in again. Run this in Terminal and open the link it prints, then Check now.',command:HERMES+' -p '+profile+' mcp login '+quote(name)}
    if(/composio/i.test(name))return {text:'Check that '+(profile==='operator'?'hermes/operator/.env':'hermes/.env')+' has COMPOSIO_HOROLOGY (your API key) and '+(profile==='operator'?'COMPOSIO_OPERATOR_URL':'COMPOSIO_COORDINATOR_URL')+' (the session URL from the Composio dashboard), then run the bootstrap.',command:bootstrap,link:{label:'Composio dashboard',url:'https://dashboard.composio.dev'}}
    if(/github/i.test(name))return {text:'Create a new GitHub token, put it in GITHUB_MCP_TOKEN in hermes/operator/.env, then run the bootstrap.',command:bootstrap,link:{label:'GitHub tokens',url:'https://github.com/settings/personal-access-tokens'}}
    return {text:'Check the connection and its key in the profile\'s .env file, then run the bootstrap.',command:bootstrap,link:{label:'Hermes dashboard',url:DASHBOARD}}
  }
  if(k==='hermes.modal')return {text:'Create a Modal token with modal token new, put MODAL_TOKEN_ID and MODAL_TOKEN_SECRET in hermes/explorer/.env, then run the bootstrap.',command:bootstrap,link:{label:'Modal tokens',url:'https://modal.com/settings/tokens'}}
  if(k.startsWith('claude.mcp.'))return line.level==='warn'?{text:'Open Claude Code in Terminal, type /mcp and sign in to the Horology connector.',command:program('claude')}:{text:'Add the Horology connectors in Claude (Customize, then Connectors). Their addresses are on the MCP page. Claude Code picks them up from your claude.ai account.'}
  if(k.startsWith('codex.mcp.')){
    const name=k.endsWith('document-graph')?'horology-document-graph':'horology'
    return line.message==='Not added.'||line.level==='bad'
      ?{text:'Add the Horology connection to Codex. Its address is on the MCP page. Then sign in with the command below.',command:program('codex')+' mcp login '+name+' --oauth-client-registration dcr'}
      :{text:'Sign in to this connection again, then Check now.',command:program('codex')+' mcp login '+name+' --oauth-client-registration dcr'}
  }
  if(k==='claude.signin')return {text:'Open Claude Code once in Terminal and sign in.',command:program('claude')}
  if(k==='codex.signin')return {text:'Sign in to Codex in Terminal.',command:program('codex')+' login'}
  return null
}

// Commands are built here so the code and address never pass through anything but this page.
const quote=text=>"'"+String(text).replace(/'/g,"'\\''")+"'"
const cdFolder=text=>{const value=String(text||'').trim()||'~/Horology';return value.startsWith('~/')?'cd ~/'+quote(value.slice(2)):'cd '+quote(value)}
const runner='HOROLOGY_WORKER_ENABLE=1 .venv/bin/python scripts/ops/computer-runner/poll.py'
const pairCommand=computed(()=>pairing.value?cdFolder(folder.value)+' && '+runner+' --pair '+pairing.value.code+' --url '+quote(pairing.value.webUrl||data.value?.webUrl||''):'')
const startCommand=device=>cdFolder(folderOf(device.id))+' && '+runner
const expiresAt=computed(()=>pairing.value?new Date(pairing.value.expires).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'')

const copy=copyText
function finderPrompt(agent){
  const command=agent.command
  if(agent.name==='Hermes')return 'Find where the docker command-line program is installed on this Mac. Hermes runs in Docker, so the workspace needs the docker command. '+
    'Run "type -a docker"; if it is a link, give the link itself, not its target. Also look in /usr/local/bin, /opt/homebrew/bin and /Applications/Docker.app/Contents/Resources/bin. '+
    'Do not change anything. Reply with only the full path, then the output of "docker exec horology-hermes /opt/hermes/.venv/bin/hermes --version".'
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
// Hermes is optional and a team of its own in Docker. Its panel shows the team, with what each has to fix.
const agents=computed(()=>data.value?.agents||[])
const HERMES_TEAM=[{name:'Coordinator',role:'Plans the work and hands it out'},{name:'Operator',role:'Research, documents and records'},{name:'Explorer',role:'Runs code in a sandbox'}]
const memberFixes=name=>(selectedLines.value?.lines||[]).filter(line=>line.label.startsWith(name+' · ')&&!['ok','note'].includes(line.level)).length
const hermesSetUp=device=>{const check=device.checks?.Hermes;return !!(device.paths?.Hermes||check?.signedIn||/container is stopped/.test(check?.message||''))}
function agentState(device,agent){
  const check=device.checks?.[agent.name]
  if(agent.name==='Hermes'&&check&&!hermesSetUp(device))return {tone:'muted',label:'Not set up'}
  if(!check)return {tone:'muted',label:device.online?'Checking…':'Not checked yet'}
  if(!check.found)return {tone:'negative',label:'Not found'}
  if(!check.signedIn)return {tone:'attention',label:agent.name==='Hermes'?'Not running':'Not signed in'}
  if(check.toFix)return {tone:'attention',label:check.toFix+' to fix'}
  return {tone:'positive',label:'Ready'}
}
// Summary row above the computers.
const summary=computed(()=>{
  const devices=data.value?.devices||[],checks=devices.flatMap(d=>Object.entries(d.checks||{}).filter(([name])=>name!=='Hermes'||hermesSetUp(d)).map(([,check])=>check))
  const ready=checks.filter(c=>c.found&&c.signedIn&&!c.toFix).length,attention=checks.filter(c=>!c.found||!c.signedIn||c.toFix)
  return {devices:devices.length,online:devices.filter(d=>d.online).length,ready,checked:checks.length,attention:attention.length,
    attentionNote:attention.length?attention.length+(attention.length===1?' agent is':' agents are')+' not ready':'Nothing to fix'}
})
const ago=time=>{if(!time)return 'never';const s=Math.round((Date.now()-time)/1000);return s<60?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':new Date(time).toLocaleDateString()}
// Where the agent runs from: the saved location, else the one the runner found.
const locationOf=(device,agent)=>device.paths?.[agent.name]||device.checks?.[agent.name]?.path||''
const noLocation=(device,agent)=>agent.name==='Hermes'&&!hermesSetUp(device)?'Set it up if you want it':'Add where it is installed'
const pathKey=computed(()=>selected.value?selected.value.deviceId+'|'+selected.value.agent:'')
const dock=computed(()=>[{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value,run:()=>load()},{label:'Connect',icon:PhPlugsConnected,disabled:!data.value,run:openConnect}])
const numbers=computed(()=>{const s=summary.value;return [['Computers',s.devices,runningOn.value.length+' connected now'],['Agents ready',s.ready,'of '+s.checked+' checked'],['Needs attention',s.attention,s.attentionNote,s.attention?'attention':''],['Runner',runningOn.value.length?'Running':'Not running',lastSeen.value?'Last report '+ago(lastSeen.value):'No report yet']]})
</script>

<template>
  <SecondaryBar title="Computers" subtitle="The computers that can run your agents, and what is ready on each."><BaseButton v-if="data" type="button" variant="primary" class="button--ink" @click="openConnect"><PhPlugsConnected :size="16" aria-hidden="true"/> Connect a computer</BaseButton><PanelButton v-if="data" :open="infoOpen" @click="infoOpen=true"/><IconAction label="Refresh" :disabled="busy" @click="load()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <PagePanel v-if="data && !isMobile" v-model:open="infoOpen" title="Computers" subtitle="Which computers are connected, and what is ready to run on them." :numbers="numbers"/>
  <div class="page-content agents-page">
    <p v-if="refreshing" class="hint" role="status">Updating computers…</p>
    <LoadingState v-if="busy" label="Loading agents…"/>
    <EmptyState v-else-if="error && !data" title="Computers could not load" description="The notification has the details."><BaseButton @click="load()">Try again</BaseButton></EmptyState>
    <div v-else-if="data" class="detail-split" :class="{'no-panel':!(selectedDevice||runnerDevice||connectOpen)}">
      <div class="detail-split-main">
        <section v-if="data.devices.length" class="agents-runner" aria-label="Runner">
          <span class="dot" :class="{online:runningOn.length && !checkingRunner}" aria-hidden="true"></span>
          <div role="status"><b>{{checkingRunner ? 'Checking the runner…' : runningOn.length ? 'The runner is running on '+nameList(runningOn) : 'The runner is not running'}}</b>
            <p>{{checkingRunner ? 'Waiting for its next report. This takes up to a minute or so.' : (lastSeen ? 'Last report '+ago(lastSeen)+'. ' : '')+(runningOn.length ? 'Request run on an item starts it there.' : 'Runs wait until you start it in Terminal.')}}</p></div>
          <BaseButton v-if="!runningOn.length && !checkingRunner && data.devices.length===1" type="button" variant="primary" @click="openRunner(data.devices[0])">Start the runner</BaseButton>
          <BaseButton type="button" variant="primary" :disabled="checkingRunner" @click="checkRunner"><PhArrowClockwise :size="15" aria-hidden="true"/> {{checkingRunner ? 'Checking…' : 'Check the runner'}}</BaseButton>
        </section>
        <p v-if="data.legacyRunner" class="agents-note">A runner set up the older way, with a shared token, is also allowed. Connect it with a code to see it here.</p>

        <template v-if="isMobile"><section v-for="device in data.devices" :key="device.id" :aria-label="device.name">
          <h2 class="ph-title">{{device.name}}</h2>
          <div class="ph-chips"><span class="meta-chip" :class="'status-badge--'+(running(device) ? 'positive' : 'muted')">{{running(device) ? 'Connected' : 'Not connected'}}</span><span class="meta-chip" :class="'status-badge--'+graphState(device).tone">{{graphState(device).label}}</span></div>
          <PhoneRow v-for="agent in agents" :key="agent.name" :title="agent.name" :detail="locationOf(device,agent)||noLocation(device,agent)" :badge="agentState(device,agent).label" :tone="agentState(device,agent).tone" @click="openChecks(device,agent)"/>
          <div class="ph-acts"><BaseButton @click="openRunner(device)">Start command</BaseButton><BaseButton :disabled="saving==='drop-'+device.id" @click="disconnect(device)">Disconnect</BaseButton></div>
        </section></template>
        <section v-for="device in isMobile ? [] : data.devices" :key="device.id" class="agents-device" :aria-label="device.name">
          <header class="agents-device-head">
            <span class="agents-device-icon" aria-hidden="true"><PhDesktop :size="19"/></span>
            <div><h2>{{device.name}}</h2><p><span class="dot" :class="{online:running(device)}"></span>{{running(device) ? 'Connected' : 'Not connected'}} · last check-in {{ago(device.seen)}} · added {{new Date(device.pairedAt).toLocaleDateString([], {day:'numeric',month:'short'})}}<template v-if="device.graph?.connected"> · document graph signed in</template></p>
              <p v-if="!device.graph?.connected" class="agents-graph"><span :class="['status-badge','status-badge--'+graphState(device).tone]"><span class="status-dot"></span>{{graphState(device).label}}</span>{{graphState(device).note}}</p></div>
            <BaseButton :disabled="saving==='drop-'+device.id" @click="disconnect(device)"><PhLinkBreak :size="15" aria-hidden="true"/> Disconnect</BaseButton>
          </header>
          <div class="agents-row agents-row--head" aria-hidden="true"><span>Agent</span><span>Status</span><span>Location</span><span></span></div>
          <button v-for="agent in agents" :key="agent.name" type="button" class="agents-row" :aria-expanded="pathKey===device.id+'|'+agent.name" @click="openChecks(device,agent)">
            <span class="agents-name">{{agent.name}}<MetaChip v-if="agent.name==='Hermes'" value="Optional"/></span>
            <span :class="['status-badge','status-badge--'+agentState(device,agent).tone]"><span class="status-dot"></span>{{agentState(device,agent).label}}</span>
            <code v-if="locationOf(device,agent)">{{locationOf(device,agent)}}</code><span v-else class="agents-none">{{noLocation(device,agent)}}</span>
            <PhCaretRight :size="14" aria-hidden="true"/>
          </button>
          <footer class="agents-device-foot"><span>Start the runner in Terminal on this computer</span><BaseButton type="button" @click="openRunner(device)"><PhFolderOpen :size="15" aria-hidden="true"/> Change folder</BaseButton><BaseButton type="button" @click="copy(startCommand(device),'Command')"><PhCopy :size="15" aria-hidden="true"/> Copy</BaseButton><code>{{startCommand(device)}}</code></footer>
        </section>
        <div v-if="!data.devices.length" class="agents-empty"><PhDesktop :size="22" aria-hidden="true"/><h2>No computer connected yet</h2><p>Connect the computer that has Claude Code or Codex. You run one command in Terminal.</p><BaseButton variant="primary" @click="openConnect">Connect a computer</BaseButton></div>
      </div>

      <SheetPanel v-if="selectedDevice && selectedAgent" :key="'agent-'+pathKey" class="detail-panel" :label="selectedAgent.name+' on '+selectedDevice.name" :title="selectedAgent.name" open @close="closePanels">
        <div class="detail-panel-inner">
          <header class="detail-panel-head"><span class="eyebrow">{{selectedDevice.name.toUpperCase()}}{{selectedAgent.name==='Hermes' ? ' · OPTIONAL' : ''}}</span><h2>{{selectedAgent.name}}</h2><PanelClose @click="closePanels"/></header>
          <div class="detail-panel-body dark-fields">
            <section v-if="selectedAgent.name==='Hermes'" class="panel-section">
              <p class="panel-hint">Three agents that work as a team in Docker.</p>
              <ul class="agents-team"><li v-for="member in HERMES_TEAM" :key="member.name"><b>{{member.name}}</b><span v-if="memberFixes(member.name)" class="status-badge status-badge--attention">{{memberFixes(member.name)}} to fix</span><small>{{member.role}}</small></li></ul>
            </section>
            <section class="panel-section">
              <form class="agents-form" @submit.prevent="savePath(selectedDevice,selectedAgent)">
                <label class="panel-field">{{selectedAgent.name==='Hermes' ? 'Where Docker is installed' : 'Where it is installed'}}<TextInput v-model="drafts[pathKey]" :placeholder="'/full/path/to/'+selectedAgent.command" spellcheck="false" autocomplete="off"/></label>
                <p v-if="selectedDevice.checks?.[selectedAgent.name]?.message" class="panel-hint">{{selectedDevice.checks[selectedAgent.name].message}}</p>
                <p v-else-if="selectedDevice.checks?.[selectedAgent.name]?.found && !selectedDevice.paths?.[selectedAgent.name]" class="panel-hint">Found at {{selectedDevice.checks[selectedAgent.name].path}}. Save it to always use this one.</p>
                <p v-if="selectedDevice.checks?.[selectedAgent.name]?.version" class="panel-hint">Version {{selectedDevice.checks[selectedAgent.name].version}}</p>
                <div class="agents-acts"><BaseButton variant="primary" :disabled="saving===pathKey || (drafts[pathKey]||'')===(selectedDevice.paths?.[selectedAgent.name]||'')">Save</BaseButton><template v-for="path in selectedDevice.detected?.[selectedAgent.name]||[]" :key="path"><BaseButton v-if="path!==selectedDevice.paths?.[selectedAgent.name]" type="button" @click="usePath(selectedDevice,selectedAgent,path)">Use {{path}}</BaseButton></template><BaseButton type="button" @click="copy(finderPrompt(selectedAgent),'Prompt')">Copy a prompt to find it</BaseButton></div>
              </form>
            </section>
            <section class="panel-section">
              <p class="panel-hint" role="status">
                <template v-if="checking">Checking… {{selectedDevice.online ? 'The runner picks this up within 30 seconds, and the checks take about a minute.' : selectedDevice.name+' is not connected, so the checks run when its runner starts.'}}</template>
                <template v-else-if="selectedLines">Checked {{ago(selectedLines.checkedAt)}}. Each check only reads, and nothing is changed from here.</template>
                <template v-else>Not checked yet. Check now asks {{selectedDevice.name}} to look at {{selectedAgent.name}}'s connections{{selectedAgent.name==='Hermes' ? ', profiles' : ''}} and skills.</template>
              </p>
            </section>
            <section v-for="group in groups" :key="group.name" class="panel-section">
              <span class="eyebrow">{{group.name.toUpperCase()}}</span>
              <ul class="agents-checks">
                <li v-for="line in group.lines" :key="line.key" :class="'agents-check--'+line.level">
                  <i aria-hidden="true"></i><b>{{line.label}}</b><small v-if="line.message">{{line.message}}</small>
                  <template v-if="fixFor(line)">
                    <small class="agents-fix">{{fixFor(line).text}}</small>
                    <span class="agents-fix-actions">
                      <button v-if="fixFor(line).command" type="button" class="agents-link" @click="copy(fixFor(line).command,'Command')"><PhCopy :size="13" aria-hidden="true"/> Copy the command</button>
                      <a v-if="fixFor(line).link" class="agents-link" :href="fixFor(line).link.url" target="_blank" rel="noopener">{{fixFor(line).link.label}} <PhArrowSquareOut :size="12" aria-hidden="true"/></a>
                    </span>
                  </template>
                </li>
              </ul>
            </section>
            <p v-if="selectedLines && !selectedLines.lines.length" class="panel-hint">{{selectedAgent.name}} wasn't found on this computer when it was last checked, so there is nothing more to check.</p>
          </div>
          <footer class="detail-panel-foot">
            <BaseButton variant="primary" :disabled="checking || saving==='check-'+selectedDevice.id" @click="checkNow"><PhArrowClockwise :size="15" aria-hidden="true"/> {{checking ? 'Checking…' : 'Check now'}}</BaseButton>
            <a v-if="selectedAgent.name==='Hermes'" class="button" :href="hermesSetUp(selectedDevice) ? DASHBOARD : '/setup/add-hermes/'" target="_blank" rel="noopener">{{hermesSetUp(selectedDevice) ? 'Dashboard' : 'Set up Hermes'}} <PhArrowSquareOut :size="13" aria-hidden="true"/></a>
          </footer>
        </div>
      </SheetPanel>
      <SheetPanel v-else-if="runnerDevice" :key="'runner-'+runnerDevice.id" class="detail-panel" label="Start the runner" open @close="closePanels">
        <div class="detail-panel-inner">
          <header class="detail-panel-head"><span class="eyebrow">{{runnerDevice.name.toUpperCase()}}</span><h2>Start the runner</h2><PanelClose @click="closePanels"/></header>
          <div class="detail-panel-body dark-fields">
            <section class="panel-section">
              <label class="panel-field">Horology folder on this computer<TextInput :model-value="folderOf(runnerDevice.id)" placeholder="~/Horology" spellcheck="false" autocomplete="off" @update:model-value="setFolder(runnerDevice.id,$event)"/></label>
              <p class="panel-hint">The Horology folder you downloaded from GitHub, with the scripts and frontend folders inside. To see its full path, drag it from Finder into a Terminal window. This browser remembers it as you type.</p>
            </section>
            <section class="panel-section">
              <span class="eyebrow">RUN IN TERMINAL</span>
              <pre class="agents-command"><code>{{startCommand(runnerDevice)}}</code></pre>
              <p class="panel-hint">Keep the window open while you want this computer to take work.</p>
            </section>
          </div>
          <footer class="detail-panel-foot"><BaseButton variant="primary" @click="copy(startCommand(runnerDevice),'Command')"><PhCopy :size="15" aria-hidden="true"/> Copy command</BaseButton></footer>
        </div>
      </SheetPanel>
      <SheetPanel v-else-if="connectOpen" key="connect" class="detail-panel" label="Connect a computer" open @close="closePanels">
        <div class="detail-panel-inner">
          <header class="detail-panel-head"><span class="eyebrow">NEW CONNECTION</span><h2>Connect a computer</h2><PanelClose @click="closePanels"/></header>
          <div class="detail-panel-body dark-fields">
            <section class="panel-section">
              <label class="panel-field">Computer name<TextInput v-model="computerName" maxlength="60"/></label>
              <label class="panel-field">Horology folder on that computer<TextInput v-model="folder" placeholder="~/Horology" spellcheck="false" autocomplete="off"/><span class="panel-hint agents-field-hint">The Horology folder you downloaded from GitHub, with the scripts and frontend folders inside. To see its full path, drag it from Finder into a Terminal window.</span></label>
            </section>
            <section v-if="pairing" class="panel-section" role="status">
              <span class="eyebrow">RUN ONCE IN TERMINAL</span>
              <pre class="agents-command"><code>{{pairCommand}}</code></pre>
              <p class="panel-hint">Code {{pairing.code}} works once and expires at {{expiresAt}}. The first time, it prints a link to sign in to the document graph. Keep the window open, and the computer appears here within a minute.</p>
            </section>
            <p v-else class="panel-hint">Creates a one-time command to run in Terminal on the computer that has Claude Code or Codex.</p>
          </div>
          <footer class="detail-panel-foot">
            <template v-if="pairing"><BaseButton variant="primary" @click="copy(pairCommand,'Command')"><PhCopy :size="15" aria-hidden="true"/> Copy command</BaseButton><BaseButton :disabled="saving==='pair'" @click="createCode">New code</BaseButton></template>
            <BaseButton v-else variant="primary" :disabled="saving==='pair'" @click="createCode"><PhPlugsConnected :size="15" aria-hidden="true"/> Create connection command</BaseButton>
          </footer>
        </div>
      </SheetPanel>
    </div>
  </div>
  <MobileDock label="Computers options" :actions="dock"/>
</template>

<style scoped>
.agents-note{margin:0 0 16px;color:#8e8e98;font-size:12px}
.agents-device{background:#1a1a1e;border:1px solid #2c2c33;border-radius:12px;margin-bottom:16px;overflow:hidden;color:#e4e4e7}
.agents-device-head{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid #2c2c33}
.agents-device-head>div{flex:1;min-width:0}
.agents-device-head h2{margin:0;font-size:15px}
.agents-device-head p{display:flex;align-items:center;gap:7px;margin:2px 0 0;color:#aaaab4;font-size:12px}
.agents-device-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:9px;background:#26262c;color:#c9bfff}
.agents-team{display:grid;gap:9px;margin:10px 0 0;padding:0;list-style:none}
.agents-team li{display:flex;flex-wrap:wrap;align-items:center;gap:1px 8px;font-size:13px;color:#f0f0f3}
.agents-team small{flex-basis:100%;color:#aaaab4;font-size:12px}
.agents-row{display:grid;grid-template-columns:minmax(0,1fr) 130px minmax(0,1.5fr) 14px;align-items:center;gap:14px;width:100%;min-height:50px;padding:10px 18px;border:0;border-bottom:1px solid #2c2c33;background:none;color:#f0f0f3;font-size:14px;text-align:left}
.agents-row .status-badge{justify-self:start}
.agents-row code{overflow:hidden;color:#c7c7ce;font-size:12px;text-overflow:ellipsis;white-space:nowrap}
.agents-row svg{color:#8e8e98}
button.agents-row:hover{background:#202026}button.agents-row[aria-expanded=true]{background:#2a2638}
.agents-row--head{min-height:0;padding-block:7px;color:#aaaab4;font-size:12px;font-weight:600}
.agents-name{display:flex;align-items:center;gap:8px;min-width:0;font-weight:600}
.agents-none{color:#aaaab4;font-size:12.5px}
.agents-form{display:grid;gap:9px}.agents-form .panel-hint{margin:0}
.agents-acts{display:flex;flex-wrap:wrap;gap:8px}.agents-acts .button{max-width:100%;overflow-wrap:anywhere}
.agents-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:2px 0;color:#c9bfff;font-size:12px;font-weight:600}
.agents-link:hover{text-decoration:underline}
.agents-checks{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:12px}
.agents-checks li{display:grid;grid-template-columns:10px minmax(0,1fr);gap:2px 8px;font-size:12.5px;color:#e4e4e7}
.agents-checks li>i{grid-row:1/6;width:8px;height:8px;margin-top:5px;border-radius:50%;background:#6a6a74}
.agents-checks li>:not(i){grid-column:2}
.agents-checks small{color:#8e8e98;font-size:11.5px;line-height:1.45}
.agents-checks .agents-check--ok>i{background:#4ade80}.agents-checks .agents-check--warn>i{background:#fbbf24}.agents-checks .agents-check--bad>i{background:#f87171}
.agents-check--warn>b{color:#fbd56b}.agents-check--bad>b{color:#fca5a5}
.agents-fix{color:#c7c7ce!important}
.agents-fix-actions{display:flex;flex-wrap:wrap;gap:4px 12px}
.detail-panel-foot a.button{text-decoration:none}
.agents-device-foot{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:8px;padding:11px 18px 13px;background:#16161a;font-size:12px;color:#aaaab4}
.agents-device-foot code{grid-column:1/-1;grid-row:2;padding:9px 11px;background:#0c0c0e;border:1px solid #2c2c33;border-radius:8px;white-space:pre-wrap;word-break:break-word;line-height:1.55;color:#e4e4e7;font-size:11px}
.agents-graph{display:flex!important;align-items:center;flex-wrap:wrap;gap:8px!important;margin-top:7px!important}
.agents-empty{display:grid;justify-items:center;gap:6px;padding:56px 20px;border:1px dashed #3a3a42;border-radius:12px;color:#aaaab4;text-align:center}
.agents-empty h2{margin:6px 0 0;font-size:15px;color:#f0f0f3}.agents-empty p{margin:0;max-width:420px;font-size:13px}
.agents-runner{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;margin:0 0 16px;padding:12px 18px;background:#1a1a1e;border:1px solid #2c2c33;border-radius:12px}
.agents-runner>div{flex:1;min-width:0}.agents-runner b{font-size:13.5px;color:#f0f0f3}.agents-runner p{margin:1px 0 0;color:#aaaab4;font-size:12.5px}
.agents-field-hint{font-weight:400}
.agents-command{margin:0;padding:11px 12px;background:#0c0c0e;border:1px solid #2c2c33;border-radius:8px;white-space:pre-wrap;word-break:break-all;font-size:11px;line-height:1.55;color:#e4e4e7}

@media(max-width:850px){.agents-runner{margin:14px 0 0;padding:14px}.agents-runner>div{flex-basis:calc(100% - 30px)}.agents-runner>.button{flex:1;white-space:nowrap;padding-inline:8px}.agents-runner b{font-size:15px}.agents-runner p{font-size:14px}}
</style>
