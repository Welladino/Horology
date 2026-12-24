<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {call,safeLink} from '../features/api'
import {copyText} from '../features/clipboard'
import BaseButton from '../components/ui/BaseButton.vue'
import TextInput from '../components/ui/TextInput.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import SheetPanel from '../components/layout/SheetPanel.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile} from '../composables/useMobile'
import {PhListNumbers} from '@phosphor-icons/vue'
import IconAction from '../components/ui/IconAction.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import {errorText,toast} from '../composables/useToasts'
import {PhArrowClockwise,PhArrowRight,PhArrowUpRight,PhBookOpen,PhCheck,PhCopy,PhFlagBanner,PhShareNetwork,PhX} from '@phosphor-icons/vue'

// Getting a new workspace ready. The Pipeline copy and its deployment happen before this page can open;
// here the workspace checks each remaining step and does what it can. Two phases: the workspace in
// Google, then connecting the agents. Connecting a computer is optional.
const emit=defineEmits(['navigate','progress'])
const data=ref(getCachedView('setup')||null),busy=ref(!data.value),saving=ref(''),error=ref('')
const folderName=ref('Horology'),selected=ref('')
function show(status){data.value=status;setCachedView('setup',status);emit('progress',{done:status.progress.done,total:status.progress.total})}
async function load(){
  busy.value=!data.value;error.value=''
  try{show(await call('getSetupStatus'))}
  catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:load}})}
  finally{busy.value=false}
}
onMounted(load)
async function run(key,method,...args){
  saving.value=key
  try{return await call(method,...args)}
  catch(e){toast.error(errorText(e));return null}
  finally{saving.value=''}
}
const warn=list=>(list||[]).forEach(message=>toast.error(message))

// Sheet check: tabs and columns this release needs that a workbook lacks. It opens every register, so it runs on request.
const sheetCheck=ref(null)
const sheetGaps=computed(()=>(sheetCheck.value?.books||[]).flatMap(b=>b.tabs.map(t=>({...t,book:b.label,url:b.url}))))
const sheetSkipped=computed(()=>(sheetCheck.value?.books||[]).filter(b=>b.state!=='yours'))
async function checkSheets(){const result=await run('sheets','getSheetCheck');if(result)sheetCheck.value=result}
async function addSheetParts(){
  const result=await run('sheets','addMissingSheetParts')
  if(!result)return
  sheetCheck.value=result
  toast.success(result.added.length ? 'Added '+result.added.join('; ')+'.' : 'Nothing was missing.')
}

const STATE={yours:['Your copy','g'],starter:['Starter file','y'],relink:['Points at the starter','y'],missing:['No link','r'],'no-access':["Can't open",'r']}
const files=computed(()=>[...(data.value?.registers||[]),...(data.value?.templates||[])])
const toCopy=computed(()=>files.value.filter(f=>f.state==='starter'||f.state==='relink').length+(data.value?.pipeline?.starter?1:0))
const broken=computed(()=>files.value.filter(f=>f.state==='missing'||f.state==='no-access'))
const loc=computed(()=>data.value?.locations||{folders:[],domains:[],entities:[]})
const ownFolders=computed(()=>(loc.value.folders||[]).filter(f=>!f.example))
const ownDomains=computed(()=>[...new Set(ownFolders.value.filter(f=>f.kind==='Root folder').map(f=>f.domain))])
const unlinked=computed(()=>ownFolders.value.filter(f=>!f.url).length)
const dropdownsOff=computed(()=>(data.value?.dropdowns||[]).filter(d=>!d.matches&&!d.error))
const targets=computed(()=>data.value?.shared?.targets||[])
const unshared=computed(()=>targets.value.filter(t=>t.shared!==true))
const ACCESS={writer:'Editor',reader:'Viewer'}

