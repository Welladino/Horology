<script setup>
import {computed,ref} from 'vue'
import {copyText} from '../features/clipboard'
import BaseButton from './BaseButton.vue'
import TextInput from './TextInput.vue'
import {PhArrowUpRight,PhCaretDown,PhCaretRight,PhCopy,PhFolderSimple,PhFolderSimplePlus,PhLink,PhPlus} from '@phosphor-icons/vue'

// The folder builder on the Set up page: Locations as a tree, with a link for each folder.
// New folders can be added inside folders the workspace made; the script creates them in Drive.
const props=defineProps({folders:{type:Array,default:()=>[]},busy:{type:String,default:''}})
const emit=defineEmits(['add','link','remove-examples'])
const TYPES=[['Agent output','Agents save here','save'],['Agent reference','Agents read this','read'],['Node','Holds other folders',''],['Others','Agents leave alone','']]
const typeLabel=type=>type==='Hub'?'Domain':(TYPES.find(t=>t[0]===type)||[null,type||'No type'])[1]
const typeTone=type=>(TYPES.find(t=>t[0]===type)||[])[2]||''

// A row's parent: the folder with its Parent name in the same domain, and the same business below an entity folder.
function parentOf(f,list){
  if(f.kind==='Root folder')return null
  return list.find(p=>p.domain===f.domain&&p.name===f.parent&&(f.kind==='Entity folder'?p.kind==='Root folder':(p.entity===f.entity||p.kind==='Root folder')))||null
}
function flatten(list){
  const out=[],children=new Map(),seen=new Set()
  list.forEach(f=>{const p=parentOf(f,list);const key=p?p.row:'root';if(!children.has(key))children.set(key,[]);children.get(key).push(f)})
  const walk=(key,depth)=>(children.get(key)||[]).forEach(f=>{if(seen.has(f.row))return;seen.add(f.row);out.push({...f,depth,hasChildren:children.has(f.row)});if(!closed.value[f.row])walk(f.row,depth+1)})
  walk('root',0)
  list.forEach(f=>{if(!seen.has(f.row))out.push({...f,depth:0,hasChildren:false,lost:true})})
  return out
}
const closed=ref({}),showExamples=ref(false)
const own=computed(()=>flatten(props.folders.filter(f=>!f.example)))
const examples=computed(()=>flatten(props.folders.filter(f=>f.example)))
const exampleDomains=computed(()=>props.folders.filter(f=>f.example&&f.kind==='Root folder').map(f=>f.domain))
const hasBusinesses=domain=>props.folders.some(f=>f.domain===domain&&f.kind==='Entity folder')

// One open form at a time: adding inside a row (or a new domain at row 0), or pasting a link.
const form=ref(null)
function openAdd(row,kind){form.value={mode:'add',row,kind,label:'',type:'Agent output'}}
function openLink(row){form.value={mode:'link',row,url:''}}
function submit(){
  const f=form.value;if(!f)return
  if(f.mode==='link')emit('link',{row:f.row,url:f.url.trim()})
  else emit('add',{kind:f.kind,parentRow:f.row||undefined,label:f.label.trim(),type:f.kind==='folder'?f.type:undefined})
}
defineExpose({close:()=>{form.value=null},addDomain:()=>openAdd(0,'domain')})
const formTitle=computed(()=>{const f=form.value;if(!f)return '';const parent=props.folders.find(x=>x.row===f.row);return f.mode==='link'?'Link for '+(parent?.name||'this folder'):f.kind==='domain'?'New domain':f.kind==='business'?'New business in '+parent?.name:'New folder in '+parent?.name})
</script>

