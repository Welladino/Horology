<script setup>
import {computed,onMounted,ref} from 'vue'
import {call,safeLink} from '../features/api'
import BaseButton from '../components/ui/BaseButton.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import IconAction from '../components/ui/IconAction.vue'
import {getCachedView,setCachedView} from '../features/viewCache'
import MetaChip from '../components/ui/MetaChip.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import {errorText,toast} from '../composables/useToasts'
import {folderTree,loadFolders} from '../features/lists'
import {copyText} from '../features/clipboard'
import FolderForm from '../components/folders/FolderForm.vue'
import TextInput from '../components/ui/TextInput.vue'
import SheetPanel from '../components/layout/SheetPanel.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile,searchOpen,toggleSearch} from '../composables/useMobile'
import PhoneGroup from '../components/mobile/PhoneGroup.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {PhCloudCheck,PhMagnifyingGlass,PhArrowClockwise,PhArrowRight,PhArrowUpRight,PhCaretDown,PhCaretRight,PhFolder,PhFolderSimplePlus,PhLink} from '@phosphor-icons/vue'
const props=defineProps({searchQuery:{type:String,default:''}})
const emit=defineEmits(['navigate'])
const collapsed=ref({})
const isCollapsed=group=>collapsed.value[group]??true
const toggleGroup=group=>{collapsed.value[group]=!isCollapsed(group)}
const data=ref(getCachedView('folders')||null),selected=ref(null),busy=ref(!getCachedView('folders')),refreshing=ref(false),error=ref(''),report=ref(null)
const roots=computed(()=>[...(data.value?.tree?.roots||[]),...(data.value?.tree?.unplaced||[])])
function flatten(nodes,path=[]){return nodes.flatMap(node=>[{node,path},...flatten(node.children||[],[...path,node.name])])}
const found=computed(()=>flatten(roots.value).filter(({node,path})=>[node.name,node.domain,node.entity,node.purpose,...path].join(' ').toLowerCase().includes(props.searchQuery.toLowerCase())))
const groupedFolders=computed(()=>Object.entries(found.value.reduce((groups,entry)=>{const key=entry.node.domain||'Other folders';(groups[key]||=[]).push(entry);return groups},{})).sort(([a],[b])=>a.localeCompare(b)))
function keepSelection(){selected.value=flatten(roots.value).find(({node})=>node.url===selected.value?.url)?.node||roots.value[0]||null}
async function load(fresh=false){const cached=getCachedView('folders');busy.value=!cached;refreshing.value=!!cached;error.value='';try{data.value=await loadFolders(call,fresh);setCachedView('folders',data.value);keepSelection()}catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load(true)}})}finally{busy.value=false;refreshing.value=false}}
async function check(){busy.value=true;error.value='';try{const result=await call('checkFoldersAgainstDrive');report.value=result;data.value={count:result.count,tree:result.tree||folderTree(result.locations)};setCachedView('folders',data.value);keepSelection()}catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:check}})}finally{busy.value=false}}
onMounted(()=>{if(getCachedView('folders'))keepSelection();load(false);loadBuilder()})

// Adding folders: Locations rows with their row numbers and whether Horology can create inside them.
const builder=ref(null),panelOpen=ref(false),panelParent=ref(0),saving=ref(false),linkDraft=ref('')
async function loadBuilder(){try{builder.value=await call('getFolderBuilder')}catch(e){toast.error(errorText(e))}}
// A tree node's Locations row: by its folder link, or by name for a row that has no link yet.
const rowOf=node=>(builder.value?.folders||[]).find(f=>node.url?f.url===node.url:f.domain===node.domain&&f.entity===node.entity&&f.name===node.name&&!f.url)||null
const canHold=node=>!!node.url&&(node.kind==='Root folder'||node.kind==='Entity folder'||node.type==='Node')
function openPanel(node){panelParent.value=node?rowOf(node)?.row||0:0;panelOpen.value=true;detailOpen.value=true}
// Picking another folder goes back to its details.
function pick(node){selected.value=node;panelOpen.value=false;detailOpen.value=true}
// Phones: the folder's details and the new-folder form open as a sheet, and so does the Drive check.
const detailOpen=ref(false),checkOpen=ref(false)
function closeDetail(){detailOpen.value=false;panelOpen.value=false}
const dock=computed(()=>[
  {label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},
  {label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||refreshing.value,run:()=>{load(true);loadBuilder()}},
  {label:'Check Drive',icon:PhCloudCheck,disabled:busy.value||refreshing.value,run:()=>{checkOpen.value=true}},
  {label:'New folder',icon:PhFolderSimplePlus,disabled:!builder.value,run:()=>openPanel(null)}])
