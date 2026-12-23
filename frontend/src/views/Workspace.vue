<script setup>
import {computed,defineAsyncComponent,onMounted,ref,watch} from 'vue'
import {preview} from '../features/api'
import {call} from '../features/api'
import {useWorkspace} from '../composables/useWorkspace'
// Pages other than Pipeline and Decisions load when first opened, which keeps the first download small.
const lazy = loader => defineAsyncComponent({loader, loadingComponent: LoadingState, delay: 150})
import ItemDetail from '../components/ItemDetail.vue'
import DecisionReview from '../components/DecisionReview.vue'
const KnowledgeGraph = lazy(() => import('./KnowledgeGraph.vue'))
import BaseButton from '../components/BaseButton.vue'
import TextInput from '../components/TextInput.vue'
const NewPipelineItem = lazy(() => import('../components/NewPipelineItem.vue'))
const ItemEditor = lazy(() => import('../components/ItemEditor.vue'))
const Folders = lazy(() => import('./Folders.vue'))
const Computers = lazy(() => import('./Computers.vue'))
const Mcp = lazy(() => import('./Mcp.vue'))
const Setup = lazy(() => import('./Setup.vue'))
const Guide = lazy(() => import('./Guide.vue'))
const Pages = lazy(() => import('./Pages.vue'))
const Goals = lazy(() => import('./Goals.vue'))
import IconAction from '../components/IconAction.vue'
import StatusBadge from '../components/StatusBadge.vue'
import MetaChip from '../components/MetaChip.vue'
import EmptyState from '../components/EmptyState.vue'
import LoadingState from '../components/LoadingState.vue'
import WorkspaceMenu from '../components/WorkspaceMenu.vue'
import SecondaryBar from '../components/SecondaryBar.vue'
import ToastHost from '../components/ToastHost.vue'
import UpdateNotice from '../components/UpdateNotice.vue'
import {releaseState,scriptRelease} from '../features/release'
import {toast} from '../composables/useToasts'
import {PhArrowClockwise,PhArrowUpRight,PhCaretDown,PhCaretLeft,PhCaretRight,PhFileText,PhFunnelSimple,PhPencilSimple,PhCheck,PhPlus,PhBookOpen,PhGraph,PhKanban} from '@phosphor-icons/vue'
import {withBefore} from '../features/setupBefore.js'
const {area,rows,detail,requestedId,worker,busy,refreshing,mutating,error,statusError,load,mutate,refreshStatus,invalidateLists} = useWorkspace()
const search = ref(''), auxiliarySearch=ref(''), filter = ref('All items'), activeSection = ref('Pipeline'), creating = ref(false), editing = ref(false)
const emptyFilters=()=>({Domain:'',Type:'',Status:'',Entity:'','Agent status':'','Agent type':'','Run location':'',Stage:'','Review stage':''})
const filters=ref(emptyFilters()),fullTextIds=ref([])
// List or Board, remembered for each page.
// Item and decision pages fill the window: content scrolls beside a full-height panel.
// Pages that load their own data, outside the Pipeline and Decisions lists.
const OTHER_PAGES=['Knowledge','Goals','Folders','Computers','MCP','Pages','Setup','Guide']
// Setup progress for the top-bar button: steps done out of the total.
const setupProgress=ref(null)
const setupDone=computed(()=>!!setupProgress.value&&setupProgress.value.done>=setupProgress.value.total)
async function loadSetupProgress(){try{const p=await call('getSetupProgress');setupProgress.value=withBefore(p)}catch(_){}}
const splitView=computed(()=>['Computers','MCP'].includes(activeSection.value) || activeSection.value==='Goals' && !!goalsPage.value || !OTHER_PAGES.includes(activeSection.value) && (creating.value || (!!detail.value && !busy.value)))
const filterOpen=ref(true),groupLimits=ref({}),collapsed=ref({})
const isCollapsed=name=>collapsed.value[name]!==false
const toggleGroup=name=>{collapsed.value[name]=!isCollapsed(name)}
watch(area,()=>{collapsed.value={};filters.value=emptyFilters();filter.value='All items'})
watch([search,filter,activeSection,()=>JSON.stringify(filters.value)],()=>{groupLimits.value={}})
let searchTimer=0,searchVersion=0
watch([search,activeSection],()=>{clearTimeout(searchTimer);const version=++searchVersion;fullTextIds.value=[];if(activeSection.value!=='Pipeline'||!search.value.trim())return;searchTimer=setTimeout(async()=>{try{const ids=await call('searchPipelineItems',search.value);if(version===searchVersion)fullTextIds.value=ids}catch(_){}},250)})
// The filters follow each register's own columns: the Pipeline's Master, and the Decision Register's.
const pipelineFilters=[['Domain','Domain'],['Type','Type'],['Status','Status'],['Entity','Entity'],['Agent status','Agent status'],['Agent type','Agent type'],['Run location','Run location'],['Stage','Stage']]
const decisionFilters=[['Domain','domain'],['Entity','entity'],['Review stage','stage'],['Status','status']]
const filterDefs=computed(()=>area.value==='Decisions'?decisionFilters:pipelineFilters)
const quickFilters=computed(()=>area.value==='Decisions'?['All items','Needs your review','Decided']:['All items','Ready to run','Awaiting decision'])
const filterOptions=field=>[...new Set(rows.value.map(row=>String(row[field]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b))
function quickMatch(row){
  if(filter.value==='All items')return true
  if(area.value==='Decisions')return filter.value==='Needs your review'?!!row.editable:String(row.status||'').toLowerCase()!=='proposed'
  return filter.value==='Ready to run'?row['Agent status']==='Ready':row.Status==='Awaiting decision'
}
const ready = computed(()=>rows.value.filter(r=>r['Agent status']==='Ready').length)
const waiting = computed(()=>rows.value.filter(r=>r.Status==='Awaiting decision').length)
const proposedDecisions = computed(()=>rows.value.filter(r=>String(r.status||'').toLowerCase()==='proposed').length)
const visible = computed(()=>rows.value.filter(row=> {
  const matches = [row.ID || row.id,row.Title || row.title,row.Status || row.status,row.Domain || row.domain,row['Agent type'],row.summary]
    .join(' ').toLowerCase().includes(search.value.toLowerCase())
  const fullText=area.value==='Pipeline'&&fullTextIds.value.includes(row.ID)
  return (matches||fullText) && quickMatch(row) && filterDefs.value.every(([label,field])=>!filters.value[label]||String(row[field]||'').trim()===filters.value[label])
}))
const decisionStatuses=computed(()=>[...new Set(rows.value.map(row=>String(row.status||'').trim()).filter(Boolean))].sort((a,b)=>a.toLowerCase()==='proposed'?-1:b.toLowerCase()==='proposed'?1:a.localeCompare(b)))
const statusGroups=computed(()=>{const grouped={};visible.value.forEach(row=>{const key=area.value==='Decisions'?(row.status||'Unspecified'):(row.Status||'Unspecified');(grouped[key]||=[]).push(row)});const order=area.value==='Decisions'?decisionStatuses.value:['Inbox','In progress','Awaiting decision','Completed','Parked','Rejected'];return Object.entries(grouped).sort(([a],[b])=>(order.indexOf(a)<0?99:order.indexOf(a))-(order.indexOf(b)<0?99:order.indexOf(b))||a.localeCompare(b))})
function routeHash(section,id){return section==='Pipeline'?(id?'item/'+id:'pipeline'):section==='Decisions'?(id?'decision/'+id:'decisions'):(section==='Knowledge'||section==='Goals')&&id?section.toLowerCase()+'/'+id:section.toLowerCase()}
// "Trace in Knowledge" on a Pipeline item or decision opens Knowledge with that record's drawer open.
const knowledgeFocus=ref('')
// Knowledge opens on Records; Entities and Documents are pages under it (#knowledge/entities, #knowledge/documents).
const KNOWLEDGE_PAGES=['entities','documents'],knowledgePage=ref('')
// Goals opens on its landing page; Goals and Proposals are pages under it (#goals/goals, #goals/proposals).
const GOALS_PAGES=['goals','proposals','activity'],goalsPageOk=id=>GOALS_PAGES.includes(id)||/^trace-g[0-9a-z]{1,12}$/.test(id||''),goalsPage=ref(''),goalsWaiting=ref(0)
async function loadGoalsWaiting(){try{const g=await call('getGoalsOverview',{});goalsWaiting.value=(g.proposals||[]).filter(p=>p.status==='Proposed').length}catch(_){}}
const traceId=computed(()=>!detail.value||creating.value||editing.value?'':area.value==='Pipeline'?(detail.value.ID?'item:'+detail.value.ID:''):(detail.value.id||requestedId.value?'decision:'+(detail.value.id||requestedId.value):''))
function trace(){const id=traceId.value;navigate('Knowledge');knowledgeFocus.value=id}
function navigate(section,id,push=true) {knowledgeFocus.value='';if(section==='Knowledge'){id=KNOWLEDGE_PAGES.includes(id)?id:'';knowledgePage.value=id}if(section==='Goals'){id=goalsPageOk(id)?id:'';goalsPage.value=id}creating.value=false;editing.value=false;search.value='';filter.value='All items';activeSection.value=section;auxiliarySearch.value='';if(push&&globalThis.history&&globalThis.location?.hash!=='#'+routeHash(section,id))history.pushState(null,'','#'+routeHash(section,id));if(!OTHER_PAGES.includes(section)) load(section,id)}
function fromHash(hash){const match=String(hash||'').replace(/^#/,'').match(/^(item|decision|pipeline|decisions|folders|knowledge|goals|computers|agents|mcp|pages|setup|guide|add)(?:\/([\w-]{1,40}))?$/);if(!match){navigate('Pipeline',undefined,false);return}const [_,view,id]=match;if(view==='add'){navigate('Pipeline',undefined,false);creating.value=true}else navigate(view==='item'||view==='pipeline'?'Pipeline':view==='decision'||view==='decisions'?'Decisions':view==='folders'?'Folders':view==='agents'||view==='computers'?'Computers':view==='mcp'?'MCP':view==='pages'?'Pages':view==='setup'?'Setup':view==='guide'?'Guide':view==='goals'?'Goals':'Knowledge',id,false)}
function goBack(){if(editing.value){editing.value=false;return}if(creating.value){creating.value=false;return}navigate(area.value)}
function itemSaved(id){toast.success('Item saved.');editing.value=false;invalidateLists();load('Pipeline',id)}
function created(result){toast.success('Added to the Pipeline.');creating.value=false;invalidateLists();navigate('Pipeline',result.id)}
function toggleFilter(key,value){filters.value[key]=filters.value[key]===value?'':value}
function clearFilters(){filters.value=emptyFilters();filter.value='All items'}
onMounted(()=>{loadSetupProgress();loadGoalsWaiting();fromHash(globalThis.location?.hash);globalThis.addEventListener?.('hashchange',()=>fromHash(globalThis.location.hash))})
</script>
<template>
<div class="app-shell"><ToastHost :beside-panel="splitView"/>
  <main class="main-area" :class="{'is-split':splitView}">
    <header class="topbar"><WorkspaceMenu :active-section="activeSection" :counts="{Goals:goalsWaiting}" :disabled="mutating" @navigate="navigate($event)"/><span class="topbar-brand">HOROLOGY</span><label v-if="['Pipeline','Decisions'].includes(activeSection) && !detail && !creating && !editing" class="top-search"><span class="sr-only">Search {{area}}</span><TextInput v-model="search" type="search" :placeholder="'Search '+area.toLowerCase()" /></label><label v-if="['Knowledge','Folders','Pages'].includes(activeSection)" class="top-search"><span class="sr-only">Search {{activeSection}}</span><TextInput v-model="auxiliarySearch" type="search" :placeholder="'Search '+activeSection.toLowerCase()" /></label><button type="button" class="topbar-setup" :class="{done:setupDone}" :aria-label="setupProgress ? (setupDone ? 'Set up, all steps done' : 'Set up, '+setupProgress.done+' of '+setupProgress.total+' steps done') : 'Set up'" :aria-current="activeSection==='Setup' ? 'page' : undefined" :disabled="mutating" @click="navigate('Setup')"><template v-if="setupDone"><PhCheck :size="14" weight="bold" aria-hidden="true"/> Set up</template><template v-else><span v-if="setupProgress" class="topbar-ring" :style="{'--p':(setupProgress.done/setupProgress.total*100)+'%'}" aria-hidden="true"></span>Set up<span v-if="setupProgress" class="topbar-count">{{setupProgress.done}}/{{setupProgress.total}}</span></template></button><button type="button" class="topbar-setup topbar-guide" :aria-current="activeSection==='Guide' ? 'page' : undefined" :disabled="mutating" @click="navigate('Guide')"><PhBookOpen :size="14" aria-hidden="true"/> Guide</button><span v-if="preview" class="preview-badge"><span></span> Preview mode</span></header>
    <UpdateNotice v-if="scriptRelease!==null && releaseState(scriptRelease)==='behind'" :release="scriptRelease"/>
    <KnowledgeGraph v-if="activeSection==='Knowledge'" :page="knowledgePage" :focus-id="knowledgeFocus" @page="navigate('Knowledge',$event)" :search-query="auxiliarySearch" @navigate="(section,id)=>navigate(section,id)" @open-item="navigate('Pipeline',$event)" @open-decision="navigate('Decisions',$event)" />
    <Goals v-else-if="activeSection==='Goals'" :page="goalsPage" @page="navigate('Goals',$event)" @navigate="(section,id)=>navigate(section,id)" @waiting="goalsWaiting=$event" />
    <Folders v-else-if="activeSection==='Folders'" :search-query="auxiliarySearch" @navigate="navigate($event)" />
    <Computers v-else-if="activeSection==='Computers'" />
    <Mcp v-else-if="activeSection==='MCP'" @navigate="navigate($event)" />
    <Pages v-else-if="activeSection==='Pages'" :search-query="auxiliarySearch" />
    <Setup v-else-if="activeSection==='Setup'" @navigate="navigate($event)" @progress="setupProgress=$event" />
    <Guide v-else-if="activeSection==='Guide'" @navigate="navigate($event)" />
    <SecondaryBar v-else-if="!detail && !creating && !editing" :title="area" :subtitle="area==='Pipeline' ? 'A clear view of the work moving forward.' : 'Review proposals and decide what happens next.'"><IconAction label="Refresh" :disabled="busy || refreshing || mutating" @click="load(area,undefined,{fresh:true})"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction><IconAction v-if="area==='Pipeline'" label="New item" @click="creating=true"><PhPlus :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
    <SecondaryBar v-else-if="!OTHER_PAGES.includes(activeSection)" :title="creating ? 'New Pipeline item' : editing ? 'Edit Pipeline item' : (detail?.Title || detail?.title || area)" :subtitle="creating ? 'Capture work for the Pipeline.' : editing ? 'Update this Pipeline item.' : area+' details'" :back="editing ? 'Back to item' : 'Back to '+area" :back-disabled="mutating" @back="goBack"><IconAction v-if="area==='Decisions' && detail?.pipelineId && !creating && !editing" :label="'Open Pipeline item '+detail.pipelineId" :disabled="mutating" @click="navigate('Pipeline',String(detail.pipelineId))"><PhKanban :size="18" aria-hidden="true"/></IconAction><IconAction v-if="traceId" label="Trace in Knowledge" :disabled="mutating" @click="trace"><PhGraph :size="18" aria-hidden="true"/></IconAction><IconAction v-if="detail && area==='Pipeline' && !editing && !creating" label="Edit item" :disabled="mutating" @click="editing=true"><PhPencilSimple :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
    <div v-if="!OTHER_PAGES.includes(activeSection)" class="page-content" :class="{'workspace-list-page':!detail && !creating && !editing,'with-filters':filterOpen}">
      <NewPipelineItem v-if="creating" @cancel="creating=false" @created="created" />
      <ItemEditor v-else-if="editing && area==='Pipeline' && detail" :item="detail" @cancel="editing=false" @saved="itemSaved" />
      <template v-else>
      <p v-if="refreshing" class="hint" role="status">Updating {{area.toLowerCase()}}…</p>
      <LoadingState v-if="busy" :label="area==='Decisions' ? 'Loading decisions…' : 'Loading Pipeline…'" />
      <EmptyState v-else-if="error && (requestedId || !rows.length)" :title="requestedId ? 'This record could not be opened' : 'Could not load '+area" description="The notification has the details."><BaseButton @click="load(area,requestedId,{fresh:true})">Try again</BaseButton></EmptyState>
      <template v-else-if="detail"><ItemDetail v-if="area==='Pipeline'" :item="detail" :worker="worker" :busy="mutating" :status-error="statusError" @run="mutate('requestLocalRun',$event)" @release="mutate('releaseLocalRun',$event)" @decision="navigate('Decisions',$event)" @item="navigate('Pipeline',$event)" @refresh="refreshStatus"/><DecisionReview v-else :key="detail.id" :record="detail" :busy="mutating" @save="mutate('submitDecisionReview',$event)" @revise="mutate('reviseDecisionReview',$event)" @item="navigate('Pipeline',$event)"/></template>
      <template v-else>
        <div class="workspace-list-layout" :class="{'filters-collapsed':!filterOpen}"><button v-if="!filterOpen" class="filter-reopen" type="button" aria-label="Show filters" @click="filterOpen=true"><PhFunnelSimple :size="16" aria-hidden="true"/><span>Filters</span></button>
        <aside class="filter-panel" :class="{'is-closed':!filterOpen}" :inert="!filterOpen" :aria-hidden="!filterOpen"><div class="filter-panel-head"><h3>Filters</h3><div class="filter-panel-actions"><button type="button" @click="clearFilters">Clear</button><button type="button" aria-label="Collapse filters" title="Collapse filters" @click="filterOpen=false"><PhCaretLeft :size="16" aria-hidden="true"/></button></div></div><fieldset class="filter-set"><legend>Quick filters</legend><label v-for="choice in quickFilters" :key="choice"><input type="radio" :name="area+'-quick-filter'" :checked="filter===choice" @change="filter=choice"/>{{choice}}</label></fieldset><template v-for="[label,field] in filterDefs" :key="label"><fieldset v-if="filterOptions(field).length" class="filter-set"><legend>{{label}}</legend><label v-for="value in filterOptions(field)" :key="value"><input type="checkbox" :checked="filters[label]===value" @change="toggleFilter(label,value)"/>{{value}}</label></fieldset></template></aside>
        <div class="workspace-list-content">
        <div v-if="area==='Pipeline'" class="metrics"><div><span class="metric-label">Total items</span><strong>{{rows.length}}</strong><small>In your pipeline</small></div><div><span class="metric-label">Ready to run</span><strong>{{ready}}</strong><small>Waiting for an agent</small></div><div><span class="metric-label">Awaiting decision</span><strong>{{waiting}}</strong><small>Need your review</small></div></div>
        <div v-else class="metrics"><div><span class="metric-label">Total decisions</span><strong>{{rows.length}}</strong><small>In your register</small></div><div><span class="metric-label">Proposed</span><strong>{{proposedDecisions}}</strong><small>Awaiting review</small></div><div><span class="metric-label">Reviewed</span><strong>{{rows.length-proposedDecisions}}</strong><small>Recent decisions</small></div></div>
        <section class="list-section">
          <div class="grouped-layout" :class="{'filters-hidden':!filterOpen}"><div class="grouped-main">
          <section v-for="[name,items] in statusGroups" :key="name" class="status-group"><button class="status-group-heading" type="button" :aria-expanded="!isCollapsed(name)" @click="toggleGroup(name)"><span class="group-title"><PhCaretRight v-if="isCollapsed(name)" :size="17" aria-hidden="true"/><PhCaretDown v-else :size="17" aria-hidden="true"/>{{name}}</span><span class="count-badge">{{items.length}}</span></button><template v-if="!isCollapsed(name)"><ul class="rows"><li v-for="r in items.slice(0,groupLimits[name]||5)" :key="r.ID || r.id"><button @click="navigate(area,r.ID || r.id)"><span class="row-icon" aria-hidden="true"><PhFileText :size="18"/></span><span class="row-main"><b>{{r.Title || r.title}}</b><span class="row-chips"><MetaChip :value="r.Domain || r.domain || area" tone="domain"/><MetaChip :value="'#'+(r.ID || r.id)" tone="id"/><template v-if="r['Agent type']"><MetaChip :value="r['Agent type']"/><MetaChip :value="r['Agent status'] || 'No action'" tone="status"/></template><MetaChip v-if="r.waitingOn?.length" :value="'Waiting on #'+r.waitingOn.join(', #')" tone="status"/></span><span v-if="r.summary" class="row-summary">{{r.summary}}</span></span><StatusBadge :value="r.Status || r.status || 'Proposed'"/><PhArrowUpRight :size="18" aria-hidden="true" class="row-arrow"/></button></li></ul><div v-if="items.length>(groupLimits[name]||5)" class="show-more"><BaseButton @click="groupLimits[name]=(groupLimits[name]||5)+10">Show more · {{items.length-(groupLimits[name]||5)}} remaining</BaseButton></div></template></section>
          <EmptyState v-if="!visible.length && !error" :title="rows.length ? 'No matching records' : 'Nothing here yet'" :description="rows.length ? 'Try another search or filter.' : 'Records from your workspace will appear here.'"><BaseButton v-if="rows.length" @click="search='';clearFilters()">Clear filters</BaseButton></EmptyState>
          </div></div>
        </section>
        </div></div>
      </template>
      </template>
    </div>
  </main>
</div>
</template>