<template>
<div class="sf">
  <div class="sf-head">
    <span class="sf-col">Folder</span><span class="sf-col">What it's for</span><span class="sf-col sf-right">Link</span>
  </div>
  <form v-if="form && form.mode==='add' && form.kind==='domain'" class="sf-form" @submit.prevent="submit">
    <b>{{formTitle}}</b>
    <TextInput v-model="form.label" placeholder="Software" maxlength="60" aria-label="Domain name" autofocus/>
    <span class="sf-hint">A folder is made for it in your Horology folder.</span>
    <BaseButton variant="primary" type="submit" :disabled="busy==='add' || !form.label.trim()">{{busy==='add' ? 'Creating…' : 'Create in Drive'}}</BaseButton><BaseButton type="button" @click="form=null">Cancel</BaseButton>
  </form>
  <p v-if="!own.length && !(form && form.kind==='domain')" class="sf-empty">No domains of your own yet. Add one to start, for example the product or business you work on most.</p>
  <template v-for="f in own" :key="f.row">
    <div class="sf-row" :class="{'sf-root':f.kind==='Root folder'}">
      <span class="sf-name" :style="{paddingLeft:(f.depth*22)+'px'}">
        <button v-if="f.hasChildren" type="button" class="sf-toggle" :aria-label="(closed[f.row]?'Open ':'Close ')+f.name" @click="closed[f.row]=!closed[f.row]"><PhCaretRight v-if="closed[f.row]" :size="13"/><PhCaretDown v-else :size="13"/></button><span v-else class="sf-toggle"></span>
        <PhFolderSimple :size="17" aria-hidden="true" class="sf-icon"/>
        <span class="sf-label" :title="f.name">{{f.name}}</span>
        <span v-if="f.kind==='Root folder'" class="sf-chip sf-chip--domain">{{f.domain}}</span>
        <span v-else-if="f.kind==='Entity folder'" class="sf-chip">{{f.entity}}</span>
      </span>
      <span><span class="sf-chip" :class="typeTone(f.type) && 'sf-chip--'+typeTone(f.type)">{{typeLabel(f.type)}}</span></span>
      <span class="sf-actions">
        <template v-if="f.url">
          <button type="button" @click="copyText(f.url,'Folder link')"><PhCopy :size="13" aria-hidden="true"/> Copy link</button>
          <a :href="f.url" target="_blank" rel="noopener">Open <PhArrowUpRight :size="12" aria-hidden="true"/></a>
          <template v-if="f.canAdd">
            <button v-if="f.kind==='Root folder'" type="button" @click="openAdd(f.row,'business')"><PhPlus :size="13" aria-hidden="true"/> Business</button>
            <button v-if="!(f.kind==='Root folder' && hasBusinesses(f.domain))" type="button" @click="openAdd(f.row,'folder')"><PhFolderSimplePlus :size="13" aria-hidden="true"/> Folder</button>
          </template>
        </template>
        <template v-else><span class="sf-chip sf-chip--warn">No link</span><button type="button" @click="openLink(f.row)"><PhLink :size="13" aria-hidden="true"/> Paste link</button></template>
      </span>
    </div>
    <form v-if="form && form.row===f.row" class="sf-form" :style="{marginLeft:(f.depth*22+34)+'px'}" @submit.prevent="submit">
      <b>{{formTitle}}</b>
      <template v-if="form.mode==='add'">
        <TextInput v-model="form.label" :placeholder="form.kind==='business' ? 'My app' : 'Research'" maxlength="60" :aria-label="form.kind==='business' ? 'Business name' : 'Folder name'" autofocus/>
        <select v-if="form.kind==='folder'" v-model="form.type" class="sf-select" aria-label="What the folder is for"><option v-for="t in TYPES" :key="t[0]" :value="t[0]">{{t[1]}}</option></select>
        <BaseButton variant="primary" type="submit" :disabled="busy==='add' || !form.label.trim()">{{busy==='add' ? 'Creating…' : 'Create in Drive'}}</BaseButton>
      </template>
      <template v-else>
        <TextInput v-model="form.url" placeholder="https://drive.google.com/drive/folders/…" aria-label="Folder link" spellcheck="false" autofocus/>
        <BaseButton variant="primary" type="submit" :disabled="busy==='link' || !form.url.trim()">{{busy==='link' ? 'Saving…' : 'Save link'}}</BaseButton>
      </template>
      <BaseButton type="button" @click="form=null">Cancel</BaseButton>
    </form>
  </template>
  <div v-if="examples.length" class="sf-examples">
    <button type="button" class="sf-examples-head" :aria-expanded="showExamples" @click="showExamples=!showExamples"><PhCaretDown v-if="showExamples" :size="13" aria-hidden="true"/><PhCaretRight v-else :size="13" aria-hidden="true"/> Examples from the starter pack: {{exampleDomains.join(', ')}}</button>
    <BaseButton :disabled="busy==='examples'" @click="emit('remove-examples')">{{busy==='examples' ? 'Removing…' : 'Remove example rows'}}</BaseButton>
  </div>
  <template v-if="showExamples">
    <div v-for="f in examples" :key="'x'+f.row" class="sf-row sf-row--example">
      <span class="sf-name" :style="{paddingLeft:(f.depth*22)+'px'}"><span class="sf-toggle"></span><PhFolderSimple :size="17" aria-hidden="true" class="sf-icon"/><span class="sf-label">{{f.name}}</span><span v-if="f.kind==='Entity folder'" class="sf-chip">{{f.entity}}</span></span>
      <span><span class="sf-chip" :class="typeTone(f.type) && 'sf-chip--'+typeTone(f.type)">{{typeLabel(f.type)}}</span></span>
      <span class="sf-actions sf-muted">{{f.purpose}}</span>
    </div>
  </template>
