<script setup>
import {computed,nextTick,onMounted,ref} from 'vue'
import {call} from '../../features/api'
import {errorText,toast} from '../../composables/useToasts'
import {usualFolders} from '../../features/usualFolders'
import BaseButton from '../ui/BaseButton.vue'
import PanelClose from '../layout/PanelClose.vue'
import TextInput from '../ui/TextInput.vue'
import SelectField from '../ui/SelectField.vue'
import {PhArrowUpRight,PhCheckCircle,PhCircleNotch,PhMinusCircle,PhPlus,PhTrash,PhWarningCircle} from '@phosphor-icons/vue'

// The add-folders table in the Folders page's Selected folder card. Each row is one Locations row: a
// folder made in Drive, or, when a Drive link is pasted, a folder that already exists. A row can go
// inside an existing folder or inside a row above it, so a domain, its entities and their folders can
// be added in one go. A row straight inside a domain becomes an entity's folder when it is given an
// entity name; folders inside it carry that entity. A new domain or entity also offers the usual folders as
// ticks, which become rows of their own when it is saved. Rows are saved one call at a time, parents first, and each shows how it went.
const props=defineProps({builder:{type:Object,default:null},parentRow:{type:Number,default:0}})
const emit=defineEmits(['close','saved','setup'])

// One batch is capped so a pasted list can't start hundreds of Drive calls; each row takes a few seconds.
const MAX_ROWS=25
const TYPES={
  Hub:"A domain's own folder. Everything for that area of work goes inside it.",
  'Agent output':'Agents save their documents here. Give each domain or entity at least one.',
  'Agent reference':'Your own material, like notes, briefs and plans. Agents read it for context and never change it.',
  Node:"Holds other folders to keep things tidy. Agents don't read or save here.",
  Others:'Anything agents should leave alone.'
}
const ENTITY_HELP="This is the entity's own folder, so its type is Node. Add Agent output and Agent reference folders inside it."
const FOLDER_TYPES=['Agent output','Agent reference','Node','Others']

let nextId=1
const blank=parent=>({id:nextId++,parent,label:'',entity:'',type:'Agent output',purpose:'',url:'',status:'',message:'',made:null,skip:[]})
const rows=ref([]),running=ref(false),root=ref(null)

const folders=computed(()=>(props.builder?.folders||[]).filter(f=>!f.example))
const existing=computed(()=>folders.value.filter(f=>f.url&&(f.kind==='Root folder'||f.kind==='Entity folder'||f.type==='Node')))
const pathOf=f=>[f.domain,f.kind!=='Root folder'&&f.entity&&f.kind!=='Entity folder'?f.entity:'',f.name].filter(Boolean).join(' › ')
const filled=r=>!!(r.label.trim()||r.entity.trim()||r.url.trim()||r.purpose.trim())

