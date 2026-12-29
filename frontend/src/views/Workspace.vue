<script setup>
import {computed,defineAsyncComponent,nextTick,onMounted,ref,watch} from 'vue'
import {preview} from '../features/api'
import {call} from '../features/api'
import {matchesSearch} from '../features/lists'
import {loadGoals} from '../features/goals'
import {loadKnowledge} from '../features/knowledge'
import {getCachedView,setCachedView} from '../features/viewCache'
import {useWorkspace} from '../composables/useWorkspace'
// Pages other than Pipeline and Decisions load when first opened, which keeps the first download small.
const lazy = loader => defineAsyncComponent({loader, loadingComponent: LoadingState, delay: 150})
import ItemDetail from '../components/pipeline/ItemDetail.vue'
import DecisionReview from '../components/pipeline/DecisionReview.vue'
const KnowledgeDrawer = lazy(() => import('../components/knowledge/KnowledgeDrawer.vue'))
import ItemPeek from '../components/pipeline/ItemPeek.vue'
import PanelClose from '../components/layout/PanelClose.vue'
const KnowledgeGraph = lazy(() => import('./KnowledgeGraph.vue'))
import BaseButton from '../components/ui/BaseButton.vue'
import TextInput from '../components/ui/TextInput.vue'
const NewPipelineItem = lazy(() => import('../components/pipeline/NewPipelineItem.vue'))
const ItemEditor = lazy(() => import('../components/pipeline/ItemEditor.vue'))
const Folders = lazy(() => import('./Folders.vue'))
const Computers = lazy(() => import('./Computers.vue'))
const Mcp = lazy(() => import('./Mcp.vue'))
const Setup = lazy(() => import('./Setup.vue'))
const Pages = lazy(() => import('./Pages.vue'))
const Goals = lazy(() => import('./Goals.vue'))
import Overview from './Overview.vue'
import IconAction from '../components/ui/IconAction.vue'
import PanelButton from '../components/ui/PanelButton.vue'
import PagePanel from '../components/layout/PagePanel.vue'
import FilterGroups from '../components/ui/FilterGroups.vue'
import {picked,useFilters} from '../composables/useFilters'
import WorkTable from '../components/pipeline/WorkTable.vue'
import StatusMenu from '../components/pipeline/StatusMenu.vue'
import {needLinks,refreshLinks} from '../composables/useLinks'
import MetaChip from '../components/ui/MetaChip.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import WorkspaceMenu from '../components/layout/WorkspaceMenu.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import ToastHost from '../components/layout/ToastHost.vue'
import UpdateButton from '../components/layout/UpdateButton.vue'
import SheetPanel from '../components/layout/SheetPanel.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import {setupBar} from '../composables/useSetupBar'
import {activeSheet,isMobile,pageBar,searchOpen,toggleSearch} from '../composables/useMobile'
import PhoneGroup from '../components/mobile/PhoneGroup.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {releaseState,scriptRelease} from '../features/release'
import {errorText,toast} from '../composables/useToasts'
import {PhArrowClockwise,PhArrowLeft,PhDotsThreeVertical,PhFunnelSimple,PhPencilSimple,PhCheck,PhPlus,PhBookOpen,PhMagnifyingGlass,PhGraph,PhKanban} from '@phosphor-icons/vue'
const {area,rows,detail,requestedId,worker,busy,refreshing,mutating,error,statusError,peek,openPeek,closePeek,load,mutate,refreshStatus,invalidateLists} = useWorkspace()
const search = ref(''), auxiliarySearch=ref(''), activeSection = ref('Overview'), creating = ref(false), editing = ref(false)
const filters=useFilters('All items'),fullTextIds=ref([])
// List or Board, remembered for each page.
// Item and decision pages fill the window: content scrolls beside a full-height panel.
// Pages that load their own data, outside the Pipeline and Decisions lists.
const OTHER_PAGES=['Overview','Knowledge','Goals','Folders','Computers','MCP','Pages','Setup']
// Setup progress for the top-bar button: steps done out of the total.
const setupProgress=ref(null)
// Update in the top bar: the site knows the script's release and it is one behind.
const needsUpdate=computed(()=>scriptRelease.value!==null&&releaseState(scriptRelease.value)==='behind')
const setupDone=computed(()=>!!setupProgress.value&&setupProgress.value.done>=setupProgress.value.total)
async function loadSetupProgress(){try{const p=await call('getSetupProgress');setupProgress.value={done:p.done,total:p.total,created:p.created}}catch(_){}}
// A fresh copy of the starter Pipeline gets a bar that opens Set up, where step 1 creates the workspace. A script before that step reports nothing.
watch([setupProgress,activeSection],()=>{setupBar.value=setupProgress.value?.created===false&&activeSection.value!=='Setup'?{run:()=>navigate('Setup')}:null})
function setupChanged(progress){if(setupProgress.value?.created===false&&progress.created)invalidateLists();setupProgress.value=progress}
// The lists on wider screens: the list scrolls, and a chosen row opens in a panel beside it.
const listView=computed(()=>!isMobile.value&&!busy.value&&!detail.value&&!creating.value&&!editing.value&&!OTHER_PAGES.includes(activeSection.value))
const peekRow=computed(()=>peek.value&&rows.value.find(r=>String(r.ID||r.id)===peek.value.id))
function openPage(){navigate(area.value,peek.value.id,true,{record:peek.value.record})}
watch(isMobile,on=>{if(on)closePeek()})
const splitView=computed(()=>listView.value || ['Computers','MCP','Goals'].includes(activeSection.value) || !OTHER_PAGES.includes(activeSection.value) && (creating.value || (!!detail.value && !busy.value)))
const groupLimits=ref({}),collapsed=ref({})
// Phones start with every group closed. Wider screens start with the open work showing and finished work closed.
const FINISHED=/^(completed|parked|rejected|accepted)$/i
const isCollapsed=name=>collapsed.value[name]??(isMobile.value||FINISHED.test(name))
const isOpen=name=>!isCollapsed(name)||!!search.value.trim()
const toggleGroup=name=>{collapsed.value[name]=!isCollapsed(name)}
watch(area,()=>{collapsed.value={};filters.open=false;filters.set()})
watch([search,activeSection,()=>filters.applied],()=>{groupLimits.value={}})
// Pipeline rows carry the long text search looks in. An older script sends short rows, so it searches for us.
let searchTimer=0,searchVersion=0
watch([search,activeSection],()=>{clearTimeout(searchTimer);const version=++searchVersion;fullTextIds.value=[];if(activeSection.value!=='Pipeline'||!search.value.trim()||rows.value[0]?.searchText)return;searchTimer=setTimeout(async()=>{try{const ids=await call('searchPipelineItems',search.value);if(version===searchVersion)fullTextIds.value=ids}catch(_){}},250)})
// The filters follow each register's own columns: the Pipeline's Master, and the Decision Register's.
const pipelineFilters=[['Domain','Domain'],['Type','Type'],['Status','Status'],['Entity','Entity'],['Agent status','Agent status'],['Agent type','Agent type'],['Run location','Run location'],['Stage','Stage']]
const decisionFilters=[['Domain','domain'],['Entity','entity'],['Review stage','stage'],['Status','status']]
const filterDefs=computed(()=>area.value==='Decisions'?decisionFilters:pipelineFilters)
const quickFilters=computed(()=>area.value==='Decisions'?['All items','Needs your review','Decided']:['All items','Ready to run','Awaiting decision'])
const filterOptions=field=>[...new Set(rows.value.map(row=>String(row[field]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b))
function quickMatch(row,choice){
  if(choice==='All items')return true
  if(area.value==='Decisions')return choice==='Needs your review'?!!row.editable:String(row.status||'').toLowerCase()!=='proposed'
  return choice==='Ready to run'?row['Agent status']==='Ready':row.Status==='Awaiting decision'
}
const ready = computed(()=>rows.value.filter(r=>r['Agent status']==='Ready').length)
const waiting = computed(()=>rows.value.filter(r=>r.Status==='Awaiting decision').length)
const proposedDecisions = computed(()=>rows.value.filter(r=>String(r.status||'').toLowerCase()==='proposed').length)
const matching=state=>rows.value.filter(row=> {
  const matches = [row.ID || row.id,row.Title || row.title,row.Status || row.status,row.Domain || row.domain,row['Agent type'],row.summary]
    .join(' ').toLowerCase().includes(search.value.toLowerCase())
  const fullText=area.value==='Pipeline'&&(row.searchText?matchesSearch(row,search.value):fullTextIds.value.includes(row.ID))
  return (matches||fullText) && quickMatch(row,state.quick) && filterDefs.value.every(([label,field])=>picked(state,label,[String(row[field]||'').trim()]))
})
const visible=computed(()=>matching(filters.applied)),toShow=computed(()=>filters.open?matching(filters.draft).length:0)
const DECISION_ORDER=['proposed','rework','accepted','parked','rejected'],placeOf=s=>{const i=DECISION_ORDER.indexOf(s.toLowerCase());return i<0?99:i}
const decisionStatuses=computed(()=>[...new Set(rows.value.map(row=>String(row.status||'').trim()).filter(Boolean))].sort((a,b)=>placeOf(a)-placeOf(b)||a.localeCompare(b)))
const statusGroups=computed(()=>{const grouped={};visible.value.forEach(row=>{const key=area.value==='Decisions'?(row.status||'Unspecified'):(row.Status||'Unspecified');(grouped[key]||=[]).push(row)});const order=area.value==='Decisions'?decisionStatuses.value:['Inbox','Researching','In progress','Awaiting decision','Rework','Approved','Parked','Completed','Rejected'];return Object.entries(grouped).sort(([a],[b])=>(order.indexOf(a)<0?99:order.indexOf(a))-(order.indexOf(b)<0?99:order.indexOf(b))||a.localeCompare(b))})
const numbers=computed(()=>area.value==='Pipeline'
  ? [['Total items',rows.value.length,'In your pipeline'],['Ready to run',ready.value,'Waiting for an agent'],['Awaiting decision',waiting.value,'Need your review']]
  : [['Total decisions',rows.value.length,'In your register'],['Proposed',proposedDecisions.value,'Awaiting review'],['Reviewed',rows.value.length-proposedDecisions.value,'Already decided']])
function routeHash(section,id){return section==='Pipeline'?(id?'item/'+id:'pipeline'):section==='Decisions'?(id?'decision/'+id:'decisions'):(section==='Knowledge'||section==='Goals')&&id?section.toLowerCase()+'/'+id:section.toLowerCase()}
const knowledgeFocus=ref('')
// The menu's Records is #knowledge, with Entities and Documents under it (#knowledge/entities, #knowledge/documents).
const KNOWLEDGE_PAGES=['entities','documents'],knowledgePage=ref('')
// The menu's Goals is #goals, with Proposals and Activity under it (#goals/proposals, #goals/activity). An old #goals/goals link opens Goals.
const GOALS_PAGES=['proposals','activity'],goalsPageOk=id=>GOALS_PAGES.includes(id)||/^trace-g[0-9a-z]{1,12}$/.test(id||''),goalsPage=ref(''),goalsWaiting=ref(0)
async function loadGoalsWaiting(){try{const g=await loadGoals(call);goalsWaiting.value=(g.proposals||[]).filter(p=>p.status==='Proposed').length}catch(_){}}
const traceId=computed(()=>!detail.value||creating.value||editing.value?'':area.value==='Pipeline'?(detail.value.ID?'item:'+detail.value.ID:''):(detail.value.id||requestedId.value?'decision:'+(detail.value.id||requestedId.value):''))
// Trace, and a document card, open the record's Knowledge details on top of the item or decision, so its page stays put.
const traced=ref(''),knowledge=ref(null)
async function trace(id=traceId.value){
  // Records already loaded show at once and refresh behind the panel, so a status saved a moment ago is right.
  const has=data=>data?.nodes.some(n=>n.id===id),kept=getCachedView('knowledge')
  traced.value=id;knowledge.value=has(kept)?kept:null
  try{
    const result=await loadKnowledge(call,!has(kept))
    setCachedView('knowledge',result)
    if(!traced.value)return
    knowledge.value=result
    if(!has(result)&&traced.value===id){traced.value='';toast.error('This record is not in Knowledge yet.')}
  }catch(e){if(traced.value&&!knowledge.value){traced.value='';toast.error(errorText(e))}}
}
// Where you came from, so Back returns there: an item opened from a goal goes back to the goal.
const trail=ref([])
const isRecord=(section,id,focus)=>['Pipeline','Decisions'].includes(section)?!!id:section==='Goals'?/^trace-/.test(id||''):!!focus
const same=(a,b)=>a.section===b.section&&a.id===b.id&&a.focus===b.focus
function here(){const section=activeSection.value;return {section,id:['Pipeline','Decisions'].includes(section)?String(requestedId.value||''):section==='Goals'?goalsPage.value:section==='Knowledge'?knowledgePage.value:'',focus:section==='Knowledge'?knowledgeFocus.value:''}}
const cameFrom=computed(()=>{const p=trail.value.at(-1);if(!p)return '';return !isRecord(p.section,p.id,p.focus)?({proposals:'Proposals',activity:'Activity',entities:'Entities',documents:'Documents'}[p.id]||(p.section==='Knowledge'?'Records':p.section)):p.section==='Pipeline'?'item #'+p.id:p.section==='Decisions'?'decision '+p.id:p.section==='Goals'?'the goal':'Knowledge'})
function returnBack(){const p=trail.value.pop();if(p)navigate(p.section,p.id,true,{focus:p.focus,back:true});else navigate(OTHER_PAGES.includes(activeSection.value)?activeSection.value:area.value)}
function openLinked(card){card.type==='goal'?navigate('Goals','trace-'+card.id):card.type==='item'?navigate('Pipeline',card.recordId):card.type==='decision'?navigate('Decisions',card.recordId):trace(card.id)}
function openFromKnowledge(section,id){knowledgeFocus.value=(section==='Pipeline'?'item:':'decision:')+id;navigate(section,id)}
// Changing Status or Agent status from the list. The item loads while the menu is open, because a save is checked
// against the version it had then.
const menu=ref(null),savingRow=ref({})
function openMenu(row,kinds,anchor=null){
  const item=call('getPipelineItem',row.ID),mine={row,kinds,anchor,item,full:null};menu.value=mine
  item.then(full=>{if(menu.value?.item===item)menu.value.full=full},e=>{if(menu.value?.item===item){menu.value=null;toast.error(errorText(e))}})
}
async function saveMove(fields){
  const {row,item}=menu.value,kind=['Status','Agent status','Agent type'].find(key=>key in fields);menu.value=null;savingRow.value[row.ID]=kind
  try{
    const now=await item
    if(['Status','Agent status','Agent type'].some(key=>(now[key]||'')!==(row[key]||''))){
      load('Pipeline',undefined,{fresh:true});toast.warning('#'+row.ID+' changed since the list loaded. The list is refreshing, so please choose again.');return}
    const result=await call('updatePipelineItemFromWeb',{pipelineId:row.ID,version:now.version,fields})
    const today=new Date(),pad=n=>String(n).padStart(2,'0')
    invalidateLists()
    // The row may be a newer copy if the list refreshed while saving.
    for(const r of new Set([row,...rows.value.filter(r=>String(r.ID)===String(row.ID))]))Object.assign(r,fields,fields.Status?{'Agent status':'No action'}:{},result.stage?{Stage:result.stage}:{},{Updated:pad(today.getDate())+'/'+pad(today.getMonth()+1)+'/'+today.getFullYear()})
    if(peek.value?.id===String(row.ID))openPeek(row.ID)
    toast.success('#'+row.ID+(kind!=='Agent type'?' is now '+fields[kind]:fields[kind]==='Unassigned'?' has no agent now':' is set to '+fields[kind]+(fields['Run location']?', running '+(fields['Run location']==='Cloud'?'in the cloud':'on your computer'):''))+'.');refreshLinks({fresh:true})
  }catch(e){const text=errorText(e);toast.error(/cannot be edited here: Status/.test(text)?'Update your Horology script to change Status from the list.':text)}
  finally{delete savingRow.value[row.ID]}
}
async function review(method,input){await mutate(method,input);refreshLinks({fresh:true})}
function navigate(section,id,push=true,{focus='',back=false,record}={}) {id=id?String(id):'';if(section==='Goals'&&!goalsPageOk(id)||section==='Knowledge'&&!KNOWLEDGE_PAGES.includes(id))id='';const from=here(),to={section,id,focus};
  // An error belongs to the page it came from.
  if(!same(from,to))toast.clear('error')
  if(push&&!back){if(isRecord(section,id,focus)){if(!same(from,to))trail.value.push(from)}else trail.value=[]}
  if(!push){if(trail.value.length&&same(trail.value.at(-1),to))trail.value.pop();else trail.value=[]}
  traced.value='';menu.value=null;searchOpen.value=false;activeSheet.value?.close();knowledgeFocus.value=focus;if(section==='Knowledge')knowledgePage.value=id;if(section==='Goals')goalsPage.value=id;creating.value=false;editing.value=false;search.value='';activeSection.value=section;auxiliarySearch.value='';if(push&&globalThis.history&&globalThis.location?.hash!=='#'+routeHash(section,id))history.pushState(null,'','#'+routeHash(section,id));if(!OTHER_PAGES.includes(section)) load(section,id,{record})}
function fromHash(hash){const match=String(hash||'').replace(/^#/,'').match(/^(overview|item|decision|pipeline|decisions|folders|knowledge|goals|computers|agents|mcp|pages|setup|add)(?:\/([\w-]{1,40}))?$/);if(!match||match[1]==='overview'){navigate('Overview',undefined,false);return}const [_,view,id]=match;if(view==='add'){navigate('Pipeline',undefined,false);creating.value=true}else navigate(view==='item'||view==='pipeline'?'Pipeline':view==='decision'||view==='decisions'?'Decisions':view==='folders'?'Folders':view==='agents'||view==='computers'?'Computers':view==='mcp'?'MCP':view==='pages'?'Pages':view==='setup'?'Setup':view==='goals'?'Goals':'Knowledge',id,false)}
function goBack(){if(editing.value){editing.value=false;return}if(creating.value){creating.value=false;return}returnBack()}
function itemSaved(id){toast.success('Item saved.');editing.value=false;invalidateLists();load('Pipeline',id);refreshLinks({fresh:true})}
function created(result){toast.success('Added to the Pipeline.');creating.value=false;invalidateLists();navigate('Pipeline',result.id)}
// Phones: Search in the dock shows the field above the page's content. Hiding it clears the search.
const searchBox=ref(null)
const searchable=computed(()=>['Pipeline','Decisions'].includes(activeSection.value)?!detail.value&&!creating.value&&!editing.value:['Knowledge','Folders','Pages'].includes(activeSection.value))
const searchName=computed(()=>activeSection.value==='Knowledge'?knowledgePage.value||'records':activeSection.value.toLowerCase())
const searchText=computed({get:()=>area.value===activeSection.value?search.value:auxiliarySearch.value,set:value=>{if(area.value===activeSection.value)search.value=value;else auxiliarySearch.value=value}})
watch(searchOpen,async open=>{if(!open){search.value='';auxiliarySearch.value='';return}await nextTick();searchBox.value?.querySelector('input')?.focus();globalThis.scrollTo?.({top:0})})
const phoneTitle=computed(()=>pageBar.value?.title||(activeSection.value==='Setup'?'Set up':activeSection.value))
const recordLine=computed(()=>!detail.value?'':area.value==='Pipeline'?['#'+detail.value.ID,detail.value.Type].filter(Boolean).join(' · '):['Decision '+detail.value.id,detail.value.pipelineId&&'item #'+detail.value.pipelineId].filter(Boolean).join(' · '))
const phoneDetail=computed(()=>creating.value?'New item':editing.value?'Edit item '+(detail.value?.ID||''):area.value==='Pipeline'?'Item '+(detail.value?.ID||''):'Decision '+(detail.value?.id||''))
const listDock=computed(()=>[
  {label:'Filters',icon:PhFunnelSimple,count:filters.on,run:()=>{filters.open=true}},
  {label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},
  {label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||refreshing.value||mutating.value,run:()=>{load(area.value,undefined,{fresh:true});refreshLinks({fresh:true})}},
  area.value==='Pipeline'&&{label:'New item',icon:PhPlus,run:()=>{creating.value=true}}])
// The links between records load once the first list or record is on screen.
watch(busy,on=>{if(!on&&(rows.value.length||detail.value))needLinks()})
onMounted(()=>{loadSetupProgress();fromHash(globalThis.location?.hash);if(activeSection.value!=='Overview')loadGoalsWaiting();globalThis.addEventListener?.('hashchange',()=>fromHash(globalThis.location.hash))})
</script>
<template>
<div class="app-shell"><ToastHost/>
  <main class="main-area" :class="{'is-split':splitView}">
    <header v-if="isMobile" class="topbar ph-bar">
      <button v-if="pageBar?.back" type="button" class="ph-bar-back" :aria-label="pageBar.back" :disabled="pageBar.disabled" @click="pageBar.run()"><PhArrowLeft :size="22" aria-hidden="true"/></button>
      <WorkspaceMenu v-else :active-section="activeSection" :active-page="activeSection==='Goals' ? goalsPage : knowledgePage" :counts="{Proposals:goalsWaiting}" :disabled="mutating" @navigate="(section,page)=>navigate(section,page)"/>
      <h1>{{phoneTitle}}</h1>
      <template v-if="!pageBar?.back"><UpdateButton v-if="needsUpdate" phone :release="scriptRelease"/><button type="button" class="ph-bar-link" :aria-current="activeSection==='Setup' ? 'page' : undefined" :disabled="mutating" @click="navigate('Setup')">Set up</button><a v-if="!needsUpdate" class="ph-bar-link" href="/blog/" target="_blank" rel="noopener">How it works</a></template>
    </header>
    <header v-else class="topbar"><WorkspaceMenu :active-section="activeSection" :active-page="activeSection==='Goals' ? goalsPage : knowledgePage" :counts="{Proposals:goalsWaiting}" :disabled="mutating" @navigate="(section,page)=>navigate(section,page)"/><span class="topbar-brand">HOROLOGY</span><span v-if="preview" class="preview-badge"><span></span> Preview mode</span><label v-if="['Pipeline','Decisions'].includes(activeSection) && !detail && !creating && !editing" class="top-search"><span class="sr-only">Search {{area}}</span><TextInput v-model="search" type="search" :placeholder="'Search '+area.toLowerCase()" /></label><label v-if="['Knowledge','Folders','Pages'].includes(activeSection)" class="top-search"><span class="sr-only">Search {{activeSection}}</span><TextInput v-model="auxiliarySearch" type="search" :placeholder="'Search '+activeSection.toLowerCase()" /></label><UpdateButton v-if="needsUpdate" :release="scriptRelease"/><button type="button" class="topbar-setup" :class="{done:setupDone}" :aria-label="setupProgress ? (setupDone ? 'Set up, all steps done' : 'Set up, '+setupProgress.done+' of '+setupProgress.total+' steps done') : 'Set up'" :aria-current="activeSection==='Setup' ? 'page' : undefined" :disabled="mutating" @click="navigate('Setup')"><template v-if="setupDone"><PhCheck :size="14" weight="bold" aria-hidden="true"/> Set up</template><template v-else><span v-if="setupProgress" class="topbar-ring" :style="{'--p':(setupProgress.done/setupProgress.total*100)+'%'}" aria-hidden="true"></span>Set up<span v-if="setupProgress" class="topbar-count">{{setupProgress.done}}/{{setupProgress.total}}</span></template></button><a class="topbar-setup topbar-guide" href="/blog/" target="_blank" rel="noopener"><PhBookOpen :size="14" aria-hidden="true"/> How it works</a></header>
    <div v-if="isMobile && searchOpen && searchable" ref="searchBox" class="ph-search"><TextInput v-model="searchText" type="search" :aria-label="'Search '+searchName" :placeholder="'Search '+searchName"/></div>
    <KnowledgeGraph v-if="activeSection==='Knowledge'" :page="knowledgePage" :focus-id="knowledgeFocus" @page="navigate('Knowledge',$event)" :search-query="auxiliarySearch" @navigate="(section,id)=>navigate(section,id)" :came-from="cameFrom" @return="returnBack" @open-item="openFromKnowledge('Pipeline',$event)" @open-decision="openFromKnowledge('Decisions',$event)" />
    <Overview v-else-if="activeSection==='Overview'" @navigate="(section,id,focus)=>navigate(section,id,true,{focus})" @waiting="goalsWaiting=$event" />
    <Goals v-else-if="activeSection==='Goals'" :focus="knowledgeFocus" :came-from="cameFrom" :page="goalsPage" @page="navigate('Goals',$event)" @navigate="(section,id)=>navigate(section,id)" @return="returnBack" @open-document="navigate('Knowledge','',true,{focus:$event})" @waiting="goalsWaiting=$event" />
    <Folders v-else-if="activeSection==='Folders'" :search-query="auxiliarySearch" @navigate="navigate($event)" />
    <Computers v-else-if="activeSection==='Computers'" />
    <Mcp v-else-if="activeSection==='MCP'" @navigate="navigate($event)" />
    <Pages v-else-if="activeSection==='Pages'" :search-query="auxiliarySearch" @item="navigate('Pipeline',$event)" @goal="navigate('Goals','trace-'+$event)" @document="navigate('Knowledge','',true,{focus:'document:'+$event})" />
    <Setup v-else-if="activeSection==='Setup'" @navigate="navigate($event)" @progress="setupChanged" />
    <SecondaryBar v-else-if="!detail && !creating && !editing" :title="area" :subtitle="area==='Pipeline' ? 'A clear view of the work moving forward.' : 'Review proposals and decide what happens next.'"><PanelButton v-if="!busy && (rows.length || !error)" filters :count="filters.on" :open="filters.open" @click="filters.open=true"/><IconAction label="Refresh" :disabled="busy || refreshing || mutating" @click="load(area,undefined,{fresh:true});refreshLinks({fresh:true})"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction><IconAction v-if="area==='Pipeline'" label="New item" @click="creating=true"><PhPlus :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
    <SecondaryBar v-else-if="!OTHER_PAGES.includes(activeSection)" :title="creating ? 'New item' : editing ? 'Edit item #'+(detail?.ID||'') : (detail?.Title || detail?.question || detail?.title || area)" :phone="phoneDetail" :heading="!creating && !editing && !!detail" :subtitle="creating ? 'Capture work for the Pipeline.' : editing ? detail?.Title : recordLine" :back="editing ? 'Back to item' : 'Back to '+(!creating && cameFrom || area)" :back-disabled="mutating" @back="goBack"><IconAction v-if="area==='Decisions' && detail?.pipelineId && !creating && !editing" :label="'Open Pipeline item '+detail.pipelineId" :disabled="mutating" @click="navigate('Pipeline',String(detail.pipelineId))"><PhKanban :size="18" aria-hidden="true"/></IconAction><IconAction v-if="traceId" label="Trace in Knowledge" :disabled="mutating" @click="trace()"><PhGraph :size="18" aria-hidden="true"/></IconAction><IconAction v-if="detail && area==='Pipeline' && !editing && !creating" label="Edit item" :disabled="mutating" @click="editing=true"><PhPencilSimple :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
    <div v-if="!OTHER_PAGES.includes(activeSection)" class="page-content" :class="{'workspace-list-page':!detail && !creating && !editing}">
      <NewPipelineItem v-if="creating" @cancel="creating=false" @created="created" />
      <ItemEditor v-else-if="editing && area==='Pipeline' && detail" :item="detail" @cancel="editing=false" @saved="itemSaved" />
      <template v-else>
      <p v-if="refreshing" class="hint" role="status">Updating {{area.toLowerCase()}}…</p>
      <LoadingState v-if="busy" :label="area==='Decisions' ? 'Loading decisions…' : 'Loading Pipeline…'" />
      <EmptyState v-else-if="error && (requestedId || !rows.length)" :title="requestedId ? 'This record could not be opened' : 'Could not load '+area" description="The notification has the details."><BaseButton @click="load(area,requestedId,{fresh:true})">Try again</BaseButton></EmptyState>
      <template v-else-if="detail"><ItemDetail v-if="area==='Pipeline'" :item="detail" :worker="worker" :busy="mutating" :status-error="statusError" @run="mutate('requestLocalRun',$event)" @release="mutate('releaseLocalRun',$event)" @decision="navigate('Decisions',$event)" @item="navigate('Pipeline',$event)" @refresh="refreshStatus" @edit="editing=true" @trace="trace()" @linked="openLinked"/><DecisionReview v-else :key="detail.id" :record="detail" :busy="mutating" @save="review('submitDecisionReview',$event)" @revise="review('reviseDecisionReview',$event)" @item="navigate('Pipeline',$event)" @trace="trace()" @linked="openLinked"/></template>
      <template v-else>
        <PagePanel v-model:open="filters.open" :title="area" subtitle="Choose what the list shows, then press Show. You can pick more than one in each group." :filters="filters" :numbers="numbers" :show="'Show '+toShow+(area==='Pipeline' ? ' item' : ' decision')+(toShow===1 ? '' : 's')">
          <FilterGroups :filters="filters" :name="area" :quick="quickFilters.map(q=>[q,q])" :groups="filterDefs.map(([label,field])=>[label,filterOptions(field).map(v=>[v])])"/></PagePanel>
        <div class="detail-split" :class="{'no-panel':!peek}"><div class="detail-split-main" :class="{'workspace-list-page':!isMobile}"><div class="workspace-list-content">
          <template v-if="isMobile"><PhoneGroup v-for="[name,items] in statusGroups" :key="name" v-slot="{item:r}" :name="name" :items="items" :open="!isCollapsed(name)" :force="!!search.trim()" @toggle="toggleGroup(name)"><div class="ph-pair"><PhoneRow :title="r.Title || r.title || 'Untitled'" @click="navigate(area,r.ID || r.id)"><MetaChip v-if="r.Domain || r.domain" :value="r.Domain || r.domain" tone="domain"/><MetaChip :value="'#'+(r.ID || r.id)" tone="id"/><template v-if="r['Agent type'] && r['Agent type']!=='Unassigned'"><MetaChip :value="r['Agent type']"/><MetaChip :value="r['Agent status'] || 'No action'" tone="status"/></template><MetaChip v-else-if="/^(plan|ready)$/i.test(r['Agent status'] || '')" :value="r['Agent status']" tone="status"/><MetaChip v-if="r.waitingOn?.length" :value="'Waiting on #'+r.waitingOn.join(', #')" tone="status"/></PhoneRow><button v-if="area==='Pipeline'" type="button" class="ph-change" :aria-label="'Change status of '+(r.Title||'#'+r.ID)" :disabled="!!savingRow[r.ID]" @click="openMenu(r,['Status','Agent status','Agent type'])"><PhDotsThreeVertical :size="22" weight="bold" aria-hidden="true"/></button></div></PhoneGroup></template>
          <WorkTable v-if="!isMobile && visible.length" :area="area" :groups="statusGroups" :open="isOpen" :limits="groupLimits" :saving="savingRow" :selected="peek?.id || ''" @pick="openPeek" @change="openMenu" @toggle="toggleGroup" @more="(name,n)=>{groupLimits[name]=n}" @record="(section,id)=>navigate(section,id)" @goal="navigate('Goals','trace-'+$event)"/>
          <EmptyState v-if="!visible.length && !error" :title="rows.length ? 'No matching records' : 'Nothing here yet'" :description="rows.length ? 'Try another search or filter.' : 'Records from your workspace will appear here.'"><BaseButton v-if="rows.length" @click="search='';filters.set()">Clear filters</BaseButton></EmptyState>
        </div></div>
          <template v-if="peek && !isMobile">
            <aside v-if="!peek.record" class="detail-panel" aria-label="Selected row"><div class="detail-panel-inner">
              <header class="detail-panel-head"><span class="eyebrow">{{area==='Pipeline' ? 'ITEM #' : 'DECISION '}}{{peek.id}}</span><h2>{{peekRow?.Title || peekRow?.question || peekRow?.title || 'Untitled'}}</h2><PanelClose @click="closePeek"/></header>
              <div class="detail-panel-body"><p v-if="peek.failed" class="panel-hint">This could not be loaded.</p><LoadingState v-else label="Loading…"/></div>
              <footer class="detail-panel-foot"><BaseButton v-if="peek.failed" variant="primary" @click="openPeek(peek.id)">Try again</BaseButton><BaseButton v-else variant="primary" @click="openPage">Open page</BaseButton></footer></div></aside>
            <ItemPeek v-else-if="area==='Pipeline'" :key="'item'+peek.id" :item="peek.record" :worker="worker" :busy="mutating" :status-error="statusError" @close="closePeek" @open="openPage" @run="mutate('requestLocalRun',$event)" @decision="navigate('Decisions',$event)" @item="openPeek" @goal="navigate('Goals','trace-'+$event)"/>
            <DecisionReview v-else :key="'decision'+peek.id" compact :record="peek.record" :busy="mutating" @close="closePeek" @open="openPage" @save="review('submitDecisionReview',$event)" @revise="review('reviseDecisionReview',$event)"/>
          </template>
        </div>
        <MobileDock :label="area+' options'" :actions="listDock"/>
      </template>
      </template>
    </div>
  </main>
  <KnowledgeDrawer v-if="traced" v-model="traced" :data="knowledge" :here="traceId" @open-item="navigate('Pipeline',$event)" @open-decision="navigate('Decisions',$event)" @navigate="(section,id)=>navigate(section,id)"/>
  <StatusMenu v-if="menu" :key="menu.row.ID+menu.kinds" :row="menu.row" :kinds="menu.kinds" :anchor="menu.anchor" :full="menu.full" @close="menu=null" @choose="saveMove" @decision="navigate('Decisions',$event)"/>
  <Transition name="sheet-backdrop"><button v-if="activeSheet" type="button" class="sheet-backdrop" tabindex="-1" aria-label="Close panel" @click="activeSheet.close()"></button></Transition>
</div>
</template>