</div>
</template>

<style scoped>
.sf{border:1px solid #34343c;border-radius:12px;background:#1a1a1e;overflow:hidden;font-size:13px;color:#e4e4e7}
.sf-head,.sf-row{display:grid;grid-template-columns:minmax(0,1fr) 170px minmax(250px,auto);align-items:center;gap:12px;padding:8px 14px;border-bottom:1px solid #26262b}
.sf-head{color:#8e8e98;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}.sf-right{text-align:right}
.sf-row:hover{background:#202024}.sf-root .sf-label{font-weight:700}
.sf-name{display:flex;align-items:center;gap:7px;min-width:0}
.sf-toggle{display:grid;place-items:center;width:16px;height:16px;flex:none;padding:0;border:0;background:none;color:#aaaab4}
.sf-icon{color:#c9bfff;flex:none}.sf-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sf-chip{display:inline-flex;align-items:center;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700;border:1px solid #4a4a52;color:#c9c9d0;white-space:nowrap}
.sf-chip--domain{color:#c9bfff;border-color:#4d4675}.sf-chip--save{color:#a6e3b4;border-color:#3b6547}.sf-chip--read{color:#c9bfff;border-color:#4d4675}.sf-chip--warn{color:#f0d27a;border-color:#6b5a2a}
.sf-actions{display:flex;align-items:center;justify-content:flex-end;gap:12px;font-size:12px}
.sf-actions button,.sf-actions a{display:inline-flex;align-items:center;gap:4px;border:0;background:none;padding:2px 0;color:#c9bfff;font-weight:600;text-decoration:none;white-space:nowrap}
.sf-actions button:hover,.sf-actions a:hover{text-decoration:underline}
.sf-form{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:6px 14px 8px;padding:10px 12px;border:1px dashed #6d64a8;border-radius:9px;background:#1f1d2a;font-size:12px}
.sf-form :deep(input){min-width:200px}
.sf-select{height:34px;border:1px solid #3b3b42;border-radius:7px;background:#202024;color:#ededf1;padding:0 8px;font:inherit;font-size:12px}
.sf-hint{color:#8e8e98}
.sf-empty{margin:0;padding:16px 14px;color:#aaaab4;border-bottom:1px solid #26262b}
.sf-examples{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 14px;background:#17171b;border-top:1px solid #26262b}
.sf-examples-head{display:inline-flex;align-items:center;gap:6px;border:0;background:none;color:#aaaab4;font-size:12px;font-weight:600;padding:0}
.sf-row--example{opacity:.7}.sf-muted{color:#8e8e98;justify-content:flex-start;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:900px){.sf-head{display:none}.sf-row{grid-template-columns:minmax(0,1fr);gap:4px}.sf-actions{justify-content:flex-start}}
</style>