// Each step: what it is, why it matters, roughly how long, and how the page knows it's done.
const STEPS={
  files:{n:1,phase:'workspace',title:'Copy your registers',time:'About a minute',
    why:'Your Pipeline came with links to the starter files. Horology needs its own copy of each one in your Drive.',
    when:'Every link on the Registers and Templates tabs points at a file in your Drive.'},
  folders:{n:2,phase:'workspace',title:'Add your folders',time:'About 5 minutes',
    why:'Agents only read and save in folders listed on the Pipeline\'s Locations tab. Without at least one domain they have nowhere to put their work.',
    when:'You have a domain of your own, the example rows are gone, every folder has a link and the dropdowns match.'},
  skills:{n:3,phase:'agents',title:'Install the Horology skills',time:'About 10 minutes',
    why:'The agents are skills you add to Claude or Codex. Without them, nothing can work on your Pipeline items.',
    when:'You mark it here. Horology can\'t see inside Claude or Codex, so this is the one step you confirm yourself.'},
  share:{n:4,phase:'agents',title:'Share with Horology',time:'About a minute',
    why:'Your sheets stay in your own Google account. The document graph reads them as its sync account, so it needs access to a few files.',
    when:'Horology checks each file\'s sharing and finds the sync account on all of them.'},
  mcp:{n:5,phase:'agents',title:'Request MCP access',time:'A few minutes, then wait for the admin',
    why:'The document graph records each run and keeps track of what has been researched and decided. Agents can answer questions without it, but runs aren\'t recorded and they can\'t follow the Pipeline stages.',
    when:'The admin has granted your access and you have marked it granted on the MCP page.'},
  computer:{n:6,phase:'agents',title:'Connect a computer',time:'About 5 minutes',optional:true,
    why:'A small runner on your Mac starts Claude Code, Codex or Hermes when you press Run on a Pipeline item. Without it, you start runs yourself by asking Claude Code or Codex.',
    when:'A computer has connected at least once.'}
}
const steps=computed(()=>{
  const d=data.value;if(!d)return []
  const done=d.progress.steps,computers=d.computers||{},mcp=d.mcp?.status
  const summary={
    files:toCopy.value?toCopy.value+' still to copy':broken.value.length?broken.value.length+' need a link':'All '+files.value.length+' are your copies',
    folders:!ownDomains.value.length?'No domains of your own yet':loc.value.examples?'Example rows still there':unlinked.value?unlinked.value+(unlinked.value===1?' folder needs':' folders need')+' a link':dropdownsOff.value.length?'Dropdowns need updating':ownDomains.value.length+(ownDomains.value.length===1?' domain, ':' domains, ')+ownFolders.value.length+' folders',
    skills:done.skills?'Marked as installed':'Not installed yet',
    share:done.share?'All '+targets.value.length+' shared':unshared.value.length+' of '+targets.value.length+' still to share',
    mcp:mcp==='granted'?'Access granted':mcp==='requested'?'Requested, waiting for the admin':'Not requested yet',
    computer:computers.connected?computers.online+' of '+computers.connected+' online now':'Optional · none connected'
  }
  return Object.keys(STEPS).map(key=>({key,...STEPS[key],done:done[key],summary:summary[key]}))
})
const phase=key=>steps.value.filter(s=>s.phase===key)
// A new workspace opens on the overview; one that has started opens on the first step not done.
watch(steps,list=>{if(!selected.value&&list.length){const progress=data.value.progress;selected.value=progress.done?(list.find(s=>s.done!==true&&!s.optional)||list[0]).key:'start'}},{immediate:true})
const step=computed(()=>steps.value.find(s=>s.key===selected.value)||null)
const progress=computed(()=>data.value?.progress||{done:0,total:5})
const nextStep=computed(()=>{const list=steps.value,at=list.findIndex(s=>s.key===selected.value);return list.slice(at+1).find(s=>s.done!==true)||null})

