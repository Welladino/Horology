<script setup>
import {computed,nextTick,onMounted,onUnmounted,ref,watch} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/ui/BaseButton.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import IconAction from '../components/ui/IconAction.vue'
import MetaChip from '../components/ui/MetaChip.vue'
import KnowledgeLaneGraph from '../components/knowledge/KnowledgeLaneGraph.vue'
import KnowledgeSync from '../components/knowledge/KnowledgeSync.vue'
import EntityMap from '../components/knowledge/EntityMap.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import {loadEntityMap} from '../features/entityMap'
import {loadKnowledge} from '../features/knowledge'
import {pending as graphPending,problem as graphProblem,statusOf} from '../features/graphSync'
import {SPARE,TYPE_COLOURS} from '../features/entityTypes'
import {errorText,toast} from '../composables/useToasts'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile,searchOpen,toggleSearch} from '../composables/useMobile'
import PhoneGroup from '../components/mobile/PhoneGroup.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {PhCheck,PhFiles,PhMagnifyingGlass,PhMinus,PhGraph,PhTreeStructure,PhArrowClockwise,PhArrowRight,PhArrowUpRight,PhCaretDown,PhCaretRight,PhDiamondsFour,PhFileText,PhX} from '@phosphor-icons/vue'

const props=defineProps({searchQuery:{type:String,default:''},focusId:{type:String,default:''},page:{type:String,default:''}})
const emit=defineEmits(['open-item','open-decision','navigate','page'])
// Records: Pipeline items, decisions and documents and how they link. Entities: the map of what the
// document graph found in documents. Documents: which documents go into the graph.
const VIEWS=[['records','Records','Trace work, decisions, and the documents that support them.',PhTreeStructure],['entities','Entities','The companies, products, tools and audiences your documents mention, and how they relate.',PhGraph],['documents','Documents','Every document in the Document Index. Choose which go into the document graph, and sync them.',PhFiles]]
// Knowledge always opens on Records; Entities and Documents are pages under it with a back button.
const view=computed(()=>VIEWS.some(v=>v[0]===props.page)?props.page:'records')
const viewInfo=computed(()=>VIEWS.find(v=>v[0]===view.value)||VIEWS[0])
const sub=ref(null)
const cached=getCachedView('knowledge')
const data=ref(cached||{nodes:[],edges:[],warnings:[]}),loading=ref(!cached),refreshing=ref(false),error=ref('')
const selectedId=ref(''),closeButton=ref(null),drawer=ref(null),groupLimits=ref({}),collapsed=ref({})
const isCollapsed=group=>collapsed.value[group]!==false
const toggleGroup=group=>{collapsed.value[group]=!isCollapsed(group)}
const titles={item:'Pipeline',decision:'Decisions',document:'Documents'}
const olderOnly=ref(false)
const olderCount=computed(()=>data.value.nodes.filter(node=>node.olderSources?.length).length)
watch(olderCount,n=>{if(!n)olderOnly.value=false})
const matches=computed(()=>data.value.nodes.filter(node=>(!olderOnly.value||node.olderSources?.length)&&`${node.label} ${node.id} ${node.status||''} ${node.workType||''} ${node.documentType||''}`.toLowerCase().includes(props.searchQuery.toLowerCase())))
const nodeLabel=id=>data.value.nodes.find(node=>node.id===id)?.label||'Linked record'
const shortId=id=>String(id||'').replace(/^[^:]+:/,'#')
// What the selected record is built on that now has a newer version, with that version's change note.
const olderNotes=computed(()=>(selected.value?.olderSources||[]).map(({source,newer})=>({source,newer,
  verb:selected.value.type==='decision'?'Cites':'Based on',sourceLabel:nodeLabel(source),newerLabel:nodeLabel(newer),
  note:data.value.nodes.find(node=>node.id===newer)?.changeNote||''})))
