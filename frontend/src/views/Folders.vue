<script setup>
import {computed,onMounted,ref} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/BaseButton.vue'
import LoadingState from '../components/LoadingState.vue'
import SecondaryBar from '../components/SecondaryBar.vue'
import IconAction from '../components/IconAction.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import MetaChip from '../components/MetaChip.vue'
import EmptyState from '../components/EmptyState.vue'
import {errorText,toast} from '../composables/useToasts'
import {PhArrowClockwise,PhArrowRight,PhArrowUpRight,PhCaretDown,PhCaretRight,PhFolder} from '@phosphor-icons/vue'
const props=defineProps({searchQuery:{type:String,default:''}})
const collapsed=ref({})
const isCollapsed=group=>collapsed.value[group]!==false
const toggleGroup=group=>{collapsed.value[group]=!isCollapsed(group)}
const data=ref(getCachedView('folders')||null),selected=ref(null),busy=ref(!getCachedView('folders')),refreshing=ref(false),error=ref(''),report=ref(null)
const roots=computed(()=>[...(data.value?.tree?.roots||[]),...(data.value?.tree?.unplaced||[])])
function flatten(nodes,path=[]){return nodes.flatMap(node=>[{node,path},...flatten(node.children||[],[...path,node.name])])}
const found=computed(()=>flatten(roots.value).filter(({node,path})=>[node.name,node.domain,node.entity,node.purpose,...path].join(' ').toLowerCase().includes(props.searchQuery.toLowerCase())))
const groupedFolders=computed(()=>Object.entries(found.value.reduce((groups,entry)=>{const key=entry.node.domain||'Other folders';(groups[key]||=[]).push(entry);return groups},{})).sort(([a],[b])=>a.localeCompare(b)))
function keepSelection(){selected.value=flatten(roots.value).find(({node})=>node.url===selected.value?.url)?.node||roots.value[0]||null}
async function load(fresh=false){const cached=getCachedView('folders');busy.value=!cached;refreshing.value=!!cached;error.value='';try{data.value=await call('getFolderOverview',{fresh});setCachedView('folders',data.value);keepSelection()}catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load(true)}})}finally{busy.value=false;refreshing.value=false}}
async function check(){busy.value=true;error.value='';try{report.value=await call('checkFoldersAgainstDrive');data.value=report.value;setCachedView('folders',data.value);keepSelection()}catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:check}})}finally{busy.value=false}}
onMounted(()=>{if(getCachedView('folders'))keepSelection();load(false)})
</script>
<template><div><SecondaryBar title="Folders" subtitle="Browse the folders recorded in Pipeline Locations."><IconAction label="Refresh" :disabled="busy || refreshing" @click="load(true)"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar><div class="folders-page page-content">
  <EmptyState v-if="error && !data && !busy" title="Folders could not load" description="The notification has the details."><BaseButton @click="load(true)">Try again</BaseButton></EmptyState><p v-if="refreshing" class="hint" role="status">Updating folders…</p><LoadingState v-if="busy" label="Loading folders…" />
  <div v-if="!busy && data" class="folder-grid"><section class="folder-browser"><h2>Workspace folders <span class="count-badge">{{found.length}}</span></h2><div class="folder-list"><section v-for="[group,entries] in groupedFolders" :key="group" class="folder-group"><button class="folder-group-heading" type="button" :aria-expanded="!isCollapsed(group)" @click="toggleGroup(group)"><span><PhCaretRight v-if="isCollapsed(group)" :size="16" aria-hidden="true"/><PhCaretDown v-else :size="16" aria-hidden="true"/>{{group}}</span><span class="count-badge">{{entries.length}}</span></button><template v-if="!isCollapsed(group)"><button v-for="({node,path},i) in entries" :key="node.url||group+i" type="button" class="folder-record" :aria-current="selected===node?'true':undefined" @click="selected=node"><PhFolder :size="19" aria-hidden="true"/><span><strong>{{node.name||'Unnamed folder'}}</strong><small>{{[...path,node.name].join(' › ')}}</small></span><PhArrowUpRight :size="17" aria-hidden="true"/></button></template></section><p v-if="!found.length" class="hint">No matching folders.</p></div></section>
    <section class="surface-card"><template v-if="selected"><span class="eyebrow">Selected folder</span><h2 class="folder-detail-title"><PhFolder :size="22" aria-hidden="true"/>{{selected.name}}</h2><dl class="detail-facts"><dt>Domain</dt><dd><MetaChip v-if="selected.domain" :value="selected.domain" tone="domain"/><span v-else>—</span></dd><dt>Entity</dt><dd>{{selected.entity||'—'}}</dd><dt>Type</dt><dd>{{selected.type||'—'}}</dd><dt>Kind</dt><dd>{{selected.kind||'—'}}</dd><dt>Purpose</dt><dd>{{selected.purpose||'—'}}</dd></dl><div class="actions"><a v-if="safeLink(selected.url)" :href="selected.url" target="_blank" rel="noopener">Open in Drive <PhArrowUpRight :size="16" aria-hidden="true"/></a></div><h3 v-if="selected.children?.length">Inside this folder</h3><div class="folder-children"><button v-for="child in selected.children" :key="child.url" type="button" @click="selected=child">{{child.name}} <PhArrowRight :size="15" aria-hidden="true"/></button></div></template><p v-else>Select a folder to see its details.</p></section></div>
  <section class="surface-card folder-check"><h2>Check Drive against Locations</h2><p>This reads the listed folders and updates their Name and Parent cells when Drive has changed. It also reports inaccessible and unlisted folders.</p><BaseButton :disabled="busy || refreshing" @click="check">Check Drive &amp; update Locations</BaseButton><div v-if="report" role="status"><p>{{report.updates?.length||0}} updates · {{report.problems?.length||0}} problems · {{report.suggestions?.length||0}} unlisted folders</p><ul><li v-for="(item,i) in report.updates" :key="'u'+i">Updated {{item.field}}: {{item.from}} → {{item.to}}</li><li v-for="(item,i) in report.problems" :key="i">{{item.message}}</li><li v-for="(item,i) in report.suggestions" :key="'s'+i">Unlisted: {{item.name}} · {{item.domain}} <a v-if="safeLink(item.url)" :href="item.url" target="_blank" rel="noopener">Open <PhArrowUpRight :size="15" aria-hidden="true"/></a></li></ul></div></section>
</div></div></template>