async function copyFiles(){
  const result=await run('copy','copySetupFiles',{folderName:folderName.value.trim()})
  if(!result)return
  show(result.status)
  if(result.copied.length)toast.success('Copied '+result.copied.length+(result.copied.length===1?' file':' files')+' to your Drive.')
  else if(!result.failed.length)toast.success('Everything already points at your own copies.')
  warn(result.failed)
}
async function removeExamples(){
  const result=await run('examples','removeSetupExamples')
  if(!result)return
  show(result.status);toast.success('Removed '+result.removed+' example rows from Locations.');warn(result.warnings)
}
async function updateDropdowns(){
  const result=await run('dropdowns','updateSetupDropdowns')
  if(!result)return
  show(result.status)
  if(result.updated.length)toast.success('Updated the dropdowns in '+result.updated.join(', ')+'.')
  warn(result.skipped)
}
async function shareFiles(){
  const result=await run('share','shareSetupFiles')
  if(!result)return
  show(result.status)
  if(result.shared.length)toast.success('Shared '+result.shared.join(', ')+'.')
  warn(result.failed)
}
async function markSkills(done){const result=await run('skills','setSetupSkills',done);if(result)show(result)}
// Phones: the list on the left is a sheet, and picking an entry closes it.
const railOpen=ref(false)
watch(selected,()=>{if(isMobile.value)globalThis.scrollTo({top:0})})
const dock=computed(()=>[{label:'Steps',icon:PhListNumbers,run:()=>{railOpen.value=true}},{label:'Check again',icon:PhArrowClockwise,disabled:busy.value||!!saving.value,run:()=>load()}])
</script>

