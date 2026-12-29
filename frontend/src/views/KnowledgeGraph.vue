<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {call} from '../features/api'
import BaseButton from '../components/ui/BaseButton.vue'
import ListTable from '../components/ui/ListTable.vue'
import {statusTone} from '../features/statusTone'
import EmptyState from '../components/ui/EmptyState.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import PagePanel from '../components/layout/PagePanel.vue'
import PanelButton from '../components/ui/PanelButton.vue'
import IconAction from '../components/ui/IconAction.vue'
import KnowledgeDrawer from '../components/knowledge/KnowledgeDrawer.vue'
import KnowledgeSync from '../components/knowledge/KnowledgeSync.vue'
import EntityMap from '../components/knowledge/EntityMap.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import {loadKnowledge} from '../features/knowledge'
import {needLinks} from '../composables/useLinks'
import {toast} from '../composables/useToasts'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile,searchOpen,toggleSearch} from '../composables/useMobile'
import PhoneGroup from '../components/mobile/PhoneGroup.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {PhInfo,PhFiles,PhMagnifyingGlass,PhGraph,PhTreeStructure,PhArrowClockwise} from '@phosphor-icons/vue'

const props=defineProps({searchQuery:{type:String,default:''},focusId:{type:String,default:''},page:{type:String,default:''},cameFrom:{type:String,default:''}})
const emit=defineEmits(['open-item','open-decision','navigate','page','return'])
// Records: Pipeline items, decisions and documents and how they link. Entities: the map of what the
// document graph found in documents. Documents: which documents go into the graph.
const VIEWS=[['records','Records','Trace work, decisions, and the documents that support them.',PhTreeStructure],['entities','Entities','The companies, products, tools and audiences your documents mention, and how they relate.',PhGraph],['documents','Documents','Every document in the Document Index. Choose which go into the document graph, and sync them.',PhFiles]]
// Records, Entities and Documents each have their own entry in the workspace menu.
const view=computed(()=>VIEWS.some(v=>v[0]===props.page)?props.page:'records')
const viewInfo=computed(()=>VIEWS.find(v=>v[0]===view.value)||VIEWS[0])
const sub=ref(null)
const cached=getCachedView('knowledge')
const data=ref(cached||{nodes:[],edges:[],warnings:[]}),loading=ref(!cached),refreshing=ref(false),error=ref('')
const selectedId=ref(''),collapsed=ref({})
// Groups start open on computers and closed on phones.
const isCollapsed=group=>collapsed.value[group]??isMobile.value
const toggleGroup=group=>{collapsed.value[group]=!isCollapsed(group)}
const titles={item:'Pipeline',decision:'Decisions',document:'Documents'}
const olderOnly=ref(false),infoOpen=ref(false)
const olderCount=computed(()=>data.value.nodes.filter(node=>node.olderSources?.length).length)
watch(olderCount,n=>{if(!n)olderOnly.value=false})
const numbers=computed(()=>{const of=type=>data.value.nodes.filter(node=>node.type===type).length;const total=data.value.nodes.length,shown=matches.value.length;return [['Records',total,shown<total?shown+' shown now':''],['Pipeline items',of('item')],['Decisions',of('decision')],['Documents',of('document')]]})
const matches=computed(()=>data.value.nodes.filter(node=>(!olderOnly.value||node.olderSources?.length)&&`${node.label} ${node.id} ${node.status||''} ${node.workType||''} ${node.documentType||''}`.toLowerCase().includes(props.searchQuery.toLowerCase())))
const shortId=id=>String(id||'').replace(/^[^:]+:/,'#')
const groups=computed(()=>Object.entries(matches.value.reduce((all,node)=>{const key=node.type==='item'?(node.workType||'Other work'):titles[node.type];(all[key]||=[]).push(node);return all},{})).sort(([a],[b])=>{const order=['Research','Plan','Feature','Decisions','Documents'];const ai=order.indexOf(a),bi=order.indexOf(b);return (ai<0?99:ai)-(bi<0?99:bi)||a.localeCompare(b)}))
const selected=computed(()=>data.value.nodes.find(node=>node.id===selectedId.value))
function open(id){selectedId.value=id}
// Opened from elsewhere: a row on the Documents page, or "Trace in Knowledge" on a decision or Pipeline item.
function openRecord(id){
  if(data.value.nodes.some(n=>n.id===id)){open(id);return}
  if(!loading.value)toast.error('That record is not in Knowledge yet. Refresh to update it.')
  else pendingOpen=id
}
let pendingOpen=''
watch(()=>props.focusId,id=>{if(id)openRecord(id)},{immediate:true})
async function load(fresh=false){const existing=getCachedView('knowledge');loading.value=!existing;refreshing.value=!!existing;error.value='';try{const result=await loadKnowledge(call,fresh);data.value=result;setCachedView('knowledge',result);if(pendingOpen){const id=pendingOpen;pendingOpen='';openRecord(id)}if(selectedId.value&&!result.nodes.some(node=>node.id===selectedId.value))selectedId.value=''}catch(e){error.value=e?.message||String(e)||'Could not load workspace relationships.';toast.error(error.value,{action:{label:'Try again',run:()=>load(true)}})}finally{loading.value=false;refreshing.value=false}}
// Phones: Entities and Documents have their own dock, with their filters.
const dock=computed(()=>[
  {label:'Information',icon:PhInfo,count:olderCount.value,countLabel:'to look at',run:()=>{infoOpen.value=true}},
  {label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},
  {label:'Refresh',icon:PhArrowClockwise,disabled:loading.value||refreshing.value,run:()=>load(true)}])
