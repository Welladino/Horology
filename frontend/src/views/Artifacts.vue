<script setup>
import {computed,onMounted,ref} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/ui/BaseButton.vue'
import IconAction from '../components/ui/IconAction.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import ListTable from '../components/ui/ListTable.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import PagePanel from '../components/layout/PagePanel.vue'
import PanelButton from '../components/ui/PanelButton.vue'
import {links,needLinks} from '../composables/useLinks'
import {getCachedView,setCachedView} from '../features/viewCache'
import {loadPages} from '../features/lists'
import {errorText,toast} from '../composables/useToasts'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile,searchOpen,toggleSearch} from '../composables/useMobile'
import PhoneGroup from '../components/mobile/PhoneGroup.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {PhInfo,PhMagnifyingGlass,PhArrowClockwise,PhArrowUpRight} from '@phosphor-icons/vue'

// What agents made for the user to open: pages, notebooks, Sheets, slides, images and data files. From the Document
// Index's Pages tab, newest first.
const props=defineProps({searchQuery:{type:String,default:''}})
const emit=defineEmits(['item','goal','document'])
const data=ref(getCachedView('pages')||null),busy=ref(!getCachedView('pages')),refreshing=ref(false),error=ref('')
const collapsed=ref({})
const isCollapsed=group=>collapsed.value[group]??true
const toggleGroup=group=>{collapsed.value[group]=!isCollapsed(group)}

async function load(fresh=false){
  const cached=getCachedView('pages');busy.value=!cached;refreshing.value=!!cached;error.value=''
  try{data.value=await loadPages(call,fresh);setCachedView('pages',data.value)}
  catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load(true)}})}
  finally{busy.value=false;refreshing.value=false}
}
onMounted(async()=>{await load(false);needLinks()})
// Wider screens start with every month open.
const isShown=month=>collapsed.value[month]!==true||!!props.searchQuery.trim()
const itemOf=page=>links.value?.node('item:'+page.pipelineId)
const documentOf=page=>links.value?.node('document:'+page.documentId)