<template>
  <SecondaryBar title="Set up" subtitle="Get your workspace ready, one step at a time.">
    <template v-if="data"><span class="setup-bar" aria-hidden="true"><i :style="{width:(progress.done/progress.total*100)+'%'}"></i></span><span class="secondary-section-label">{{progress.done}} of {{progress.total}} done</span></template>
    <IconAction label="Check again" :disabled="busy || !!saving" @click="load"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction>
  </SecondaryBar>
  <LoadingState v-if="busy && !data" label="Checking your workspace…" />
  <EmptyState v-else-if="error && !data" title="Setup could not load" description="The notification has the details."><BaseButton @click="load">Try again</BaseButton></EmptyState>
  <div v-else-if="data" class="rail-layout">
    <SheetPanel tag="nav" class="rail" label="Setup steps" title="Steps" :open="railOpen" @close="railOpen=false" @click="$event.target.closest('.rail-step,.setup-guide-link button') && (railOpen=false)">
      <button type="button" class="rail-step" :aria-current="selected==='start' ? 'step' : undefined" @click="selected='start'">
        <span class="rail-icon" aria-hidden="true"><PhFlagBanner :size="16"/></span>
        <span><b>Overview</b><small>What you'll set up and why</small></span>
      </button>
      <template v-for="[key,label] in [['workspace','Your workspace'],['agents','Connect your agents']]" :key="key">
        <p class="rail-group">{{label}}</p>
        <button v-for="s in phase(key)" :key="s.key" type="button" class="rail-step" :aria-current="s.key===selected ? 'step' : undefined" @click="selected=s.key">
          <span class="setup-mark" :class="s.done===true ? 'done' : s.done ? 'partly' : ''" aria-hidden="true"><PhCheck v-if="s.done===true" :size="13" weight="bold"/><template v-else>{{s.n}}</template></span>
          <span><b>{{s.title}}<span v-if="s.optional" class="rail-tag">Optional</span></b><small>{{s.summary}}</small></span>
        </button>
      </template>
      <div class="setup-guide-link">
        <b>Sheets up to date?</b><span>After an update, check for tabs or columns the new release needs.</span>
        <BaseButton :disabled="saving==='sheets'" @click="selected='sheets'"><PhArrowClockwise :size="15" aria-hidden="true"/> Check Sheets</BaseButton>
      </div>
      <div class="setup-guide-link">
        <b>New to Horology?</b><span>How the sheets, agents and decisions fit together.</span>
        <BaseButton @click="emit('navigate','Guide')"><PhBookOpen :size="15" aria-hidden="true"/> Read the guide</BaseButton>
      </div>
    </SheetPanel>

    <main class="rail-main">
      <template v-if="selected==='start'">
        <h2>Welcome to Horology</h2>
        <p class="setup-lead">Horology keeps your work in Google Sheets and Drive, and AI agents in Claude or Codex do the research and planning. You make the decisions. You've already copied the Pipeline and opened this workspace. A few steps are left, and this page checks each one for you.</p>
        <div class="setup-phases">
          <section v-for="[key,label,line] in [['workspace','Your workspace','In your Google account. Horology does most of it for you.'],['agents','Connect your agents','So agents in Claude or Codex can work on your Pipeline.']]" :key="key" class="setup-phase">
            <h3>{{label}}</h3><p>{{line}}</p>
            <ol>
              <li v-for="s in phase(key)" :key="s.key"><button type="button" @click="selected=s.key"><span class="setup-mark" :class="s.done===true ? 'done' : s.done ? 'partly' : ''" aria-hidden="true"><PhCheck v-if="s.done===true" :size="13" weight="bold"/><template v-else>{{s.n}}</template></span><span><b>{{s.title}}<span v-if="s.optional" class="rail-tag">Optional</span></b><small>{{s.time}}</small></span><PhArrowRight :size="15" aria-hidden="true"/></button></li>
            </ol>
          </section>
        </div>
        <div class="setup-actions"><BaseButton variant="primary" @click="selected=(steps.find(s=>s.done!==true && !s.optional)||steps[0]).key">{{progress.done ? 'Continue where you left off' : 'Start with step 1'}} <PhArrowRight :size="15" aria-hidden="true"/></BaseButton></div>
      </template>

      <template v-else-if="selected==='sheets'">
        <header class="setup-head"><span class="setup-num">After an update</span><h2>Check your Sheets</h2>
          <span v-if="sheetCheck" class="setup-chip" :class="sheetCheck.missing ? 'y' : 'g'">{{sheetCheck.missing ? sheetCheck.missing+' missing' : 'Up to date'}}</span></header>
        <p class="setup-lead">A new release can need a tab or column your Sheets don't have yet. This checks your Pipeline and your own copies of the registers. <b>Add missing</b> only adds tabs and columns at the end. It never moves, renames or deletes anything.</p>
        <div class="setup-actions"><BaseButton :variant="sheetCheck ? 'secondary' : 'primary'" :disabled="saving==='sheets'" @click="checkSheets"><PhArrowClockwise :size="15" aria-hidden="true"/> {{saving==='sheets' && !sheetCheck ? 'Checking…' : sheetCheck ? 'Check again' : 'Check now'}}</BaseButton>
          <BaseButton v-if="sheetGaps.length" variant="primary" :disabled="saving==='sheets'" @click="addSheetParts">Add missing</BaseButton></div>
        <ul v-if="sheetCheck" class="setup-checks">
          <li v-for="gap in sheetGaps" :key="gap.book+gap.tab"><span class="setup-tick" aria-hidden="true"></span><span><b>{{gap.book}} · {{gap.tab}}</b><small>{{gap.missingTab ? 'Tab missing, with columns '+gap.missing.join(', ') : 'Missing columns: '+gap.missing.join(', ')}}</small></span></li>
          <li v-if="!sheetGaps.length" class="ok"><span class="setup-tick" aria-hidden="true"><PhCheck :size="12" weight="bold"/></span><span><b>Nothing missing</b><small>Checked {{sheetCheck.checked}} workbook{{sheetCheck.checked===1 ? '' : 's'}}.</small></span></li>
        </ul>
        <p v-if="sheetSkipped.length" class="setup-note">Not checked: {{sheetSkipped.map(b=>b.label).join(', ')}}. Copy them to your Drive in step 1 first.</p>
      </template>

      <template v-else-if="step">
        <header class="setup-head">
          <span class="setup-num">Step {{step.n}}<template v-if="step.optional"> · optional</template></span>
          <h2>{{step.title}}</h2>
          <span class="setup-chip" :class="step.done===true ? 'g' : step.optional && !step.done ? '' : 'y'">{{step.summary}}</span>
        </header>
        <p class="setup-lead">{{step.why}}</p>
        <dl class="setup-meta"><div><dt>Time</dt><dd>{{step.time}}</dd></div><div><dt>Done when</dt><dd>{{step.when}}</dd></div></dl>

        <template v-if="step.key==='files'">
          <p class="setup-text">This workspace runs from <a v-if="safeLink(data.pipeline.url)" :href="data.pipeline.url" target="_blank" rel="noopener">{{data.pipeline.name}}</a><b v-else>{{data.pipeline.name}}</b>. Copying makes a new folder in your Drive with your own copy of each register and template, and points the Registers and Templates tabs at them. Files that are already yours are left alone.</p>
          <div v-if="toCopy" class="setup-actions setup-actions--field"><label class="setup-field">New folder in your Drive<TextInput v-model="folderName" maxlength="80" spellcheck="false"/></label><BaseButton variant="primary" :disabled="saving==='copy' || !folderName.trim()" @click="copyFiles">{{saving==='copy' ? 'Copying…' : 'Copy to my Drive'}}</BaseButton></div>
          <div class="setup-files">
            <div v-for="file in files" :key="file.name+file.row" class="setup-file"><a v-if="safeLink(file.url)" :href="file.url" target="_blank" rel="noopener">{{file.name}}</a><span v-else>{{file.name}}</span><span class="setup-chip" :class="STATE[file.state][1]">{{STATE[file.state][0]}}</span></div>
          </div>
          <p v-if="broken.length" class="setup-note">A file with no link, or one you can't open, is skipped. Paste the link to your own copy in the Pipeline's Registers or Templates tab.</p>
          <p v-if="data.folder?.url" class="setup-note">Your copies are in <a :href="data.folder.url" target="_blank" rel="noopener">your Horology folder <PhArrowUpRight :size="12" aria-hidden="true"/></a>. You can move your Pipeline into it too.</p>
        </template>

        <template v-else-if="step.key==='folders'">
          <p class="setup-text">A <b>domain</b> is an area of work, like a product, a shop or a newsletter. Inside it you can add businesses and folders, and give each folder a type that tells agents what to do with it. You add them on the Folders page. Horology creates them in your Drive and adds them to Locations.</p>
          <ul class="setup-checks">
            <li :class="ownDomains.length ? 'ok' : ''"><span class="setup-tick" aria-hidden="true"><PhCheck v-if="ownDomains.length" :size="12" weight="bold"/></span><span><b>A domain of your own</b><small>{{ownDomains.length ? ownDomains.join(', ') : 'Start with the product or business you work on most.'}}</small></span></li>
            <li :class="!loc.examples ? 'ok' : ''"><span class="setup-tick" aria-hidden="true"><PhCheck v-if="!loc.examples" :size="12" weight="bold"/></span><span><b>Example rows removed</b><small>{{loc.examples ? 'The starter came with '+loc.examples+' example rows to show how they fit together.' : 'None left.'}}</small></span><BaseButton v-if="loc.examples" :disabled="saving==='examples'" @click="removeExamples">{{saving==='examples' ? 'Removing…' : 'Remove them'}}</BaseButton></li>
            <li :class="!unlinked ? 'ok' : ''"><span class="setup-tick" aria-hidden="true"><PhCheck v-if="!unlinked" :size="12" weight="bold"/></span><span><b>Every folder has a link</b><small>{{unlinked ? unlinked+' of your folders have no Drive link. Select one on the Folders page to paste it.' : 'Agents can open all of them.'}}</small></span></li>
            <li :class="!dropdownsOff.length ? 'ok' : ''"><span class="setup-tick" aria-hidden="true"><PhCheck v-if="!dropdownsOff.length" :size="12" weight="bold"/></span><span><b>Dropdowns match your domains</b><small>{{dropdownsOff.length ? 'The Domain and Entity dropdowns in '+dropdownsOff.map(d=>d.label).join(', ')+" don't match Locations, probably because the tab was edited by hand." : 'Domain and Entity in each register offer your own domains and businesses.'}}</small></span><BaseButton v-if="dropdownsOff.length" :disabled="saving==='dropdowns'" @click="updateDropdowns">{{saving==='dropdowns' ? 'Updating…' : 'Update them'}}</BaseButton></li>
          </ul>
          <div class="setup-actions"><BaseButton variant="primary" @click="emit('navigate','Folders')">Open Folders <PhArrowRight :size="15" aria-hidden="true"/></BaseButton><a v-if="safeLink(data.pipeline.url)" class="button" :href="data.pipeline.url" target="_blank" rel="noopener">Open the Pipeline <PhArrowUpRight :size="14" aria-hidden="true"/></a></div>
          <p class="setup-note">On the Folders page, choose <b>New folder</b>. A new domain is created in your Horology folder, so copy your registers first.</p>
        </template>

        <template v-else-if="step.key==='skills'">
          <div class="setup-platforms">
            <section>
              <h3>Claude</h3>
              <ol>
                <li>Download the Horology skills. <a v-if="safeLink(data.skills?.url)" :href="data.skills.url" target="_blank" rel="noopener">Download <PhArrowUpRight :size="12" aria-hidden="true"/></a><template v-else>Your Horology admin sends you the download link.</template> Each skill is one .zip file.</li>
                <li>In Claude, open <b>Customize</b>, then <b>Skills</b>, and upload each file. Keep every Horology skill switched on.</li>
                <li>Add the two Horology connectors. Their addresses are on the MCP page, in step 5.</li>
              </ol>
            </section>
            <section>
              <h3>Codex</h3>
              <ol>
                <li>Install the four Horology plugins your admin shares with you: <b>horology-workflows</b>, <b>horology-specialists</b>, <b>horology-document-graph</b> and <b>horology-tools</b>.</li>
                <li>Sign in with Google when Codex asks, for each of the two Horology connections.</li>
              </ol>
            </section>
            <section>
              <h3>Hermes <span class="setup-optional">Optional</span></h3>
              <ol>
                <li>On the Mac that runs Docker, run <code>./scripts/ops/hermes/bootstrap.sh</code> in your Horology folder. It installs Hermes's Horology skills from that folder. Run it again after each update.</li>
                <li>Connect Composio and Modal in Hermes, then open <b>Hermes checks</b> on the Computers page and press <b>Check now</b>.</li>
              </ol>
            </section>
          </div>
          <p class="setup-text"><b>To check:</b> start a new chat and ask "What Horology skills do you have?" It should list skills such as horology-supervisor and horology-research.</p>
          <div class="setup-actions">
            <BaseButton v-if="!step.done" variant="primary" :disabled="saving==='skills'" @click="markSkills(true)"><PhCheck :size="15" aria-hidden="true"/> I've installed them</BaseButton>
            <BaseButton v-else :disabled="saving==='skills'" @click="markSkills(false)"><PhX :size="15" aria-hidden="true"/> Mark as not installed</BaseButton>
          </div>
        </template>

        <template v-else-if="step.key==='share'">
          <div class="setup-url"><span>Sync account</span><code>{{data.shared.account}}</code><button type="button" class="setup-link" @click="copyText(data.shared.account,'Address')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></div>
          <div v-if="unshared.length" class="setup-actions"><BaseButton variant="primary" :disabled="saving==='share'" @click="shareFiles"><PhShareNetwork :size="15" aria-hidden="true"/> {{saving==='share' ? 'Sharing…' : 'Share for me'}}</BaseButton><span class="setup-note">Shares each file with the access it needs and sends no email.</span></div>
          <table class="setup-table">
            <thead><tr><th scope="col">File</th><th scope="col">Access</th><th scope="col">Why</th><th scope="col">Status</th></tr></thead>
            <tbody>
              <tr v-for="t in targets" :key="t.key">
                <td><a v-if="safeLink(t.url)" :href="t.url" target="_blank" rel="noopener">{{t.name}}</a><template v-else>{{t.name}}</template></td>
                <td><b v-if="t.role==='writer'">{{ACCESS[t.role]}}</b><template v-else>{{ACCESS[t.role]}}</template></td>
                <td>{{t.why}}</td>
                <td><span class="setup-chip" :class="t.shared===true ? 'g' : t.waiting ? '' : t.shared===null ? 'r' : 'y'">{{t.shared===true ? 'Shared' : t.waiting ? 'Copy it first' : t.shared===null ? "Can't check" : 'Not shared'}}</span></td>
              </tr>
            </tbody>
          </table>
          <p v-if="!targets.some(t=>t.key.startsWith('folder:'))" class="setup-note">Your domain folders appear here once you add them in step 2.</p>
          <details class="setup-details">
            <summary>Sharing a file by hand</summary>
            <p>Horology can only share files it made, so your Pipeline and any folders you linked from Drive may need sharing yourself. Open the file, choose <b>Share</b>, paste the sync account address, choose the access shown above and untick <b>Notify people</b>, because nobody reads that email. Then choose <b>Check again</b> at the top of this page.</p>
            <p>If your Google account belongs to a company, its admin may block sharing outside the company. Ask them to allow this address.</p>
          </details>
        </template>

        <template v-else-if="step.key==='mcp'">
          <p class="setup-text">The Horology admin approves each person. Send your request from the MCP page, then mark it granted there when the admin replies. The MCP page also has the connector addresses you add to Claude or Codex.</p>
          <p v-if="!data.shared.done" class="setup-note">Share with Horology first. The request tells the admin you have.</p>
          <div class="setup-actions"><BaseButton variant="primary" @click="emit('navigate','MCP')">Open MCP <PhArrowRight :size="15" aria-hidden="true"/></BaseButton></div>
        </template>

        <template v-else-if="step.key==='computer'">
          <p class="setup-text">Create a connection command on the Computers page and paste it into Terminal on your Mac. You can skip this and start runs yourself. Ask Claude Code or Codex to "run the Ready items". If Hermes runs on the same Mac, the runner checks it too.</p>
          <div class="setup-actions"><BaseButton variant="primary" @click="emit('navigate','Computers')">Open Computers <PhArrowRight :size="15" aria-hidden="true"/></BaseButton></div>
        </template>

        <footer class="setup-foot">
          <BaseButton v-if="nextStep" @click="selected=nextStep.key">Next: {{nextStep.title}} <PhArrowRight :size="15" aria-hidden="true"/></BaseButton>
          <span v-else-if="progress.done>=progress.total" class="setup-note">All the required steps are done. Read the guide to see how a piece of work moves through Horology.</span>
        </footer>
      </template>
    </main>
  </div>
  <MobileDock label="Set up options" :actions="dock"/>
