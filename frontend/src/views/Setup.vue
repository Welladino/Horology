<script setup>
import {computed,onMounted,ref} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/ui/BaseButton.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import IconAction from '../components/ui/IconAction.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import {errorText,toast} from '../composables/useToasts'
import {PhArrowClockwise,PhCheck} from '@phosphor-icons/vue'

// What a new workspace still needs, as one checklist with a button for each fix. How to install
// Horology is on the site's own setup page; this page only checks and repairs the Sheets.
const emit=defineEmits(['navigate','progress'])
const data=ref(getCachedView('setup')||null),busy=ref(!data.value),saving=ref(''),error=ref('')
function show(status){data.value=status;setCachedView('setup',status);emit('progress',progress.value)}
async function load(){
  busy.value=!data.value;error.value=''
  try{show(await call('getSetupStatus'))}
  catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:load}})}
  finally{busy.value=false}
}
onMounted(load)
// Each fix returns the new status, with anything it could not do.
async function fix(key,method,say,...args){
  saving.value=key
  try{
    const result=await call(method,...args)
    show(result.status);toast.success(say(result))
    ;(result.failed||result.warnings||result.skipped||[]).forEach(message=>toast.error(message))
  }catch(e){toast.error(errorText(e))}
  finally{saving.value=''}
}
const count=(n,one,many)=>n+' '+(n===1?one:many)

const loc=computed(()=>data.value?.locations||{})
const files=computed(()=>[...(data.value?.registers||[]),...(data.value?.templates||[])])
const toCopy=computed(()=>files.value.filter(f=>['starter','relink'].includes(f.state)).length+(data.value?.pipeline?.starter?1:0))
const broken=computed(()=>files.value.filter(f=>['missing','no-access'].includes(f.state)))
const own=computed(()=>(loc.value.folders||[]).filter(f=>!f.example))
const domains=computed(()=>[...new Set(own.value.filter(f=>f.kind==='Root folder').map(f=>f.domain))])
const unlinked=computed(()=>own.value.filter(f=>!f.url).length)
const dropdownsOff=computed(()=>(data.value?.dropdowns||[]).filter(d=>!d.matches&&!d.error))
const progress=computed(()=>{const steps=data.value?.progress?.steps||{},keys=['files','folders','mcp'];return {done:keys.filter(k=>steps[k]===true).length,total:keys.length}})

const groups=computed(()=>data.value?[
  {title:'Your files',items:[
    {key:'copy',title:'Copy the registers and templates',done:!toCopy.value&&!broken.value.length,
      line:toCopy.value?count(toCopy.value,'file still belongs','files still belong')+' to the starter pack.':broken.value.length?'Paste a link you can open in the Pipeline for: '+broken.value.map(f=>f.name).join(', ')+'.':'All of them are yours.',
      button:toCopy.value?'Copy to my Drive':'',run:()=>fix('copy','copySetupFiles',r=>r.copied.length?'Copied '+count(r.copied.length,'file','files')+' to your Drive.':'The links now point at your own files.',{folderName:'Horology'})}]},
  {title:'Your folders',items:[
    {key:'domain',title:'Add a domain of your own',done:!!domains.value.length,line:domains.value.length?domains.value.join(', '):'A domain is an area of work, such as a product or a shop.',button:domains.value.length?'':'Open Folders',run:()=>emit('navigate','Folders')},
    {key:'examples',title:'Remove the example rows',done:!loc.value.examples,line:loc.value.examples?count(loc.value.examples,'example row is','example rows are')+' still in Locations.':'None left.',button:loc.value.examples?'Remove them':'',run:()=>fix('examples','removeSetupExamples',r=>'Removed '+count(r.removed,'example row','example rows')+'.')},
    {key:'links',title:'Link every folder',done:!!own.value.length&&!unlinked.value,line:!own.value.length?'Add a domain first.':unlinked.value?count(unlinked.value,'folder has','folders have')+' no Drive link.':'Agents can open all of them.',button:unlinked.value?'Open Folders':'',run:()=>emit('navigate','Folders')},
    {key:'dropdowns',title:'Match the dropdowns to your domains',done:!dropdownsOff.value.length,line:dropdownsOff.value.length?'Out of date in '+dropdownsOff.value.map(d=>d.label).join(', ')+'.':'Up to date.',button:dropdownsOff.value.length?'Update them':'',run:()=>fix('dropdowns','updateSetupDropdowns',()=>'Updated the dropdowns.')}]},
  {title:'Your agents',items:[
    {key:'mcp',title:'Save your document graph address',done:!!data.value.mcp?.url,line:data.value.mcp?.url||'Agents record their runs there.',button:data.value.mcp?.url?'':'Open MCP',run:()=>emit('navigate','MCP')}]}
]:[])

