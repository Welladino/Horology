<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {preview} from '../features/api'
import {call} from '../features/api'
import {useWorkspace} from '../composables/useWorkspace'
import ItemDetail from '../components/ItemDetail.vue'
import DecisionReview from '../components/DecisionReview.vue'
import KnowledgeGraph from './KnowledgeGraph.vue'
import BaseButton from '../components/BaseButton.vue'
import TextInput from '../components/TextInput.vue'
import NativeSelect from '../components/NativeSelect.vue'
import NewPipelineItem from '../components/NewPipelineItem.vue'
import ItemEditor from '../components/ItemEditor.vue'
import Folders from './Folders.vue'
import StatusBadge from '../components/StatusBadge.vue'
import MetaChip from '../components/MetaChip.vue'
import EmptyState from '../components/EmptyState.vue'
import LoadingState from '../components/LoadingState.vue'
import WorkspaceMenu from '../components/WorkspaceMenu.vue'
import SecondaryBar from '../components/SecondaryBar.vue'
import {PhArrowClockwise,PhArrowLeft,PhArrowUpRight,PhCaretDown,PhCaretLeft,PhCaretRight,PhFileText,PhFunnelSimple,PhPencilSimple,PhPlus} from '@phosphor-icons/vue'
const {area,rows,detail,requestedId,worker,busy,refreshing,mutating,error,notice,statusError,load,mutate,refreshStatus,invalidateLists} = useWorkspace()
const search = ref(''), auxiliarySearch=ref(''), filter = ref('All items'), activeSection = ref('Pipeline'), creating = ref(false), editing = ref(false)
const filters=ref({Domain:'',Type:'',Status:'',Entity:'','Agent status':'','Agent type':'','Run location':'',Stage:''}),sort=ref('sheet'),display=ref('list'),fullTextIds=ref([])
const filterOpen=ref(true),groupLimits=ref({}),collapsed=ref({})
const isCollapsed=name=>collapsed.value[name]!==false
const toggleGroup=name=>{collapsed.value[name]=!isCollapsed(name)}
watch(area,()=>{collapsed.value={}})
watch([search,filter,activeSection,display,sort,()=>JSON.stringify(filters.value)],()=>{groupLimits.value={}})
let searchTimer=0,searchVersion=0
watch([search,activeSection],()=>{clearTimeout(searchTimer);const version=++searchVersion;fullTextIds.value=[];if(activeSection.value!=='Pipeline'||!search.value.trim())return;searchTimer=setTimeout(async()=>{try{const ids=await call('searchPipelineItems',search.value);if(version===searchVersion)fullTextIds.value=ids}catch(_){}},250)})
const filterKeys=['Domain','Type','Status','Entity','Agent status','Agent type','Run location','Stage']
const filterOptions=key=>[...new Set(rows.value.map(row=>row[key]).filter(Boolean))].sort()
const dayNumber=value=>{const hit=String(value||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);return hit?Number(hit[3])*10000+Number(hit[2])*100+Number(hit[1]):0}
const ready = computed(()=>rows.value.filter(r=>r['Agent status']==='Ready').length)
const waiting = computed(()=>rows.value.filter(r=>r.Status==='Awaiting decision').length)
const proposedDecisions = computed(()=>rows.value.filter(r=>String(r.status||'').toLowerCase()==='proposed').length)
const visible = computed(()=>rows.value.filter(row=> {
  const matches = [row.ID || row.id,row.Title || row.title,row.Status || row.status,row.Domain || row.domain,row['Agent type'],row.summary]
    .join(' ').toLowerCase().includes(search.value.toLowerCase())
  const fullText=area.value==='Pipeline'&&fullTextIds.value.includes(row.ID)
  return (matches||fullText) && (area.value!=='Pipeline' || (filter.value==='All items' || (filter.value==='Ready to run' ? row['Agent status']==='Ready' : row.Status==='Awaiting decision')) && filterKeys.every(key=>!filters.value[key]||row[key]===filters.value[key]))
}).sort((a,b)=>sort.value==='newest'?Number(b.ID)-Number(a.ID):sort.value==='updated'?dayNumber(b.Updated)-dayNumber(a.Updated):sort.value==='status'?Number(b.Status==='Awaiting decision')-Number(a.Status==='Awaiting decision'):0))
const decisionStatuses=computed(()=>[...new Set(rows.value.map(row=>String(row.status||'').trim()).filter(Boolean))].sort((a,b)=>a.toLowerCase()==='proposed'?-1:b.toLowerCase()==='proposed'?1:a.localeCompare(b)))
const statusGroups=computed(()=>{const grouped={};visible.value.forEach(row=>{const key=area.value==='Decisions'?(row.status||'Unspecified'):(row.Status||'Unspecified');(grouped[key]||=[]).push(row)});const order=area.value==='Decisions'?decisionStatuses.value:['Inbox','In progress','Awaiting decision','Completed','Parked','Rejected'];return Object.entries(grouped).sort(([a],[b])=>(order.indexOf(a)<0?99:order.indexOf(a))-(order.indexOf(b)<0?99:order.indexOf(b))||a.localeCompare(b))})
function routeHash(section,id){return section==='Pipeline'?(id?'item/'+id:'pipeline'):section==='Decisions'?(id?'decision/'+id:'decisions'):section.toLowerCase()}
function navigate(section,id,push=true) {creating.value=false;editing.value=false;search.value='';filter.value='All items';activeSection.value=section;auxiliarySearch.value='';if(push&&globalThis.google?.script?.history)google.script.history.push({section,id:id||''},{},routeHash(section,id));if(!['Knowledge','Folders'].includes(section)) load(section,id)}
function fromHash(hash){const match=String(hash||'').replace(/^#/,'').match(/^(item|decision|pipeline|decisions|folders|knowledge|add)(?:\/([\w-]{1,40}))?$/);if(!match){navigate('Pipeline',undefined,false);return}const [_,view,id]=match;if(view==='add'){navigate('Pipeline',undefined,false);creating.value=true}else navigate(view==='item'||view==='pipeline'?'Pipeline':view==='decision'||view==='decisions'?'Decisions':view==='folders'?'Folders':'Knowledge',id,false)}
function itemSaved(id){editing.value=false;invalidateLists();load('Pipeline',id)}
function created(result){creating.value=false;invalidateLists();navigate('Pipeline',result.id)}
function toggleFilter(key,value){filters.value[key]=filters.value[key]===value?'':value}
function clearFilters(){filters.value={Domain:'',Type:'',Status:'',Entity:'','Agent status':'','Agent type':'','Run location':'',Stage:''};filter.value='All items'}
onMounted(()=>{if(globalThis.google?.script?.url){google.script.url.getLocation(location=>fromHash(location.hash));google.script.history?.setChangeHandler(event=>fromHash(event.location.hash))}else fromHash(globalThis.location?.hash)})
</script>
<template>
<div class="app-shell">
  <main class="main-area">
    <header class="topbar"><WorkspaceMenu :active-section="activeSection" :disabled="mutating" @navigate="navigate($event)"/><span class="topbar-brand">HOROLOGY</span><label v-if="['Pipeline','Decisions'].includes(activeSection) && !detail && !creating && !editing" class="top-search"><span class="sr-only">Search {{area}}</span><TextInput v-model="search" type="search" :placeholder="'Search '+area.toLowerCase()" /></label><div v-if="['Pipeline','Decisions'].includes(activeSection) && !detail && !creating && !editing" class="top-actions"><button class="icon-action" type="button" data-tooltip="Refresh" aria-label="Refresh" :disabled="busy || refreshing || mutating" @click="load(area,undefined,{fresh:true})"><PhArrowClockwise :size="18" aria-hidden="true"/></button><button v-if="area==='Pipeline'" class="icon-action primary" type="button" data-tooltip="New item" aria-label="New item" @click="creating=true"><PhPlus :size="18" aria-hidden="true"/></button></div><button v-else-if="detail && area==='Pipeline'" class="icon-action" type="button" data-tooltip="Edit item" aria-label="Edit item" :disabled="mutating" @click="editing=true"><PhPencilSimple :size="18" aria-hidden="true"/></button><label v-if="['Knowledge','Folders'].includes(activeSection)" class="top-search"><span class="sr-only">Search {{activeSection}}</span><TextInput v-model="auxiliarySearch" type="search" :placeholder="'Search '+activeSection.toLowerCase()" /></label><div class="breadcrumbs"><span>Workspace</span><span class="crumb-separator">/</span><span class="crumb-current">{{activeSection}}</span><template v-if="activeSection!=='Knowledge' && detail"><span class="crumb-separator">/</span><span>{{detail.ID || detail.id}}</span></template></div><span v-if="preview" class="preview-badge"><span></span> Preview mode</span></header>
    <KnowledgeGraph v-if="activeSection==='Knowledge'" :search-query="auxiliarySearch" @open-item="navigate('Pipeline',$event)" @open-decision="navigate('Decisions',$event)" />
    <Folders v-else-if="activeSection==='Folders'" :search-query="auxiliarySearch" />
    <SecondaryBar v-else-if="!detail && !creating && !editing" :title="area" :subtitle="area==='Pipeline' ? 'A clear view of the work moving forward.' : 'Review proposals and decide what happens next.'"><span class="secondary-section-label">{{area==='Pipeline' ? 'All work' : 'Decision queue'}}</span><NativeSelect v-model="sort" label="Sort"><option value="sheet">Sheet order</option><option value="status">Needs attention first</option><option value="newest">Newest first</option><option value="updated">Recently updated</option></NativeSelect></SecondaryBar>
    <SecondaryBar v-else-if="!['Knowledge','Folders'].includes(activeSection)" :title="creating ? 'New Pipeline item' : editing ? 'Edit Pipeline item' : (detail?.Title || detail?.title || area)" :subtitle="creating ? 'Capture work for the Pipeline.' : editing ? 'Update this Pipeline item.' : area+' details'"/>
    <div v-if="!['Knowledge','Folders'].includes(activeSection)" class="page-content" :class="{'workspace-list-page':!detail && !creating && !editing,'with-filters':filterOpen}">
      <NewPipelineItem v-if="creating" @cancel="creating=false" @created="created" />
      <ItemEditor v-else-if="editing && area==='Pipeline' && detail" :item="detail" @cancel="editing=false" @saved="itemSaved" />
      <template v-else>
      <button v-if="detail" class="back-link" :disabled="mutating" @click="navigate(area)"><PhArrowLeft :size="16" aria-hidden="true"/> <span>Back to {{area}}</span></button>
      <div v-if="error" class="alert" role="alert">{{error}} <BaseButton @click="load(area,requestedId,{fresh:true})">Try again</BaseButton></div><p v-if="notice" class="notice" role="status">{{notice}}</p><p v-if="refreshing" class="hint" role="status">Updating {{area.toLowerCase()}}…</p>
      <LoadingState v-if="busy" :label="area==='Decisions' ? 'Loading decisions…' : 'Loading Pipeline…'" />
      <template v-else-if="detail"><ItemDetail v-if="area==='Pipeline'" :item="detail" :worker="worker" :busy="mutating" :status-error="statusError" @run="mutate('requestLocalRun',$event)" @decision="navigate('Decisions',$event)" @refresh="refreshStatus"/><DecisionReview v-else :key="detail.id" :record="detail" :busy="mutating" @save="mutate('submitDecisionReview',$event)" @revise="mutate('reviseDecisionReview',$event)"/></template>
      <template v-else>
        <div class="workspace-list-layout" :class="{'filters-collapsed':!filterOpen}"><button v-if="!filterOpen" class="filter-reopen" type="button" aria-label="Show filters" @click="filterOpen=true"><PhFunnelSimple :size="16" aria-hidden="true"/><span>Filters</span></button>
        <aside class="filter-panel" :class="{'is-closed':!filterOpen}" :inert="!filterOpen" :aria-hidden="!filterOpen"><div class="filter-panel-head"><h3>Filters</h3><div class="filter-panel-actions"><button type="button" @click="clearFilters">Clear</button><button type="button" aria-label="Collapse filters" title="Collapse filters" @click="filterOpen=false"><PhCaretLeft :size="16" aria-hidden="true"/></button></div></div><template v-if="area==='Pipeline'"><fieldset class="filter-set"><legend>Quick filters</legend><label v-for="choice in ['All items','Ready to run','Awaiting decision']" :key="choice"><input type="radio" name="quick-filter" :checked="filter===choice" @change="filter=choice"/>{{choice}}</label></fieldset><fieldset v-for="key in filterKeys" :key="key" class="filter-set"><legend>{{key}}</legend><label v-for="value in filterOptions(key)" :key="value"><input type="checkbox" :checked="filters[key]===value" @change="toggleFilter(key,value)"/>{{value}}</label></fieldset></template><fieldset v-else class="filter-set"><legend>Decision status</legend><label v-for="choice in ['All items',...decisionStatuses]" :key="choice"><input type="radio" name="decision-filter" :checked="filter===choice" @change="filter=choice"/>{{choice}}</label></fieldset></aside>
        <div class="workspace-list-content">
        <div v-if="area==='Pipeline'" class="metrics"><div><span class="metric-label">Total items</span><strong>{{rows.length}}</strong><small>In your pipeline</small></div><div><span class="metric-label">Ready to run</span><strong>{{ready}}</strong><small>Waiting for an agent</small></div><div><span class="metric-label">Awaiting decision</span><strong>{{waiting}}</strong><small>Need your review</small></div></div>
        <div v-else class="metrics"><div><span class="metric-label">Total decisions</span><strong>{{rows.length}}</strong><small>In your register</small></div><div><span class="metric-label">Proposed</span><strong>{{proposedDecisions}}</strong><small>Awaiting review</small></div><div><span class="metric-label">Reviewed</span><strong>{{rows.length-proposedDecisions}}</strong><small>Recent decisions</small></div></div>
        <section class="list-section">
          <div class="grouped-layout" :class="{'filters-hidden':!filterOpen}"><div class="grouped-main">
          <section v-for="[name,items] in statusGroups.filter(([name])=>area!=='Decisions'||filter==='All items'||filter===name)" :key="name" class="status-group"><button class="status-group-heading" type="button" :aria-expanded="!isCollapsed(name)" @click="toggleGroup(name)"><span class="group-title"><PhCaretRight v-if="isCollapsed(name)" :size="17" aria-hidden="true"/><PhCaretDown v-else :size="17" aria-hidden="true"/>{{name}}</span><span class="count-badge">{{items.length}}</span></button><template v-if="!isCollapsed(name)"><ul class="rows"><li v-for="r in items.slice(0,groupLimits[name]||5)" :key="r.ID || r.id"><button @click="navigate(area,r.ID || r.id)"><span class="row-icon" aria-hidden="true"><PhFileText :size="18"/></span><span class="row-main"><b>{{r.Title || r.title}}</b><span class="row-chips"><MetaChip :value="r.Domain || r.domain || area" tone="domain"/><MetaChip :value="'#'+(r.ID || r.id)" tone="id"/><template v-if="r['Agent type']"><MetaChip :value="r['Agent type']" tone="agent"/><MetaChip :value="r['Agent status'] || 'No action'" tone="run"/></template></span><span v-if="r.summary" class="row-summary">{{r.summary}}</span></span><StatusBadge :value="r.Status || r.status || 'Proposed'"/><PhArrowUpRight :size="18" aria-hidden="true" class="row-arrow"/></button></li></ul><div v-if="items.length>(groupLimits[name]||5)" class="show-more"><BaseButton @click="groupLimits[name]=(groupLimits[name]||5)+10">Show more · {{items.length-(groupLimits[name]||5)}} remaining</BaseButton></div></template></section>
          <EmptyState v-if="!visible.length && !error" :title="rows.length ? 'No matching records' : 'Nothing here yet'" :description="rows.length ? 'Try another search or filter.' : 'Records from your workspace will appear here.'"><BaseButton v-if="rows.length" @click="search='';filter='All items'">Clear filters</BaseButton></EmptyState>
          </div></div>
        </section>
        </div></div>
      </template>
      </template>
    </div>
  </main>
</div>
</template>
