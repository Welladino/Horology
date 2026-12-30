<script setup>
// One record's details over the page: what it links to, its goal and artifacts, and a document's place in the document graph.
// Knowledge opens it from a row. An item or decision page opens it on top of itself, with `here` naming the page's record.
import {computed,nextTick,onMounted,onUnmounted,ref,watch} from 'vue'
import {PhArrowUpRight,PhCheck,PhMinus,PhX} from '@phosphor-icons/vue'
import {call,safeLink} from '../../features/api'
import {pending as graphPending,statusOf} from '../../features/graphSync'
import {links} from '../../composables/useLinks'
import {isMobile} from '../../composables/useMobile'
import {errorText,toast} from '../../composables/useToasts'
import BaseButton from '../ui/BaseButton.vue'
import LoadingState from '../ui/LoadingState.vue'
import MetaChip from '../ui/MetaChip.vue'
import PhoneRow from '../mobile/PhoneRow.vue'
import KnowledgeLaneGraph from './KnowledgeLaneGraph.vue'
// `data` is null while the records load.
const props=defineProps({data:Object,here:{type:String,default:''}})
const emit=defineEmits(['open-item','open-decision','navigate','synced'])
const selectedId=defineModel({type:String,required:true})
const data=computed(()=>props.data||{nodes:[],edges:[]})
const titles={item:'Pipeline',decision:'Decisions',document:'Documents'},closeButton=ref(null),drawer=ref(null)
const selected=computed(()=>data.value.nodes.find(node=>node.id===selectedId.value))
const shortId=id=>String(id||'').replace(/^[^:]+:/,'#')
const nodeLabel=id=>data.value.nodes.find(node=>node.id===id)?.label||'Linked record'
// What the selected record is built on that now has a newer version, with that version's change note.
const olderNotes=computed(()=>(selected.value?.olderSources||[]).map(({source,newer})=>({source,newer,
  verb:selected.value.type==='decision'?'Cites':'Based on',sourceLabel:nodeLabel(source),newerLabel:nodeLabel(newer),
  note:data.value.nodes.find(node=>node.id===newer)?.changeNote||''})))
