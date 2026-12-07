<script setup>
import {computed,nextTick,onMounted,onUnmounted,ref,watch} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/BaseButton.vue'
import EmptyState from '../components/EmptyState.vue'
import LoadingState from '../components/LoadingState.vue'
import SecondaryBar from '../components/SecondaryBar.vue'
import MetaChip from '../components/MetaChip.vue'
import KnowledgeLaneGraph from '../components/KnowledgeLaneGraph.vue'
import {getCachedView,setCachedView} from '../features/viewCache'

const props=defineProps({searchQuery:{type:String,default:''}})
const emit=defineEmits(['open-item','open-decision'])
const cached=getCachedView('knowledge')
const data=ref(cached||{nodes:[],edges:[],warnings:[]}),loading=ref(!cached),refreshing=ref(false),error=ref('')
const selectedId=ref(''),closeButton=ref(null),drawer=ref(null),view=ref('Work'),resultLimit=ref(40)
const titles={item:'Pipeline',decision:'Decisions',document:'Documents'}
const viewNodes=computed(()=>data.value.nodes.filter(node=>view.value==='Work'||node.type==='document'))
const matches=computed(()=>viewNodes.value.filter(node=>`${node.label} ${node.id} ${node.status||''} ${node.workType||''} ${node.documentType||''}`.toLowerCase().includes(props.searchQuery.toLowerCase())))
const shownMatches=computed(()=>matches.value.slice(0,resultLimit.value))
const groups=computed(()=>Object.entries(shownMatches.value.reduce((all,node)=>{const key=view.value==='Documents'?(node.documentType||'Other documents'):node.type==='item'?(node.workType||'Other work'):titles[node.type];(all[key]||=[]).push(node);return all},{})).sort(([a],[b])=>a.localeCompare(b)))
const selected=computed(()=>data.value.nodes.find(node=>node.id===selectedId.value))
const connectedEdges=computed(()=>data.value.edges.filter(edge=>edge.source===selectedId.value||edge.target===selectedId.value))
const connectedNodes=computed(()=>{const ids=new Set([selectedId.value]);connectedEdges.value.forEach(edge=>{ids.add(edge.source);ids.add(edge.target)});return data.value.nodes.filter(node=>ids.has(node.id))})
let previousFocus=null
function open(id){previousFocus=document.activeElement;selectedId.value=id;nextTick(()=>closeButton.value?.focus())}
function close(){selectedId.value='';nextTick(()=>previousFocus?.focus?.())}
function onKeydown(event){if(!selectedId.value)return;if(event.key==='Escape'){event.preventDefault();close();return}if(event.key!=='Tab')return;const focusables=[...drawer.value.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')];const first=focusables[0],last=focusables.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
function setView(next){view.value=next;selectedId.value='';resultLimit.value=40}
watch(()=>props.searchQuery,()=>{resultLimit.value=40})
async function load(fresh=false){const existing=getCachedView('knowledge');loading.value=!existing;refreshing.value=!!existing;error.value='';try{const result=await call('getWorkspaceKnowledge',{fresh});data.value=result;setCachedView('knowledge',result);if(selectedId.value&&!result.nodes.some(node=>node.id===selectedId.value))selectedId.value=''}catch(e){error.value=e?.message||String(e)||'Could not load workspace relationships.'}finally{loading.value=false;refreshing.value=false}}
onMounted(()=>{document.addEventListener('keydown',onKeydown);load(false)})
onUnmounted(()=>document.removeEventListener('keydown',onKeydown))
</script>

<template>
<div><SecondaryBar title="Knowledge" subtitle="Trace work, decisions, and the documents that support them."><BaseButton :disabled="loading || refreshing" @click="load(true)">Refresh</BaseButton></SecondaryBar>
  <section class="knowledge-page page-content">
    <div class="knowledge-view-tabs" role="group" aria-label="Knowledge view"><BaseButton v-for="name in ['Work','Documents']" :key="name" :aria-pressed="view===name" @click="setView(name)">{{name}}</BaseButton></div>
    <div v-if="error" class="alert" role="alert">{{error}} <BaseButton @click="load(true)">Try again</BaseButton></div>
    <p v-if="refreshing" class="hint" role="status">Updating relationships…</p>
    <LoadingState v-if="loading" label="Loading workspace relationships…" />
    <template v-else>
      <p v-for="warning in data.warnings" :key="warning" class="knowledge-warning" role="status">{{warning}}</p>
      <EmptyState v-if="!data.nodes.length && !error" title="No linked records yet" description="Pipeline, Decision Register, and Document Index records will appear here as they become available." />
      <template v-else><p class="knowledge-count">{{matches.length}} {{matches.length===1?'record':'records'}}</p>
        <section v-for="[group,nodes] in groups" :key="group" class="knowledge-group"><h2>{{group}} <span>{{nodes.length}}</span></h2><button v-for="node in nodes" :key="node.id" type="button" class="knowledge-record" @click="open(node.id)"><span class="knowledge-record-icon" aria-hidden="true">{{node.type==='item'?'▤':node.type==='decision'?'◇':'▧'}}</span><span class="knowledge-record-main"><strong>{{node.label}}</strong><span class="knowledge-record-chips"><MetaChip :value="titles[node.type]" tone="domain"/><MetaChip :value="node.id.replace(/^[^:]+:/,'#')" tone="id"/><MetaChip v-if="node.status" :value="node.status" tone="run"/></span></span><span class="knowledge-record-arrow" aria-hidden="true">↗</span></button></section>
        <EmptyState v-if="!matches.length" title="No matching records" description="Try another search term." />
        <div v-if="matches.length>resultLimit" class="show-more"><BaseButton @click="resultLimit+=40">Show more records · {{matches.length-resultLimit}} remaining</BaseButton></div>
      </template>
    </template>
  </section>
  <div v-if="selected" class="knowledge-drawer-layer"><button type="button" class="knowledge-drawer-backdrop" aria-label="Close record details" @click="close"></button><aside ref="drawer" class="knowledge-drawer" role="dialog" aria-modal="true" :aria-label="selected.label"><div class="knowledge-drawer-head"><div><span class="eyebrow">{{titles[selected.type]}} · {{selected.id}}</span><h2>{{selected.label}}</h2></div><button ref="closeButton" class="knowledge-drawer-close" type="button" aria-label="Close record details" @click="close">×</button></div><div class="knowledge-drawer-body"><div class="knowledge-record-chips"><MetaChip v-if="selected.status" :value="selected.status" tone="run"/><MetaChip v-if="selected.workType" :value="selected.workType" tone="domain"/><MetaChip v-if="selected.documentType" :value="selected.documentType" tone="domain"/></div><div class="knowledge-drawer-links"><a v-if="safeLink(selected.url)" :href="selected.url" target="_blank" rel="noopener">Open source ↗</a><BaseButton v-if="selected.type==='item'" @click="emit('open-item',String(selected.pipelineId||selected.id.replace(/^item:/,'')))">Open Pipeline item</BaseButton><BaseButton v-if="selected.type==='decision'" @click="emit('open-decision',String(selected.recordId||selected.id.replace(/^decision:/,'')))">Open decision</BaseButton></div><h3>Recorded relationships</h3><p class="muted">{{connectedEdges.length}} {{connectedEdges.length===1?'link':'links'}}. Select a node to explore its connections.</p><KnowledgeLaneGraph :nodes="connectedNodes" :edges="connectedEdges" :selected-id="selectedId" @select="selectedId=$event"/><ul class="knowledge-edge-list"><li v-for="(edge,index) in connectedEdges" :key="index">{{edge.label}} · {{data.nodes.find(node=>node.id===(edge.source===selectedId?edge.target:edge.source))?.label||'Linked record'}}</li></ul></div></aside></div>
</div>
</template>

<style scoped>
.knowledge-page{max-width:none;padding:25px 34px 70px}.knowledge-view-tabs{display:flex;gap:8px;margin-bottom:20px}.knowledge-view-tabs button[aria-pressed=true]{background:#f5f5f5;color:#17171b;border-color:#fff}.knowledge-count{color:#b7b7bf;font-size:12px}.knowledge-group{border:1px solid #36363d;border-radius:10px;background:#1a1a1e;margin:15px 0;overflow:hidden}.knowledge-group h2{display:flex;justify-content:space-between;margin:0;padding:13px 17px;background:#242429;font-size:13px}.knowledge-group h2 span{color:#aeb0ba}.knowledge-record{width:100%;display:grid;grid-template-columns:34px minmax(0,1fr) 20px;align-items:center;gap:12px;padding:15px 18px;background:transparent;color:#f0f0f3;text-align:left;border:0;border-top:1px solid #34343b}.knowledge-record:hover,.knowledge-record:focus-visible{background:#28282e}.knowledge-record-icon{width:30px;height:30px;border:1px solid #4d4d55;border-radius:6px;display:grid;place-items:center}.knowledge-record-main{min-width:0}.knowledge-record-main strong{display:block;line-height:1.45}.knowledge-record-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}.knowledge-record-arrow{color:#bdbdc5}.knowledge-warning{padding:12px;margin-bottom:10px;background:#423629;color:#e6cd9b;border-radius:7px}.knowledge-drawer-layer{position:fixed;inset:59px 0 0;z-index:28}.knowledge-drawer-backdrop{position:absolute;inset:0;border:0;background:#0009;width:100%}.knowledge-drawer{position:absolute;right:0;top:0;bottom:0;width:min(760px,90vw);overflow:auto;background:#1a1a1e;border-left:1px solid #43434b;box-shadow:-18px 0 45px #0008}.knowledge-drawer-head{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;gap:16px;padding:22px 25px;border-bottom:1px solid #3b3b43;background:#202025}.knowledge-drawer-head h2{font-size:18px;margin:8px 0 0}.knowledge-drawer-close{width:34px;height:34px;flex:none;border:1px solid #55555d;border-radius:7px;background:#2d2d33;color:#fff;font-size:23px}.knowledge-drawer-body{padding:23px 25px 40px}.knowledge-drawer-body h3{font-size:14px;margin:25px 0 8px}.knowledge-drawer-body p{font-size:12px}.knowledge-drawer-links{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:19px}.knowledge-drawer-links a{font-size:12px}.knowledge-edge-list{color:#bfc1c8;font-size:12px;line-height:1.6;padding-left:18px}@media(max-width:600px){.knowledge-page{padding:18px 16px 50px}.knowledge-drawer-layer{inset:54px 0 0}.knowledge-drawer{width:100%}.knowledge-drawer-head,.knowledge-drawer-body{padding-left:17px;padding-right:17px}}
</style>