// Tabs and columns this release needs that a workbook lacks. It opens every register, so it runs on request.
const sheets=ref(null)
const gaps=computed(()=>(sheets.value?.books||[]).flatMap(b=>b.tabs.map(t=>b.label+' · '+t.tab+(t.missingTab?' (whole tab)':': '+t.missing.join(', ')))))
const notChecked=computed(()=>(sheets.value?.books||[]).filter(b=>b.state!=='yours').map(b=>b.label))
async function checkSheets(add){
  saving.value='sheets'
  try{
    const result=await call(add?'addMissingSheetParts':'getSheetCheck');sheets.value=result
    if(add)toast.success(result.added.length?'Added '+result.added.join('; ')+'.':'Nothing was missing.')
  }catch(e){toast.error(errorText(e))}
  finally{saving.value=''}
}
const dock=computed(()=>[{label:'Check again',icon:PhArrowClockwise,disabled:busy.value||!!saving.value,run:load}])
</script>

<template>
  <SecondaryBar title="Set up" subtitle="What your workspace still needs.">
    <span v-if="data" class="secondary-section-label">{{progress.done}} of {{progress.total}} done</span>
    <IconAction label="Check again" :disabled="busy || !!saving" @click="load"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction>
  </SecondaryBar>
  <LoadingState v-if="busy && !data" label="Checking your workspace…" />
  <EmptyState v-else-if="error && !data" title="Setup could not load" description="The notification has the details."><BaseButton @click="load">Try again</BaseButton></EmptyState>
  <main v-else-if="data" class="setup">
    <section v-for="group in groups" :key="group.title">
      <h2>{{group.title}}</h2>
      <ul class="setup-checks">
        <li v-for="item in group.items" :key="item.key" :class="{ok:item.done}">
          <span class="setup-tick" role="img" :aria-label="item.done ? 'Done' : 'To do'"><PhCheck v-if="item.done" :size="12" weight="bold"/></span>
          <span><b>{{item.title}}</b><small>{{item.line}}</small></span>
          <BaseButton v-if="item.button" :disabled="!!saving" @click="item.run()">{{saving===item.key ? 'Working…' : item.button}}</BaseButton>
        </li>
      </ul>
      <p v-if="group.title==='Your files' && safeLink(data.folder?.url)" class="setup-note">Your copies are in <a :href="data.folder.url" target="_blank" rel="noopener">your Horology folder</a>.</p>
    </section>
    <section>
      <h2>After an update</h2>
      <ul class="setup-checks">
        <li :class="{ok:sheets && !gaps.length}">
          <span class="setup-tick" aria-hidden="true"><PhCheck v-if="sheets && !gaps.length" :size="12" weight="bold"/></span>
          <span><b>Check your Sheets</b><small v-if="!sheets">Finds tabs and columns a new release needs.</small><small v-else-if="!gaps.length">Nothing is missing.</small><small v-for="gap in gaps" :key="gap">{{gap}}</small><small v-if="notChecked.length">Not checked until you copy them: {{notChecked.join(', ')}}.</small></span>
          <BaseButton :disabled="!!saving" @click="checkSheets(!!gaps.length)">{{saving==='sheets' ? 'Working…' : gaps.length ? 'Add missing' : 'Check now'}}</BaseButton>
        </li>
      </ul>
      <p class="setup-note">To install the skills, connect a computer or update Horology, follow the <a href="/setup/" target="_blank" rel="noopener">setup page</a>.</p>
    </section>
  </main>
  <MobileDock label="Set up options" :actions="dock"/>
</template>

<style scoped>
.setup{max-width:820px;padding:26px 34px 70px;font-size:13px;color:#c7c7ce}
.setup h2{margin:0 0 8px;font-size:15px;color:#f2f2f5}.setup section{margin-bottom:26px}
.setup-checks{list-style:none;margin:0;padding:0;border:1px solid #34343c;border-radius:12px;background:#1a1a1e;overflow:hidden}
.setup-checks li{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #26262b}.setup-checks li:last-child{border-bottom:0}
.setup-checks li>span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}.setup-checks b{display:block;color:#ededf1}.setup-checks small{display:block;color:#8e8e98;font-size:12px;margin-top:2px;line-height:1.45}
.setup-tick{width:20px;height:20px;flex:none;border-radius:50%;border:2px solid #6b5a2a;display:grid;place-items:center}
.setup-checks li.ok .setup-tick{border:0;background:#2f5a3a;color:#a6e3b4}
.setup-note{margin:8px 0 0;color:#8e8e98;font-size:12px}
@media(max-width:860px){.setup{padding:20px 16px 60px}}
</style>