// Drawer titles stay on one line. A title that doesn't fit shows in full as a tooltip.
const titleClipped=ref(false),titleTip=ref(null)
const isClipped=el=>!!el&&el.scrollWidth>el.clientWidth+1
function showTitle(event){const el=event.currentTarget;titleClipped.value=isClipped(el);if(!titleClipped.value)return;const box=el.getBoundingClientRect();titleTip.value={top:Math.round(box.bottom+8)+'px',left:Math.round(box.left)+'px'}}
const hideTitle=()=>{titleTip.value=null}
// The goal a record serves: an item's own Goal link, or for a decision or document, its item's.
const selectedGoals=computed(()=>{const n=selected.value;if(!n)return [];if(n.goal)return [n.goal];const ids=new Set([n.pipelineId,...connectedNodes.value.filter(c=>c.type==='item').map(c=>c.pipelineId)].filter(Boolean));const seen={};return data.value.nodes.filter(i=>i.type==='item'&&ids.has(i.pipelineId)&&i.goal&&!seen[i.goal.id]&&(seen[i.goal.id]=1)).map(i=>i.goal)})
const connectedEdges=computed(()=>data.value.edges.filter(edge=>edge.source===selectedId.value||edge.target===selectedId.value))
const connectedNodes=computed(()=>{const ids=new Set([selectedId.value]);connectedEdges.value.forEach(edge=>{ids.add(edge.source);ids.add(edge.target)});return data.value.nodes.filter(node=>ids.has(node.id))})
// Artifacts made for the selected record: an item's own, or for a decision or document, its items'.
const selectedPages=computed(()=>{const n=selected.value;if(!n||!links.value)return [];const ids=n.type==='document'?links.value.itemsOf(n.id).map(i=>i.pipelineId):[n.pipelineId];return [...new Set(ids.flatMap(id=>links.value.item(id).pages))]})
const previousFocus=document.activeElement
function close(){selectedId.value=''}
// The drawer's Document graph section reads the Document Index's sync columns each time a document opens.
const graph=ref(null),graphBusy=ref(false)
const graphRow=computed(()=>selected.value?.type==='document'?(graph.value?.rows||[]).find(r=>'document:'+r.id===selected.value.id)||null:null)
async function loadGraph(){try{graph.value=await call('getGraphSync')}catch(e){toast.error(errorText(e))}}
watch(()=>selected.value?.id,()=>{if(selected.value?.type==='document')loadGraph()},{immediate:true})
async function setGraphInclusion(include){
  const row=graphRow.value;if(!row)return
  graphBusy.value=true
  try{
    graph.value=await call('setGraphInclusion',{ids:[row.id],include})
    toast.success((include?'Included':'Skipped')+'. The next sync applies it.')
    emit('synced')
  }catch(e){toast.error(errorText(e))}
  finally{graphBusy.value=false}
}
function onKeydown(event){if(!selectedId.value)return;if(event.key==='Escape'){event.preventDefault();close();return}if(event.key!=='Tab')return;const focusables=[...drawer.value.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')];const first=focusables[0],last=focusables.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
watch(()=>selected.value?.id,()=>{titleTip.value=null;nextTick(()=>{titleClipped.value=isClipped(document.querySelector('.knowledge-drawer-title'))})},{immediate:true})
onMounted(()=>{document.addEventListener('keydown',onKeydown);nextTick(()=>closeButton.value?.focus())})
onUnmounted(()=>{document.removeEventListener('keydown',onKeydown);if(previousFocus?.isConnected)previousFocus.focus?.()})
</script>

<template>
<div class="knowledge-drawer-layer"><button type="button" class="knowledge-drawer-backdrop" aria-label="Close record details" @click="close"></button><aside ref="drawer" class="knowledge-drawer" role="dialog" aria-modal="true" :aria-label="selected ? selected.label : 'Record'"><template v-if="selected"><div class="knowledge-drawer-head"><div><span class="eyebrow">{{titles[selected.type]}} · {{selected.id}}</span><h2 class="knowledge-drawer-title" :class="{'is-clipped':titleClipped}" :title="null" :aria-describedby="titleTip ? 'knowledge-title-tip' : undefined" :tabindex="titleClipped ? 0 : undefined" @mouseenter="showTitle" @mouseleave="hideTitle" @focus="showTitle" @blur="hideTitle">{{selected.label}}</h2><span v-if="titleTip" id="knowledge-title-tip" class="knowledge-title-tip" role="tooltip" :style="titleTip">{{selected.label}}</span></div><button ref="closeButton" class="knowledge-drawer-close" type="button" aria-label="Close record details" @click="close"><PhX :size="20" aria-hidden="true"/></button></div><div class="knowledge-drawer-body"><div class="knowledge-record-chips"><MetaChip v-if="selected.status" :value="selected.status" tone="status"/><MetaChip v-if="selected.workType" :value="selected.workType"/><MetaChip v-if="selected.documentType" :value="selected.documentType"/><MetaChip v-if="selected.olderSources?.length" value="Older source" tone="status"/></div><div class="knowledge-drawer-links"><a v-if="safeLink(selected.url)" class="button" :class="{'button--primary':selected.type==='document'}" :href="selected.url" target="_blank" rel="noopener">Open source <PhArrowUpRight :size="15" aria-hidden="true"/></a><BaseButton v-if="selected.type==='item' && selected.id!==here" variant="primary" @click="emit('open-item',String(selected.pipelineId||selected.id.replace(/^item:/,'')))">Open Pipeline item</BaseButton><BaseButton v-if="selected.type==='decision' && selected.id!==here" variant="primary" @click="emit('open-decision',String(selected.recordId||selected.id.replace(/^decision:/,'')))">Open decision</BaseButton></div><p v-for="g in selectedGoals" :key="g.id" class="kn-goal-line">Goal: <b>{{g.name}}</b> <span class="kn-goal-tool">{{g.tool}}</span> <button type="button" class="kn-goal-trace panel-btn" @click="emit('navigate','Goals','trace-'+g.id)">Trace the goal →</button></p><p v-for="p in selectedPages" :key="p.row" class="kn-goal-line">{{p.type}}: <b>{{p.title}}</b> <a v-if="safeLink(p.url)" class="panel-btn" :href="p.url" target="_blank" rel="noopener">Open page <PhArrowUpRight :size="13" aria-hidden="true"/></a></p><div v-for="o in olderNotes" :key="o.source" class="knowledge-warning kn-older-note" role="status"><p>{{o.verb}} <b>{{o.sourceLabel}}</b> ({{shortId(o.source)}}), which has been replaced by <b>{{o.newerLabel}}</b> ({{shortId(o.newer)}}).<template v-if="o.note"> <em>What changed:</em> {{o.note}}</template></p><BaseButton @click="selectedId=o.newer">Open {{shortId(o.newer)}}</BaseButton></div><section v-if="selected.type==='document'" class="kn-graph" aria-label="Document graph"><h3>Document graph</h3>
  <p v-if="!graph" class="muted">Checking the Document Index…</p>
  <p v-else-if="!graphRow" class="muted">This document has no Document Index row to sync.</p>
  <div v-else class="kn-graph-row"><span class="kn-graph-status" :class="statusOf(graphRow)[1]"><i aria-hidden="true"></i>{{statusOf(graphRow)[0]}}<small v-if="graphPending(graphRow)">{{graphRow.included?'added':'removed'}} on the next sync</small><small v-else-if="graphRow.status==='synced' && graphRow.revision">revision {{graphRow.revision}}</small></span>
    <BaseButton :disabled="graphBusy" @click="setGraphInclusion(!graphRow.included)"><PhMinus v-if="graphRow.included" :size="15" aria-hidden="true"/><PhCheck v-else :size="15" aria-hidden="true"/> {{graphRow.included?'Skip':'Include'}}</BaseButton></div>
</section><section v-if="selected.type==='document' && (selected.supersedes || selected.replacedBy)" class="kn-versions" aria-label="Versions"><h3>Versions</h3>
  <div v-if="selected.replacedBy" class="kn-graph-row"><span class="kn-graph-status warn"><i aria-hidden="true"></i>Replaced by {{nodeLabel(selected.replacedBy)}} ({{shortId(selected.replacedBy)}})<small>Agents cite the newer version, and this one stays for history.</small></span><BaseButton @click="selectedId=selected.replacedBy">Open newest</BaseButton></div>
  <div v-else class="kn-graph-row"><span class="kn-graph-status ok"><i aria-hidden="true"></i>This is the newest version</span></div>
  <div v-if="selected.supersedes" class="kn-graph-row"><span class="kn-graph-status"><i aria-hidden="true"></i>Replaces {{nodeLabel(selected.supersedes)}} ({{shortId(selected.supersedes)}})<small v-if="selected.changeNote">What changed: {{selected.changeNote}}</small><small v-else>No change note in the Document Index.</small></span><BaseButton @click="selectedId=selected.supersedes">Open older</BaseButton></div>
</section><h3>{{isMobile ? 'Linked to' : 'Recorded relationships'}}</h3><p v-if="!connectedEdges.length" class="muted">Not linked to any Pipeline item, decision or other document yet.</p><p v-else-if="!isMobile" class="muted">{{connectedEdges.length}} {{connectedEdges.length===1?'link':'links'}}. Select a node to explore its connections.</p><template v-if="isMobile"><PhoneRow v-for="(edge,index) in connectedEdges" :key="index" :title="nodeLabel(edge.source===selectedId ? edge.target : edge.source)" :detail="edge.label" @click="selectedId=edge.source===selectedId ? edge.target : edge.source"/></template><KnowledgeLaneGraph v-if="!isMobile && connectedEdges.length" :nodes="connectedNodes" :edges="connectedEdges" :selected-id="selectedId" @select="selectedId=$event"/><ul v-if="!isMobile" class="knowledge-edge-list"><li v-for="(edge,index) in connectedEdges" :key="index">{{edge.label}} · {{data.nodes.find(node=>node.id===(edge.source===selectedId?edge.target:edge.source))?.label||'Linked record'}}</li></ul></div></template>
  <template v-else><div class="knowledge-drawer-head"><div><h2 class="knowledge-drawer-title">Loading…</h2></div><button ref="closeButton" class="knowledge-drawer-close" type="button" aria-label="Close record details" @click="close"><PhX :size="20" aria-hidden="true"/></button></div><div class="knowledge-drawer-body"><LoadingState label="Loading this record…"/></div></template></aside></div>
</template>

<style scoped>
.knowledge-warning{padding:12px;margin-bottom:10px;background:#423629;color:#e6cd9b;border-radius:7px}
.knowledge-record-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
.knowledge-drawer-body h3{font-size:14px;margin:25px 0 8px}.knowledge-drawer-body p{font-size:12px}.knowledge-drawer-links{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:19px}.knowledge-drawer-links a{font-size:12px}.kn-goal-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:14px 0 0;font-size:12.5px!important;color:#d0d0d8}.kn-goal-tool{color:#8e8e98;font-size:11.5px}.knowledge-edge-list{color:#bfc1c8;font-size:12px;line-height:1.6;padding-left:18px}
.knowledge-record-chips{margin-top:6px}
.kn-older-note{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:16px 0 0}.kn-older-note p{margin:0;flex:1;min-width:220px;line-height:1.55}
.kn-versions{display:grid;gap:8px}.kn-versions h3{margin-bottom:0}
.kn-graph-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border:1px solid #34343c;border-radius:10px;background:#1a1a1e}
.kn-graph-status{display:flex;flex-wrap:wrap;align-items:center;gap:2px 7px;font-size:12.5px;color:#c9c9d0}
.kn-graph-status i{width:8px;height:8px;border-radius:50%;background:#6a6a74}
.kn-graph-status small{flex-basis:100%;padding-left:15px;color:#8e8e98;font-size:11px}
.kn-graph-status.ok i{background:#6fcf8a}.kn-graph-status.warn i{background:#f0d27a}.kn-graph-status.warn{color:#f0d27a}.kn-graph-status.bad i{background:#f08080}.kn-graph-status.bad{color:#f0a0a0}.kn-graph-status.wait i{background:#a99cf0}
</style>
