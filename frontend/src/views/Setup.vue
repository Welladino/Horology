<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {call,safeLink} from '../features/api'
import {copyText} from '../features/clipboard'
import BaseButton from '../components/BaseButton.vue'
import TextInput from '../components/TextInput.vue'
import SecondaryBar from '../components/SecondaryBar.vue'
import IconAction from '../components/IconAction.vue'
import LoadingState from '../components/LoadingState.vue'
import EmptyState from '../components/EmptyState.vue'
import SetupFolders from '../components/SetupFolders.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import {errorText,toast} from '../composables/useToasts'
import {PhArrowClockwise,PhArrowUpRight,PhBookOpen,PhCheck,PhCopy} from '@phosphor-icons/vue'

// Getting a new workspace ready: five steps on the left, the selected one on the right.
const emit=defineEmits(['navigate','progress'])
const data=ref(getCachedView('setup')||null),busy=ref(!data.value),saving=ref(''),error=ref('')
const folderName=ref('Horology'),selected=ref(''),builder=ref(null)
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

const STATE={yours:['Your copy','g'],starter:['Starter file','y'],relink:['Points at the starter','y'],missing:['No link','r'],'no-access':["Can't open",'r']}
const files=computed(()=>[...(data.value?.registers||[]),...(data.value?.templates||[])])
const toCopy=computed(()=>files.value.filter(f=>f.state==='starter'||f.state==='relink').length+(data.value?.pipeline?.starter?1:0))
const broken=computed(()=>files.value.filter(f=>f.state==='missing'||f.state==='no-access'))
const loc=computed(()=>data.value?.locations||{folders:[],domains:[],entities:[]})
const ownFolders=computed(()=>(loc.value.folders||[]).filter(f=>!f.example))
const dropdownsOff=computed(()=>(data.value?.dropdowns||[]).filter(d=>!d.matches&&!d.error))

const steps=computed(()=>{
  const d=data.value;if(!d)return []
  const done=d.progress.steps,computers=d.computers||{},mcp=d.mcp?.status
  const ownDomains=new Set(ownFolders.value.filter(f=>f.kind==='Root folder').map(f=>f.domain)).size
  const unlinked=ownFolders.value.filter(f=>!f.url).length
  return [
    {key:'files',title:'Copy your registers',done:done.files,summary:toCopy.value?toCopy.value+' still to copy':broken.value.length?broken.value.length+' need a link':'All '+files.value.length+' are your copies'},
    {key:'folders',title:'Domains and folders',done:done.folders,summary:!ownDomains?'No domains of your own yet':unlinked?unlinked+(unlinked===1?' folder needs':' folders need')+' a link':loc.value.examples?'Example rows still there':ownDomains+(ownDomains===1?' domain, ':' domains, ')+ownFolders.value.length+' folders'},
    {key:'share',title:'Share with Horology',done:done.share,summary:done.share?'Marked as shared':'Not done yet'},
    {key:'mcp',title:'MCP access',done:done.mcp,summary:mcp==='granted'?'Access granted':mcp==='requested'?'Requested, waiting for the admin':'Not requested yet'},
    {key:'computer',title:'Connect a computer',done:done.computer,summary:computers.connected?computers.online+' of '+computers.connected+' online now':'None connected yet'}
  ]
})
// Open the first step that isn't done, once, when the status first arrives.
watch(steps,list=>{if(!selected.value&&list.length)selected.value=(list.find(s=>s.done!==true)||list[0]).key},{immediate:true})
const step=computed(()=>steps.value.find(s=>s.key===selected.value)||steps.value[0])
const progress=computed(()=>data.value?.progress||{done:0,total:5})