// After the add-folders table saves: refresh the tree and keep the table open to show how each row went.
async function onSaved({builder:status,last}){
  builder.value=status
  toast.success('Folders added.',last?{action:{label:'Copy last link',run:()=>copyText(last.url,'Folder link')}}:undefined)
  await load(true)
}
async function saveLink(node){
  const row=rowOf(node);if(!row)return
  saving.value=true
  try{builder.value=await call('setSetupFolderLink',{row:row.row,url:linkDraft.value.trim()});linkDraft.value='';toast.success('Link saved.');await load(true);keepSelection()}
  catch(e){toast.error(errorText(e))}
  finally{saving.value=false}
}
</script>
<template><div><SecondaryBar title="Folders" subtitle="Where agents read and save, from the Pipeline's Locations tab."><BaseButton variant="primary" class="button--ink" :disabled="!builder || panelOpen" @click="openPanel(null)"><PhFolderSimplePlus :size="16" aria-hidden="true"/> New folder</BaseButton><IconAction label="Refresh" :disabled="busy || refreshing" @click="load(true);loadBuilder()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar><div class="folders-page page-content">
  <EmptyState v-if="error && !data && !busy" title="Folders could not load" description="The notification has the details."><BaseButton @click="load(true)">Try again</BaseButton></EmptyState><p v-if="refreshing" class="hint" role="status">Updating folders…</p><LoadingState v-if="busy" label="Loading folders…" />
  <div v-if="!busy && data" class="folder-grid"><section class="folder-browser"><h2>Workspace folders <span class="count-badge">{{found.length}}</span></h2><div class="folder-list"><template v-if="isMobile"><PhoneGroup v-for="[group,entries] in groupedFolders" :key="group" v-slot="{item:entry}" :name="group" :items="entries" :open="!isCollapsed(group)" :force="!!searchQuery.trim()" @toggle="toggleGroup(group)"><PhoneRow :title="entry.node.name || 'Unnamed folder'" :detail="[entry.node.type || entry.node.kind,entry.path.length && 'in '+entry.path.at(-1)].filter(Boolean).join(', ')" @click="pick(entry.node)"/></PhoneGroup></template><section v-for="[group,entries] in isMobile ? [] : groupedFolders" :key="group" class="folder-group"><button class="folder-group-heading" type="button" :aria-expanded="!isCollapsed(group)" @click="toggleGroup(group)"><span><PhCaretRight v-if="isCollapsed(group)" :size="16" aria-hidden="true"/><PhCaretDown v-else :size="16" aria-hidden="true"/>{{group}}</span><span class="count-badge">{{entries.length}}</span></button><template v-if="!isCollapsed(group)"><button v-for="({node,path},i) in entries" :key="node.url||group+i" type="button" class="folder-record" :aria-current="selected===node?'true':undefined" @click="pick(node)"><PhFolder :size="19" aria-hidden="true"/><span><strong>{{node.name||'Unnamed folder'}}</strong><small>{{[...path,node.name].join(' › ')}}</small></span><PhArrowUpRight :size="17" aria-hidden="true"/></button></template></section><p v-if="!found.length" class="hint">No matching folders.</p></div></section>
    <SheetPanel tag="section" class="surface-card folder-detail" :label="panelOpen ? 'New folder' : 'Folder details'" :title="panelOpen ? 'New folder' : selected?.name || 'Folder details'" :open="detailOpen" @close="closeDetail"><Transition name="card-swap" mode="out-in"><FolderForm v-if="panelOpen" key="form" :builder="builder" :parent-row="panelParent" @close="panelOpen=false;detailOpen=false" @saved="onSaved" @setup="panelOpen=false;emit('navigate','Setup')"/><div v-else key="detail"><template v-if="selected"><span class="eyebrow">Selected folder</span><h2 class="folder-detail-title"><PhFolder :size="22" aria-hidden="true"/>{{selected.name}}</h2><dl class="detail-facts"><dt>Domain</dt><dd><MetaChip v-if="selected.domain" :value="selected.domain" tone="domain"/><span v-else>—</span></dd><dt>Entity</dt><dd>{{selected.entity||'—'}}</dd><dt>Type</dt><dd>{{selected.type||'—'}}</dd><dt>Kind</dt><dd>{{selected.kind||'—'}}</dd><dt>Purpose</dt><dd>{{selected.purpose||'—'}}</dd></dl><div class="actions"><a v-if="safeLink(selected.url)" :href="selected.url" target="_blank" rel="noopener">Open in Drive <PhArrowUpRight :size="16" aria-hidden="true"/></a><BaseButton v-if="canHold(selected) && rowOf(selected)" @click="openPanel(selected)"><PhFolderSimplePlus :size="16" aria-hidden="true"/> Add folder inside</BaseButton></div><form v-if="!selected.url && rowOf(selected) && !rowOf(selected).example" class="folder-link-form" @submit.prevent="saveLink(selected)"><span><PhLink :size="15" aria-hidden="true"/> This row has no folder link, so agents can't use it.</span><TextInput v-model="linkDraft" placeholder="https://drive.google.com/drive/folders/…" aria-label="Folder link" spellcheck="false"/><BaseButton variant="primary" type="submit" :disabled="saving || !linkDraft.trim()">{{saving ? 'Saving…' : 'Save link'}}</BaseButton></form><h3 v-if="selected.children?.length">Inside this folder</h3><div class="folder-children"><button v-for="child in selected.children" :key="child.url" type="button" @click="pick(child)">{{child.name}} <PhArrowRight :size="15" aria-hidden="true"/></button></div></template><p v-else>Select a folder to see its details.</p></div></Transition></SheetPanel></div>
  <SheetPanel tag="section" class="surface-card folder-check" label="Drive check" title="Check Drive" :open="checkOpen" @close="checkOpen=false"><h2>Check Drive against Locations</h2><p>This reads the listed folders and updates their Name and Parent cells when Drive has changed. It also reports inaccessible and unlisted folders.</p><BaseButton :disabled="busy || refreshing" @click="check">Check Drive &amp; update Locations</BaseButton><div v-if="report" role="status"><p>{{report.updates?.length||0}} updates · {{report.problems?.length||0}} problems · {{report.suggestions?.length||0}} unlisted folders</p><ul><li v-for="(item,i) in report.updates" :key="'u'+i">Updated {{item.field}}: {{item.from}} → {{item.to}}</li><li v-for="(item,i) in report.problems" :key="i">{{item.message}}</li><li v-for="(item,i) in report.suggestions" :key="'s'+i">Unlisted: {{item.name}} · {{item.domain}} <a v-if="safeLink(item.url)" :href="item.url" target="_blank" rel="noopener">Open <PhArrowUpRight :size="15" aria-hidden="true"/></a></li></ul></div></SheetPanel>
</div><MobileDock label="Folders options" :actions="dock"/></div></template>
<style scoped>
.actions{display:flex;align-items:center;flex-wrap:wrap;gap:14px}
.folder-link-form{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:16px;padding:12px;border:1px dashed #6b5a2a;border-radius:9px;font-size:12px}
.folder-link-form>span{flex-basis:100%;display:flex;align-items:center;gap:6px;color:#f0d27a}
.folder-link-form :deep(input){flex:1;min-width:220px}
.folder-detail{overflow:hidden}
/* Same feel as the filter panel: the details slide out, a short pause, then the form slides in. */
.card-swap-leave-active{transition:opacity .22s ease,transform .22s ease}
.card-swap-enter-active{transition:opacity .3s ease .14s,transform .3s ease .14s}
.card-swap-leave-to{opacity:0;transform:translateX(-12px)}
.card-swap-enter-from{opacity:0;transform:translateX(18px)}
@media(prefers-reduced-motion:reduce){.card-swap-enter-active,.card-swap-leave-active{transition:none}}
</style>