onMounted(()=>{load(false);needLinks()})
</script>

<template>
<div><SecondaryBar :title="viewInfo[1]" :subtitle="viewInfo[2]" :back="view==='records' && cameFrom ? 'Back to '+cameFrom : ''" @back="emit('return')"><BaseButton v-if="view==='records' && olderOnly" @click="olderOnly=false">Show all records</BaseButton><PanelButton v-if="!loading && view==='records'" :open="infoOpen" :alert="!!olderCount" @click="infoOpen=true"/><span id="kn-bar-slot" class="kn-bar-slot"></span><IconAction label="Refresh" :disabled="loading || refreshing" @click="view==='records' ? load(true) : sub?.load()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <section class="knowledge-page page-content" :class="{'workspace-list-page':view!=='records'}">
    <Transition name="kn-swap" mode="out-in">
    <EntityMap v-if="view==='entities'" ref="sub" key="entities" :search-query="searchQuery" @navigate="emit('navigate',$event)"/>
    <KnowledgeSync v-else-if="view==='documents'" ref="sub" key="documents" :search-query="searchQuery" @navigate="emit('navigate',$event)" @open-record="openRecord"/>
    <div v-else key="records">
    <PagePanel v-model:open="infoOpen" title="Records" :subtitle="viewInfo[2]" :numbers="numbers"><template v-if="olderCount" #about><div class="pp-row"><p><b>Older sources</b>{{olderCount}} {{olderCount===1?'record is':'records are'}} built on a document that now has a newer version.</p><BaseButton @click="olderOnly=!olderOnly;infoOpen=false">{{olderOnly?'Show all records':olderCount===1?'Show it':'Show them'}}</BaseButton></div></template></PagePanel>
    <EmptyState v-if="error && !data.nodes.length && !loading" title="Knowledge could not load" description="The notification has the details."><BaseButton @click="load(true)">Try again</BaseButton></EmptyState>
    <p v-if="refreshing" class="hint" role="status">Updating relationships…</p>
    <LoadingState v-if="loading" label="Loading workspace relationships…" />
    <template v-else>
      <p v-for="warning in data.warnings" :key="warning" class="knowledge-warning" role="status">{{warning}}</p>
      <EmptyState v-if="!data.nodes.length && !error" title="No linked records yet" description="Pipeline, Decision Register, and Document Index records will appear here as they become available." />
      <template v-else>
        <template v-if="isMobile"><h2 class="ph-h">Records</h2><PhoneGroup v-for="[group,nodes] in groups" :key="group" v-slot="{item:node}" :name="group" :items="nodes" :open="!isCollapsed(group)" :force="!!searchQuery.trim() || olderOnly" @toggle="toggleGroup(group)"><PhoneRow :title="node.label" :detail="[node.type==='decision' ? 'Decision '+node.id.replace(/^[^:]+:/,'') : node.id.replace(/^[^:]+:/,node.type==='item' ? '#' : ''),node.status].filter(Boolean).join(', ')" :badge="node.olderSources?.length ? 'Older source' : ''" tone="attention" @click="open(node.id)"/></PhoneGroup></template>
        <ListTable v-if="!isMobile && matches.length" :groups="groups" :columns="[['ID',100],['Record'],['Type',190],['Status',175],['Notes',270]]" :row-key="node=>node.id" :open="group=>!isCollapsed(group)" :tone="()=>'muted'" :selected="node=>selectedId===node.id" @toggle="toggleGroup" @pick="node=>open(node.id)" v-slot="{row:node}">
          <td class="wt-id">{{node.type==='document' ? shortId(node.id).slice(1) : shortId(node.id)}}</td>
          <td class="wt-main"><button type="button" class="wt-title" @click.stop="open(node.id)">{{node.label}}</button></td>
          <td>{{node.type==='item' ? node.workType || 'Pipeline item' : node.type==='document' ? node.documentType || 'Document' : 'Decision'}}</td>
          <td><b v-if="node.status" class="wt-chip" :class="'tone-'+statusTone(node.status)">{{node.status}}</b><template v-else>—</template></td>
          <td><span v-if="node.olderSources?.length || node.replacedBy || node.waitingOn?.length" class="wt-notes"><b v-if="node.waitingOn?.length">Waiting on #{{node.waitingOn.join(', #')}}</b><b v-if="node.olderSources?.length">Built on an older version</b><span v-if="node.replacedBy">Replaced by {{shortId(node.replacedBy).slice(1)}}</span></span><template v-else>—</template></td>
        </ListTable>
        <EmptyState v-if="!matches.length" title="No matching records" description="Try another search term." />
      </template>
    </template>
    </div>
    </Transition>
  </section>
  <MobileDock v-if="view==='records'" label="Knowledge options" :actions="dock"/>
  <KnowledgeDrawer v-if="selected" v-model="selectedId" :data="data" @open-item="emit('open-item',$event)" @open-decision="emit('open-decision',$event)" @navigate="(section,id)=>emit('navigate',section,id)" @synced="view==='documents' && sub?.load()"/>
</div>
</template>

<style scoped>
.knowledge-page{max-width:none;padding:25px 34px 70px}.knowledge-view-tabs{display:flex;gap:8px;margin-bottom:20px}.knowledge-view-tabs button[aria-pressed=true]{background:#f5f5f5;color:#17171b;border-color:#fff}.knowledge-count{color:#b7b7bf;font-size:12px}.knowledge-warning{padding:12px;margin-bottom:10px;background:#423629;color:#e6cd9b;border-radius:7px}@media(max-width:600px){.knowledge-page{padding:18px 16px 50px}}
.kn-swap-leave-active{transition:opacity .18s ease,transform .18s ease}.kn-swap-enter-active{transition:opacity .25s ease .08s,transform .25s ease .08s}
.kn-swap-leave-to{opacity:0;transform:translateY(4px)}.kn-swap-enter-from{opacity:0;transform:translateY(-4px)}
@media(prefers-reduced-motion:reduce){.kn-swap-enter-active,.kn-swap-leave-active{transition:none}}
</style>
