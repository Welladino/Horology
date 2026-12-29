<script setup>
import {computed,onMounted,ref} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/ui/BaseButton.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import PagePanel from '../components/layout/PagePanel.vue'
import PanelButton from '../components/ui/PanelButton.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import IconAction from '../components/ui/IconAction.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import {errorText,toast} from '../composables/useToasts'
import {PhArrowClockwise,PhArrowUpRight,PhCheck,PhInfo} from '@phosphor-icons/vue'

// The guide on the site (/setup/) explains how to set up. This page shows which of its results the workspace can
// see, as the same three steps the top bar counts, each with a button to where it is done and one to check it.
// Repairs show only while something needs one.
const emit=defineEmits(['navigate','progress'])
const data=ref(getCachedView('setup')||null),busy=ref(!data.value),saving=ref(''),error=ref('')
function show(status){data.value=status;setCachedView('setup',status);emit('progress',progress.value)}
const DONE_KEYS=['files','folders','mcp']
async function load(){
  busy.value=!data.value;error.value=''
  try{show(await call('getSetupStatus'))}
  catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:load}})}
  finally{busy.value=false}
}
onMounted(load)
async function check(step){
  saving.value='check-'+step.key
  try{
    show(await call('getSetupStatus'))
    const now=steps.value.find(s=>s.key===step.key)
    if(now.done)toast.success(now.title+' is done.')
    else toast.error('Not done yet. '+now.line)
  }catch(e){toast.error(errorText(e))}
  finally{saving.value=''}
}
// Each fix returns the new status, with anything it could not do.
async function fix(key,method,say,...args){
  saving.value=key
  try{
    const result=await call(method,...args)
    show(result.status)
    const said=say(result);if(said)toast.success(said)
    ;[...(result.failed||[]),...(result.warnings||[]),...(result.skipped||[])].forEach(message=>toast.error(message))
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
const progress=computed(()=>{const steps=data.value?.progress?.steps||{};return {done:DONE_KEYS.filter(k=>steps[k]===true).length,total:DONE_KEYS.length,created:data.value?.created}})
const timeZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone
const allDone=computed(()=>progress.value.done===progress.value.total)

// What the folders step still needs, one thing at a time.
const foldersNext=computed(()=>{
  const open={button:'Open Folders',run:()=>emit('navigate','Folders')}
  if(!domains.value.length)return {line:'An area is something you work on, such as a product or a shop. Each gets its own folder in your Drive.',...open}
  if(unlinked.value)return {line:count(unlinked.value,'folder has','folders have')+' no Drive link, so agents can\'t open '+(unlinked.value===1?'it':'them')+'.',...open}
  if(loc.value.examples)return {line:'You added '+domains.value.join(', ')+'. The '+count(loc.value.examples,'example row','example rows')+' can go now.',button:'Remove the examples',run:()=>fix('folders','removeSetupExamples',r=>'Removed '+count(r.removed,'example row','example rows')+'.')}
  if(dropdownsOff.value.length)return {line:'The dropdowns in '+dropdownsOff.value.map(d=>d.label).join(', ')+' don\'t list your areas yet.',button:'Update the dropdowns',run:()=>fix('folders','updateSetupDropdowns',()=>'Updated the dropdowns.')}
  return {line:domains.value.join(', ')}
})
const steps=computed(()=>{
  if(!data.value)return []
  const done=data.value.progress?.steps||{}
  return [
    {key:'files',title:'Get your own files',done:done.files===true,who:'Your turn',
      // The first press also sets the time zone, moves the Pipeline and turns on the triggers. Later ones only copy what is left.
      ...(data.value.created===false?{line:'Makes a Horology folder in your Drive, copies the registers and templates into it and points your Pipeline at them. Nothing you already have is changed.',button:'Create my workspace',working:'Copying your files. Keep this page open for a minute or two.',run:()=>fix('files','createWorkspace',r=>r.status.created?'Your workspace is ready.':'',{folderName:'Horology',timeZone:timeZone()})}
        :toCopy.value?{line:count(toCopy.value,'file still belongs','files still belong')+' to the starter.',button:'Copy to my Drive',run:()=>fix('files','copySetupFiles',r=>r.copied.length?'Copied '+count(r.copied.length,'file','files')+' to your Drive.':'The links now point at your own files.',{folderName:'Horology'})}
        :broken.value.length?{line:'In your Pipeline, paste a link you can open for '+broken.value.map(f=>f.name).join(', ')+'.',button:safeLink(data.value.pipeline?.url)?'Open the Pipeline':'',href:safeLink(data.value.pipeline?.url)}
        :{line:'Your registers and templates are in your Drive.',button:safeLink(data.value.folder?.url)?'Open the folder':'',href:safeLink(data.value.folder?.url)})},
    {key:'folders',title:'Add an area you work on',done:done.folders===true,who:'Your turn',...foldersNext.value},
    {key:'mcp',title:'Connect your agent',done:done.mcp===true,who:'Together',
      ...(data.value.mcp?.url?{line:'Agents record their runs at '+data.value.mcp.url+'.'}
        :{line:'The guide walks you through it. Your agent sets up your computer, then you save its address on the MCP page.',button:'Open the guide',href:'/setup/connect-your-agent/',more:'Open MCP',moreRun:()=>emit('navigate','MCP')})}]
})
// A script before this check doesn't report triggers, so nothing is offered that it lacks.
const triggersOff=computed(()=>data.value?.triggers===false&&data.value?.progress?.steps?.files===true)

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
const infoOpen=ref(false)
const dock=computed(()=>[data.value && {label:'Information',icon:PhInfo,run:()=>{infoOpen.value=true}},{label:'Check again',icon:PhArrowClockwise,disabled:busy.value||!!saving.value,run:load}].filter(Boolean))
</script>

<template>
  <SecondaryBar title="Set up" subtitle="Three steps, checked against your workspace.">
    <PanelButton v-if="data" :open="infoOpen" @click="infoOpen=true"/>
    <IconAction label="Check again" :disabled="busy || !!saving" @click="load"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction>
  </SecondaryBar>
  <PagePanel v-if="data" v-model:open="infoOpen" title="Set up" subtitle="Three steps, checked against your workspace." :numbers="[['Steps done',progress.done+' of '+progress.total,allDone ? 'Everything is set up' : (progress.total-progress.done)+' left']]"/>
  <LoadingState v-if="busy && !data" label="Checking your workspace…" />
  <EmptyState v-else-if="error && !data" title="Setup could not load" description="The notification has the details."><BaseButton @click="load">Try again</BaseButton></EmptyState>
  <main v-else-if="data" class="setup">
    <p class="setup-lead">{{allDone ? 'Everything is set up.' : 'The guide shows how to do each step. This page checks what is done.'}} <a href="/setup/" target="_blank" rel="noopener">Open the guide</a></p>
    <ol class="setup-steps">
      <li v-for="(step,i) in steps" :key="step.key" :class="{ok:step.done,both:step.who==='Together'}">
        <span class="setup-n" aria-hidden="true"><PhCheck v-if="step.done" :size="18" weight="bold"/><template v-else>0{{i+1}}</template></span>
        <div class="setup-b"><b>{{step.title}}</b><small role="status">{{saving===step.key && step.working || step.line}}</small>
          <div v-if="step.button || !step.done" class="setup-actions">
            <a v-if="step.button && step.href" :class="['button',step.done ? 'button--secondary' : 'button--primary']" :href="step.href" target="_blank" rel="noopener">{{step.button}} <PhArrowUpRight :size="14" aria-hidden="true"/></a>
            <BaseButton v-else-if="step.button" variant="primary" :disabled="!!saving" @click="step.run()">{{saving===step.key ? 'Working…' : step.button}}</BaseButton>
            <BaseButton v-if="step.more" :disabled="!!saving" @click="step.moreRun()">{{step.more}}</BaseButton>
            <BaseButton v-if="!step.done" :disabled="!!saving" :aria-label="'Check: '+step.title" @click="check(step)">{{saving==='check-'+step.key ? 'Checking…' : 'Check'}}</BaseButton>
          </div>
        </div>
        <span class="setup-who">{{step.done ? 'Done' : step.who}}</span>
      </li>
      <li v-if="allDone" class="end">
        <span class="setup-n" aria-hidden="true">→</span>
        <div class="setup-b"><b>Run your first item</b><small>Add a small research question, set it to Ready, and ask your agent to run the Ready items.</small>
          <div class="setup-actions"><BaseButton variant="primary" @click="emit('navigate','Pipeline')">Open the Pipeline</BaseButton></div></div>
        <span class="setup-who">Next</span>
      </li>
    </ol>
    <section class="setup-care">
      <h2>Looking after it</h2>
      <div v-if="triggersOff" class="setup-row"><span><b>Decisions typed in the Sheet aren't applied</b><small>Decisions you make here always are. Turn this on if you also type them in the Decision Register.</small></span><BaseButton :disabled="!!saving" @click="fix('triggers','turnOnDecisionTriggers',()=>'Turned on.')">{{saving==='triggers' ? 'Working…' : 'Turn on'}}</BaseButton></div>
      <div class="setup-row"><span><b>After an update, check your Sheets</b><small v-if="!sheets">Finds tabs and columns a new release needs.</small><small v-else-if="!gaps.length">Nothing is missing.</small><small v-for="gap in gaps" :key="gap">{{gap}}</small><small v-if="notChecked.length">Not checked until you copy them: {{notChecked.join(', ')}}.</small></span><BaseButton :disabled="!!saving" @click="checkSheets(!!gaps.length)">{{saving==='sheets' ? 'Working…' : gaps.length ? 'Add missing' : 'Check now'}}</BaseButton></div>
    </section>
  </main>
  <MobileDock label="Set up options" :actions="dock"/>
</template>

<style scoped>
/* The same rows as the guide on the site (landing.css, .sp-rows): numbered squares joined by a line. */
.setup{max-width:860px;padding:26px 34px 70px;font-size:14px;color:#c7c7ce}
.setup a:not(.button){color:#c0b8ff}
.setup-lead{margin:0 0 18px;font-size:15px;line-height:1.6}
.setup-steps{position:relative;list-style:none;margin:0;padding:0;border-top:1px solid #26262c}
.setup-steps::before{content:'';position:absolute;left:21px;top:40px;bottom:48px;width:2px;background:rgba(242,242,245,.55)}
.setup-steps li{position:relative;display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:24px;align-items:start;padding:24px 0;border-bottom:1px solid #26262c}
.setup-n{position:relative;z-index:1;width:44px;height:44px;border-radius:13px;display:grid;place-items:center;font-size:14px;font-weight:700;background:#2a2414;border:1px solid #6b5a2a;color:#f0d27a;box-shadow:0 0 0 6px #111114}
.setup-b b{display:block;font-size:19px;line-height:1.3;letter-spacing:-.02em;color:#f2f2f5}
.setup-b small{display:block;margin-top:5px;font-size:14px;line-height:1.55;color:#b4b4bd;overflow-wrap:anywhere}
.setup-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.setup-actions .button{display:inline-flex;align-items:center;gap:6px;text-decoration:none}
.setup-who{margin-top:9px;padding:4px 12px;border-radius:999px;border:1px solid #6b5a2a;background:#2a2414;color:#f0d27a;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.both .setup-n{background:linear-gradient(135deg,#2b2745 50%,#2a2414 50%);border-color:#8a7a5a;color:#f2f2f5}.both .setup-who{border-color:#8a7a5a;background:none;color:#f2f2f5}
.end .setup-n{background:#2b2745;border-color:#6d62b3;color:#d8d0f5}.end .setup-who{border-color:#6d62b3;background:none;color:#c0b8ff}
.ok .setup-n{background:#1f3a28;border-color:#3b6547;color:#a6e3b4}.ok .setup-who{border-color:#3b6547;background:none;color:#a6e3b4}
.setup-care{margin-top:44px}.setup-care h2{margin:0 0 6px;font-size:15px;color:#f2f2f5}
.setup-row{display:flex;align-items:center;gap:20px;padding:14px 0;border-bottom:1px solid #26262c}.setup-row>span{flex:1;min-width:0}
.setup-row b{display:block;color:#ededf1}.setup-row small{display:block;margin-top:2px;font-size:13px;line-height:1.5;color:#8e8e98;overflow-wrap:anywhere}
@media(max-width:860px){.setup{padding:20px 16px 60px}.setup-steps li{grid-template-columns:44px minmax(0,1fr);gap:8px 16px}.setup-who{grid-column:2;grid-row:2;justify-self:start;margin:0}.setup-row{flex-wrap:wrap;gap:12px}}
</style>
