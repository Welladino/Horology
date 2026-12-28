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
import AgentLocation from '../components/computers/AgentLocation.vue'
import MetaChip from '../components/ui/MetaChip.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile} from '../composables/useMobile'
import {PhArrowClockwise,PhArrowLeft,PhArrowSquareOut,PhCopy,PhDesktop,PhLinkBreak,PhPlugsConnected,PhUsersThree} from '@phosphor-icons/vue'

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
// Every 15 seconds the page refreshes; while Check now is waiting, the open checklist refreshes every 5.
let tick=0
onMounted(()=>{load();timer=setInterval(()=>{tick++;if(tick%3===0)load(true);if(selected.value&&(tick%3===0||details.value?.checkRequested))loadDetails()},5000)})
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

// Agent checks panel. Opening a row's checks swaps the right-hand panel from Connect a computer
// to that agent's checklist. The runner fills the list only when Check now is pressed.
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
function openChecks(device,agent){selected.value={deviceId:device.id,agent:agent.name};details.value=null;loadDetails()}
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
  const k=line.key,bootstrap=cdFolder.value+' && ./scripts/ops/hermes/bootstrap.sh'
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
const cdFolder=computed(()=>{const value=folder.value.trim()||'~/Horology';return value.startsWith('~/')?'cd ~/'+quote(value.slice(2)):'cd '+quote(value)})
const runner='HOROLOGY_WORKER_ENABLE=1 .venv/bin/python scripts/ops/computer-runner/poll.py --google-clasp-auth ~/.clasprc.json'
const pairCommand=computed(()=>pairing.value?cdFolder.value+' && '+runner+' --pair '+pairing.value.code+' --url '+quote(pairing.value.webUrl||data.value?.webUrl||''):'')
const startCommand=computed(()=>cdFolder.value+' && '+runner)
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
// Hermes is optional and a team of its own in Docker, so it has its own card instead of a row on each computer.
const agents=computed(()=>(data.value?.agents||[]).filter(a=>a.name!=='Hermes'))
const hermes=computed(()=>(data.value?.agents||[]).find(a=>a.name==='Hermes')||null)
const HERMES_TEAM=[{name:'Coordinator',role:'Plans the work and hands it out'},{name:'Operator',role:'Research, documents and records'},{name:'Explorer',role:'Runs code in a sandbox'}]
const hermesSetUp=device=>{const check=device.checks?.Hermes;return !!(device.paths?.Hermes||check?.signedIn||/container is stopped/.test(check?.message||''))}
const anyHermes=computed(()=>(data.value?.devices||[]).some(hermesSetUp))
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
// Phones: the side panel is a sheet, opened from the dock.
const connectOpen=ref(false)
const restartFor=ref(null)
function phoneState(device,agent){const saved=device.paths?.[agent.name],check=device.checks?.[agent.name];return saved||(agent.name==='Hermes'&&!hermesSetUp(device)?'Optional':check?.found?'Found, not saved yet':'Add where it is installed')}
const dock=computed(()=>[{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value,run:()=>load()},{label:'Connect',icon:PhPlugsConnected,disabled:!data.value,run:()=>{connectOpen.value=true}}])
</script>

