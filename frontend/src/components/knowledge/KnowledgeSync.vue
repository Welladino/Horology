<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {call,safeLink} from '../../features/api'
import {errorText,toast} from '../../composables/useToasts'
import {GRAPH_PROMPTS,useGraphTask} from '../../composables/useGraphTask'
import {copyText} from '../../features/clipboard'
import {pending,problem,statusOf} from '../../features/graphSync'
import BaseButton from '../ui/BaseButton.vue'
import ListTable from '../ui/ListTable.vue'
import NumbersButton from '../ui/NumbersButton.vue'
import LoadingState from '../ui/LoadingState.vue'
import EmptyState from '../ui/EmptyState.vue'
import SheetPanel from '../layout/SheetPanel.vue'
import MobileDock from '../mobile/MobileDock.vue'
import {isMobile,searchOpen,toggleSearch} from '../../composables/useMobile'
import PhoneGroup from '../mobile/PhoneGroup.vue'
import PhoneRow from '../mobile/PhoneRow.vue'
import {PhArrowClockwise,PhArrowUpRight,PhArrowsClockwise,PhCaretLeft,PhCheck,PhCircleNotch,PhCopy,PhDesktop,PhFunnelSimple,PhMagnifyingGlass,PhMinus} from '@phosphor-icons/vue'

// Which Document Index rows go into the document graph (the Graph Inclusion column) and how each
// fared in the last sync. Including or skipping writes the sheet; a sync then imports what changed.
const props=defineProps({searchQuery:{type:String,default:''}})
const emit=defineEmits(['navigate','open-record'])
const data=ref(null),loading=ref(true),saving=ref(false),filter=ref('all'),chosen=ref(new Set())
const task=useGraphTask(()=>load())

const rows=computed(()=>data.value?.rows||[])
const counts=computed(()=>({all:rows.value.length,included:rows.value.filter(r=>r.included).length,
  skipped:rows.value.filter(r=>!r.included).length,problems:rows.value.filter(problem).length,
  synced:rows.value.filter(r=>r.included&&r.status==='synced').length,waiting:rows.value.filter(r=>r.included&&r.status!=='synced'&&!problem(r)).length}))