// Drawer titles stay on one line. A title that doesn't fit shows in full as a tooltip.
const titleClipped=ref(false),titleTip=ref(null)
const isClipped=el=>!!el&&el.scrollWidth>el.clientWidth+1
function showTitle(event){const el=event.currentTarget;titleClipped.value=isClipped(el);if(!titleClipped.value)return;const box=el.getBoundingClientRect();titleTip.value={top:Math.round(box.bottom+8)+'px',left:Math.round(box.left)+'px'}}
const hideTitle=()=>{titleTip.value=null}
const groups=computed(()=>Object.entries(matches.value.reduce((all,node)=>{const key=node.type==='item'?(node.workType||'Other work'):titles[node.type];(all[key]||=[]).push(node);return all},{})).sort(([a],[b])=>{const order=['Research','Plan','Feature','Decisions','Documents'];const ai=order.indexOf(a),bi=order.indexOf(b);return (ai<0?99:ai)-(bi<0?99:bi)||a.localeCompare(b)}))
const selected=computed(()=>data.value.nodes.find(node=>node.id===selectedId.value))
// The goal a record serves: an item's own Goal link, or for a decision or document, its item's.
const selectedGoals=computed(()=>{const n=selected.value;if(!n)return [];if(n.goal)return [n.goal];const ids=new Set([n.pipelineId,...connectedNodes.value.filter(c=>c.type==='item').map(c=>c.pipelineId)].filter(Boolean));const seen={};return data.value.nodes.filter(i=>i.type==='item'&&ids.has(i.pipelineId)&&i.goal&&!seen[i.goal.id]&&(seen[i.goal.id]=1)).map(i=>i.goal)})
const connectedEdges=computed(()=>data.value.edges.filter(edge=>edge.source===selectedId.value||edge.target===selectedId.value))
const connectedNodes=computed(()=>{const ids=new Set([selectedId.value]);connectedEdges.value.forEach(edge=>{ids.add(edge.source);ids.add(edge.target)});return data.value.nodes.filter(node=>ids.has(node.id))})
let previousFocus=null
function open(id){previousFocus=document.activeElement;selectedId.value=id;nextTick(()=>closeButton.value?.focus())}
function close(){selectedId.value='';nextTick(()=>previousFocus?.focus?.())}
// Opened from elsewhere: a row on the Documents page, or "Trace in Knowledge" on a decision or Pipeline item.
function openRecord(id){
  if(data.value.nodes.some(n=>n.id===id)){open(id);return}
  if(!loading.value)toast.error('That record is not in Knowledge yet. Refresh to update it.')
  else pendingOpen=id
}
let pendingOpen=''
watch(()=>props.focusId,id=>{if(id)openRecord(id)},{immediate:true})
// The drawer's Document graph section reads the Document Index's sync columns once, when a document opens.
const graph=ref(null),graphBusy=ref(false)
const graphRow=computed(()=>selected.value?.type==='document'?(graph.value?.rows||[]).find(r=>'document:'+r.id===selected.value.id)||null:null)
async function loadGraph(){try{graph.value=await call('getGraphSync')}catch(e){toast.error(errorText(e))}}
// The Entities and Documents cards above the Records list, each with a short live preview. Both read
// what those pages read (the entity map tabs and the Document Index's sync columns); a failure just
// leaves the card without numbers.
const entityMap=ref(null)
async function loadSummaries(){
  const [map,sync]=await Promise.allSettled([loadEntityMap(call),call('getGraphSync')])
  if(map.status==='fulfilled')entityMap.value=map.value
  if(sync.status==='fulfilled')graph.value=sync.value
}
watch(view,v=>{if(v==='records')loadSummaries()})
const entityCard=computed(()=>{
  const m=entityMap.value;if(!m)return null
  const counts={};(m.nodes||[]).forEach(n=>{counts[n.bucket]=(counts[n.bucket]||0)+1})
  const types=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([t],i)=>TYPE_COLOURS[t]||SPARE[i%SPARE.length]).slice(0,8)
  const n=(m.nodes||[]).length,links=(m.links||[]).length
  const line=!n?'No entities yet. Sync documents first.':n+(n===1?' entity':' entities')+' · '+(m.hasLinks?links+(links===1?' relationship':' relationships'):'relationships not loaded')
  return {types,line}
})
const docCard=computed(()=>{
  const rows=graph.value?.rows;if(!rows)return null
  const all=rows.length||1,synced=rows.filter(r=>r.included&&r.status==='synced').length,problems=rows.filter(graphProblem).length
  const waiting=rows.filter(r=>r.included&&r.status!=='synced'&&!graphProblem(r)).length
  return {total:rows.length,synced,waiting,problems,parts:[[synced,'#6fcf8a'],[waiting,'#a99cf0'],[problems,'#f08080']].map(([v,c])=>({w:v/all*100,c}))}
})
watch(()=>selected.value?.type,t=>{if(t==='document'&&!graph.value)loadGraph()})
async function setGraphInclusion(include){
  const row=graphRow.value;if(!row)return
  graphBusy.value=true
  try{
    graph.value=await call('setGraphInclusion',{ids:[row.id],include})
    toast.success((include?'Included':'Skipped')+'. The next sync applies it.')
    if(view.value==='documents')sub.value?.load()
  }catch(e){toast.error(errorText(e))}
  finally{graphBusy.value=false}
}
function onKeydown(event){if(!selectedId.value)return;if(event.key==='Escape'){event.preventDefault();close();return}if(event.key!=='Tab')return;const focusables=[...drawer.value.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')];const first=focusables[0],last=focusables.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
watch(()=>props.searchQuery,()=>{groupLimits.value={}})
async function load(fresh=false){const existing=getCachedView('knowledge');loading.value=!existing;refreshing.value=!!existing;error.value='';try{const result=await loadKnowledge(call,fresh);data.value=result;setCachedView('knowledge',result);if(pendingOpen){const id=pendingOpen;pendingOpen='';openRecord(id)}if(selectedId.value&&!result.nodes.some(node=>node.id===selectedId.value))selectedId.value=''}catch(e){error.value=e?.message||String(e)||'Could not load workspace relationships.';toast.error(error.value,{action:{label:'Try again',run:()=>load(true)}})}finally{loading.value=false;refreshing.value=false}}
// Phones: Entities and Documents have their own dock, with their filters.
const dock=computed(()=>[
  {label:'Entities',icon:PhGraph,run:()=>emit('page','entities')},
  {label:'Documents',icon:PhFiles,run:()=>emit('page','documents')},
  {label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},
  {label:'Refresh',icon:PhArrowClockwise,disabled:loading.value||refreshing.value,run:()=>{load(true);loadSummaries()}}])
onMounted(()=>{document.addEventListener('keydown',onKeydown);load(false);loadSummaries()})
onUnmounted(()=>document.removeEventListener('keydown',onKeydown))
watch(()=>selected.value?.id,()=>{titleTip.value=null;nextTick(()=>{titleClipped.value=isClipped(document.querySelector('.knowledge-drawer-title'))})})
</script>

<template>
<div><SecondaryBar :title="view==='records'?'Knowledge':viewInfo[1]" :subtitle="viewInfo[2]" :back="view==='records'?'':'Back to Records'" @back="emit('page','')"><span v-if="!loading && view==='records'" class="secondary-section-label">{{matches.length}} {{matches.length===1?'record':'records'}}</span><span id="kn-bar-slot" class="kn-bar-slot"></span><IconAction label="Refresh" :disabled="loading || refreshing" @click="view==='records' ? (load(true),loadSummaries()) : sub?.load()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <section class="knowledge-page page-content" :class="{'workspace-list-page':view!=='records'}">
    <Transition name="kn-swap" mode="out-in">
    <EntityMap v-if="view==='entities'" ref="sub" key="entities" :search-query="searchQuery" @navigate="emit('navigate',$event)"/>
    <KnowledgeSync v-else-if="view==='documents'" ref="sub" key="documents" :search-query="searchQuery" @navigate="emit('navigate',$event)" @open-record="openRecord"/>
    <div v-else key="records">
    <nav class="kn-entry" aria-label="More in Knowledge">
      <button type="button" class="kn-tile" @click="emit('page','entities')">
        <span class="kn-tile-main"><b>Entities</b><span class="kn-tile-why">The companies, tools, markets and audiences your documents mention, and how they relate.</span>
          <span class="kn-tile-viz"><span v-if="entityCard?.types.length" class="kn-dots" aria-hidden="true"><i v-for="(c,i) in entityCard.types" :key="i" :style="{background:c}"></i></span>{{entityCard?.line || 'Loading…'}}</span></span>
        <PhArrowRight :size="18" class="kn-tile-go" aria-hidden="true"/></button>
      <button type="button" class="kn-tile" :class="{'has-problems':docCard?.problems}" @click="emit('page','documents')">
        <span class="kn-tile-main"><b>Documents</b><span class="kn-tile-why">Every document in the Document Index. Choose which go into the document graph, and sync them.</span>
          <span class="kn-tile-viz"><template v-if="docCard"><span class="kn-prog" aria-hidden="true"><i v-for="(p,i) in docCard.parts" :key="i" :style="{width:p.w+'%',background:p.c}"></i></span>{{docCard.synced}} of {{docCard.total}} in the graph<template v-if="docCard.waiting"> · {{docCard.waiting}} waiting</template><span v-if="docCard.problems" class="kn-alert"> · {{docCard.problems}} {{docCard.problems===1?'problem':'problems'}}</span></template><template v-else>Loading…</template></span></span>
        <PhArrowRight :size="18" class="kn-tile-go" aria-hidden="true"/></button>
    </nav>
    <p v-if="olderCount" class="knowledge-warning kn-older" role="status"><span>{{olderCount}} {{olderCount===1?'record is':'records are'}} built on a document that now has a newer version.</span><BaseButton :aria-pressed="olderOnly" @click="olderOnly=!olderOnly">{{olderOnly?'Show all records':'Show them'}}</BaseButton></p>
    <EmptyState v-if="error && !data.nodes.length && !loading" title="Knowledge could not load" description="The notification has the details."><BaseButton @click="load(true)">Try again</BaseButton></EmptyState>
    <p v-if="refreshing" class="hint" role="status">Updating relationships…</p>
    <LoadingState v-if="loading" label="Loading workspace relationships…" />
    <template v-else>
      <p v-for="warning in data.warnings" :key="warning" class="knowledge-warning" role="status">{{warning}}</p>
      <EmptyState v-if="!data.nodes.length && !error" title="No linked records yet" description="Pipeline, Decision Register, and Document Index records will appear here as they become available." />
      <template v-else>
        <template v-if="isMobile"><h2 class="ph-h">Records</h2><PhoneGroup v-for="[group,nodes] in groups" :key="group" v-slot="{item:node}" :name="group" :items="nodes" :open="!isCollapsed(group)" :force="!!searchQuery.trim() || olderOnly" @toggle="toggleGroup(group)"><PhoneRow :title="node.label" :detail="[node.type==='decision' ? 'Decision '+node.id.replace(/^[^:]+:/,'') : node.id.replace(/^[^:]+:/,node.type==='item' ? '#' : ''),node.status].filter(Boolean).join(', ')" :badge="node.olderSources?.length ? 'Older source' : ''" tone="attention" @click="open(node.id)"/></PhoneGroup></template>
        <section v-for="[group,nodes] in isMobile ? [] : groups" :key="group" class="knowledge-group"><button class="knowledge-group-heading" type="button" :aria-expanded="!isCollapsed(group)" @click="toggleGroup(group)"><span><PhCaretRight v-if="isCollapsed(group)" :size="17" aria-hidden="true"/><PhCaretDown v-else :size="17" aria-hidden="true"/>{{group}}</span><span class="secondary-count">{{nodes.length}}</span></button><template v-if="!isCollapsed(group)"><button v-for="node in nodes.slice(0,groupLimits[group]||8)" :key="node.id" type="button" class="knowledge-record" @click="open(node.id)"><span class="knowledge-record-icon" aria-hidden="true"><PhDiamondsFour v-if="node.type==='decision'" :size="19"/><PhFileText v-else :size="19"/></span><span class="knowledge-record-main"><strong>{{node.label}}</strong><span class="knowledge-record-chips"><MetaChip :value="node.type==='document'?(node.documentType||'Document'):titles[node.type]"/><MetaChip :value="node.id.replace(/^[^:]+:/,'#')" tone="id"/><MetaChip v-if="node.status" :value="node.status" tone="status"/><MetaChip v-if="node.olderSources?.length" value="Older source" tone="status"/><MetaChip v-if="node.replacedBy" :value="'Replaced by '+shortId(node.replacedBy)"/><MetaChip v-if="node.waitingOn?.length" :value="'Waiting on #'+node.waitingOn.join(', #')" tone="status"/></span></span><PhArrowUpRight :size="18" class="knowledge-record-arrow" aria-hidden="true"/></button><div v-if="nodes.length>(groupLimits[group]||8)" class="show-more"><BaseButton @click="groupLimits[group]=(groupLimits[group]||8)+12">Show more · {{nodes.length-(groupLimits[group]||8)}} remaining</BaseButton></div></template></section>
        <EmptyState v-if="!matches.length" title="No matching records" description="Try another search term." />
      </template>
    </template>
    </div>
    </Transition>
  </section>
  <MobileDock v-if="view==='records'" label="Knowledge options" :actions="dock"/>
  <div v-if="selected" class="knowledge-drawer-layer"><button type="button" class="knowledge-drawer-backdrop" aria-label="Close record details" @click="close"></button><aside ref="drawer" class="knowledge-drawer" role="dialog" aria-modal="true" :aria-label="selected.label"><div class="knowledge-drawer-head"><div><span class="eyebrow">{{titles[selected.type]}} · {{selected.id}}</span><h2 class="knowledge-drawer-title" :class="{'is-clipped':titleClipped}" :title="null" :aria-describedby="titleTip ? 'knowledge-title-tip' : undefined" :tabindex="titleClipped ? 0 : undefined" @mouseenter="showTitle" @mouseleave="hideTitle" @focus="showTitle" @blur="hideTitle">{{selected.label}}</h2><span v-if="titleTip" id="knowledge-title-tip" class="knowledge-title-tip" role="tooltip" :style="titleTip">{{selected.label}}</span></div><button ref="closeButton" class="knowledge-drawer-close" type="button" aria-label="Close record details" @click="close"><PhX :size="20" aria-hidden="true"/></button></div><div class="knowledge-drawer-body"><div class="knowledge-record-chips"><MetaChip v-if="selected.status" :value="selected.status" tone="status"/><MetaChip v-if="selected.workType" :value="selected.workType"/><MetaChip v-if="selected.documentType" :value="selected.documentType"/><MetaChip v-if="selected.olderSources?.length" value="Older source" tone="status"/></div><div class="knowledge-drawer-links"><a v-if="safeLink(selected.url)" :href="selected.url" target="_blank" rel="noopener">Open source <PhArrowUpRight :size="15" aria-hidden="true"/></a><BaseButton v-if="selected.type==='item'" @click="emit('open-item',String(selected.pipelineId||selected.id.replace(/^item:/,'')))">Open Pipeline item</BaseButton><BaseButton v-if="selected.type==='decision'" @click="emit('open-decision',String(selected.recordId||selected.id.replace(/^decision:/,'')))">Open decision</BaseButton></div><p v-for="g in selectedGoals" :key="g.id" class="kn-goal-line">Goal: <b>{{g.name}}</b> <span class="kn-goal-tool">{{g.tool}}</span> <button type="button" class="kn-goal-trace" @click="emit('navigate','Goals','trace-'+g.id)">Trace the goal →</button></p><div v-for="o in olderNotes" :key="o.source" class="knowledge-warning kn-older-note" role="status"><p>{{o.verb}} <b>{{o.sourceLabel}}</b> ({{shortId(o.source)}}), which has been replaced by <b>{{o.newerLabel}}</b> ({{shortId(o.newer)}}).<template v-if="o.note"> <em>What changed:</em> {{o.note}}</template></p><BaseButton @click="selectedId=o.newer">Open {{shortId(o.newer)}}</BaseButton></div><section v-if="selected.type==='document'" class="kn-graph" aria-label="Document graph"><h3>Document graph</h3>
  <p v-if="!graph" class="muted">Checking the Document Index…</p>
  <p v-else-if="!graphRow" class="muted">This document has no Document Index row to sync.</p>
  <div v-else class="kn-graph-row"><span class="kn-graph-status" :class="statusOf(graphRow)[1]"><i aria-hidden="true"></i>{{statusOf(graphRow)[0]}}<small v-if="graphPending(graphRow)">{{graphRow.included?'added':'removed'}} on the next sync</small><small v-else-if="graphRow.status==='synced' && graphRow.revision">revision {{graphRow.revision}}</small></span>
    <BaseButton :disabled="graphBusy" @click="setGraphInclusion(!graphRow.included)"><PhMinus v-if="graphRow.included" :size="15" aria-hidden="true"/><PhCheck v-else :size="15" aria-hidden="true"/> {{graphRow.included?'Skip':'Include'}}</BaseButton></div>
</section><section v-if="selected.type==='document' && (selected.supersedes || selected.replacedBy)" class="kn-versions" aria-label="Versions"><h3>Versions</h3>
  <div v-if="selected.replacedBy" class="kn-graph-row"><span class="kn-graph-status warn"><i aria-hidden="true"></i>Replaced by {{nodeLabel(selected.replacedBy)}} ({{shortId(selected.replacedBy)}})<small>Agents cite the newer version, and this one stays for history.</small></span><BaseButton @click="selectedId=selected.replacedBy">Open newest</BaseButton></div>
  <div v-else class="kn-graph-row"><span class="kn-graph-status ok"><i aria-hidden="true"></i>This is the newest version</span></div>
  <div v-if="selected.supersedes" class="kn-graph-row"><span class="kn-graph-status"><i aria-hidden="true"></i>Replaces {{nodeLabel(selected.supersedes)}} ({{shortId(selected.supersedes)}})<small v-if="selected.changeNote">What changed: {{selected.changeNote}}</small><small v-else>No change note in the Document Index.</small></span><BaseButton @click="selectedId=selected.supersedes">Open older</BaseButton></div>
</section><h3>{{isMobile ? 'Linked to' : 'Recorded relationships'}}</h3><p v-if="!connectedEdges.length" class="muted">Not linked to any Pipeline item, decision or other document yet.</p><p v-else-if="!isMobile" class="muted">{{connectedEdges.length}} {{connectedEdges.length===1?'link':'links'}}. Select a node to explore its connections.</p><template v-if="isMobile"><PhoneRow v-for="(edge,index) in connectedEdges" :key="index" :title="nodeLabel(edge.source===selectedId ? edge.target : edge.source)" :detail="edge.label" @click="selectedId=edge.source===selectedId ? edge.target : edge.source"/></template><KnowledgeLaneGraph v-if="!isMobile && connectedEdges.length" :nodes="connectedNodes" :edges="connectedEdges" :selected-id="selectedId" @select="selectedId=$event"/><ul v-if="!isMobile" class="knowledge-edge-list"><li v-for="(edge,index) in connectedEdges" :key="index">{{edge.label}} · {{data.nodes.find(node=>node.id===(edge.source===selectedId?edge.target:edge.source))?.label||'Linked record'}}</li></ul></div></aside></div>
</div>
</template>

<style scoped>
.knowledge-page{max-width:none;padding:25px 34px 70px}.knowledge-view-tabs{display:flex;gap:8px;margin-bottom:20px}.knowledge-view-tabs button[aria-pressed=true]{background:#f5f5f5;color:#17171b;border-color:#fff}.knowledge-count{color:#b7b7bf;font-size:12px}.knowledge-group{border:1px solid #36363d;border-radius:10px;background:#1a1a1e;margin:15px 0;overflow:hidden}.knowledge-group h2{display:flex;justify-content:space-between;margin:0;padding:13px 17px;background:#242429;font-size:13px}.knowledge-group h2 span{color:#aeb0ba}.knowledge-record{width:100%;display:grid;grid-template-columns:34px minmax(0,1fr) 20px;align-items:center;gap:12px;padding:15px 18px;background:transparent;color:#f0f0f3;text-align:left;border:0;border-top:1px solid #34343b}.knowledge-record:hover,.knowledge-record:focus-visible{background:#28282e}.knowledge-record-icon{width:30px;height:30px;border:1px solid #4d4d55;border-radius:6px;display:grid;place-items:center}.knowledge-record-main{min-width:0}.knowledge-record-main strong{display:block;line-height:1.45}.knowledge-record-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}.knowledge-record-arrow{color:#bdbdc5}.knowledge-warning{padding:12px;margin-bottom:10px;background:#423629;color:#e6cd9b;border-radius:7px}.knowledge-drawer-body h3{font-size:14px;margin:25px 0 8px}.knowledge-drawer-body p{font-size:12px}.knowledge-drawer-links{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:19px}.knowledge-drawer-links a{font-size:12px}.kn-goal-line{margin:14px 0 0;font-size:12.5px!important;color:#d0d0d8}.kn-goal-tool{color:#8e8e98;font-size:11.5px}.kn-goal-trace{padding:0;border:0;background:none;color:#d8ccff;text-decoration:underline;text-decoration-color:#5b4f86;text-underline-offset:3px;font:inherit;font-size:12px;cursor:pointer}.knowledge-edge-list{color:#bfc1c8;font-size:12px;line-height:1.6;padding-left:18px}@media(max-width:600px){.knowledge-page{padding:18px 16px 50px}}
.knowledge-group{border:0;border-bottom:1px solid #3a3a42;border-radius:0;background:transparent;margin:0;overflow:visible}.knowledge-group-heading{width:100%;display:flex;justify-content:space-between;align-items:center;padding:12px 8px;background:transparent;border:0;border-bottom:1px solid #3a3a42;color:#f0f0f3;text-align:left;font-size:14px;font-weight:700}.knowledge-group-heading>span:first-child{display:inline-flex;align-items:center;gap:9px}.knowledge-record{border-top:0;border-bottom:1px solid #303037;padding:14px 10px}.knowledge-record:last-of-type{border-bottom:0}.knowledge-record-icon{border:0;width:24px;height:24px}.knowledge-record-main strong{font-size:13px}.knowledge-record-chips{margin-top:6px}
.kn-entry{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:18px}
.kn-tile{display:flex;align-items:center;gap:14px;min-width:0;padding:14px 16px;border:1px solid #34343c;border-radius:12px;background:#1a1a1e;color:#e4e4e7;text-align:left}
.kn-tile:hover,.kn-tile:focus-visible{border-color:#8f86c9;background:#202027;outline:none}
.kn-tile.has-problems{border-color:#6b3a3a}
.kn-tile-main{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}
.kn-tile-main b{font-size:14px;color:#f0f0f3}
.kn-tile-why{color:#a4a4af;font-size:12px;line-height:1.45}
.kn-tile-viz{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin-top:6px;color:#bbbcc5;font-size:11.5px}
.kn-dots{display:flex;gap:3px}.kn-dots i{width:9px;height:9px;border-radius:50%}
.kn-prog{display:flex;width:160px;height:6px;overflow:hidden;border-radius:3px;background:#2a2a30}.kn-prog i{display:block;height:100%}
.kn-alert{color:#f0a0a0;font-weight:600}
.kn-tile-go{flex:none;color:#a4a4af;transition:transform .15s}.kn-tile:hover .kn-tile-go{transform:translateX(3px);color:#fff}
@media(max-width:760px){.kn-entry{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.kn-tile-go{transition:none}}
.kn-older{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.kn-older-note{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:16px 0 0}.kn-older-note p{margin:0;flex:1;min-width:220px;line-height:1.55}
.kn-versions{display:grid;gap:8px}.kn-versions h3{margin-bottom:0}
.kn-graph-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border:1px solid #34343c;border-radius:10px;background:#1a1a1e}
.kn-graph-status{display:flex;flex-wrap:wrap;align-items:center;gap:2px 7px;font-size:12.5px;color:#c9c9d0}
.kn-graph-status i{width:8px;height:8px;border-radius:50%;background:#6a6a74}
.kn-graph-status small{flex-basis:100%;padding-left:15px;color:#8e8e98;font-size:11px}
.kn-graph-status.ok i{background:#6fcf8a}.kn-graph-status.warn i{background:#f0d27a}.kn-graph-status.warn{color:#f0d27a}.kn-graph-status.bad i{background:#f08080}.kn-graph-status.bad{color:#f0a0a0}.kn-graph-status.wait i{background:#a99cf0}
.kn-swap-leave-active{transition:opacity .18s ease,transform .18s ease}.kn-swap-enter-active{transition:opacity .25s ease .08s,transform .25s ease .08s}
.kn-swap-leave-to{opacity:0;transform:translateY(4px)}.kn-swap-enter-from{opacity:0;transform:translateY(-4px)}
@media(prefers-reduced-motion:reduce){.kn-swap-enter-active,.kn-swap-leave-active{transition:none}}
</style>