<template>
  <SecondaryBar title="Computers" subtitle="Connect a computer to run Claude Code or Codex, and choose where each is installed. Hermes is optional."><IconAction label="Refresh" :disabled="busy" @click="load()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <div class="page-content agents-page">
    <LoadingState v-if="busy" label="Loading agents…"/>
    <EmptyState v-else-if="error && !data" title="Computers could not load" description="The notification has the details."><BaseButton @click="load()">Try again</BaseButton></EmptyState>
    <div v-else-if="data" class="detail-split">
      <div class="detail-split-main">
        <div v-if="!isMobile" class="metrics agents-metrics">
          <div><span class="metric-label">Computers</span><strong>{{summary.devices}}</strong><small>{{summary.online}} connected now</small></div>
          <div><span class="metric-label">Agents ready</span><strong>{{summary.ready}}</strong><small>of {{summary.checked}} checked</small></div>
          <div><span class="metric-label">Needs attention</span><strong>{{summary.attention}}</strong><small>{{summary.attentionNote}}</small></div>
          <div><span class="metric-label">Local runs</span><strong>{{data.enabled ? 'On' : 'Off'}}</strong><small>{{data.enabled ? 'Taking queued work' : 'No work is taken'}}</small></div>
        </div>
        <p v-if="data.legacyRunner" class="agents-note">A runner set up the older way, with a shared token, is also allowed. Connect it with a code to see it here.</p>

        <template v-if="isMobile"><section v-for="device in data.devices" :key="device.id" :aria-label="device.name">
          <h2 class="ph-title">{{device.name}}</h2>
          <div class="ph-chips"><span class="meta-chip" :class="'status-badge--'+(device.online ? 'positive' : 'muted')">{{device.online ? 'Connected' : 'Not connected'}}</span><MetaChip :value="data.enabled ? 'Local runs on' : 'Local runs off'"/><span class="meta-chip" :class="'status-badge--'+graphState(device).tone">{{graphState(device).label}}</span></div>
          <PhoneRow v-for="agent in agents" :key="agent.name" :title="agent.name" :detail="phoneState(device,agent)" :badge="agentState(device,agent).label" :tone="agentState(device,agent).tone" @click="openChecks(device,agent)"/>
          <div class="ph-acts"><BaseButton @click="restartFor=device">Restart command</BaseButton><BaseButton :disabled="saving==='drop-'+device.id" @click="disconnect(device)">Disconnect</BaseButton></div>
        </section>
        <section v-if="hermes && data.devices.length" aria-label="Hermes">
          <h2 class="ph-title">Hermes</h2>
          <div class="ph-chips"><MetaChip value="Optional"/><MetaChip v-for="member in HERMES_TEAM" :key="member.name" :value="member.name"/></div>
          <p class="ph-text">A team of three agents that runs in Docker.</p>
          <PhoneRow v-for="device in data.devices" :key="device.id" :title="'On '+device.name" :detail="phoneState(device,hermes)" :badge="agentState(device,hermes).label" :tone="agentState(device,hermes).tone" @click="openChecks(device,hermes)"/>
          <div class="ph-acts"><a class="button" :href="anyHermes ? DASHBOARD : '/setup/add-hermes/'" target="_blank" rel="noopener">{{anyHermes ? 'Hermes dashboard' : 'Set up Hermes'}}</a></div>
        </section></template>
        <section v-for="device in isMobile ? [] : data.devices" :key="device.id" class="agents-device" :aria-label="device.name">
          <header class="agents-device-head">
            <span class="agents-device-icon" aria-hidden="true"><PhDesktop :size="19"/></span>
            <div><h2>{{device.name}}</h2><p><span class="dot" :class="{online:device.online}"></span>{{device.online ? 'Connected' : 'Not connected'}} · last check-in {{ago(device.seen)}} · connected {{new Date(device.pairedAt).toLocaleDateString([], {day:'numeric',month:'short'})}}</p>
              <p class="agents-graph" :title="device.graph?.message || ''"><span :class="['status-badge','status-badge--'+graphState(device).tone]"><span class="status-dot"></span>{{graphState(device).label}}</span>{{graphState(device).note}}</p></div>
            <BaseButton :disabled="saving==='drop-'+device.id" @click="disconnect(device)"><PhLinkBreak :size="15" aria-hidden="true"/> Disconnect</BaseButton>
          </header>
          <table class="agents-table">
            <thead><tr><th scope="col">Agent</th><th scope="col">Status</th><th scope="col">Version</th><th scope="col">Location</th></tr></thead>
            <tbody>
              <tr v-for="agent in agents" :key="agent.name" :class="{'agents-row--open':selected?.deviceId===device.id&&selected?.agent===agent.name}">
                <th scope="row">{{agent.name}}</th>
                <td><span :class="['status-badge','status-badge--'+agentState(device,agent).tone]"><span class="status-dot"></span>{{agentState(device,agent).label}}</span></td>
                <td class="agents-version">{{device.checks?.[agent.name]?.version || '—'}}</td>
                <td>
                  <AgentLocation v-model="drafts[device.id+'|'+agent.name]" :device="device" :agent="agent" :saving="saving===device.id+'|'+agent.name" :open="selected?.deviceId===device.id&&selected?.agent===agent.name" @save="savePath(device,agent)" @use="path=>usePath(device,agent,path)" @prompt="copy(finderPrompt(agent),'Prompt')" @checks="openChecks(device,agent)"/>
                </td>
              </tr>
            </tbody>
          </table>
          <footer class="agents-device-foot"><span>Command to restart the runner</span><code>{{startCommand}}</code><button type="button" class="agents-link" @click="copy(startCommand,'Command')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></footer>
        </section>
        <section v-if="!isMobile && hermes && data.devices.length" class="agents-device" aria-label="Hermes">
          <header class="agents-device-head">
            <span class="agents-device-icon" aria-hidden="true"><PhUsersThree :size="19"/></span>
            <div><h2 class="agents-hermes-title">Hermes <MetaChip value="Optional"/></h2><p>A team of three agents that runs in Docker, apart from Claude Code and Codex.</p></div>
            <a class="button" :href="anyHermes ? DASHBOARD : '/setup/add-hermes/'" target="_blank" rel="noopener">{{anyHermes ? 'Hermes dashboard' : 'Set up Hermes'}} <PhArrowSquareOut :size="13" aria-hidden="true"/></a>
          </header>
          <ul class="agents-team"><li v-for="member in HERMES_TEAM" :key="member.name"><b>{{member.name}}</b><span>{{member.role}}</span></li></ul>
          <table class="agents-table">
            <thead><tr><th scope="col">Runs on</th><th scope="col">Status</th><th scope="col">Version</th><th scope="col">Docker location</th></tr></thead>
            <tbody>
              <tr v-for="device in data.devices" :key="device.id" :class="{'agents-row--open':selected?.deviceId===device.id&&selected?.agent==='Hermes'}">
                <th scope="row">{{device.name}}</th>
                <td><span :class="['status-badge','status-badge--'+agentState(device,hermes).tone]"><span class="status-dot"></span>{{agentState(device,hermes).label}}</span></td>
                <td class="agents-version">{{device.checks?.Hermes?.version || '—'}}</td>
                <td><AgentLocation v-model="drafts[device.id+'|Hermes']" :device="device" :agent="hermes" :saving="saving===device.id+'|Hermes'" :open="selected?.deviceId===device.id&&selected?.agent==='Hermes'" @save="savePath(device,hermes)" @use="path=>usePath(device,hermes,path)" @prompt="copy(finderPrompt(hermes),'Prompt')" @checks="openChecks(device,hermes)"/></td>
              </tr>
            </tbody>
          </table>
        </section>
        <div v-if="!data.devices.length" class="agents-empty"><PhDesktop :size="22" aria-hidden="true"/><h2>No computer connected yet</h2><p>Create a connection command in the panel and run it once in Terminal on the computer that has Claude Code or Codex.</p></div>
      </div>

      <SheetPanel v-if="selected && selectedDevice && selectedAgent" key="checks" class="detail-panel" :label="selectedAgent.name+' checks'" :title="selectedAgent.name" open @close="closeChecks">
        <div class="detail-panel-inner">
          <header class="detail-panel-head">
            <button type="button" class="agents-link agents-back" @click="closeChecks"><PhArrowLeft :size="13" aria-hidden="true"/> Connect a computer</button>
            <span class="eyebrow">{{selectedDevice.name.toUpperCase()}}</span><h2>{{selectedAgent.name}} checks</h2>
          </header>
          <div class="detail-panel-body">
            <section v-if="isMobile" class="panel-section">
              <form class="ph-fields" @submit.prevent="savePath(selectedDevice,selectedAgent)">
                <label class="panel-field">Where it is installed<TextInput v-model="drafts[selectedDevice.id+'|'+selectedAgent.name]" :placeholder="'/full/path/to/'+selectedAgent.command" spellcheck="false" autocomplete="off"/></label>
                <p v-if="selectedDevice.checks?.[selectedAgent.name]?.message" class="panel-hint">{{selectedDevice.checks[selectedAgent.name].message}}</p>
                <p v-else-if="selectedDevice.checks?.[selectedAgent.name]?.found && !selectedDevice.paths?.[selectedAgent.name]" class="panel-hint">Found at {{selectedDevice.checks[selectedAgent.name].path}}. Save it to always use this one.</p>
                <p v-if="selectedDevice.checks?.[selectedAgent.name]?.version" class="panel-hint">Version {{selectedDevice.checks[selectedAgent.name].version}}</p>
                <div class="ph-acts"><BaseButton variant="primary" :disabled="saving===selectedDevice.id+'|'+selectedAgent.name || (drafts[selectedDevice.id+'|'+selectedAgent.name]||'')===(selectedDevice.paths?.[selectedAgent.name]||'')">Save</BaseButton><template v-for="path in selectedDevice.detected?.[selectedAgent.name]||[]" :key="path"><BaseButton v-if="path!==selectedDevice.paths?.[selectedAgent.name]" type="button" @click="usePath(selectedDevice,selectedAgent,path)">Use {{path}}</BaseButton></template><BaseButton type="button" @click="copy(finderPrompt(selectedAgent),'Prompt')">Copy a prompt to find it</BaseButton></div>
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
            <a v-if="selectedAgent.name==='Hermes'" class="button" :href="DASHBOARD" target="_blank" rel="noopener">Hermes dashboard <PhArrowSquareOut :size="13" aria-hidden="true"/></a>
          </footer>
        </div>
      </SheetPanel>
      <SheetPanel v-else key="connect" class="detail-panel" label="Connect a computer" :open="connectOpen" @close="connectOpen=false">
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
              <p class="panel-hint">Code {{pairing.code}} works once and expires at {{expiresAt}}. The first time, it prints a link to sign in to the document graph. Keep the window open, and the computer appears here within a minute.</p>
            </section>
            <p v-else class="panel-hint">Creates a one-time command to run in Terminal on the computer that has Claude Code or Codex. It uses your clasp sign-in for Google (~/.clasprc.json).</p>
          </div>
          <footer class="detail-panel-foot">
            <template v-if="pairing"><BaseButton variant="primary" @click="copy(pairCommand,'Command')"><PhCopy :size="15" aria-hidden="true"/> Copy command</BaseButton><BaseButton :disabled="saving==='pair'" @click="createCode">New code</BaseButton></template>
            <BaseButton v-else variant="primary" :disabled="saving==='pair'" @click="createCode"><PhPlugsConnected :size="15" aria-hidden="true"/> Create connection command</BaseButton>
          </footer>
        </div>
      </SheetPanel>
    </div>
  </div>
  <SheetPanel v-if="isMobile && restartFor" label="Restart command" open @close="restartFor=null">
    <p class="ph-text">Run this in Terminal on {{restartFor.name}}.</p>
    <pre class="ph-code">{{startCommand}}</pre>
    <div class="ph-acts"><BaseButton variant="primary" @click="copy(startCommand,'Command')">Copy</BaseButton></div>
  </SheetPanel>
  <MobileDock label="Computers options" :actions="dock"/>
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
.agents-hermes-title{display:flex;align-items:center;gap:8px}
.agents-device-head>a.button{text-decoration:none}
.agents-team{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin:0;padding:0;list-style:none;background:#2c2c33;border-bottom:1px solid #2c2c33}
.agents-team li{display:grid;gap:2px;padding:12px 18px;background:#16161a;font-size:12px;color:#aaaab4}
.agents-team b{font-size:13px;color:#f0f0f3}
.agents-table{width:100%;border-collapse:collapse}
.agents-table thead th{text-align:left;color:#8e8e98;font-size:10px;letter-spacing:.1em;text-transform:uppercase;font-weight:700;padding:10px 18px;border-bottom:1px solid #2c2c33}
.agents-table thead th:nth-child(1){width:17%}.agents-table thead th:nth-child(2){width:15%}.agents-table thead th:nth-child(3){width:17%}
.agents-table tbody th,.agents-table td{padding:13px 18px;border-bottom:1px solid #232328;vertical-align:top;text-align:left}
.agents-table tbody th{font-size:14px;padding-top:20px}
.agents-table tbody td:nth-child(2),.agents-table tbody td:nth-child(3){padding-top:20px}
.agents-table tbody tr:last-child>*{border-bottom:0}
.agents-version{color:#aaaab4;font-size:12px}
.agents-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:2px 0;color:#c9bfff;font-size:12px;font-weight:600}
.agents-link:hover{text-decoration:underline}
.agents-row--open>*{background:#1f1d29}
.agents-back{margin-bottom:8px;font-size:11.5px}
.agents-checks{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:12px}
.agents-checks li{display:grid;grid-template-columns:10px minmax(0,1fr);gap:2px 8px;font-size:12.5px;color:#e4e4e7}
.agents-checks li>i{grid-row:1/6;width:8px;height:8px;margin-top:5px;border-radius:50%;background:#6a6a74}
.agents-checks li>:not(i){grid-column:2}
.agents-checks small{color:#8e8e98;font-size:11.5px;line-height:1.45}
.agents-check--ok>i{background:#4ade80}.agents-check--warn>i{background:#fbbf24}.agents-check--bad>i{background:#f87171}
.agents-check--warn>b{color:#fbd56b}.agents-check--bad>b{color:#fca5a5}
.agents-fix{color:#c7c7ce!important}
.agents-fix-actions{display:flex;flex-wrap:wrap;gap:4px 12px}
.detail-panel-foot a.button{text-decoration:none}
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
@media(max-width:700px){.agents-team{grid-template-columns:1fr}.agents-table thead{display:none}.agents-table,.agents-table tbody{display:block}.agents-table tr{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:14px 18px;border-bottom:1px solid #232328}.agents-table tr:last-child{border-bottom:0}.agents-table tbody tr>*{display:block;padding:0!important;border:0}.agents-table tbody td:last-child{flex-basis:100%}}
@media(prefers-reduced-motion:reduce){.agents-toggle span{transition:none}}
@media(max-width:600px){.agents-device-head{flex-wrap:wrap;align-items:flex-start}.agents-device-head>div{flex:1 1 calc(100% - 60px)}.agents-device-head>:last-child{margin-left:48px}.agents-device-head p:not(.agents-graph){display:block}.agents-device-head p .dot{display:inline-block;margin-right:6px;vertical-align:middle}}
</style>