</template>

<style scoped>
.setup-bar{display:inline-block;width:140px;height:6px;border-radius:9px;background:#dcdce0;overflow:hidden}.setup-bar i{display:block;height:100%;background:#202024;transition:width .3s}
.setup-mark{width:30px;height:30px;flex:none;border-radius:50%;border:2px solid #5a5a64;display:grid;place-items:center;font-size:12px;font-weight:700;color:#c9c9d0}
.setup-mark.done{border:0;background:#2f5a3a;color:#a6e3b4}.setup-mark.partly{border-color:#f0d27a;color:#f0d27a}
.setup-guide-link{margin-top:18px;border-top:1px solid #2c2c33;padding:16px 10px 0;display:grid;gap:6px;justify-items:start;font-size:12px;color:#8e8e98}.setup-guide-link b{color:#ededf1;font-size:13px}
.setup-head{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;margin-bottom:8px}.setup-num{flex-basis:100%;color:#8e8e98;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.setup-lead{margin:0 0 14px;max-width:760px;line-height:1.65;color:#d4d4da;font-size:14px}
.setup-meta{display:flex;flex-wrap:wrap;gap:10px 34px;margin:0 0 20px;padding:12px 14px;max-width:760px;border:1px solid #2c2c33;border-radius:10px;background:#1a1a1e}
.setup-meta div{min-width:0;flex:1 1 200px}.setup-meta dt{color:#8e8e98;font-size:11px;font-weight:700;margin-bottom:3px}.setup-meta dd{margin:0;line-height:1.5}
.setup-meta div:first-child{flex:0 0 auto}
.setup-text{margin:0 0 14px;max-width:760px;line-height:1.6;color:#aaaab4}
.setup-chip{display:inline-flex;align-items:center;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700;border:1px solid #4a4a52;color:#c9c9d0;white-space:nowrap}
.setup-chip.g{color:#a6e3b4;border-color:#3b6547}.setup-chip.y{color:#f0d27a;border-color:#6b5a2a}.setup-chip.r{color:#ffb4ab;border-color:#704247}
.setup-phases{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;max-width:900px;margin:6px 0 18px}
.setup-phase{border:1px solid #34343c;border-radius:12px;background:#1a1a1e;padding:16px}
.setup-phase h3{margin:0 0 4px;font-size:14px;color:#f2f2f5}.setup-phase>p{margin:0 0 12px;color:#8e8e98;font-size:12px}
.setup-phase ol{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.setup-phase li button{display:flex;align-items:center;gap:11px;width:100%;padding:8px;border:0;border-radius:8px;background:none;color:#ededf1;text-align:left}
.setup-phase li button:hover{background:#24232b}.setup-phase li button>span:nth-child(2){flex:1}
.setup-phase b{display:flex;align-items:center;gap:6px;font-size:13px}.setup-phase small{display:block;color:#8e8e98;font-size:12px;margin-top:1px}
.setup-files{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px;margin:14px 0}
.setup-file{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid #34343c;border-radius:9px;background:#1a1a1e;min-width:0}
.setup-file a,.setup-file>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e4e4e7}
.setup-note{margin:8px 0;color:#8e8e98;font-size:12px}
.setup-actions{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:8px 0 6px}.setup-actions a.button{text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.setup-field{display:grid;gap:5px;font-size:12px;min-width:240px}
/* A button beside a labelled field lines up with the field, not with its label. */
.setup-actions--field{align-items:flex-end}.setup-actions--field :deep(.button){min-height:35px}
.setup-checks{list-style:none;margin:4px 0 16px;padding:0;max-width:760px;border:1px solid #34343c;border-radius:12px;background:#1a1a1e;overflow:hidden}
.setup-checks li{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #26262b}.setup-checks li:last-child{border-bottom:0}
.setup-checks li>span:nth-child(2){flex:1;min-width:0}.setup-checks b{display:block;color:#ededf1}.setup-checks small{display:block;color:#8e8e98;font-size:12px;margin-top:2px;line-height:1.45}
.setup-tick{width:20px;height:20px;flex:none;border-radius:50%;border:2px solid #6b5a2a;display:grid;place-items:center}
.setup-checks li.ok .setup-tick{border:0;background:#2f5a3a;color:#a6e3b4}
.setup-platforms{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;max-width:900px;margin:0 0 14px}
.setup-platforms section{border:1px solid #34343c;border-radius:12px;background:#1a1a1e;padding:16px}
.setup-platforms h3{margin:0 0 8px;font-size:14px;color:#f2f2f5}.setup-optional{margin-left:6px;padding:1px 7px;border:1px solid #3b3b42;border-radius:999px;color:#aaaab4;font-size:10px;font-weight:700;vertical-align:middle}.setup-platforms ol{margin:0;padding-left:20px;display:grid;gap:8px;line-height:1.55}
.setup-url{display:flex;align-items:center;gap:10px;font-size:12px;color:#8e8e98;margin:4px 0 8px;max-width:760px;padding:10px 12px;border:1px solid #34343c;border-radius:9px;background:#1a1a1e}
.setup-url code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e4e4e7}
.setup-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:0;color:#c9bfff;font-size:12px;font-weight:600}
.setup-table{width:100%;max-width:900px;margin:10px 0;border-collapse:collapse;font-size:12px}
.setup-table th{color:#8e8e98;font-weight:700;text-align:left;padding:6px 8px;border-bottom:1px solid #2c2c33}
.setup-table td{padding:8px;border-bottom:1px solid #232328;vertical-align:top;line-height:1.45}.setup-table td:first-child{color:#e4e4e7}
.setup-details{max-width:760px;margin-top:10px;border:1px solid #2c2c33;border-radius:10px;padding:10px 14px;background:#1a1a1e}
.setup-details summary{cursor:pointer;font-weight:600;color:#ededf1}.setup-details p{margin:10px 0 0;line-height:1.6;color:#aaaab4}
.setup-foot{margin-top:28px;padding-top:16px;border-top:1px solid #2c2c33;max-width:900px}
@media(max-width:700px){.setup-table thead{display:none}.setup-table tr{display:grid;grid-template-columns:1fr auto;padding:8px 0;border-bottom:1px solid #232328}.setup-table td{border:0;padding:2px 0}.setup-table td:nth-child(3){grid-column:1/-1;color:#8e8e98}}
</style>
