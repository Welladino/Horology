<script setup>
import {computed,onMounted,ref} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/ui/BaseButton.vue'
import IconAction from '../components/ui/IconAction.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import MetaChip from '../components/ui/MetaChip.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import {loadPages} from '../features/lists'
import {errorText,toast} from '../composables/useToasts'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile,searchOpen,toggleSearch} from '../composables/useMobile'
import PhoneGroup from '../components/mobile/PhoneGroup.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {PhMagnifyingGlass,PhArrowClockwise,PhArrowUpRight,PhBrowser,PhCaretDown,PhCaretRight} from '@phosphor-icons/vue'

// The private pages agents have published, from the Document Index's Pages tab, newest first.
const props=defineProps({searchQuery:{type:String,default:''}})
const data=ref(getCachedView('pages')||null),busy=ref(!getCachedView('pages')),refreshing=ref(false),error=ref('')
const collapsed=ref({}),limits=ref({})
const isCollapsed=group=>collapsed.value[group]??true
const toggleGroup=group=>{collapsed.value[group]=!isCollapsed(group)}

async function load(fresh=false){
  const cached=getCachedView('pages');busy.value=!cached;refreshing.value=!!cached;error.value=''
  try{data.value=await loadPages(call,fresh);setCachedView('pages',data.value)}
  catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load(true)}})}
  finally{busy.value=false;refreshing.value=false}
}
onMounted(()=>load(false))

