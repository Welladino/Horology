<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {call,safeLink} from '../../features/api'
import {errorText,toast} from '../../composables/useToasts'
import {GRAPH_PROMPTS,useGraphTask} from '../../composables/useGraphTask'
import {copyText} from '../../features/clipboard'
import {pending,problem,statusOf} from '../../features/graphSync'
import {documentGroups,FIX,versionNote} from '../../features/documentGroups'
import {getCachedView,setCachedView} from '../../features/viewCache'
import BaseButton from '../ui/BaseButton.vue'
import ListTable from '../ui/ListTable.vue'
import PanelButton from '../ui/PanelButton.vue'
import LoadingState from '../ui/LoadingState.vue'
import EmptyState from '../ui/EmptyState.vue'
import SheetPanel from '../layout/SheetPanel.vue'
import PagePanel from '../layout/PagePanel.vue'
import FilterGroups from '../ui/FilterGroups.vue'
import {picked as hasPick,useFilters} from '../../composables/useFilters'
import MobileDock from '../mobile/MobileDock.vue'
import {isMobile,searchOpen,toggleSearch} from '../../composables/useMobile'
import PhoneGroup from '../mobile/PhoneGroup.vue'
import PhoneRow from '../mobile/PhoneRow.vue'
import {PhArrowClockwise,PhArrowUpRight,PhArrowsClockwise,PhCheck,PhCircleNotch,PhCopy,PhFunnelSimple,PhMagnifyingGlass,PhMinus} from '@phosphor-icons/vue'

// Which Document Index rows go into the document graph (the Graph Inclusion column) and how each
// fared in the last sync. Including or skipping writes the sheet; a sync then imports what changed.
// `records` are the registers' records and links, which say what each document was written for. `settled` turns true
// once they have loaded or failed; without them the documents are listed without their work.
const props=defineProps({searchQuery:{type:String,default:''},records:{type:Object,default:null},settled:Boolean})
const emit=defineEmits(['navigate','open-record','refresh'])
const data=ref(null),loading=ref(true),refreshing=ref(false),saving=ref(false),chosen=ref(new Set())
const task=useGraphTask(()=>load())

const rows=computed(()=>data.value?.rows||[])
const counts=computed(()=>({all:rows.value.length,included:rows.value.filter(r=>r.included).length,
  skipped:rows.value.filter(r=>!r.included).length,problems:rows.value.filter(problem).length,
  synced:rows.value.filter(r=>r.included&&r.status==='synced').length,waiting:rows.value.filter(r=>r.included&&r.status!=='synced'&&!problem(r)).length}))
