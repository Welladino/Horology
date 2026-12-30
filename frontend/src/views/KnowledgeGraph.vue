<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {call} from '../features/api'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import IconAction from '../components/ui/IconAction.vue'
import KnowledgeDrawer from '../components/knowledge/KnowledgeDrawer.vue'
import KnowledgeSync from '../components/knowledge/KnowledgeSync.vue'
import EntityMap from '../components/knowledge/EntityMap.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import {loadKnowledge} from '../features/knowledge'
import {needLinks} from '../composables/useLinks'
import {errorText,toast} from '../composables/useToasts'
import {PhArrowClockwise} from '@phosphor-icons/vue'

const props=defineProps({searchQuery:{type:String,default:''},focusId:{type:String,default:''},page:{type:String,default:''},cameFrom:{type:String,default:''}})
const emit=defineEmits(['open-item','open-decision','navigate','return'])
// Documents: every document by the work it was written for, and which go into the document graph. Entities: the map of
// what the graph found in them. Each has its own entry in the workspace menu.
const VIEWS={documents:['Documents','Every document agents saved, by the work it was written for. Choose which go into the document graph.'],
  entities:['Entities','The companies, products, tools and audiences your documents mention, and how they relate.']}
const view=computed(()=>VIEWS[props.page]?props.page:'documents')
const sub=ref(null)
// The registers' records and their links: they group the documents and fill the trace panel.
const data=ref(getCachedView('knowledge')||null),busy=ref(true),settled=ref(!!data.value)
const selectedId=ref('')
let pendingOpen=''
function openRecord(id){
  if(data.value?.nodes.some(n=>n.id===id)){selectedId.value=id;return}
  if(settled.value&&!busy.value)toast.error('That record is not in the registers yet. Refresh to update it.')
  else pendingOpen=id
}
async function load(fresh=false){
  busy.value=true
  try{
    data.value=await loadKnowledge(call,fresh);setCachedView('knowledge',data.value)
    if(selectedId.value&&!data.value.nodes.some(n=>n.id===selectedId.value))selectedId.value=''
  }catch(e){toast.error(errorText(e),{action:{label:'Try again',run:()=>load(true)}})}
  finally{
    busy.value=false;settled.value=true
    const id=pendingOpen;pendingOpen='';if(id&&data.value)openRecord(id)
  }
}
function refresh(){sub.value?.load();if(view.value==='documents')load(true)}
// Opened from Overview or Back, with the record whose panel to show.
watch(()=>props.focusId,id=>{if(id)openRecord(id)},{immediate:true})
onMounted(()=>{load();needLinks()})
</script>

<template>
<div><SecondaryBar :title="VIEWS[view][0]" :subtitle="VIEWS[view][1]" :back="focusId && cameFrom ? 'Back to '+cameFrom : ''" @back="emit('return')"><span id="kn-bar-slot" class="kn-bar-slot"></span><IconAction label="Refresh" :disabled="busy" @click="refresh"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <section class="knowledge-page page-content workspace-list-page">
    <Transition name="kn-swap" mode="out-in">
    <EntityMap v-if="view==='entities'" ref="sub" key="entities" :search-query="searchQuery" @navigate="emit('navigate',$event)"/>
    <KnowledgeSync v-else ref="sub" key="documents" :search-query="searchQuery" :records="data" :settled="settled" @refresh="refresh" @navigate="emit('navigate',$event)" @open-record="openRecord"/>
    </Transition>
  </section>
  <KnowledgeDrawer v-if="selectedId && data" v-model="selectedId" :data="data" @open-item="emit('open-item',$event)" @open-decision="emit('open-decision',$event)" @navigate="(section,id)=>emit('navigate',section,id)" @synced="view==='documents' && sub?.load()"/>
</div>
</template>

<style scoped>
.knowledge-page{max-width:none;padding:25px 34px 70px}@media(max-width:600px){.knowledge-page{padding:18px 16px 50px}}
.kn-swap-leave-active{transition:opacity .18s ease,transform .18s ease}.kn-swap-enter-active{transition:opacity .25s ease .08s,transform .25s ease .08s}
.kn-swap-leave-to{opacity:0;transform:translateY(4px)}.kn-swap-enter-from{opacity:0;transform:translateY(-4px)}
@media(prefers-reduced-motion:reduce){.kn-swap-enter-active,.kn-swap-leave-active{transition:none}}
</style>