// Published dates are written as dd/mm/yyyy. A page without a readable date goes under "No date".
function dateOf(text){const m=String(text||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?new Date(+m[3],+m[2]-1,+m[1]):null}
const monthOf=page=>{const d=dateOf(page.published);return d?d.toLocaleDateString(undefined,{month:'long',year:'numeric'}):'No date'}
const pages=computed(()=>{
  const query=props.searchQuery.trim().toLowerCase()
  return (data.value?.pages||[])
    .filter(p=>!query||[p.title,p.description,p.pipelineId,p.documentId,p.runId].join(' ').toLowerCase().includes(query))
    .sort((a,b)=>(dateOf(b.published)?.getTime()||0)-(dateOf(a.published)?.getTime()||0)||b.row-a.row)
})
const groups=computed(()=>{
  const out=new Map()
  pages.value.forEach(p=>{const key=monthOf(p);if(!out.has(key))out.set(key,[]);out.get(key).push(p)})
  return [...out.entries()]
})
const dock=computed(()=>[{label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||refreshing.value,run:()=>load(true)}])
</script>

<template>
<div>
  <SecondaryBar title="Pages" subtitle="Private pages agents have published to summarise their work.">
    <span v-if="data" class="secondary-section-label">{{pages.length}} {{pages.length===1 ? 'page' : 'pages'}}</span>
    <IconAction label="Refresh" :disabled="busy || refreshing" @click="load(true)"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction>
  </SecondaryBar>
  <div class="page-content pages-page">
    <p v-if="refreshing" class="hint" role="status">Updating pages…</p>
    <LoadingState v-if="busy" label="Loading pages…" />
    <EmptyState v-else-if="error && !data" title="Pages could not load" description="The notification has the details."><BaseButton @click="load(true)">Try again</BaseButton></EmptyState>
    <template v-else-if="data">
      <p v-for="warning in data.warnings" :key="warning" class="pages-warning" role="status">{{warning}}</p>
      <EmptyState v-if="!pages.length && !data.warnings.length" :title="data.pages.length ? 'No matching pages' : 'No pages yet'" :description="data.pages.length ? 'Try another search.' : 'Pages your agents make are saved in your Drive. To give them a private link and list them here, add Cloudflare Pages.'"><a v-if="!data.pages.length" class="button button--secondary" href="/setup/add-cloudflare-pages/" target="_blank" rel="noopener">Open the guide</a></EmptyState>
      <template v-if="isMobile"><PhoneGroup v-for="[month,items] in groups" :key="month" v-slot="{item:page}" :name="month" :items="items" :open="!isCollapsed(month)" :force="!!searchQuery.trim()" @toggle="toggleGroup(month)"><PhoneRow :title="page.title || page.url || 'Untitled page'" :detail="[page.pipelineId && 'Item '+page.pipelineId,page.published].filter(Boolean).join(', ')" :href="safeLink(page.url) ? page.url : ''" :still="!safeLink(page.url)"/></PhoneGroup></template>
      <section v-for="[month,items] in isMobile ? [] : groups" :key="month" class="pages-group">
        <button class="pages-group-heading" type="button" :aria-expanded="!isCollapsed(month)" @click="toggleGroup(month)"><span><PhCaretRight v-if="isCollapsed(month)" :size="17" aria-hidden="true"/><PhCaretDown v-else :size="17" aria-hidden="true"/>{{month}}</span><span class="secondary-count">{{items.length}}</span></button>
        <template v-if="!isCollapsed(month)">
          <article v-for="page in items.slice(0,limits[month]||10)" :key="page.row" class="pages-record">
            <span class="pages-record-icon" aria-hidden="true"><PhBrowser :size="19"/></span>
            <div class="pages-record-main">
              <a v-if="safeLink(page.url)" class="pages-record-title" :href="page.url" target="_blank" rel="noopener">{{page.title || page.url}}</a>
              <strong v-else class="pages-record-title">{{page.title}}</strong>
              <p v-if="page.description">{{page.description}}</p>
              <span class="pages-record-chips"><MetaChip v-if="page.pipelineId" :value="'Item #'+page.pipelineId" tone="id"/><MetaChip v-if="page.documentId" :value="'Document '+page.documentId"/><MetaChip v-if="page.published" :value="page.published"/><MetaChip v-if="!safeLink(page.url)" value="No link" tone="status"/></span>
            </div>
            <a v-if="safeLink(page.url)" class="pages-record-open" :href="page.url" target="_blank" rel="noopener" :aria-label="'Open '+(page.title || 'page')+' in a new tab'" :data-tooltip="'Open page'"><PhArrowUpRight :size="18" aria-hidden="true"/></a>
          </article>
          <div v-if="items.length>(limits[month]||10)" class="show-more"><BaseButton @click="limits[month]=(limits[month]||10)+10">Show more · {{items.length-(limits[month]||10)}} remaining</BaseButton></div>
        </template>
      </section>
    </template>
  </div>
  <MobileDock label="Pages options" :actions="dock"/>
</div>
</template>

<style scoped>
.pages-page{max-width:none;padding:25px 34px 70px}
.pages-warning{padding:12px;margin:0 0 10px;background:#423629;color:#e6cd9b;border-radius:7px}
.pages-group{border-bottom:1px solid #3a3a42}
.pages-group-heading{width:100%;display:flex;justify-content:space-between;align-items:center;padding:12px 8px;background:transparent;border:0;border-bottom:1px solid #3a3a42;color:#f0f0f3;text-align:left;font-size:14px;font-weight:700}
.pages-group-heading>span:first-child{display:inline-flex;align-items:center;gap:9px}
.pages-record{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:12px;padding:14px 10px;border-bottom:1px solid #303037;color:#f0f0f3}
.pages-record:last-of-type{border-bottom:0}
.pages-record-icon{display:grid;place-items:center;color:#c9c9d0}
.pages-record-main{min-width:0}
.pages-record-title{display:inline-flex;align-items:center;gap:5px;max-width:100%;font-size:13px;font-weight:700;color:#f5f5f7;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
a.pages-record-title:hover{text-decoration:underline}
.pages-record-main p{margin:4px 0 0;color:#aaaab4;font-size:12px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pages-record-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
.pages-record-open{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;color:#bdbdc5}
.pages-record-open:hover,.pages-record-open:focus-visible{background:#28282e;color:#fff}
.show-more{padding:12px}
@media(max-width:600px){.pages-page{padding:22px 20px 60px}.pages-record{grid-template-columns:24px minmax(0,1fr)}}
</style>