const FILTERS=[['all','All documents'],['included','Included'],['skipped','Skipped'],['problems','Problems']]
// The filter side panel, like the Pipeline's: a quick filter plus the Document Index's own columns.
const FIELDS=[['Type','type'],['Domain','domain'],['Entity','entity']]
const filterOpen=ref(false),picks=ref({type:'',domain:'',entity:''})
const optionsOf=field=>[...new Set(rows.value.map(r=>String(r[field]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b))
const togglePick=(field,value)=>{picks.value={...picks.value,[field]:picks.value[field]===value?'':value}}
function clearFilters(){filter.value='all';picks.value={type:'',domain:'',entity:''}}
const shown=computed(()=>{
  const q=props.searchQuery.trim().toLowerCase()
  return rows.value.filter(r=>filter.value==='all'||filter.value==='included'&&r.included||filter.value==='skipped'&&!r.included||filter.value==='problems'&&problem(r))
    .filter(r=>FIELDS.every(([,f])=>!picks.value[f]||String(r[f]||'').trim()===picks.value[f]))
    .filter(r=>!q||[r.id,r.title,r.type,r.domain,r.entity,r.status].join(' ').toLowerCase().includes(q))
})
// The checkbox in a group's headings selects that whole group.
const allIn=list=>list.every(r=>chosen.value.has(r.id)),someIn=list=>list.some(r=>chosen.value.has(r.id))
function toggleAll(list){const next=new Set(chosen.value),all=allIn(list);list.forEach(r=>all?next.delete(r.id):next.add(r.id));chosen.value=next}
function toggle(id){const next=new Set(chosen.value);next.has(id)?next.delete(id):next.add(id);chosen.value=next}
watch([filter,picks],()=>{chosen.value=new Set()})

async function load(){
  try{const result=await call('getGraphSync');data.value=result;task.settle(result.task)}
  catch(e){toast.error(errorText(e))}
  finally{loading.value=false}
}
async function setIncluded(ids,include){
  if(!ids.length)return
  saving.value=true
  try{
    const result=await call('setGraphInclusion',{ids,include})
    data.value=result;chosen.value=new Set()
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

onMounted(load)
defineExpose({load})
// Documents are grouped by how they stand with the graph. On phones, tapping one opens its details.
const COLUMNS=[['Select',72],['ID',90],['Document'],['Type',165],['In the graph',130],['Last sync',250]]
const GROUP_TONE={'Needs a fix':'negative','Waiting for the next sync':'attention','In the graph':'positive',Skipped:'muted'}
const SYNC_TONE={ok:'positive',warn:'attention',bad:'negative',wait:'attention',mute:'muted'}
const picked=ref('')
const pickedRow=computed(()=>rows.value.find(r=>r.id===picked.value)||null)
const syncGroups=computed(()=>[['Needs a fix',problem],['Waiting for the next sync',r=>r.included&&r.status!=='synced'&&!problem(r)],['In the graph',r=>r.included&&r.status==='synced'],['Skipped',r=>!r.included]].map(([name,test])=>[name,shown.value.filter(test)]).filter(g=>g[1].length))
function showLinks(){const id=picked.value;picked.value='';emit('open-record','document:'+id)}
const dock=computed(()=>[
  {label:'Filters',icon:PhFunnelSimple,count:filtersOn.value,run:()=>{filterOpen.value=true}},
  {label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},
  {label:'Refresh',icon:PhArrowClockwise,disabled:loading.value,run:()=>load()},
  {label:syncBusy.value?'Syncing…':'Sync now',icon:PhArrowsClockwise,disabled:!canRun.value||task.busy.value||task.asking.value,run:()=>task.request('sync')}])
const filtersOn=computed(()=>Object.values(picks.value).filter(Boolean).length+(filter.value==='all'?0:1))
const numbers=computed(()=>{const c=counts.value;return [['Included',c.included,'of '+c.all+' documents'],['In the graph',c.synced,'Synced and searchable'],['Waiting',c.waiting,'Picked up on the next sync'],['Problems',c.problems,c.problems?'Need a fix before they sync':'Nothing to fix',c.problems?'negative':'']]})
</script>

<template>
  <div class="ks">
    <Teleport v-if="!isMobile" defer to="#kn-bar-slot">
      <BaseButton variant="primary" class="button--ink" :disabled="!canRun || task.busy.value || task.asking.value" :title="taskLine" @click="task.request('sync')">
        <PhCircleNotch v-if="syncBusy" class="ks-spin" :size="15" aria-hidden="true"/><PhArrowsClockwise v-else :size="15" aria-hidden="true"/> {{syncBusy ? 'Syncing…' : 'Sync now'}}</BaseButton>
      <NumbersButton v-if="data" :numbers="numbers"/>
    </Teleport>
    <LoadingState v-if="loading" label="Loading the Document Index…"/>
    <div v-else-if="data" class="workspace-list-layout" :class="{'filters-collapsed':!filterOpen}">
      <button v-if="!filterOpen" class="filter-reopen" type="button" aria-label="Show filters" @click="filterOpen=true"><PhFunnelSimple :size="16" aria-hidden="true"/><span>Filters{{filtersOn ? ' ('+filtersOn+')' : ''}}</span></button>
      <SheetPanel class="filter-panel" :class="{'is-closed':!filterOpen}" :inert="!filterOpen" :aria-hidden="!filterOpen" :open="filterOpen" label="filters" title="Filters" clear @clear="clearFilters" @close="filterOpen=false">
        <div class="filter-panel-head"><h3>Filters</h3><div class="filter-panel-actions"><button type="button" @click="clearFilters">Clear</button><button type="button" aria-label="Collapse filters" title="Collapse filters" @click="filterOpen=false"><PhCaretLeft :size="16" aria-hidden="true"/></button></div></div>
        <fieldset class="filter-set"><legend>Quick filters</legend><label v-for="[key,label] in FILTERS" :key="key"><input type="radio" name="ks-quick-filter" :checked="filter===key" @change="filter=key"/><span class="ks-f-name">{{label}}</span><span class="ks-f-count">{{counts[key]}}</span></label></fieldset>
        <template v-for="[label,field] in FIELDS" :key="field"><fieldset v-if="optionsOf(field).length" class="filter-set"><legend>{{label}}</legend><label v-for="value in optionsOf(field)" :key="value"><input type="checkbox" :checked="picks[field]===value" @change="togglePick(field,value)"/><span class="ks-f-name">{{value}}</span></label></fieldset></template>
      </SheetPanel>

      <div v-if="isMobile" class="workspace-list-content">
        <EmptyState v-if="!rows.length" title="No documents yet" description="Documents agents save are listed in the Document Index, and show here."/>
        <template v-else>
          <p class="ph-text">{{counts.synced}} of {{counts.all}} are in the graph.{{counts.problems ? ` ${counts.problems} ${counts.problems===1 ? 'needs' : 'need'} a fix.` : ''}}</p>
          <div v-if="!canRun || task.current.value?.kind==='sync'" class="ph-note" role="status"><span>{{taskLine}}</span><BaseButton v-if="!canRun" @click="copyText(GRAPH_PROMPTS.sync,'Sync prompt')">Copy prompt</BaseButton></div>
          <PhoneGroup v-for="[name,list] in syncGroups" :key="name" v-slot="{item:r}" :name="name" :items="list" :force="!!searchQuery.trim()"><PhoneRow :title="r.title" :detail="problem(r) ? statusOf(r)[0] : [r.id,r.type].filter(Boolean).join(', ')" :badge="r.included ? 'Included' : 'Skipped'" :tone="r.included ? 'positive' : 'muted'" @click="picked=r.id"/></PhoneGroup>
          <EmptyState v-if="!shown.length" title="No matching documents" description="Try another search or filter."/>
          <a v-if="safeLink(data.sheetUrl)" class="ph-link" :href="data.sheetUrl" target="_blank" rel="noopener">Open the Document Index</a>
        </template>
      </div>
      <div v-else class="workspace-list-content ks-main">
        <div class="ks-bar">
          <div v-if="chosen.size" class="ks-bulk" role="toolbar" aria-label="Selected documents">
            <span>{{chosen.size}} selected</span>
            <BaseButton :disabled="saving" @click="setIncluded([...chosen],true)"><PhCheck :size="15" aria-hidden="true"/> Include</BaseButton>
            <BaseButton :disabled="saving" @click="setIncluded([...chosen],false)"><PhMinus :size="15" aria-hidden="true"/> Skip</BaseButton>
            <button type="button" class="ks-link" @click="chosen=new Set()">Clear</button>
          </div>
          <span v-else class="ks-shown">{{shown.length}} {{shown.length===1?'document':'documents'}}</span>
          <a v-if="safeLink(data.sheetUrl)" class="ks-sheet" :href="data.sheetUrl" target="_blank" rel="noopener">Open the Document Index <PhArrowUpRight :size="14" aria-hidden="true"/></a>
        </div>

        <EmptyState v-if="!rows.length" title="No documents yet" description="Documents agents save are listed in the Document Index, and show here."/>
        <div v-else>
          <div class="ks-run" role="status">
            <PhCircleNotch v-if="syncBusy" class="ks-spin" :size="15" aria-hidden="true"/><PhDesktop v-else :size="15" aria-hidden="true"/>
            <span class="ks-run-line">{{taskLine}}</span>
            <button v-if="!task.computer.value" type="button" class="ks-link" @click="emit('navigate','Computers')">Connect a computer</button>
            <BaseButton class="ks-prompt" @click="copyText(GRAPH_PROMPTS.sync,'Sync prompt')"><PhCopy :size="15" aria-hidden="true"/> Copy prompt</BaseButton>
          </div>
          <ListTable v-if="shown.length" :groups="syncGroups" :columns="COLUMNS" :min="1040" :row-key="r=>r.id" :tone="name=>GROUP_TONE[name]" :selected="r=>chosen.has(r.id)" :step="rows.length" @pick="r=>emit('open-record','document:'+r.id)">
            <template #head="{label,rows:list}"><input v-if="label==='Select'" type="checkbox" :checked="allIn(list)" :indeterminate.prop="someIn(list) && !allIn(list)" aria-label="Select every document in this group" @change="toggleAll(list)"/><template v-else>{{label}}</template></template>
            <template #default="{row:r}">
              <td @click.stop><input type="checkbox" :checked="chosen.has(r.id)" :aria-label="'Select '+r.title" @change="toggle(r.id)"/></td>
              <td class="wt-id">{{r.id}}</td>
              <td class="wt-main"><span class="ks-title"><button type="button" class="wt-title" :title="'Open '+r.title+' with its links'" @click.stop="emit('open-record','document:'+r.id)">{{r.title}}</button><a v-if="safeLink(r.url)" class="ks-drive" :href="r.url" target="_blank" rel="noopener" :aria-label="'Open '+r.title+' in Drive'" title="Open in Drive" @click.stop><PhArrowUpRight :size="13" aria-hidden="true"/></a></span><span class="wt-sub">{{[r.domain,r.entity].filter(Boolean).join(' · ')}}</span></td>
              <td>{{r.type || '—'}}</td>
              <td class="wt-pick"><button type="button" :aria-label="'Include '+r.title+' in the graph'" :aria-pressed="r.included" :disabled="saving" @click.stop="setIncluded([r.id],!r.included)"><b class="wt-chip" :class="r.included ? 'tone-active' : 'is-plain'">{{r.included ? 'Included' : 'Skipped'}}</b></button></td>
              <td><b class="wt-chip" :class="'tone-'+(SYNC_TONE[statusOf(r)[1]])">{{statusOf(r)[0]}}</b><span v-if="pending(r)" class="wt-sub">{{r.included ? 'Added' : 'Removed'}} on the next sync</span><span v-else-if="r.status==='synced' && r.revision" class="wt-sub">Revision {{r.revision}}</span></td>
            </template>
          </ListTable>
          <p v-if="!shown.length" class="ks-none">Nothing matches. <button type="button" class="ks-link" @click="clearFilters">Clear filters</button></p>
        </div>
      </div>
    </div>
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
.ks-f-name{flex:1;min-width:0}.ks-f-count{color:#7d7d86;font-size:11px}
.ks-shown{color:#8e8e98;font-size:12px}
/* the run line sits in the table, above the headers, with Copy prompt */
.ks-run{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 14px;background:#17171b;border-bottom:1px solid #2a2a30;color:#a4a4af;font-size:12px}
.ks-run-line{flex:1;min-width:200px}
.ks-prompt{margin-left:auto}
.ks-link{border:0;background:none;padding:0;color:#c9bfff;font-size:12px;font-weight:600;text-decoration:underline}
.ks-spin{animation:ks-spin 1s linear infinite}@keyframes ks-spin{to{transform:rotate(360deg)}}
.ks-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;min-height:36px}
.ks-bulk{display:flex;align-items:center;gap:8px;padding:4px 6px 4px 12px;border:1px solid #6d64a8;border-radius:10px;background:#26252e;font-size:12px;color:#e4e4e7}
.ks-sheet{display:inline-flex;align-items:center;gap:4px;color:#c9bfff;font-size:12px}
.ks-title{display:flex;align-items:center;gap:6px;min-width:0}
.ks-drive{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:6px;color:#8e8e98}
.ks-drive:hover,.ks-drive:focus-visible{background:#2a2a30;color:#f0f0f3}
.ks-none{margin:0;padding:16px;color:#8e8e98;font-size:13px}

@media(prefers-reduced-motion:reduce){.ks-spin{animation:none}}
.wt input[type=checkbox]{display:block;width:16px;height:16px;accent-color:#c0b8ff}
</style>
