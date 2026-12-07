<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/BaseButton.vue'
import TextInput from '../components/TextInput.vue'
import EmptyState from '../components/EmptyState.vue'
import LoadingState from '../components/LoadingState.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
const emit=defineEmits(['open-item','open-decision'])
const initialKnowledge=getCachedView('knowledge')
const data=ref(initialKnowledge||{nodes:[],edges:[],warnings:[]}),loading=ref(!initialKnowledge),refreshing=ref(false),error=ref(''),query=ref(''),selectedId=ref(initialKnowledge?.nodes?.find(n=>n.type==='item')?.id||initialKnowledge?.nodes?.[0]?.id||''),mode=ref('Map'),view=ref('Work'),resultLimit=ref(40)
const kinds=['item','decision','document']
const titles={item:'Pipeline',decision:'Decisions',document:'Documents'}
const viewNodes=computed(()=>data.value.nodes.filter(n=>view.value==='Work'||n.type==='document'))
const matches=computed(()=>viewNodes.value.filter(n=>`${n.label} ${n.id} ${n.status || ''} ${n.workType || ''} ${n.documentType || ''}`.toLowerCase().includes(query.value.toLowerCase())))
const shownMatches=computed(()=>matches.value.slice(0,resultLimit.value))
const groups=computed(()=>Object.entries(shownMatches.value.reduce((all,n)=>{const key=view.value==='Work' ? (n.type==='item' ? n.workType || 'Other work' : titles[n.type]) : n.documentType || 'Other documents';(all[key] ||= []).push(n);return all},{})).sort(([a],[b])=>a.localeCompare(b)))
watch([query,view],()=>{resultLimit.value=40})
const selected=computed(()=>data.value.nodes.find(n=>n.id===selectedId.value))
const documentEdges=computed(()=>{
  const explicit=data.value.edges.filter(e=>e.label?.toLowerCase()==='supersedes' && e.source.startsWith('document:') && e.target.startsWith('document:'))
  const workLinks=data.value.edges.filter(e=>e.label?.toLowerCase()==='document for' && e.source.startsWith('document:') && e.target.startsWith('item:'))
  const related=[];for(let i=0;i<workLinks.length;i++)for(let j=i+1;j<workLinks.length;j++)if(workLinks[i].target===workLinks[j].target && workLinks[i].source!==workLinks[j].source && !explicit.some(e=>[e.source,e.target].includes(workLinks[i].source)&&[e.source,e.target].includes(workLinks[j].source)))related.push({source:workLinks[i].source,target:workLinks[j].source,label:'related to · same Pipeline item'})
  return [...explicit,...related]
})
const activeEdges=computed(()=>view.value==='Work'?data.value.edges:documentEdges.value)
const documentContext=computed(()=>selected.value?.type==='document' ? data.value.edges.filter(e=>e.source===selectedId.value && e.label?.toLowerCase()==='document for').map(e=>({label:'supports work',node:data.value.nodes.find(n=>n.id===e.target)})).concat(data.value.edges.filter(e=>e.target===selectedId.value && e.label?.toLowerCase()==='evidence').map(e=>({label:'supports decision',node:data.value.nodes.find(n=>n.id===e.source)}))).filter(e=>e.node):[])
const neighborhood=computed(()=>{
  if(!selected.value) return []
  const ids=new Set([selectedId.value])
  for(const e of activeEdges.value) {
    if(e.source===selectedId.value) ids.add(e.target)
    if(e.target===selectedId.value) ids.add(e.source)
  }
  return viewNodes.value.filter(n=>ids.has(n.id))
})
const columns=computed(()=>view.value==='Work'?kinds.map(type=>({type,title:titles[type],nodes:neighborhood.value.filter(n=>n.type===type)})):[{type:'document',title:'Documents',nodes:neighborhood.value}])
const height=computed(()=>Math.max(220,Math.max(...columns.value.map(c=>c.nodes.length))*88+50))
const positions=computed(()=>Object.fromEntries(columns.value.flatMap((c,x)=>c.nodes.map((n,y)=>[n.id,{x:20+x*290,y:52+y*88}]))))
const visibleEdges=computed(()=>activeEdges.value.filter(e=>positions.value[e.source]&&positions.value[e.target]))
const relationships=computed(()=>activeEdges.value.filter(e=>e.source===selectedId.value||e.target===selectedId.value).map(e=>({
  ...e,node:data.value.nodes.find(n=>n.id===(e.source===selectedId.value?e.target:e.source))
})).filter(e=>e.node))
async function load(fresh=false){const cached=getCachedView('knowledge');loading.value=!cached;refreshing.value=!!cached;error.value='';try{const result=await call('getWorkspaceKnowledge',{fresh});data.value=result;setCachedView('knowledge',result)
 if(!result.nodes.some(n=>n.id===selectedId.value && (view.value==='Work'||n.type==='document')))selectedId.value=result.nodes.find(n=>view.value==='Documents'?n.type==='document':n.type==='item')?.id||result.nodes[0]?.id||''
}catch(e){error.value=e?.message||String(e)||'Could not load workspace relationships.'}finally{loading.value=false;refreshing.value=false}}
function setView(next){view.value=next;query.value='';selectedId.value=data.value.nodes.find(n=>next==='Documents'?n.type==='document':n.type==='item')?.id||''}
function curve(e){const a=positions.value[e.source],b=positions.value[e.target]; const right=a.x<=b.x;const x1=a.x+(right?244:0),x2=b.x+(right?0:244);return `M ${x1} ${a.y+30} C ${(x1+x2)/2} ${a.y+30}, ${(x1+x2)/2} ${b.y+30}, ${x2} ${b.y+30}`}
onMounted(()=>load(false))
</script>
<template>
<section class="knowledge page-content">
  <div class="knowledge-heading"><div><span class="eyebrow">Connected context</span><h1>Knowledge</h1><p class="muted">Trace the work, the decisions behind it, and the documents that support them.</p></div><BaseButton :disabled="loading || refreshing" @click="load(true)">Refresh knowledge</BaseButton></div>
  <div class="knowledge-view-tabs" role="group" aria-label="Knowledge view"><BaseButton v-for="name in ['Work','Documents']" :key="name" :aria-pressed="view===name" @click="setView(name)">{{name}}</BaseButton></div>
  <div v-if="error" class="alert" role="alert">{{error}} <BaseButton @click="load(true)">Try again</BaseButton></div>
  <p v-if="refreshing" class="hint" role="status">Updating relationships…</p>
  <LoadingState v-if="loading" label="Loading workspace relationships…" />
  <template v-else>
  <p v-for="warning in data.warnings" :key="warning" class="knowledge-warning" role="status">{{warning}}</p>
  <EmptyState v-if="!data.nodes.length && !error" title="No linked records yet" description="Pipeline, Decision Register, and Document Index records will appear here as they become available." />
  <div v-else-if="data.nodes.length" class="knowledge-grid">
    <section class="knowledge-browser" aria-label="Find a record"><label for="knowledge-search">Find a record</label><TextInput id="knowledge-search" v-model="query" type="search" placeholder="Search titles or IDs" /><small>{{matches.length}} records</small>
      <div class="knowledge-results"><div v-for="[group,nodes] in groups" :key="group" class="knowledge-group"><h2>{{group}}</h2><BaseButton v-for="node in nodes" :key="node.id" :aria-pressed="selectedId===node.id" @click="selectedId=node.id"><span class="knowledge-kind" :class="node.type">{{titles[node.type]}} · {{node.id}}</span><strong>{{node.label}}</strong></BaseButton></div><p v-if="!matches.length">No matching records.</p><BaseButton v-if="matches.length>resultLimit" @click="resultLimit+=40">Show more records</BaseButton></div>
    </section>
    <section class="knowledge-main" aria-label="Record relationships">
      <div class="knowledge-toolbar"><span>{{neighborhood.length}} connected records</span><div role="group" aria-label="Relationship view"><BaseButton v-for="view in ['Map','List']" :key="view" :aria-pressed="mode===view" @click="mode=view">{{view}}</BaseButton></div></div>
      <div v-if="mode==='Map'" class="knowledge-canvas" tabindex="0" aria-label="Relationship map; scroll horizontally on small screens">
        <svg :viewBox="`0 0 ${view==='Work'?864:300} ${height}`" :height="height" :width="view==='Work'?864:300" role="group" aria-label="Connected record map">
          <text v-for="(column,i) in columns" :key="column.type" :x="20+i*290" y="24" class="map-heading">{{column.title}}</text>
          <path v-for="(edge,i) in visibleEdges" :key="i" :d="curve(edge)" class="map-edge"><title>{{edge.label}}</title></path>
          <g v-for="node in neighborhood" :key="node.id" :transform="`translate(${positions[node.id].x},${positions[node.id].y})`" role="button" tabindex="0" :aria-label="`${node.label}, ${titles[node.type]}`" :aria-pressed="selectedId===node.id" @click="selectedId=node.id" @keydown.enter.prevent="selectedId=node.id" @keydown.space.prevent="selectedId=node.id" class="map-node" :class="{selected:selectedId===node.id}">
            <title>{{node.label}}</title><rect width="244" height="62" rx="8"/><text x="14" y="20" class="map-id">{{node.id}}</text><text x="14" y="43">{{node.label.length>29 ? node.label.slice(0,28)+'…' : node.label}}</text>
          </g>
        </svg>
      </div>
      <div v-else class="knowledge-relationship-list"><p v-if="!relationships.length">No explicit relationships recorded for this item.</p><BaseButton v-for="(edge,i) in relationships" :key="i" @click="selectedId=edge.node.id"><span>{{edge.label || 'Linked record'}}</span><strong>{{edge.node.label}}</strong><small>{{edge.node.id}}</small></BaseButton></div>
      <div v-if="selected" class="knowledge-inspector"><span class="knowledge-kind" :class="selected.type">{{titles[selected.type]}} · {{selected.id}}</span><h2>{{selected.label}}</h2><p v-if="selected.status">{{selected.status}}</p><p v-if="selected.workType">Work type: {{selected.workType}}</p><p v-if="selected.documentType">Document type: {{selected.documentType}}</p><p>{{relationships.length}} {{relationships.length===1?'connection':'connections'}}. Select a connected record to explore its context.</p><div v-if="view==='Documents' && documentContext.length" class="knowledge-context"><h3>Used by</h3><p v-for="(link,i) in documentContext" :key="i"><strong>{{link.label}}</strong> · {{link.node.label}}</p></div>
        <div class="actions"><a v-if="safeLink(selected.url)" :href="selected.url" target="_blank" rel="noopener">Open source ↗</a><BaseButton v-if="selected.type==='item'" @click="emit('open-item',String(selected.pipelineId || selected.id.replace(/^item:/,'')))">Open Pipeline item</BaseButton><BaseButton v-if="selected.type==='decision'" @click="emit('open-decision',String(selected.recordId || selected.id.replace(/^decision:/,'')))">Open decision</BaseButton></div>
      </div>
    </section>
  </div>
  </template>