// What a row's parent looks like, whether it is already in Locations or a row above it in this table.
function parentOf(r){
  if(r.parent==='0')return null
  if(r.parent.startsWith('r:')){
    const f=existing.value.find(x=>x.row===Number(r.parent.slice(2)));if(!f)return null
    return {kind:f.kind,type:f.type,domain:f.domain,entity:f.entity,name:f.name,canAdd:!!f.canAdd,linked:false,row:f.row}
  }
  const p=rows.value.find(x=>x.id===Number(r.parent.slice(2)));if(!p)return null
  const v=view(p)
  return {kind:v.Kind,type:v.Type,domain:v.Domain,entity:v.Entity==='—'?'':v.Entity,name:p.made?.name||p.label.trim()||p.entity.trim()||'new folder',canAdd:!p.url.trim(),linked:!!p.url.trim(),row:p.made?.row||0}
}
// A row is a domain, an entity's folder (an entity name, straight inside a domain) or a folder.
function kindOf(r){const p=parentOf(r);return !p?'domain':p.kind==='Root folder'&&r.entity.trim()?'business':'folder'}
function typeChoices(r){const k=kindOf(r);return k==='domain'?['Hub']:k==='business'?['Node']:FOLDER_TYPES}
function typeOf(r){const list=typeChoices(r);return list.includes(r.type)?r.type:list[0]}
const entityEditable=r=>{const p=parentOf(r);return !!p&&p.kind==='Root folder'}
// The Locations row this adds, as the backend writes it (setupPlanRow_ in Setup.js).
function view(r){
  const p=parentOf(r),name=r.label.trim()||(r.url.trim()?'name from Drive':'—')
  if(!p)return {Domain:name,Entity:'—',Kind:'Root folder',Type:'Hub'}
  if(kindOf(r)==='business')return {Domain:p.domain,Entity:r.entity.trim(),Kind:'Entity folder',Type:'Node'}
  return {Domain:p.domain,Entity:p.entity||'—',Kind:'Subfolder',Type:typeOf(r)}
}
// Entity is the business, product or client a folder belongs to. It is typed on the entity's own folder,
// straight inside a domain, and every folder inside that one carries it.
function entityOf(r){const v=view(r);return v.Entity==='—'?'':v.Entity}
function entityHint(r){
  if(kindOf(r)==='domain')return 'A domain has no entity. Add its entities as folders inside it.'
  if(entityEditable(r))return r.entity.trim()?'This folder becomes the '+r.entity.trim()+' entity, and folders inside it belong to it.':'Optional. Type a business, product or client name to make this folder an entity.'
  return entityOf(r)?'Comes from the entity folder it is inside.':'None, because its parent folder has no entity.'
}
// Where a row can go: a new domain, a listed folder that holds others, or a row above that will.
function placesFor(r){
  const i=rows.value.indexOf(r)
  const above=rows.value.slice(0,i).filter(x=>filled(x)&&x.status!=='failed'&&(()=>{const v=view(x);return v.Kind!=='Subfolder'||v.Type==='Node'})())
  return [{value:'0',label:'None, this is a new domain'},
    ...existing.value.filter(f=>!rows.value.some(x=>x.made?.row===f.row)).map(f=>({value:'r:'+f.row,label:pathOf(f)})),
    ...above.map(x=>({value:'n:'+x.id,label:'Folder '+(rows.value.indexOf(x)+1)+': '+(x.label.trim()||x.entity.trim()||'new folder')+(x.made?'':' (new)')}))]
}
// A row that can't be saved as it stands, and why.
function problem(r){
  if(!filled(r)||r.status==='done')return ''
  const p=parentOf(r),link=r.url.trim()
  if(r.parent!=='0'&&!p)return 'Choose where it goes again.'
  if(link&&!/\/folders\//.test(link))return 'Paste a Drive folder link. It contains /folders/.'
  if(!link&&!r.label.trim()&&kindOf(r)!=='business')return 'Give it a name.'
  if([r.label,r.entity].some(t=>/[\/\\]/.test(t)||/\(example\)/i.test(t)))return 'Use names without slashes or "(Example)".'
  if(!link&&!p&&!props.builder?.ready)return 'setup'
  // A domain with entities keeps its folders inside them (setupPlanRow_ refuses a loose folder).
  if(p&&p.kind==='Root folder'&&kindOf(r)==='folder'&&(folders.value.some(x=>x.kind==='Entity folder'&&x.domain===p.domain)||rows.value.some(x=>x!==r&&x.parent===r.parent&&kindOf(x)==='business'&&x.status!=='failed')))return p.domain+' has entities, so put this folder inside one of them, or give it an entity name to make it one.'
  if(!link&&p&&!p.canAdd)return p.linked?'Its parent is a folder you already had, so Horology can\'t create inside it. Paste a link for this one too.':p.name+' was made outside Horology, so Horology can\'t create inside it. Create it in Drive and paste its link.'
  return ''
}
// The usual folders a row will make inside itself. Not for a linked folder, which Horology can't create inside, and
// not for a domain that is given entities here, because its folders go inside them.
const usual=computed(()=>usualFolders(folders.value))
const offersUsual=r=>r.status!=='done'&&kindOf(r)!=='folder'&&!r.url.trim()&&filled(r)&&!rows.value.some(x=>x!==r&&x.parent==='n:'+r.id&&kindOf(x)==='business')
// Digests is one folder for the whole workspace, so only the first row that can take it offers it.
function choicesFor(r){const first=rows.value.find(offersUsual);const own=rows.value.filter(x=>x.parent==='n:'+r.id).map(x=>x.label.trim().toLowerCase());return usual.value.filter(f=>(f.name!=='Digests'||r===first)&&!own.includes(f.name.toLowerCase()))}
const picked=r=>offersUsual(r)?choicesFor(r).filter(f=>!r.skip.includes(f.name)):[]
function toggleUsual(r,name){r.skip=r.skip.includes(name)?r.skip.filter(n=>n!==name):[...r.skip,name]}
const planned=computed(()=>todo.value.reduce((n,r)=>n+1+picked(r).length,0))
const tooMany=computed(()=>doneCount.value+planned.value>MAX_ROWS)
// Ticks become ordinary rows under theirs, so each shows how it went and can be tried again.
function addUsualRows(){
  const plan=rows.value.map(r=>[r,r.status==='done'?[]:picked(r)])
  rows.value=plan.flatMap(([r,list])=>[r,...list.map(f=>({...blank('n:'+r.id),label:f.name,type:f.type,purpose:f.purpose}))])
}
const todo=computed(()=>rows.value.filter(r=>filled(r)&&r.status!=='done'))
const blocked=computed(()=>todo.value.some(r=>problem(r)))
const doneCount=computed(()=>rows.value.filter(r=>r.status==='done').length)
const finished=computed(()=>doneCount.value>0&&!todo.value.length)

function setParent(r,value){r.parent=String(value);if(!entityEditable(r))r.entity=''}
function addRow(after){
  if(rows.value.length>=MAX_ROWS)return
  const base=after||rows.value[rows.value.length-1]
  // A new row goes inside the row above when that row holds folders, otherwise next to it.
  let parent=props.parentRow?'r:'+props.parentRow:'0'
  if(base&&filled(base)){const v=view(base);parent=v.Kind!=='Subfolder'||v.Type==='Node'?'n:'+base.id:base.parent}
  const r=blank(parent);rows.value.push(r);setParent(r,parent)
  nextTick(()=>root.value?.querySelectorAll('.fb-row')[rows.value.length-1]?.querySelector('input')?.focus())
}
function removeRow(r){
  rows.value=rows.value.filter(x=>x!==r)
  rows.value.forEach(x=>{if(x.parent==='n:'+r.id)setParent(x,r.parent)})
  if(!rows.value.length)addRow()
}
function reset(){rows.value=[];const r=blank(props.parentRow?'r:'+props.parentRow:'0');rows.value.push(r);setParent(r,r.parent)}
reset()
onMounted(()=>nextTick(()=>root.value?.querySelector('.fb-row input')?.focus()))
function onKey(event){if(event.key==='Escape'&&!running.value){event.preventDefault();emit('close')}}

async function submit(){
  if(running.value||blocked.value||tooMany.value||!todo.value.length)return
  addUsualRows()
  running.value=true
  let builder=null,last=null
  const warnings=new Set()
  for(const r of todo.value){r.status='waiting';r.message=''}
  for(const r of rows.value){
    if(r.status!=='waiting')continue
    const p=parentOf(r)
    if(r.parent!=='0'&&(!p||!p.row)){r.status='skipped';r.message="Skipped because the row it goes inside wasn't added.";continue}
    r.status='working'
    const kind=kindOf(r),link=r.url.trim()
    const request={kind,parentRow:p?p.row:undefined,label:r.label.trim(),entity:kind==='business'?r.entity.trim():undefined,type:kind==='folder'?typeOf(r):undefined,purpose:r.purpose.trim()}
    try{
      const result=await call(link?'addSetupFolderLink':'addSetupFolder',link?{...request,url:link}:request)
      r.made=result.created;r.status='done';builder=result.status;last=result.created
      ;(result.warnings||[]).forEach(w=>warnings.add(w))
    }catch(e){r.status='failed';r.message=errorText(e)}
  }
  running.value=false
  warnings.forEach(w=>toast.error(w))
  if(builder)emit('saved',{builder,last})
}
const STATUS={waiting:'Waiting',working:'Adding…',done:'Added',failed:'Failed',skipped:'Skipped'}
</script>

<template>
  <div ref="root" class="fb" @keydown="onKey">
    <header class="fb-head">
      <div class="card-bar"><span class="eyebrow">New folders</span><h2>Add folders</h2><PanelClose :disabled="running" @click="emit('close')"/></div>
      <p class="fb-hint">One block per folder. Choose a folder above as the <b>Parent folder</b> to add a domain, its entities and their folders together. Leave <b>Drive link</b> empty to create the folder, or paste a link to use a folder you already have. Up to {{MAX_ROWS}} folders at a time.</p>
    </header>

    <form class="fb-body" @submit.prevent="submit">
      <div class="fb-list" aria-label="Folders to add">
        <fieldset v-for="(r,i) in rows" :key="r.id" class="fb-row" :class="'is-'+(r.status||'edit')">
          <legend class="fb-n">Folder {{i+1}}</legend>
          <button type="button" class="fb-remove" :aria-label="'Remove folder '+(i+1)" :disabled="running || r.status==='done'" @click="removeRow(r)"><PhTrash :size="15" aria-hidden="true"/></button>
          <label class="fb-field"><span class="select-label">{{kindOf(r)==='domain' ? 'Domain name' : 'Folder name'}}</span>
            <TextInput v-model="r.label" maxlength="60" :placeholder="kindOf(r)==='domain' ? 'Software' : kindOf(r)==='business' ? r.entity.trim() || 'My app' : 'Research'" :disabled="running || r.status==='done'"/></label>
          <SelectField :model-value="r.parent" label="Parent folder" :disabled="running || r.status==='done'" @update:model-value="setParent(r,$event)">
            <option v-for="o in placesFor(r)" :key="o.value" :value="o.value">{{o.label}}</option>
          </SelectField>
          <SelectField :model-value="typeOf(r)" label="Type" :disabled="running || r.status==='done' || typeChoices(r).length<2" @update:model-value="r.type=$event">
            <option v-for="t in typeChoices(r)" :key="t" :value="t">{{t}}</option>
          </SelectField>
          <label class="fb-field"><span class="select-label">Entity</span>
            <TextInput v-if="entityEditable(r)" v-model="r.entity" maxlength="60" placeholder="None" :aria-describedby="'fb-ent-'+r.id" :disabled="running || r.status==='done'"/>
            <input v-else class="text-input fb-derived" :value="entityOf(r) || 'None'" readonly tabindex="-1" :aria-describedby="'fb-ent-'+r.id"/>
            <small :id="'fb-ent-'+r.id">{{entityHint(r)}}</small></label>
          <label class="fb-field fb-url"><span class="select-label">Drive link (optional)</span>
            <TextInput v-model="r.url" placeholder="https://drive.google.com/drive/folders/…" spellcheck="false" :disabled="running || r.status==='done'"/>
            <small>Leave it empty to create a new folder. Paste a link to use a folder you already have.</small></label>
          <label class="fb-field fb-wide"><span class="select-label">Purpose (optional)</span>
            <textarea v-model="r.purpose" class="fb-purpose" rows="3" maxlength="200" placeholder="What goes in it. Agents read this to decide what belongs here." :disabled="running || r.status==='done'"></textarea></label>
          <fieldset v-if="offersUsual(r)" class="fb-usual"><legend class="select-label">Folders to make inside it</legend>
            <label v-for="f in choicesFor(r)" :key="f.name"><input type="checkbox" :checked="!r.skip.includes(f.name)" :disabled="running" @change="toggleUsual(r,f.name)"/><span><b>{{f.name}}</b> {{f.purpose}}</span></label>
            <small v-if="kindOf(r)==='domain'">If this domain will hold several entities, untick these and add each entity as a folder inside it. Each entity gets its own set.</small></fieldset>
          <div class="fb-meta">
            <span class="fb-row-of">Locations row: {{Object.entries(view(r)).map(([k,v])=>k+' '+v).join(' · ')}}</span>
            <span v-if="r.status" class="fb-status" :class="r.status" role="status">
              <PhCircleNotch v-if="r.status==='working'" class="fb-spin" :size="14" aria-hidden="true"/><PhCheckCircle v-else-if="r.status==='done'" :size="14" weight="fill" aria-hidden="true"/><PhWarningCircle v-else-if="r.status==='failed'" :size="14" aria-hidden="true"/><PhMinusCircle v-else :size="14" aria-hidden="true"/>
              {{STATUS[r.status]}}<template v-if="r.status==='done'">: {{r.made.name}} <a :href="r.made.url" target="_blank" rel="noopener">Open <PhArrowUpRight :size="13" aria-hidden="true"/></a></template><template v-else-if="r.message">. {{r.message}}</template>
            </span>
            <span v-else-if="problem(r)==='setup'" class="fb-problem">New domains go in your Horology folder, which Set up makes. <button type="button" class="fb-link" @click="emit('setup')">Open Set up</button></span>
            <span v-else-if="problem(r)" class="fb-problem">{{problem(r)}}</span>
            <span v-else class="fb-type-help">{{kindOf(r)==='business' ? ENTITY_HELP : TYPES[typeOf(r)]}}</span>
          </div>
        </fieldset>
      </div>
      <BaseButton type="button" class="fb-add" :disabled="running || rows.length>=MAX_ROWS" @click="addRow()"><PhPlus :size="15" aria-hidden="true"/> {{rows.length>=MAX_ROWS ? 'Limit of '+MAX_ROWS+' folders' : 'Add another folder'}}</BaseButton>

      <footer class="fb-foot">
        <span class="fb-summary" role="status">{{running ? 'Adding folders, one at a time…' : finished ? doneCount+' added. They are in Locations and the dropdowns.' : tooMany ? 'That is more than '+MAX_ROWS+' folders. Untick or remove some, and add them after these.' : todo.length ? planned+(planned===1 ? ' folder' : ' folders')+' to add' : ''}}</span>
        <template v-if="finished"><BaseButton type="button" @click="reset">Add more</BaseButton><BaseButton variant="primary" type="button" @click="emit('close')">Done</BaseButton></template>
        <template v-else><BaseButton type="button" :disabled="running" @click="emit('close')">Cancel</BaseButton><BaseButton variant="primary" type="submit" :disabled="running || blocked || tooMany || !todo.length">{{running ? 'Adding…' : doneCount ? 'Try again' : 'Add folders'}}</BaseButton></template>
      </footer>
    </form>
  </div>
</template>

<style scoped>
.fb{display:flex;flex-direction:column;color:#e4e4e7;container-type:inline-size}
.fb-head{margin-bottom:14px}
.fb-head h2{margin:2px 0 6px;font-size:18px}
.fb-hint{margin:0;color:#8e8e98;font-size:12px;line-height:1.5}
.fb-body{display:flex;flex-direction:column;gap:12px;font-size:13px}
.fb-list{display:flex;flex-direction:column;gap:10px}
.fb-row{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 12px;margin:0;padding:12px 14px 14px;border:1px solid #34343c;border-radius:10px;min-width:0}
.fb-row.is-done{background:#18221b;border-color:#2f4a36}.fb-row.is-failed{background:#2a1c1c;border-color:#5a3333}.fb-row.is-working{background:#22212b}
.fb-n{padding:0 6px;color:#a4a4af;font-size:11px;font-weight:700;letter-spacing:.04em}
.fb-field{display:flex;flex-direction:column;gap:6px;min-width:0}
.fb-field small{color:#8e8e98;font-size:11px;line-height:1.4}
.fb-wide{grid-column:1/-1}
.fb-url{grid-column:span 2}
.fb-derived{background:#26262b;color:#c9c9d0;border-color:#34343c;cursor:default}
.fb-usual{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px;margin:0;padding:0;border:0;min-width:0}
.fb-usual legend{padding:0;margin-bottom:8px}
.fb-usual label{display:flex;align-items:flex-start;gap:8px;color:#a4a4af;font-size:12px;line-height:1.45;cursor:pointer}
.fb-usual b{color:#e4e4e7;font-weight:600}
.fb-usual input{flex:none;width:16px;height:16px;margin:1px 0 0;accent-color:#8b7cf6}
.fb-usual small{grid-column:1/-1;color:#8e8e98;font-size:11px;line-height:1.4}
.fb-purpose{min-height:72px;font-size:13px;border-radius:8px;padding:8px 11px;background:#fff;border-color:#d4d4d9;color:#18181b}
.fb-purpose::placeholder{color:#8a8a93}
.fb-purpose:disabled{opacity:.6}
.fb-row :deep(.text-input),.fb-row :deep(.select-trigger){width:100%;min-width:0}
.fb-remove{position:absolute;top:-12px;right:10px;display:grid;place-items:center;width:28px;height:28px;border:1px solid #34343c;border-radius:7px;background:#1a1a1e;color:#8e8e98}.fb-remove:hover:not(:disabled){background:#2a2a30;color:#f0a0a0}.fb-remove:disabled{opacity:.3}
.fb-meta{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px 14px;font-size:11.5px;line-height:1.45}
.fb-row-of{color:#8e8e98}
.fb-type-help{color:#a9a3c9}
.fb-problem{color:#f0d27a}
.fb-link{border:0;background:none;padding:0;color:#c9bfff;font-weight:600;text-decoration:underline;font-size:inherit}
.fb-status{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap}
.fb-status.done{color:#8fd6a2}.fb-status.failed{color:#f0a0a0}.fb-status.working{color:#c9bfff}.fb-status.waiting,.fb-status.skipped{color:#a4a4af}
.fb-status a{display:inline-flex;align-items:center;gap:2px;color:#c9bfff}
.fb-spin{animation:fb-spin 1s linear infinite}
@keyframes fb-spin{to{transform:rotate(360deg)}}
.fb-add{align-self:flex-start}
.fb-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:14px;border-top:1px solid #2c2c33}
.fb-summary{margin-right:auto;color:#a4a4af;font-size:12px}
/* The card is half the page on most screens, so the fields wrap by the card's width, not the window's. */
@container (max-width:700px){.fb-row{grid-template-columns:repeat(2,minmax(0,1fr))}.fb-row>.fb-field:first-of-type{grid-column:1/-1}.fb-url{grid-column:span 1}}
@container (max-width:420px){.fb-row,.fb-usual{grid-template-columns:1fr}.fb-url{grid-column:auto}}
@media(prefers-reduced-motion:reduce){.fb-spin{animation:none}}
</style>