// Published dates are written as dd/mm/yyyy. A page without a readable date goes under "No date".
function dateOf(text){const m=String(text||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?new Date(+m[3],+m[2]-1,+m[1]):null}
const monthOf=page=>{const d=dateOf(page.published);return d?d.toLocaleDateString(undefined,{month:'long',year:'numeric'}):'No date'}
const pages=computed(()=>{
  const query=props.searchQuery.trim().toLowerCase()
  return (data.value?.pages||[])
    .filter(p=>!query||[p.title,p.type,p.description,p.pipelineId,p.documentId,p.runId].join(' ').toLowerCase().includes(query))
    .sort((a,b)=>(dateOf(b.published)?.getTime()||0)-(dateOf(a.published)?.getTime()||0)||b.row-a.row)
})
const groups=computed(()=>{
  const out=new Map()
  pages.value.forEach(p=>{const key=monthOf(p);if(!out.has(key))out.set(key,[]);out.get(key).push(p)})
  return [...out.entries()]
})
// How many there are of each type, most first.
const types=computed(()=>Object.entries((data.value?.pages||[]).reduce((all,p)=>({...all,[p.type]:(all[p.type]||0)+1}),{})).sort((a,b)=>b[1]-a[1]))
const infoOpen=ref(false)
const numbers=computed(()=>{const all=data.value.pages,shown=pages.value.length;return [['Artifacts',all.length,shown<all.length?shown+' shown now':''],...types.value,['Linked to an item',all.filter(p=>p.pipelineId).length]]})
const dock=computed(()=>[data.value && {label:'Information',icon:PhInfo,run:()=>{infoOpen.value=true}},{label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||refreshing.value,run:()=>load(true)}].filter(Boolean))
</script>

<template>
<div>
  <SecondaryBar title="Artifacts" subtitle="Pages, notebooks, Sheets and other files agents made for you to open.">
    <PanelButton v-if="data" :open="infoOpen" @click="infoOpen=true"/>
    <IconAction label="Refresh" :disabled="busy || refreshing" @click="load(true)"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction>
  </SecondaryBar>
  <PagePanel v-if="data" v-model:open="infoOpen" title="Artifacts" subtitle="Pages, notebooks, Sheets and other files agents made for you to open." :numbers="numbers"/>
  <div class="page-content pages-page">
    <p v-if="refreshing" class="hint" role="status">Updating artifacts…</p>
    <LoadingState v-if="busy" label="Loading artifacts…" />
    <EmptyState v-else-if="error && !data" title="Artifacts could not load" description="The notification has the details."><BaseButton @click="load(true)">Try again</BaseButton></EmptyState>
    <template v-else-if="data">
      <p v-for="warning in data.warnings" :key="warning" class="pages-warning" role="status">{{warning}}</p>
      <EmptyState v-if="!pages.length && !data.warnings.length" :title="data.pages.length ? 'No matching artifacts' : 'No artifacts yet'" :description="data.pages.length ? 'Try another search.' : 'Pages, notebooks and Sheets your agents make will be listed here. To give pages a private web link, add Cloudflare Pages.'"><a v-if="!data.pages.length" class="button button--secondary" href="/setup/add-cloudflare-pages/" target="_blank" rel="noopener">Open the guide</a></EmptyState>
      <template v-if="isMobile"><PhoneGroup v-for="[month,items] in groups" :key="month" v-slot="{item:page}" :name="month" :items="items" :open="!isCollapsed(month)" :force="!!searchQuery.trim()" @toggle="toggleGroup(month)"><PhoneRow :title="page.title || page.url || 'Untitled'" :detail="[page.type,page.pipelineId && 'Item '+page.pipelineId,page.published].filter(Boolean).join(', ')" :href="safeLink(page.url) ? page.url : ''" :still="!safeLink(page.url)"/></PhoneGroup></template>
      <ListTable v-if="!isMobile && pages.length" :groups="groups" :columns="[['Artifact'],['Type',105],['Item',260],['Goal',175],['Document',230],['Published',115],['Open',95]]" :min="1255" :row-key="page=>page.row" :open="isShown" still @toggle="month=>{collapsed[month]=isShown(month)}" v-slot="{row:page}">
            <td class="wt-main"><a v-if="safeLink(page.url)" class="wt-title" :href="page.url" target="_blank" rel="noopener">{{page.title || page.url}}</a><b v-else class="wt-title">{{page.title}}</b><span v-if="page.description" class="wt-sub">{{page.description}}</span></td>
            <td>{{page.type}}</td>
            <td><button v-if="page.pipelineId" type="button" class="wt-link" @click="emit('item',page.pipelineId)">#{{page.pipelineId}} {{itemOf(page)?.label}}</button><template v-else>—</template></td>
            <td><button v-if="itemOf(page)?.goal" type="button" class="wt-link" @click="emit('goal',itemOf(page).goal.id)">{{itemOf(page).goal.name}}</button><template v-else>—</template></td>
            <td><button v-if="documentOf(page)" type="button" class="wt-link" @click="emit('document',page.documentId)">{{documentOf(page).label}}</button><template v-else>{{page.documentId || '—'}}</template></td>
            <td class="wt-date">{{page.published || '—'}}</td>
            <td><a v-if="safeLink(page.url)" class="wt-link" :href="page.url" target="_blank" rel="noopener" :aria-label="'Open '+(page.title || page.type)+' in a new tab'">Open <PhArrowUpRight :size="13" aria-hidden="true"/></a><template v-else>No link</template></td>
      </ListTable>
    </template>
  </div>
  <MobileDock label="Artifacts options" :actions="dock"/>
</div>
</template>

<style scoped>
.pages-warning{padding:12px 16px;margin:0;background:#423629;color:#e6cd9b}
</style>