</section>
</template>
<style scoped>
.knowledge-heading{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:24px}.knowledge-heading h1{margin:8px 0}.knowledge-grid{display:grid;grid-template-columns:250px minmax(0,1fr);border:1px solid #e0e3e7;border-radius:10px;background:#fff;overflow:hidden}.knowledge-browser{padding:18px;border-right:1px solid #e0e3e7}.knowledge-browser label{display:block;font-size:12px;font-weight:600;margin:0 0 10px}.knowledge-browser>small{display:block;margin:12px 0;color:#7b8089}.knowledge-results{max-height:670px;overflow:auto}.knowledge-results button{display:block;text-align:left;width:100%;padding:12px 10px;margin:3px 0;border:1px solid transparent;background:transparent;border-radius:6px}.knowledge-results button[aria-pressed=true]{background:#f1f2f7;border-color:#d6d8e5}.knowledge-results strong{display:block;font-size:12px;line-height:1.5;font-weight:500;margin-top:5px}.knowledge-kind{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#687287}.knowledge-kind.decision{color:#856333}.knowledge-kind.document{color:#47796a}.knowledge-main{min-width:0}.knowledge-toolbar{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid #e0e3e7;font-size:12px;color:#687287}.knowledge-toolbar button{font-size:12px;padding:5px 12px;border-radius:5px}.knowledge-toolbar button[aria-pressed=true]{background:#eeeff5;color:#343f61}.knowledge-canvas{overflow:auto;max-height:580px;background:#fafbfc;background-image:radial-gradient(#dde1e8 .8px,transparent .8px);background-size:18px 18px;padding:12px 0}.map-edge{fill:none;stroke:#bbc3d3;stroke-width:1.5}.map-heading{font-size:11px;fill:#7a8496;font-family:inherit}.map-node{cursor:pointer;outline:none}.map-node rect{fill:white;stroke:#dce1e8;stroke-width:1}.map-node.selected rect,.map-node:focus rect{stroke:#616d94;stroke-width:2;fill:#f5f6fc}.map-node text{font-size:12px;fill:#303747;font-family:inherit}.map-node .map-id{font-size:10px;fill:#7a8496}.knowledge-inspector{padding:22px;border-top:1px solid #e0e3e7}.knowledge-inspector h2{font-size:18px;margin:10px 0}.knowledge-inspector p{font-size:12px;color:#737b88}.knowledge-inspector a{font-size:12px}.knowledge-inspector button{font-size:12px}.knowledge-relationship-list{padding:18px}.knowledge-relationship-list button{display:block;text-align:left;width:100%;margin:8px 0}.knowledge-relationship-list span,.knowledge-relationship-list small{display:block;font-size:11px;color:#747c89}.knowledge-relationship-list strong{display:block;margin:5px 0;font-size:13px}.knowledge-warning{padding:12px;background:#fbf5e6;color:#7e693d;font-size:12px;border-radius:6px}.knowledge-empty{padding:50px 20px;text-align:center;background:white;border:1px solid #e0e3e7;border-radius:10px}@media(max-width:900px){.knowledge-grid{grid-template-columns:minmax(0,1fr)}.knowledge-browser{border-right:0;border-bottom:1px solid #e0e3e7}.knowledge-results{max-height:200px}.knowledge-heading{align-items:flex-start}.knowledge-heading>button{font-size:12px}.knowledge-toolbar{padding:12px}.knowledge-canvas{max-height:400px}}
.knowledge-view-tabs{display:flex;gap:8px;margin:0 0 18px}.knowledge-view-tabs button[aria-pressed=true]{background:#e4e9e0;color:#344d38;border-color:#ccd8c9}.knowledge-group{margin:18px 0}.knowledge-group h2{margin:0 0 7px;color:#737b72;font-size:11px;letter-spacing:.06em;text-transform:uppercase}.knowledge-context{border-top:1px solid #e8e9e4;padding-top:14px;margin-top:16px}.knowledge-context h3{font-size:12px}.knowledge-context strong{color:#526a54}
.knowledge-grid,.knowledge-browser,.knowledge-main{background:#1a1a1e;border-color:#303036}.knowledge-toolbar,.knowledge-inspector{border-color:#303036;color:#aaaab4}.knowledge-canvas{background:#151518;background-image:radial-gradient(#35353b .8px,transparent .8px)}.knowledge-results button{color:#e8e8ec}.knowledge-results button[aria-pressed=true],.knowledge-toolbar button[aria-pressed=true],.knowledge-view-tabs button[aria-pressed=true]{background:#303047;color:#e2dcff;border-color:#575174}.knowledge-group h2,.knowledge-kind,.knowledge-inspector p,.knowledge-relationship-list span,.knowledge-relationship-list small{color:#aaaab4}.knowledge-inspector h2,.knowledge-relationship-list strong{color:#ececf0}.map-heading,.map-node .map-id{fill:#aaaab4}.map-node rect{fill:#25252a;stroke:#55555e}.map-node text{fill:#ececf0}.map-node.selected rect,.map-node:focus rect{fill:#303047;stroke:#a89cff}.map-edge{stroke:#858095}.knowledge-warning{background:#423629;color:#e6cd9b}.knowledge-context{border-color:#303036}.knowledge-context strong{color:#c8c0ff}
</style>