const FILTERS=[['all','All documents'],['included','Included'],['skipped','Skipped'],['problems','Problems']]
// The filters are a quick choice plus the Document Index's own columns.
const FIELDS=[['Type','type'],['Domain','domain'],['Entity','entity']]
const filters=useFilters('all')
const optionsOf=field=>[...new Set(rows.value.map(r=>String(r[field]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b))
const matching=({quick,...state})=>{
  const q=props.searchQuery.trim().toLowerCase()
  return rows.value.filter(r=>quick==='all'||quick==='included'&&r.included||quick==='skipped'&&!r.included||quick==='problems'&&problem(r))
    .filter(r=>FIELDS.every(([,f])=>hasPick(state,f,[String(r[f]||'').trim()])))
    .filter(r=>!q||[r.id,r.title,r.type,r.domain,r.entity,r.status].join(' ').toLowerCase().includes(q))
}
const shown=computed(()=>matching(filters.applied)),toShow=computed(()=>filters.open?matching(filters.draft).length:0)
// The checkbox in a group's headings selects that whole group.
const allIn=list=>list.every(r=>chosen.value.has(r.id)),someIn=list=>list.some(r=>chosen.value.has(r.id))
function toggleAll(list){const next=new Set(chosen.value),all=allIn(list);list.forEach(r=>all?next.delete(r.id):next.add(r.id));chosen.value=next}
function toggle(id){const next=new Set(chosen.value);next.has(id)?next.delete(id):next.add(id);chosen.value=next}
watch(()=>filters.applied,()=>{chosen.value=new Set()})

let writes=0
async function load(){
  const started=writes
  refreshing.value=!!data.value
  // A choice saved while this was loading is newer than what it read.
  try{const result=await call('getGraphSync');if(started===writes)show(result);task.settle(result.task)}
  catch(e){toast.error(errorText(e))}
  finally{loading.value=false;refreshing.value=false}
}
function show(result){data.value=result;setCachedView('documents',result)}
async function setIncluded(ids,include){
  if(!ids.length)return
  saving.value=true
  try{
    const result=await call('setGraphInclusion',{ids,include})
    writes++;show(result);chosen.value=new Set()
    toast.success(result.changed?(result.changed+(result.changed===1?' document':' documents')+(include?' included.':' skipped.')+' Sync to apply it.'):'Nothing changed.')
    ;(result.problems||[]).forEach(p=>toast.error(p))
  }catch(e){toast.error(errorText(e))}
  finally{saving.value=false}
}
const taskLine=computed(()=>{
  const t=task.current.value,c=task.computer.value
  if(t&&t.kind==='sync'&&t.state==='queued')return 'Waiting for '+(c?.name||'your computer')+' to pick it up (up to 30 seconds)…'
  if(t&&t.kind==='sync'&&t.state==='running')return (c?.name||'Your computer')+' is starting the sync…'
  if(t&&t.kind==='sync'&&t.state==='done')return t.message+' Refresh in a few minutes to see it.'
  if(t&&t.kind==='sync'&&t.state==='failed')return t.message
  if(!c)return 'No computer is connected. Copy the prompt and paste it into a local agent, such as Claude Code or Codex, to run the sync with its document graph connector.'
  if(!c.graph)return c.name+' is not signed in to the document graph. Sign in there, or copy the prompt and paste it into a local agent, such as Claude Code or Codex, to run the sync.'
  return c.name+' runs the sync with its own document graph sign-in, no agent or tokens needed. You can also copy the prompt and paste it into a local agent, such as Claude Code or Codex, to run it there.'
})
const canRun=computed(()=>!!task.computer.value?.graph)
const syncBusy=computed(()=>task.busy.value&&task.current.value?.kind==='sync')

// The last list shows at once and refreshes behind.
onMounted(()=>{const kept=getCachedView('documents');if(kept){data.value=kept;loading.value=false;task.settle(kept.task)}load()})
defineExpose({load})
// Documents are grouped by the item they were written for. On phones, tapping one opens its details.
const COLUMNS=[['Select',72],['ID',90],['Document'],['Type',165],['In the graph',130],['Last sync',250]]
const SYNC_TONE={ok:'positive',warn:'attention',bad:'negative',wait:'attention',mute:'muted'}
const picked=ref('')
const pickedRow=computed(()=>rows.value.find(r=>r.id===picked.value)||null)
const nodes=computed(()=>props.records?.nodes||[])
const sections=computed(()=>documentGroups(shown.value,nodes.value)),groups=computed(()=>sections.value.map(g=>[g.name,g.rows]))
// The newest work starts open. Searching or filtering opens every group, so nothing it found is hidden.
const toggled=ref({}),narrowed=computed(()=>!!props.searchQuery.trim()||!!filters.on)
const isOpen=name=>toggled.value[name]??(narrowed.value||!!sections.value.find(g=>g.name===name)?.open)
watch(narrowed,()=>{toggled.value={}})
const note=r=>versionNote(r,nodes.value)
const waiting=computed(()=>loading.value||!props.settled)
function showLinks(){const id=picked.value;picked.value='';emit('open-record','document:'+id)}
const dock=computed(()=>[
  {label:'Filters',icon:PhFunnelSimple,count:filters.on,run:()=>{filters.open=true}},
  {label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},
  {label:'Refresh',icon:PhArrowClockwise,disabled:loading.value||refreshing.value,run:()=>emit('refresh')},
  {label:syncBusy.value?'Syncing…':'Sync now',icon:PhArrowsClockwise,disabled:!canRun.value||task.busy.value||task.asking.value,run:()=>task.request('sync')}])
const numbers=computed(()=>{const c=counts.value;return [['Included',c.included,'of '+c.all+' documents'],['In the graph',c.synced,'Synced and searchable'],['Waiting',c.waiting,'Picked up on the next sync'],['Problems',c.problems,c.problems?'Need a fix before they sync':'Nothing to fix',c.problems?'negative':'']]})
</script>

<template>
  <div class="ks">
    <Teleport v-if="!isMobile" defer to="#kn-bar-slot">
      <BaseButton variant="primary" class="button--ink" :disabled="!canRun || task.busy.value || task.asking.value" :title="taskLine" @click="task.request('sync')">
        <PhCircleNotch v-if="syncBusy" class="ks-spin" :size="15" aria-hidden="true"/><PhArrowsClockwise v-else :size="15" aria-hidden="true"/> {{syncBusy ? 'Syncing…' : 'Sync now'}}</BaseButton>
      <PanelButton v-if="data" filters :count="filters.on" :open="filters.open" @click="filters.open=true"/>
    </Teleport>
    <p v-if="refreshing && !waiting" class="hint" role="status">Updating documents…</p>
    <LoadingState v-if="waiting" label="Loading documents…"/>
    <template v-else-if="data">
      <PagePanel v-model:open="filters.open" title="Documents" subtitle="Choose what the list shows, then press Show. You can pick more than one in each group." :filters="filters" :numbers="numbers" :show="'Show '+toShow+(toShow===1 ? ' document' : ' documents')">
        <FilterGroups :filters="filters" name="documents" :quick="FILTERS.map(([key,label])=>[key,label,counts[key]])" :groups="FIELDS.map(([label,field])=>[label,optionsOf(field).map(v=>[v]),field])"/>
        <template #about>
          <div class="pp-row"><p><b>Running the sync</b>{{taskLine}}</p><BaseButton v-if="!task.computer.value" @click="filters.open=false;emit('navigate','Computers')">Connect a computer</BaseButton><BaseButton @click="copyText(GRAPH_PROMPTS.sync,'Sync prompt')"><PhCopy :size="15" aria-hidden="true"/> Copy prompt</BaseButton></div>
          <div v-if="safeLink(data.sheetUrl)" class="pp-row"><p><b>Document Index</b>The Google Sheet this list comes from.</p><a class="button" :href="data.sheetUrl" target="_blank" rel="noopener">Open the Document Index <PhArrowUpRight :size="14" aria-hidden="true"/></a></div>
        </template>
      </PagePanel>

      <div v-if="isMobile" class="workspace-list-content">
        <EmptyState v-if="!rows.length" title="No documents yet" description="Documents agents save are listed in the Document Index, and show here."/>
        <template v-else>
          <PhoneGroup v-for="[name,list] in groups" :key="name" v-slot="{item:r}" :name="name" :items="list" :force="!!searchQuery.trim()"><PhoneRow :title="r.title" :detail="problem(r) ? statusOf(r)[0] : [r.id,r.type,note(r)].filter(Boolean).join(', ')" :badge="r.included ? 'Included' : 'Skipped'" :tone="r.included ? 'positive' : 'muted'" @click="picked=r.id"/></PhoneGroup>
          <EmptyState v-if="!shown.length" title="No matching documents" description="Try another search or filter."/>
        </template>
      </div>
      <div v-else class="workspace-list-content ks-main">
        <div v-if="chosen.size" class="ks-bar">
          <div class="ks-bulk" role="toolbar" aria-label="Selected documents">
            <span>{{chosen.size}} selected</span>
            <BaseButton :disabled="saving" @click="setIncluded([...chosen],true)"><PhCheck :size="15" aria-hidden="true"/> Include</BaseButton>
            <BaseButton :disabled="saving" @click="setIncluded([...chosen],false)"><PhMinus :size="15" aria-hidden="true"/> Skip</BaseButton>
            <button type="button" class="ks-link" @click="chosen=new Set()">Clear</button>
          </div>
        </div>

        <EmptyState v-if="!rows.length" title="No documents yet" description="Documents agents save are listed in the Document Index, and show here."/>
        <div v-else>
          <ListTable v-if="shown.length" :groups="groups" :columns="COLUMNS" :min="1040" :row-key="r=>r.id" :tone="name=>name===FIX ? 'negative' : ''" :open="isOpen" @toggle="name=>{toggled[name]=!isOpen(name)}" :selected="r=>chosen.has(r.id)" :step="rows.length" @pick="r=>emit('open-record','document:'+r.id)">
            <template #head="{label,rows:list}"><input v-if="label==='Select'" type="checkbox" :checked="allIn(list)" :indeterminate.prop="someIn(list) && !allIn(list)" aria-label="Select every document in this group" @change="toggleAll(list)"/><template v-else>{{label}}</template></template>
            <template #default="{row:r}">
              <td @click.stop><input type="checkbox" :checked="chosen.has(r.id)" :aria-label="'Select '+r.title" @change="toggle(r.id)"/></td>
              <td class="wt-id">{{r.id}}</td>
              <td class="wt-main"><span class="ks-title"><button type="button" class="wt-title" :title="'Open '+r.title+' with its links'" @click.stop="emit('open-record','document:'+r.id)">{{r.title}}</button><a v-if="safeLink(r.url)" class="ks-drive" :href="r.url" target="_blank" rel="noopener" :aria-label="'Open '+r.title+' in Drive'" title="Open in Drive" @click.stop><PhArrowUpRight :size="13" aria-hidden="true"/></a></span><span class="wt-sub">{{[r.domain,r.entity].filter(Boolean).join(' · ')}}</span><span v-if="note(r)" class="wt-sub ks-version">{{note(r)}}</span></td>
              <td>{{r.type || '—'}}</td>
              <td class="wt-pick"><button type="button" :aria-label="'Include '+r.title+' in the graph'" :aria-pressed="r.included" :disabled="saving" @click.stop="setIncluded([r.id],!r.included)"><b class="wt-chip" :class="r.included ? 'tone-active' : 'is-plain'">{{r.included ? 'Included' : 'Skipped'}}</b></button></td>
              <td><b class="wt-chip" :class="'tone-'+(SYNC_TONE[statusOf(r)[1]])">{{statusOf(r)[0]}}</b><span v-if="pending(r)" class="wt-sub">{{r.included ? 'Added' : 'Removed'}} on the next sync</span><span v-else-if="r.status==='synced' && r.revision" class="wt-sub">Revision {{r.revision}}</span></td>
            </template>
          </ListTable>
          <p v-if="!shown.length" class="ks-none">Nothing matches. <button type="button" class="ks-link" @click="filters.set()">Clear filters</button></p>
        </div>
      </div>
    </template>
    <SheetPanel v-if="isMobile && pickedRow" :label="pickedRow.title" open @close="picked=''">
      <dl class="panel-facts"><dt>Document</dt><dd>{{pickedRow.id}}</dd><template v-for="[label,field] in FIELDS" :key="field"><template v-if="pickedRow[field]"><dt>{{label}}</dt><dd>{{pickedRow[field]}}</dd></template></template><dt>Graph</dt><dd>{{statusOf(pickedRow)[0]}}<template v-if="pending(pickedRow)">, {{pickedRow.included ? 'added' : 'removed'}} on the next sync</template><template v-else-if="pickedRow.status==='synced' && pickedRow.revision">, revision {{pickedRow.revision}}</template></dd></dl>
      <div class="ph-acts"><BaseButton variant="primary" :disabled="saving" @click="setIncluded([pickedRow.id],!pickedRow.included)">{{pickedRow.included ? 'Skip this document' : 'Include this document'}}</BaseButton><a v-if="safeLink(pickedRow.url)" class="button" :href="pickedRow.url" target="_blank" rel="noopener">Open in Drive</a><BaseButton @click="showLinks">See its links</BaseButton></div>
    </SheetPanel>
    <MobileDock label="Documents options" :actions="dock"/>
  </div>
</template>

<style scoped>
.ks{display:block}
.ks-main{display:flex;flex-direction:column;gap:14px}
.ks-link{border:0;background:none;padding:0;color:#c9bfff;font-size:12px;font-weight:600;text-decoration:underline}
.ks-spin{animation:ks-spin 1s linear infinite}@keyframes ks-spin{to{transform:rotate(360deg)}}
.ks-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;min-height:36px}
.ks-bulk{display:flex;align-items:center;gap:8px;padding:4px 6px 4px 12px;border:1px solid #6d64a8;border-radius:10px;background:#26252e;font-size:12px;color:#e4e4e7}
.ks-title{display:flex;align-items:center;gap:6px;min-width:0}
.ks-drive{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:6px;color:#8e8e98}
.ks-drive:hover,.ks-drive:focus-visible{background:#2a2a30;color:#f0f0f3}
.wt .ks-version{color:#fbd56b}
.ks-none{margin:0;padding:16px;color:#8e8e98;font-size:13px}

@media(prefers-reduced-motion:reduce){.ks-spin{animation:none}}
.wt input[type=checkbox]{display:block;width:16px;height:16px;accent-color:#c0b8ff}
</style>