async function copyFiles(){
  const result=await run('copy','copySetupFiles',{folderName:folderName.value.trim()})
  if(!result)return
  show(result.status)
  if(result.copied.length)toast.success('Copied '+result.copied.length+(result.copied.length===1?' file':' files')+' to your Drive.')
  else if(!result.failed.length)toast.success('Everything already points at your own copies.')
  warn(result.failed)
}
async function addFolder(request){
  const result=await run('add','addSetupFolder',request)
  if(!result)return
  show(result.status);builder.value?.close()
  toast.success('Created '+result.created.name+' in your Drive.',{action:{label:'Copy link',run:()=>copyText(result.created.url,'Folder link')}})
  warn(result.warnings)
}
async function linkFolder(request){
  const result=await run('link','setSetupFolderLink',request)
  if(result){show(result);builder.value?.close();toast.success('Link saved.')}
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
async function markShared(done){const result=await run('share','setSetupShared',done);if(result)show(result)}
</script>

<template>
  <SecondaryBar title="Set up" subtitle="Get your workspace ready, one step at a time.">
    <template v-if="data"><span class="setup-bar" aria-hidden="true"><i :style="{width:(progress.done/progress.total*100)+'%'}"></i></span><span class="secondary-section-label">{{progress.done}} of {{progress.total}} done</span></template>
    <IconAction label="Refresh" :disabled="busy || !!saving" @click="load"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction>
  </SecondaryBar>
  <LoadingState v-if="busy && !data" label="Checking your workspace…" />
  <EmptyState v-else-if="error && !data" title="Setup could not load" description="The notification has the details."><BaseButton @click="load">Try again</BaseButton></EmptyState>
  <div v-else-if="data" class="setup-layout">
    <nav class="setup-rail" aria-label="Setup steps">
      <button v-for="s in steps" :key="s.key" type="button" class="setup-rail-step" :aria-current="s.key===step.key ? 'step' : undefined" @click="selected=s.key">
        <span class="setup-mark" :class="s.done===true ? 'done' : s.done ? 'partly' : ''" aria-hidden="true"><PhCheck v-if="s.done===true" :size="13" weight="bold"/></span>
        <span><b>{{s.title}}</b><small>{{s.summary}}</small></span>
      </button>
      <div class="setup-guide-link">
        <b>New to Horology?</b><span>How the sheets, agents and decisions fit together.</span>
        <BaseButton @click="emit('navigate','Guide')"><PhBookOpen :size="15" aria-hidden="true"/> Read the guide</BaseButton>
      </div>
    </nav>

    <main class="setup-main">
      <template v-if="step.key==='files'">
        <header class="setup-head"><h2>Copy your registers</h2><span class="setup-chip" :class="step.done===true ? 'g' : 'y'">{{step.summary}}</span></header>
        <p class="setup-text">This workspace runs from <a v-if="safeLink(data.pipeline.url)" :href="data.pipeline.url" target="_blank" rel="noopener">{{data.pipeline.name}}</a><b v-else>{{data.pipeline.name}}</b>. Its Registers and Templates tabs started out pointing at the starter files. Copying makes your own copy of each one in a new folder in your Drive and points the tabs at them. Files that are already yours are left alone.</p>
        <div v-if="toCopy" class="setup-actions"><label class="setup-field">New folder in your Drive<TextInput v-model="folderName" maxlength="80" spellcheck="false"/></label><BaseButton variant="primary" :disabled="saving==='copy' || !folderName.trim()" @click="copyFiles">{{saving==='copy' ? 'Copying…' : 'Copy to my Drive'}}</BaseButton></div>
        <div class="setup-files">
          <div v-for="file in files" :key="file.name+file.row" class="setup-file"><a v-if="safeLink(file.url)" :href="file.url" target="_blank" rel="noopener">{{file.name}}</a><span v-else>{{file.name}}</span><span class="setup-chip" :class="STATE[file.state][1]">{{STATE[file.state][0]}}</span></div>
        </div>
        <p v-if="broken.length" class="setup-note">A file with no link, or one you can't open, is skipped. Paste the link to your own copy in the Pipeline's Registers or Templates tab.</p>
        <p v-if="data.folder?.url" class="setup-note">Your copies are in <a :href="data.folder.url" target="_blank" rel="noopener">your Horology folder <PhArrowUpRight :size="12" aria-hidden="true"/></a>. You can move your Pipeline into it too.</p>
      </template>

      <template v-else-if="step.key==='folders'">
        <header class="setup-head"><h2>Domains and folders</h2><span class="setup-chip" :class="step.done===true ? 'g' : 'y'">{{step.summary}}</span>
          <span class="setup-head-actions"><a v-if="safeLink(data.pipeline.url)" class="button" :href="data.pipeline.url" target="_blank" rel="noopener">Open Locations <PhArrowUpRight :size="14" aria-hidden="true"/></a><BaseButton variant="primary" :disabled="!data.folder" :title="data.folder ? '' : 'Copy your registers first. New domains go in that folder.'" @click="builder?.addDomain()">+ Add domain</BaseButton></span></header>
        <p class="setup-text">A domain is an area of work, like a product, a shop or a newsletter. Inside it you can add businesses and folders. Each one you add here is created in your Drive and added to the Pipeline's Locations tab, and the Domain and Entity dropdowns update to match. You can add folders inside anything made here. For folders you made in Drive yourself, paste their link.</p>
        <SetupFolders ref="builder" :folders="loc.folders" :busy="saving" @add="addFolder" @link="linkFolder" @remove-examples="removeExamples"/>
        <div class="setup-legend"><span><span class="setup-chip g">Agents save here</span> where agents write</span><span><span class="setup-chip v">Agents read this</span> your material for context</span><span>Holds other folders, or Agents leave alone</span></div>
        <p v-if="dropdownsOff.length" class="setup-note">The dropdowns in {{dropdownsOff.map(d=>d.label).join(', ')}} don't match Locations, probably because the tab was edited by hand. <button type="button" class="setup-link" :disabled="saving==='dropdowns'" @click="updateDropdowns">Update them now</button></p>
      </template>

      <template v-else-if="step.key==='share'">
        <header class="setup-head"><h2>Share with Horology</h2><span class="setup-chip" :class="step.done===true ? 'g' : 'y'">{{step.summary}}</span></header>
        <p class="setup-text">Your sheets stay in your own Google account. Horology's document graph reads them as its sync account, so share each one with it from the sheet's <b>Share</b> button. You can untick <i>Notify people</i> because nobody reads that email.</p>
        <div class="setup-url"><span>Share with</span><code>{{data.shared.account}}</code><button type="button" class="setup-link" @click="copyText(data.shared.account,'Address')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></div>
        <table class="setup-table">
          <thead><tr><th scope="col">What</th><th scope="col">Access</th><th scope="col">Why</th></tr></thead>
          <tbody>
            <tr><td>Document Index</td><td><b>Editor</b></td><td>The sync writes each document's sync status back to it.</td></tr>
            <tr><td>Pipeline</td><td>Viewer</td><td>Read to link documents and decisions to items.</td></tr>
            <tr><td>Decision Register</td><td>Viewer</td><td>Read to link decisions to items and documents.</td></tr>
            <tr><td>Your domain folders</td><td>Viewer</td><td>Read so documents can be searched. Share the folders, not each file.</td></tr>
            <tr><td>Agent Register</td><td>Not needed</td><td>Sent with your access request for the admin's reference only.</td></tr>
          </tbody>
        </table>
        <p class="setup-note">If your Google account belongs to a company, its admin may block sharing outside the company. Ask them to allow this address.</p>
        <label class="setup-check"><input type="checkbox" :checked="data.shared.done" :disabled="saving==='share'" @change="markShared($event.target.checked)"/> I've shared my sheets and domain folders with this address.</label>
      </template>

      <template v-else-if="step.key==='mcp'">
        <header class="setup-head"><h2>MCP access</h2><span class="setup-chip" :class="step.done===true ? 'g' : 'y'">{{step.summary}}</span></header>
        <p class="setup-text">Agents need Horology's document graph to run Pipeline items, and the gateway for web search and publishing pages. The Horology admin approves each user. Send your request from the MCP page, then mark it granted there when the admin replies.</p>
        <p v-if="!data.shared.done" class="setup-note">Share your sheets first. The request says you have.</p>
        <div class="setup-actions"><BaseButton variant="primary" @click="emit('navigate','MCP')">Open MCP</BaseButton></div>
      </template>

      <template v-else-if="step.key==='computer'">
        <header class="setup-head"><h2>Connect a computer</h2><span class="setup-chip" :class="step.done===true ? 'g' : 'y'">{{step.summary}}</span></header>
        <p class="setup-text">A small runner on your computer starts Claude Code or Codex when you request a run on a Pipeline item. Create a connection command on the Computers page and paste it into Terminal. You can also skip this and start runs yourself from Claude Code or Codex.</p>
        <div class="setup-actions"><BaseButton variant="primary" @click="emit('navigate','Computers')">Open Computers</BaseButton></div>
      </template>
    </main>
  </div>
</template>

<style scoped>
.setup-bar{display:inline-block;width:140px;height:6px;border-radius:9px;background:#dcdce0;overflow:hidden}.setup-bar i{display:block;height:100%;background:#202024;transition:width .3s}
.setup-layout{display:grid;grid-template-columns:290px minmax(0,1fr);min-height:calc(100vh - 116px)}
.setup-rail{border-right:1px solid #2c2c33;padding:18px 12px;display:flex;flex-direction:column;gap:4px}
.setup-rail-step{display:flex;gap:11px;align-items:center;padding:10px;border:1px solid transparent;border-radius:9px;background:none;color:#ededf1;text-align:left}
.setup-rail-step:hover{background:#1e1e22}.setup-rail-step[aria-current=step]{background:#26252e;border-color:#4d4675}
.setup-rail-step b{display:block;font-size:13px}.setup-rail-step small{display:block;color:#8e8e98;font-size:12px;margin-top:1px}
.setup-mark{width:22px;height:22px;flex:none;border-radius:50%;border:2px solid #5a5a64;display:grid;place-items:center}
.setup-mark.done{border:0;background:#2f5a3a;color:#a6e3b4}.setup-mark.partly{border-color:#f0d27a}
.setup-guide-link{margin-top:18px;border-top:1px solid #2c2c33;padding:16px 10px 0;display:grid;gap:6px;justify-items:start;font-size:12px;color:#8e8e98}.setup-guide-link b{color:#ededf1;font-size:13px}
.setup-main{padding:22px 30px 60px;min-width:0;color:#c7c7ce;font-size:13px}
.setup-head{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:6px}.setup-head h2{margin:0;font-size:17px}
.setup-head-actions{margin-left:auto;display:flex;gap:8px}.setup-head-actions a.button{text-decoration:none}
.setup-text{margin:0 0 14px;max-width:820px;line-height:1.6;color:#aaaab4}
.setup-chip{display:inline-flex;align-items:center;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700;border:1px solid #4a4a52;color:#c9c9d0;white-space:nowrap}
.setup-chip.g{color:#a6e3b4;border-color:#3b6547}.setup-chip.y{color:#f0d27a;border-color:#6b5a2a}.setup-chip.r{color:#ffb4ab;border-color:#704247}.setup-chip.v{color:#c9bfff;border-color:#4d4675}
.setup-files{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px;margin:14px 0}
.setup-file{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid #34343c;border-radius:9px;background:#1a1a1e;min-width:0}
.setup-file a,.setup-file>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e4e4e7}
.setup-note{margin:8px 0;color:#8e8e98;font-size:12px}
.setup-actions{display:flex;align-items:flex-end;flex-wrap:wrap;gap:10px;margin:6px 0 4px}
.setup-field{display:grid;gap:5px;font-size:12px;min-width:240px}
.setup-legend{display:flex;flex-wrap:wrap;gap:16px;margin-top:10px;font-size:12px;color:#8e8e98}
.setup-url{display:flex;align-items:center;gap:10px;font-size:12px;color:#8e8e98;margin:4px 0;max-width:820px}
.setup-url code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e4e4e7}
.setup-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:0;color:#c9bfff;font-size:12px;font-weight:600}
.setup-table{width:100%;max-width:820px;margin:8px 0 10px;border-collapse:collapse;font-size:12px}
.setup-table th{color:#8e8e98;font-weight:700;text-align:left;padding:6px 8px;border-bottom:1px solid #2c2c33}
.setup-table td{padding:7px 8px;border-bottom:1px solid #232328;vertical-align:top}.setup-table td:first-child{color:#e4e4e7;white-space:nowrap}
.setup-check{display:flex;align-items:flex-start;gap:8px;font-size:12px}.setup-check input{margin-top:3px}
@media(max-width:860px){.setup-layout{grid-template-columns:1fr}.setup-rail{border-right:0;border-bottom:1px solid #2c2c33}.setup-main{padding:20px 16px 60px}}
</style>
