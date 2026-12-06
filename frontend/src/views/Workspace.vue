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
import EmptyState from '../components/EmptyState.vue'
const {area,rows,detail,worker,busy,mutating,error,notice,statusError,load,mutate,refreshStatus} = useWorkspace()
const search = ref(''), filter = ref('All items'), activeSection = ref('Pipeline'), creating = ref(false), editing = ref(false), navExpanded = ref(true)
const filters=ref({Domain:'',Type:'',Status:'',Entity:'','Agent status':'','Agent type':'','Run location':'',Stage:''}),sort=ref('sheet'),display=ref('list'),fullTextIds=ref([])
let searchTimer=0,searchVersion=0
watch([search,activeSection],()=>{clearTimeout(searchTimer);const version=++searchVersion;fullTextIds.value=[];if(activeSection.value!=='Pipeline'||!search.value.trim())return;searchTimer=setTimeout(async()=>{try{const ids=await call('searchPipelineItems',search.value);if(version===searchVersion)fullTextIds.value=ids}catch(_){}},250)})
const filterKeys=['Domain','Type','Status','Entity','Agent status','Agent type','Run location','Stage']
const filterOptions=key=>[...new Set(rows.value.map(row=>row[key]).filter(Boolean))].sort()
const dayNumber=value=>{const hit=String(value||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);return hit?Number(hit[3])*10000+Number(hit[2])*100+Number(hit[1]):0}
const ready = computed(()=>rows.value.filter(r=>r['Agent status']==='Ready').length)
const waiting = computed(()=>rows.value.filter(r=>r.Status==='Awaiting decision').length)
const visible = computed(()=>rows.value.filter(row=> {
  const matches = [row.ID || row.id,row.Title || row.title,row.Status || row.status,row.Domain || row.domain,row['Agent type'],row.summary]
    .join(' ').toLowerCase().includes(search.value.toLowerCase())
  const fullText=area.value==='Pipeline'&&fullTextIds.value.includes(row.ID)
  return (matches||fullText) && (area.value!=='Pipeline' || (filter.value==='All items' || (filter.value==='Ready to run' ? row['Agent status']==='Ready' : row.Status==='Awaiting decision')) && filterKeys.every(key=>!filters.value[key]||row[key]===filters.value[key]))
}).sort((a,b)=>sort.value==='newest'?Number(b.ID)-Number(a.ID):sort.value==='updated'?dayNumber(b.Updated)-dayNumber(a.Updated):sort.value==='status'?Number(b.Status==='Awaiting decision')-Number(a.Status==='Awaiting decision'):0))
const boardGroups=computed(()=>{const groups={'Inbox':[],'Investigating or planning':[],'Waiting for you':[],'Building or delivering':[],'Done':[],'Parked':[],'Rejected':[]};visible.value.forEach(row=>{const status=row.Status;const key=status==='Parked'?'Parked':status==='Rejected'?'Rejected':status==='Completed'?'Done':status==='Awaiting decision'?'Waiting for you':status==='Inbox'?'Inbox':row.Stage==='Stage 3'?'Building or delivering':'Investigating or planning';groups[key].push(row)});return groups})
function routeHash(section,id){return section==='Pipeline'?(id?'item/'+id:'pipeline'):section==='Decisions'?(id?'decision/'+id:'decisions'):section.toLowerCase()}
function navigate(section,id,push=true) {creating.value=false;editing.value=false;search.value='';filter.value='All items';activeSection.value=section;if(push&&globalThis.google?.script?.history)google.script.history.push({section,id:id||''},{},routeHash(section,id));if(!['Knowledge','Folders'].includes(section)) load(section,id)}
function fromHash(hash){const match=String(hash||'').replace(/^#/,'').match(/^(item|decision|pipeline|decisions|folders|knowledge|add)(?:\/([\w-]{1,40}))?$/);if(!match){navigate('Pipeline',undefined,false);return}const [_,view,id]=match;if(view==='add'){navigate('Pipeline',undefined,false);creating.value=true}else navigate(view==='item'||view==='pipeline'?'Pipeline':view==='decision'||view==='decisions'?'Decisions':view==='folders'?'Folders':'Knowledge',id,false)}
function itemSaved(id){editing.value=false;load('Pipeline',id)}
function created(result){creating.value=false;navigate('Pipeline',result.id)}
onMounted(()=>{if(globalThis.google?.script?.url){google.script.url.getLocation(location=>fromHash(location.hash));google.script.history?.setChangeHandler(event=>fromHash(event.location.hash))}else fromHash(globalThis.location?.hash)})
</script>
<template>
<div class="app-shell">
  <aside class="sidebar" :class="{'sidebar--expanded':navExpanded}">
    <div class="brand"><span class="brand-mark" aria-hidden="true">◷</span><span>Horology<small>WORKSPACE</small></span></div>
    <div class="nav-label">WORKSPACE</div>
    <nav aria-label="Workspace navigation" class="nav-list">
      <button v-for="section in ['Pipeline','Decisions','Knowledge','Folders']" :key="section" :aria-label="section" :title="section" :aria-current="activeSection===section?'page':undefined" :disabled="mutating" @click="navigate(section)">
        <span class="nav-icon" aria-hidden="true">{{section==='Pipeline' ? '▤' : section==='Decisions' ? '◇' : section==='Knowledge' ? '✳' : '▣'}}</span><span>{{section}}</span><span v-if="activeSection===section" class="nav-active" aria-hidden="true"></span>
      </button>
    </nav>
    <button class="nav-toggle" type="button" :aria-label="navExpanded ? 'Collapse navigation' : 'Expand navigation'" :aria-expanded="navExpanded" @click="navExpanded=!navExpanded">{{navExpanded ? '‹ Collapse' : '☰'}}</button>
    <div class="sidebar-bottom"><div class="sidebar-divider"></div><div class="workspace-identity"><span class="workspace-avatar">H</span><span><b>Horology</b><small>{{preview ? 'Fixture preview' : 'Workspace'}}</small></span></div></div>
  </aside>
  <main class="main-area">
    <header class="topbar"><div class="breadcrumbs"><span>Workspace</span><span class="crumb-separator">/</span><span class="crumb-current">{{activeSection}}</span><template v-if="activeSection!=='Knowledge' && detail"><span class="crumb-separator">/</span><span>{{detail.ID || detail.id}}</span></template></div><span v-if="preview" class="preview-badge"><span></span> Preview mode</span></header>
    <KnowledgeGraph v-if="activeSection==='Knowledge'" @open-item="navigate('Pipeline',$event)" @open-decision="navigate('Decisions',$event)" />
    <Folders v-else-if="activeSection==='Folders'" />
    <div v-else class="page-content">
      <NewPipelineItem v-if="creating" @cancel="creating=false" @created="created" />
      <ItemEditor v-else-if="editing && area==='Pipeline' && detail" :item="detail" @cancel="editing=false" @saved="itemSaved" />
      <template v-else>
      <button v-if="detail" class="back-link" :disabled="mutating" @click="navigate(area)">← <span>Back to {{area}}</span></button>
      <div class="page-heading"><div><div class="page-kicker">{{detail ? 'WORKSPACE / ' + area.toUpperCase() : 'YOUR WORKSPACE'}}</div><h1>{{detail ? (detail.Title || detail.title) : area}}</h1><p v-if="!detail" class="page-description">{{area==='Pipeline' ? 'A clear view of the work moving forward.' : 'Review proposals and decide what happens next.'}}</p></div><div class="actions"><BaseButton v-if="detail && area==='Pipeline'" :disabled="mutating" @click="editing=true">Edit item</BaseButton><template v-else-if="!detail"><BaseButton v-if="area==='Pipeline'" variant="primary" @click="creating=true">New item</BaseButton><BaseButton :disabled="busy || mutating" @click="load(area)"><span aria-hidden="true">↻</span> Refresh</BaseButton></template></div></div>
      <p v-if="error" class="alert" role="alert">{{error}}</p><p v-if="notice" class="notice" role="status">{{notice}}</p>
      <div v-if="busy" class="loading surface-card" role="status">Loading your workspace…</div>
      <template v-else-if="detail"><ItemDetail v-if="area==='Pipeline'" :item="detail" :worker="worker" :busy="mutating" :status-error="statusError" @run="mutate('requestLocalRun',$event)" @decision="navigate('Decisions',$event)" @refresh="refreshStatus"/><DecisionReview v-else :key="detail.id" :record="detail" :busy="mutating" @save="mutate('submitDecisionReview',$event)" @revise="mutate('reviseDecisionReview',$event)"/></template>
      <template v-else>
        <div v-if="area==='Pipeline'" class="metrics"><div><span class="metric-label">Total items</span><strong>{{rows.length}}</strong><small>In your pipeline</small></div><div><span class="metric-label">Ready to run</span><strong>{{ready}}</strong><small>Waiting for an agent</small></div><div><span class="metric-label">Awaiting decision</span><strong>{{waiting}}</strong><small>Need your review</small></div></div>
        <section class="list-section"><div class="section-heading"><div><h2>{{area==='Pipeline' ? 'All work' : 'Decision queue'}}</h2><p>{{area==='Pipeline' ? 'Track every item and its next step.' : 'Proposals and recent decisions in one place.'}}</p></div><span class="count-badge">{{visible.length}}</span></div>
          <div class="toolbar"><label class="search-label"><span class="search-icon" aria-hidden="true">⌕</span><span class="sr-only">Search {{area}}</span><TextInput v-model="search" type="search" :placeholder="'Search '+area.toLowerCase()" /></label><NativeSelect v-if="area==='Pipeline'" v-model="filter" class="filter-label" label="Filter pipeline"><option>All items</option><option>Ready to run</option><option>Awaiting decision</option></NativeSelect></div>
          <template v-if="area==='Pipeline'"><div class="toolbar"><NativeSelect v-model="filters.Domain" label="Domain"><option value="">All domains</option><option v-for="v in filterOptions('Domain')" :key="v">{{v}}</option></NativeSelect><NativeSelect v-model="filters.Type" label="Type"><option value="">All types</option><option v-for="v in filterOptions('Type')" :key="v">{{v}}</option></NativeSelect><NativeSelect v-model="display" label="View"><option value="list">List</option><option value="board">Board</option><option value="Parked">Parked</option><option value="Rejected">Rejected</option></NativeSelect><NativeSelect v-model="sort" label="Sort"><option value="sheet">Sheet order</option><option value="status">Needs attention first</option><option value="newest">Newest first</option><option value="updated">Recently updated</option></NativeSelect></div><details class="more-filters"><summary>More filters</summary><div class="toolbar"><NativeSelect v-for="key in ['Status','Entity','Agent status','Agent type','Run location','Stage']" :key="key" v-model="filters[key]" :label="key"><option value="">All {{key.toLowerCase()}}</option><option v-for="v in filterOptions(key)" :key="v">{{v}}</option></NativeSelect></div></details></template>
          <div v-if="area==='Pipeline' && display!=='list'" class="pipeline-board"><section v-for="[name,items] in Object.entries(boardGroups).filter(([name])=>display==='board'?!['Parked','Rejected'].includes(name):name===display)" :key="name" class="surface-card"><h3>{{name}} · {{items.length}}</h3><button v-for="r in items" :key="r.ID" type="button" @click="navigate('Pipeline',r.ID)"><strong>{{r.Title}}</strong><small>#{{r.ID}} · {{r.Type}} · {{r.Status}}</small></button></section></div>
          <template v-else>
          <h3 v-if="area==='Decisions'" class="decision-queue-heading">{{visible.filter(r=>r.editable).length}} awaiting review · {{visible.filter(r=>!r.editable).length}} recent</h3>
          <div class="table-heading"><span>NAME</span><span>STATUS</span></div>
          <ul class="rows"><li v-for="r in visible" :key="r.ID || r.id"><button @click="navigate(area,r.ID || r.id)"><span class="row-icon" aria-hidden="true">{{area==='Pipeline' ? '▤' : '◇'}}</span><span class="row-main"><b>{{r.Title || r.title}}</b><small>{{r.Domain || r.domain || area}} <span>·</span> #{{r.ID || r.id}}<template v-if="r['Agent type']"> <span>·</span> {{r['Agent type']}} <span>·</span> {{r['Agent status'] || 'Not ready'}}</template></small><span v-if="r.summary" class="row-summary">{{r.summary}}</span></span><StatusBadge :value="r.Status || r.status || 'Proposed'"/><span aria-hidden="true" class="row-arrow">↗</span></button></li></ul>
          <EmptyState v-if="!visible.length && !error" :title="rows.length ? 'No matching records' : 'Nothing here yet'" :description="rows.length ? 'Try another search or filter.' : 'Records from your workspace will appear here.'"><BaseButton v-if="rows.length" @click="search='';filter='All items'">Clear filters</BaseButton></EmptyState>
          </template>
        </section>
      </template>
      </template>
    </div>
  </main>
</div>
</template>
