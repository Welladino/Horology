<script setup>
import {computed,nextTick,onMounted,onUnmounted,ref,watch} from 'vue'
import {call,safeLink} from '../../features/api'
import {loadEntityMap} from '../../features/entityMap'
import {errorText,toast} from '../../composables/useToasts'
import {useGraphTask} from '../../composables/useGraphTask'
import BaseButton from '../ui/BaseButton.vue'
import LoadingState from '../ui/LoadingState.vue'
import EmptyState from '../ui/EmptyState.vue'
import DocCard from '../ui/DocCard.vue'
import SheetPanel from '../layout/SheetPanel.vue'
import MobileDock from '../mobile/MobileDock.vue'
import {isMobile,searchOpen,toggleSearch} from '../../composables/useMobile'
import PhoneGroup from '../mobile/PhoneGroup.vue'
import PhoneRow from '../mobile/PhoneRow.vue'
import {PhArrowClockwise,PhArrowsClockwise,PhCaretLeft,PhCircleNotch,PhCornersIn,PhFunnelSimple,PhMagnifyingGlass,PhQuestion,PhX} from '@phosphor-icons/vue'

// The named things the document graph found in your documents and how they relate: a matrix of
// entity type against entity type (each cell split by relation) and, below it, a graph of every entity
// you can drag, pan and zoom. Clicking a cell or a circle opens a drawer like a Records item's, with
// the cell's pairs or the entity's lens. Types come from the Entity types tab; entities from the
// Entities tab the sync writes; relationships and the documents behind them from the last map refresh
// by the connected computer.
const props=defineProps({searchQuery:{type:String,default:''}})
const emit=defineEmits(['navigate'])
const data=ref(null),loading=ref(true)
const domain=ref(''),kind=ref(''),filterOpen=ref(false),focusId=ref(null),cellKey=ref(''),panel=ref('lens'),opened=ref(new Set()),drawerOpen=ref(false)
const drawer=ref(null),closeButton=ref(null)
const task=useGraphTask(t=>{if(t.kind==='map')load()})
const LENS_TOP=8

import {REL_COLOURS,SPARE,TYPE_COLOURS} from '../../features/entityTypes'
const PASSIVE={uses:'used by',targets:'targeted by',supplies:'supplied by','part of':'has part',replaces:'replaced by',owns:'owned by'}
const LENS=[['Up against',['competes with','replaces']],['Works with',['uses','integrates with','part of','supplies']],['Reaches and owns',['targets','owns']]]
const groupOf=r=>LENS.find(g=>g[1].includes(r))?.[0]||'Other links'

const nodes=computed(()=>data.value?.nodes||[])
const byId=computed(()=>Object.fromEntries(nodes.value.map(n=>[n.id,n])))
const links=computed(()=>(data.value?.links||[]).filter(l=>byId.value[l.source]&&byId.value[l.target]))
// The tab's order first, then anything found in the data that the tab doesn't list (a type renamed since).
function ordered(listed,seen,last){
  const out=[...listed];seen.forEach(x=>{if(x&&!out.includes(x))out.push(x)})
  if(last&&out.includes(last))out.push(...out.splice(out.indexOf(last),1))
  return out
}
const types=computed(()=>ordered(data.value?.types?.entity||[],nodes.value.map(n=>n.bucket),'other'))
const relations=computed(()=>ordered(data.value?.types?.relation||[],links.value.map(l=>l.relation)))
function paint(name,list,fixed){
  if(fixed[name])return fixed[name]
  const spare=list.filter(x=>!fixed[x]);return SPARE[Math.max(0,spare.indexOf(name))%SPARE.length]
}
const typeColour=t=>paint(t,types.value,TYPE_COLOURS)
const relColour=r=>paint(r,relations.value,REL_COLOURS)
const tint=(hex,a)=>{const n=parseInt(hex.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
const relText=(r,out)=>out?r:PASSIVE[r]||r
const byPassages=(a,b)=>(b.passages||0)-(a.passages||0)

// Filters, in a side panel like the Pipeline's. Domain keeps relationships with an end named in that
// domain's documents; entity type keeps relationships with an end of that type.
const inDomain=(n,d=domain.value)=>!d||(n.domains||[]).includes(d)
const domains=computed(()=>[...new Set(nodes.value.flatMap(n=>n.domains||[]))].sort())
const domainCount=d=>nodes.value.filter(n=>inDomain(n,d)).length
const kindCount=t=>nodes.value.filter(n=>n.bucket===t&&inDomain(n)).length
const toggle=(field,value)=>{field.value=field.value===value?'':value}
function clearFilters(){domain.value='';kind.value=''}
const scoped=computed(()=>links.value.filter(l=>{const ends=[byId.value[l.source],byId.value[l.target]]
  return (!domain.value||ends.some(n=>inDomain(n)))&&(!kind.value||ends.some(n=>n.bucket===kind.value))}))
const relUsed=computed(()=>relations.value.filter(r=>scoped.value.some(l=>l.relation===r)))

// The entity open in the drawer, if any.
const focus=computed(()=>drawerOpen.value&&panel.value==='lens'?byId.value[focusId.value]||null:null)

/* ---------- matrix: type against type ---------- */
const keyOf=l=>byId.value[l.source].bucket+'|'+byId.value[l.target].bucket
const cells=computed(()=>{const c={};scoped.value.forEach(l=>{const x=c[keyOf(l)]||(c[keyOf(l)]={n:0,p:0,links:[],by:{}});x.n++;x.p+=l.passages||0;x.links.push(l);x.by[l.relation]=(x.by[l.relation]||0)+1});return c})
const maxP=computed(()=>Math.max(1,...Object.values(cells.value).map(c=>c.p)))
const touched=computed(()=>focus.value?new Set(scoped.value.filter(l=>l.source===focus.value.id||l.target===focus.value.id).map(keyOf)):null)
// Square-root scale, so a cell with one weak link is still visible beside the strongest.
const cellStyle=c=>({background:tint('#a99cf0',0.16+0.84*Math.sqrt(c.p/maxP.value))})
const segments=c=>relations.value.filter(r=>c.by[r]).map(r=>({r,n:c.by[r],colour:relColour(r)}))
const cellLabel=(a,b,c)=>`${a} to ${b}: ${c.n} ${c.n===1?'relationship':'relationships'}, ${c.p} passages. `+segments(c).map(s=>s.r+' '+s.n).join(', ')
const cell=computed(()=>drawerOpen.value&&panel.value==='cell'?cells.value[cellKey.value]||null:null)
const cellMax=computed(()=>Math.max(1,...(cell.value?.links||[]).map(l=>l.passages||0)))
const cellGroups=computed(()=>{
  if(!cell.value)return []
  return relations.value.map(r=>({r,list:cell.value.links.filter(l=>l.relation===r).sort(byPassages)}))
})
// The cell drawer's quadrants: the eight relations in four families of two, always in the same place.
// A relation added on the Entity types tab goes in Other links below them.
// Each family takes the colour of its first relation, so a quadrant matches the matrix's relation bars.
const QUADS=[['Up against','Rivals and substitutes',['competes with','replaces'],'#f07f7f'],['Works with','Tools and connections',['uses','integrates with'],'#6fb8f0'],
  ['Built from','Parts and suppliers',['part of','supplies'],'#a99cf0'],['Reaches','Audiences, markets and ownership',['targets','owns'],'#6fcf8a']]
const quads=computed(()=>{
  const by=Object.fromEntries(cellGroups.value.map(g=>[g.r,g])),placed=QUADS.flatMap(q=>q[2])
  const out=QUADS.map(([title,about,rs,colour])=>({title,about,colour,rels:rs.map(r=>by[r]||{r,list:[]})}))
  const extra=cellGroups.value.filter(g=>!placed.includes(g.r))
  if(extra.some(g=>g.list.length))out.push({title:'Other links',about:'Relations added on the Entity types tab',rels:extra,wide:true,colour:'#e8d36f'})
  return out.map(q=>({...q,n:q.rels.reduce((t,g)=>t+g.list.length,0)}))
})

/* ---------- graph: every entity with a relationship, laid out by a small force simulation ---------- */
const W=1000,H=620
const gNodes=computed(()=>{const ids=new Set();scoped.value.forEach(l=>{ids.add(l.source);ids.add(l.target)});return nodes.value.filter(n=>ids.has(n.id))})
const pos=ref({})
function layout(){
  const list=gNodes.value,ls=scoped.value,ts=types.value.filter(t=>list.some(n=>n.bucket===t))
  // Each type drifts to its own side, so things of a kind sit together.
  const anchor={};ts.forEach((t,i)=>{const a=i/Math.max(1,ts.length)*Math.PI*2-Math.PI/2;anchor[t]={x:W/2+Math.cos(a)*W*0.3,y:H/2+Math.sin(a)*H*0.32}})
  const p={}
  list.forEach((n,i)=>{const old=pos.value[n.id],a=anchor[n.bucket]||{x:W/2,y:H/2}
    p[n.id]=old?{x:old.x,y:old.y,vx:0,vy:0}:{x:a.x+Math.cos(i*2.4)*40,y:a.y+Math.sin(i*2.4)*40,vx:0,vy:0}})
  const arr=list.map(n=>[n,p[n.id]])
  for(let step=0;step<260;step++){
    const heat=1-step/260
    for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){
      const a=arr[i][1],b=arr[j][1];let dx=a.x-b.x,dy=a.y-b.y,d2=dx*dx+dy*dy||0.01
      if(d2>90000)continue
      const f=2400/d2,d=Math.sqrt(d2);dx/=d;dy/=d
      a.vx+=dx*f;a.vy+=dy*f;b.vx-=dx*f;b.vy-=dy*f
    }
    ls.forEach(l=>{const a=p[l.source],b=p[l.target];if(!a||!b)return;const dx=b.x-a.x,dy=b.y-a.y,d=Math.sqrt(dx*dx+dy*dy)||1,f=(d-100)*0.025
      a.vx+=dx/d*f;a.vy+=dy/d*f;b.vx-=dx/d*f;b.vy-=dy/d*f})
    arr.forEach(([n,q])=>{const a=anchor[n.bucket]||{x:W/2,y:H/2}
      q.vx+=(a.x-q.x)*0.004+(W/2-q.x)*0.002;q.vy+=(a.y-q.y)*0.004+(H/2-q.y)*0.002
      const cap=12*heat+1;q.vx=Math.max(-cap,Math.min(cap,q.vx));q.vy=Math.max(-cap,Math.min(cap,q.vy))
      q.x=Math.max(30,Math.min(W-30,q.x+q.vx));q.y=Math.max(30,Math.min(H-30,q.y+q.vy));q.vx*=0.55;q.vy*=0.55})
  }
  pos.value=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{x:v.x,y:v.y}]))
}
watch(()=>gNodes.value.map(n=>n.id).join(','),layout,{immediate:true})
const radius=n=>6+Math.sqrt(n.documents||0)*2.8
const hoverId=ref(null)
const near=computed(()=>{
  const id=hoverId.value||focus.value?.id;if(!id)return null
  const s=new Set([id]);scoped.value.forEach(l=>{if(l.source===id)s.add(l.target);if(l.target===id)s.add(l.source)});return s
})
const dim=id=>!!near.value&&!near.value.has(id)
const lineOn=l=>{const id=hoverId.value||focus.value?.id;return !!id&&(l.source===id||l.target===id)}
const showLabel=n=>gNodes.value.length<=40||n.documents>=3||!!near.value?.has(n.id)||matchIds.value.has(n.id)

// Drag a circle to move it; drag the background to pan; scroll to zoom. A press without a drag picks.
const view=ref({x:0,y:0,w:W,h:H}),svg=ref(null)
let drag=null
function toSvg(e){const b=svg.value.getBoundingClientRect();return {x:view.value.x+(e.clientX-b.left)/b.width*view.value.w,y:view.value.y+(e.clientY-b.top)/b.height*view.value.h}}
function onWheel(e){
  const at=toSvg(e),k=e.deltaY>0?1.12:1/1.12,w=Math.max(W/5,Math.min(W*1.8,view.value.w*k)),h=w*H/W
  view.value={x:at.x-(at.x-view.value.x)*w/view.value.w,y:at.y-(at.y-view.value.y)*h/view.value.h,w,h}
}
function onDown(e){
  const g=e.target.closest?.('[data-node]')
  drag=g?{node:+g.dataset.node,start:toSvg(e),moved:false}:{x:e.clientX,y:e.clientY,view:{...view.value},moved:false}
  svg.value.setPointerCapture?.(e.pointerId)
}
function onMove(e){
  if(!drag)return
  if(drag.node!=null){const at=toSvg(e);if(Math.hypot(at.x-drag.start.x,at.y-drag.start.y)>3)drag.moved=true
    if(drag.moved)pos.value={...pos.value,[drag.node]:{x:at.x,y:at.y}};return}
  const b=svg.value.getBoundingClientRect()
  view.value={...drag.view,x:drag.view.x-(e.clientX-drag.x)/b.width*drag.view.w,y:drag.view.y-(e.clientY-drag.y)/b.height*drag.view.h}
}
function onUp(){if(drag&&drag.node!=null&&!drag.moved)inspect(drag.node);drag=null}
function resetView(){view.value={x:0,y:0,w:W,h:H};pos.value={};layout()}

/* ---------- drawer, opened like a Records item's ---------- */
const lens=computed(()=>{
  const e=focus.value;if(!e)return null
  const rels=links.value.filter(l=>l.source===e.id||l.target===e.id)
    .map(l=>({out:l.source===e.id,relation:l.relation,other:byId.value[l.source===e.id?l.target:l.source],passages:l.passages||0})).sort(byPassages)
  const cols=[...LENS.map(g=>g[0]),'Other links'].map(title=>({title,list:rels.filter(r=>groupOf(r.relation)===title)})).filter(c=>c.title!=='Other links'||c.list.length)
  return {count:rels.length,max:Math.max(1,...rels.map(r=>r.passages)),cols}
})
// The top-bar search lists matching entities above the matrix and labels them in the graph.
const matches=computed(()=>{
  const q=props.searchQuery.trim().toLowerCase();if(!q)return []
  return nodes.value.filter(n=>(n.name+' '+(n.aliases||'')).toLowerCase().includes(q)).sort((a,b)=>b.documents-a.documents).slice(0,24)
})
const matchIds=computed(()=>new Set(matches.value.map(n=>n.id)))
const shown=(key,list,n)=>opened.value.has(key)?list:list.slice(0,n)
const open=key=>{opened.value=new Set([...opened.value,key])}
let previousFocus=null
function openDrawer(){
  if(!drawerOpen.value)previousFocus=document.activeElement
  drawerOpen.value=true;opened.value=new Set()
  nextTick(()=>{closeButton.value?.focus();drawer.value?.scrollTo?.(0,0)})
}
function closeDrawer(){drawerOpen.value=false;nextTick(()=>previousFocus?.focus?.())}
function inspect(id){focusId.value=id;panel.value='lens';openDrawer()}
function pickCell(k){cellKey.value=k;panel.value='cell';openDrawer()}
function explain(){panel.value='about';openDrawer()}
function onKeydown(event){
  if(!drawerOpen.value)return
  if(event.key==='Escape'){event.preventDefault();closeDrawer();return}
  if(event.key!=='Tab')return
  const items=[...drawer.value.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')],first=items[0],last=items.at(-1)
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
}
watch([domain,kind],()=>{if(drawerOpen.value&&panel.value!=='about')closeDrawer()})
const about=computed(()=>drawerOpen.value&&panel.value==='about')
const drawerHead=computed(()=>about.value?['ENTITIES','How this map is made']:cell.value?['RELATIONSHIPS',cellKey.value.replace('|',' → ')]:['ENTITY',focus.value?.name||''])

async function load(){
  try{const result=await loadEntityMap(call);data.value=result;task.settle(result.task)}
  catch(e){toast.error(errorText(e))}
  finally{loading.value=false}
}
const mapLine=computed(()=>{
  const t=task.current.value,c=task.computer.value,m=task.view.value?.map
  if(t&&t.kind==='map'&&t.state==='queued')return 'Waiting for '+(c?.name||'your computer')+' to pick it up…'
  if(t&&t.kind==='map'&&t.state==='running')return (c?.name||'Your computer')+' is reading entities and relationships from the graph…'
  if(t&&t.kind==='map'&&t.state==='failed')return t.message
  if(!c)return 'Connect a computer to load relationships from the graph.'
  if(!c.graph)return c.name+' is not signed in to the document graph.'
  return m?.updated?'Relationships last loaded '+new Date(m.updated).toLocaleString()+'.':'Relationships have not been loaded yet.'
})
const mapBusy=computed(()=>task.busy.value&&task.current.value?.kind==='map')
onMounted(()=>{document.addEventListener('keydown',onKeydown);load()})
onUnmounted(()=>document.removeEventListener('keydown',onKeydown))
defineExpose({load})
// Phones: a plain list instead of the matrix and graph. Entities are grouped by type, and tapping one
// opens its connections.
const picked=ref(null)
const phoneGroups=computed(()=>{
  const q=props.searchQuery.trim().toLowerCase()
  return types.value.filter(t=>!kind.value||kind.value===t).map(t=>[t.charAt(0).toUpperCase()+t.slice(1),nodes.value.filter(n=>n.bucket===t&&inDomain(n)&&(!q||(n.name+' '+(n.aliases||'')).toLowerCase().includes(q)))]).filter(g=>g[1].length)
})
const connections=n=>{const c=links.value.filter(l=>l.source===n.id||l.target===n.id).length;return data.value.hasLinks?c+(c===1?' connection':' connections'):n.documents+(n.documents===1?' document':' documents')}
const phoneEntity=computed(()=>byId.value[picked.value]||null)
const phoneLinks=computed(()=>links.value.filter(l=>l.source===picked.value||l.target===picked.value).sort(byPassages).map(l=>{const text=relText(l.relation,l.source===picked.value);return {other:byId.value[l.source===picked.value?l.target:l.source],text:text.charAt(0).toUpperCase()+text.slice(1)}}))
const phoneDocs=computed(()=>phoneEntity.value?.sources||[])
const dock=computed(()=>[
  {label:'Filters',icon:PhFunnelSimple,count:filtersOn.value,run:()=>{filterOpen.value=true}},
  {label:'Search',icon:PhMagnifyingGlass,pressed:searchOpen.value,run:toggleSearch},
  {label:'Refresh',icon:PhArrowClockwise,disabled:loading.value,run:()=>load()},
  {label:mapBusy.value?'Loading…':'Load links',icon:PhArrowsClockwise,disabled:!task.computer.value?.graph||task.busy.value||task.asking.value,run:()=>task.request('map')}])
const filtersOn=computed(()=>(domain.value?1:0)+(kind.value?1:0))
</script>

<template>
  <div class="em">
    <Teleport v-if="!isMobile" defer to="#kn-bar-slot">
      <BaseButton variant="primary" class="button--ink" :disabled="!task.computer.value?.graph || task.busy.value || task.asking.value" :title="mapLine" @click="task.request('map')">
        <PhCircleNotch v-if="mapBusy" class="em-spin" :size="15" aria-hidden="true"/><PhArrowsClockwise v-else :size="15" aria-hidden="true"/> {{mapBusy ? 'Loading…' : 'Load relationships'}}</BaseButton>
    </Teleport>

    <div class="workspace-list-layout" :class="{'filters-collapsed':!filterOpen}">
    <button v-if="!filterOpen" class="filter-reopen" type="button" aria-label="Show filters" @click="filterOpen=true"><PhFunnelSimple :size="16" aria-hidden="true"/><span>Filters{{filtersOn ? ' ('+filtersOn+')' : ''}}</span></button>
    <SheetPanel class="filter-panel" :class="{'is-closed':!filterOpen}" :inert="!filterOpen" :aria-hidden="!filterOpen" :open="filterOpen" label="filters" title="Filters" clear @clear="clearFilters" @close="filterOpen=false">
      <div class="filter-panel-head"><h3>Filters</h3><div class="filter-panel-actions"><button type="button" @click="clearFilters">Clear</button><button type="button" aria-label="Collapse filters" title="Collapse filters" @click="filterOpen=false"><PhCaretLeft :size="16" aria-hidden="true"/></button></div></div>
      <fieldset v-if="domains.length" class="filter-set"><legend>Domain</legend><label v-for="d in domains" :key="d"><input type="checkbox" :checked="domain===d" @change="toggle(domain,d)"/><span class="em-f-name">{{d}}</span><span class="em-f-count">{{domainCount(d)}}</span></label></fieldset>
      <fieldset v-if="nodes.length" class="filter-set"><legend>Entity type</legend><template v-for="t in types" :key="t"><label v-if="kindCount(t)"><input type="checkbox" :checked="kind===t" @change="toggle(kind,t)"/><i class="em-f-dot" :style="{background:typeColour(t)}"></i><span class="em-f-name">{{t}}</span><span class="em-f-count">{{kindCount(t)}}</span></label></template></fieldset>
      <button type="button" class="em-f-help" @click="isMobile && (filterOpen=false);explain()"><PhQuestion :size="15" aria-hidden="true"/>How this map is made</button>
    </SheetPanel>
    <div class="workspace-list-content em-main">
      <LoadingState v-if="loading" label="Loading entities…"/>
      <EmptyState v-else-if="data && !data.nodes.length" title="No entities yet" description="Entities appear after the document graph sync reads your included documents. Include documents on the Documents page and sync them first."/>
      <template v-else-if="data">
        <p v-if="mapBusy || !task.computer.value?.graph || task.current.value?.state==='failed'" class="em-status" role="status">
          <PhCircleNotch v-if="mapBusy" class="em-spin" :size="14" aria-hidden="true"/>{{mapLine}}
          <button v-if="!task.computer.value" type="button" class="em-link" @click="emit('navigate','Computers')">Connect a computer</button></p>
        <template v-if="isMobile">
          <p v-if="!data.hasLinks" class="ph-text">Relationships are not loaded yet. Load links in the dock asks your connected computer for them.</p>
          <PhoneGroup v-for="[type,list] in phoneGroups" :key="type" v-slot="{item:n}" :name="type" :items="list" :force="!!searchQuery.trim()"><PhoneRow :title="n.name" :detail="connections(n)" @click="picked=n.id"/></PhoneGroup>
          <EmptyState v-if="!phoneGroups.length" title="No matching entities" description="Try another search or filter."/>
        </template>
        <template v-else>
        <section v-if="searchQuery.trim()" class="em-matches" aria-label="Search matches">
          <span>{{matches.length}} {{matches.length===1?'entity matches':'entities match'}}</span>
          <button v-for="n in matches" :key="n.id" type="button" @click="inspect(n.id)"><i :style="{background:typeColour(n.bucket)}"></i>{{n.name}}</button>
        </section>
        <EmptyState v-if="!data.hasLinks" title="No relationships loaded" description="Select Load relationships in the bar above. Your connected computer reads how these entities relate from the document graph."/>
        <template v-else>
          <section class="em-stage" aria-label="Matrix of entity types">
            <header class="em-stage-head"><h3>Which kinds of things connect</h3><span>{{scoped.length}} relationships{{domain?' in '+domain:''}}{{kind?' touching '+kind:''}} · click a cell for its pairs</span><button type="button" class="em-help" @click="explain"><PhQuestion :size="14" aria-hidden="true"/>How this is made</button></header>
            <div class="em-axes">
              <span class="em-axis em-axis-top">To · entity type</span>
              <span class="em-axis em-axis-left">From · entity type</span>
              <div class="em-scroll">
                <div class="em-matrix" role="grid" aria-label="Relationships between entity types" :style="{gridTemplateColumns:'140px repeat('+types.length+',minmax(44px,1fr))'}">
                  <span class="em-corner" role="presentation"><b>From</b><span>→ To</span></span>
                  <span v-for="t in types" :key="'h'+t" class="em-h" :class="{lit:touched&&focus?.bucket===t}" role="columnheader"><i :style="{background:typeColour(t)}"></i>{{t}}</span>
                  <template v-for="a in types" :key="'r'+a">
                    <span class="em-r" :class="{lit:touched&&focus?.bucket===a}" role="rowheader"><i :style="{background:typeColour(a)}"></i>{{a}}</span>
                    <template v-for="b in types" :key="a+'|'+b">
                      <button v-if="cells[a+'|'+b]" type="button" class="em-c" :class="{on:panel==='cell'&&cellKey===a+'|'+b,lit:touched?.has(a+'|'+b)}" :style="cellStyle(cells[a+'|'+b])"
                        :aria-label="cellLabel(a,b,cells[a+'|'+b])" :title="cellLabel(a,b,cells[a+'|'+b])" @click="pickCell(a+'|'+b)">
                        <span>{{cells[a+'|'+b].n}}</span>
                        <span class="em-seg" aria-hidden="true"><i v-for="sg in segments(cells[a+'|'+b])" :key="sg.r" :style="{flex:sg.n,background:sg.colour}"></i></span>
                      </button>
                      <span v-else class="em-c em-z" aria-hidden="true">·</span>
                    </template>
                  </template>
                </div>
              </div>
            </div>
            <ul class="em-legend" aria-label="Relation colours"><li v-for="r in relUsed" :key="r"><i :style="{background:relColour(r)}"></i>{{r}}</li></ul>
            <p class="em-key"><span><b>Brighter</b> = more passages behind it</span><span><b>Bar</b> = mix of relations</span><span v-if="touched"><b>Outlined</b> = where {{focus.name}} appears</span><span class="em-key-right">Types come from the Entity types tab</span></p>
          </section>

          <section class="em-stage" aria-label="Graph of entities">
            <header class="em-stage-head"><h3>How they connect</h3><span>{{gNodes.length}} entities · drag a circle to move it, drag the background to pan, scroll to zoom</span></header>
            <div class="em-canvas">
              <svg ref="svg" :viewBox="view.x+' '+view.y+' '+view.w+' '+view.h" role="img" :aria-label="'Graph of '+gNodes.length+' entities and '+scoped.length+' relationships'"
                @wheel.prevent="onWheel" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp">
                <g class="em-links">
                  <line v-for="(l,i) in scoped" :key="i" :x1="pos[l.source]?.x" :y1="pos[l.source]?.y" :x2="pos[l.target]?.x" :y2="pos[l.target]?.y"
                    :stroke="relColour(l.relation)" :class="{on:lineOn(l),dim:near&&!lineOn(l)}" :stroke-width="1+Math.min(3,(l.passages||0)*0.5)"/>
                </g>
                <g v-for="n in gNodes" :key="n.id" class="em-node" :data-node="n.id" :class="{dim:dim(n.id),on:focus?.id===n.id,hit:matchIds.has(n.id)}"
                  :transform="'translate('+(pos[n.id]?.x||0)+','+(pos[n.id]?.y||0)+')'" tabindex="0" role="button" :aria-label="n.name+', '+n.bucket+', '+n.documents+' documents'"
                  @keydown.enter.prevent="inspect(n.id)" @keydown.space.prevent="inspect(n.id)" @pointerenter="hoverId=n.id" @pointerleave="hoverId=null">
                  <circle :r="radius(n)" :fill="typeColour(n.bucket)"/>
                  <text v-if="showLabel(n)" :y="radius(n)+13" text-anchor="middle">{{n.name}}</text>
                </g>
              </svg>
              <button type="button" class="em-reset" aria-label="Reset the layout and zoom" title="Reset the layout and zoom" @click="resetView"><PhCornersIn :size="16" aria-hidden="true"/></button>
            </div>
            <ul class="em-legend" aria-label="Entity type colours"><li v-for="t in types.filter(t=>gNodes.some(n=>n.bucket===t))" :key="t"><i class="round" :style="{background:typeColour(t)}"></i>{{t}}</li></ul>
            <p class="em-key"><span><b>Circle colour</b> = entity type · <b>size</b> = documents · <b>line colour</b> = relation</span><span class="em-key-right">{{mapLine}}</span></p>
          </section>
        </template>
        </template>
      </template>
    </div>
    </div>
    <SheetPanel v-if="isMobile && phoneEntity" :label="phoneEntity.name" open @close="picked=null">
      <dl class="panel-facts"><dt>Type</dt><dd>{{phoneEntity.bucket}}</dd><dt>Named in</dt><dd>{{phoneEntity.documents}} {{phoneEntity.documents===1 ? 'document' : 'documents'}}</dd><template v-if="phoneEntity.aliases"><dt>Also called</dt><dd>{{phoneEntity.aliases}}</dd></template></dl>
      <h3 class="ph-h">Connections</h3>
      <p v-if="!phoneLinks.length" class="ph-text">{{data.hasLinks ? 'None recorded.' : 'Not loaded yet.'}}</p>
      <PhoneRow v-for="(l,k) in phoneLinks" :key="k" :title="l.other.name" :detail="l.text" @click="picked=l.other.id"/>
      <template v-if="phoneDocs.length"><h3 class="ph-h">Documents</h3><PhoneRow v-for="(doc,k) in phoneDocs" :key="k" :title="doc.title" :detail="doc.type || ''" :href="safeLink(doc.url) ? doc.url : ''" :still="!safeLink(doc.url)"/></template>
    </SheetPanel>

    <div v-if="drawerOpen && (about || cell || lens)" class="knowledge-drawer-layer">
      <button type="button" class="knowledge-drawer-backdrop" aria-label="Close details" @click="closeDrawer"></button>
      <aside ref="drawer" class="knowledge-drawer" role="dialog" aria-modal="true" :aria-label="drawerHead[1]">
        <div class="knowledge-drawer-head"><div><span class="eyebrow">{{drawerHead[0]}}</span><h2 class="knowledge-drawer-title" :title="drawerHead[1]">{{drawerHead[1]}}</h2></div>
          <button ref="closeButton" class="knowledge-drawer-close" type="button" aria-label="Close details" @click="closeDrawer"><PhX :size="20" aria-hidden="true"/></button></div>
        <div class="knowledge-drawer-body em-drawer-body">
          <template v-if="about">
            <p class="em-about-lead">This map is built from your documents by the document graph sync. Nothing here is typed in by hand. An AI model reads each document and records what it names and how those things relate.</p>
            <ol class="em-steps">
              <li><b>Read.</b> When you sync, each included document on the Document Index is split into sections. A small AI model reads a few sections at a time.</li>
              <li><b>Name things.</b> For each section it lists the specific named things it mentions, such as a company, a tool, a market or an audience, and puts each in one entity type from the Entity types tab. Generic words like "customers" are skipped. Anything that fits no type goes to <i>other</i> with a suggested type.</li>
              <li><b>Link them.</b> It also lists relationships the text states or clearly implies between those things, using only the relation types on the same tab (competes with, uses, targets and so on), and keeps the passage that supports each one.</li>
              <li><b>Match names.</b> A new name is matched to one already known, first by exact name, then by similar meaning, and then a second model decides whether the two are the same real thing. "Shopify" and "Shopify Inc." become one entity with an alias, while two rival tools stay separate.</li>
              <li><b>Load.</b> <i>Load relationships</i> asks your connected computer to read the 200 entities found in the most documents, their relationships, and up to 3 documents for each.</li>
            </ol>
            <h3 class="em-lane-heading">Reading the matrix</h3>
            <div class="em-about-example">
              <span class="em-type"><i :style="{background:typeColour('product')}"></i>My app</span><span class="em-about-rel">uses</span><span class="em-type"><i :style="{background:typeColour('platform or tool')}"></i>Shopify</span>
              <span class="em-about-arrow" aria-hidden="true">→</span>
              <span>counts once in the row <b>product</b>, column <b>platform or tool</b></span>
            </div>
            <ul class="em-about-list">
              <li><b>Rows</b> are the type of the entity a relationship starts from, and <b>columns</b> are the type it points to. "A uses B" and "B uses A" land in different cells.</li>
              <li><b>The number</b> is how many relationships fall in that cell. <b>Brightness</b> is how many passages support them, so a cell backed by many documents stands out.</li>
              <li><b>The bar</b> under the number shows the mix of relations, in the colours of the legend.</li>
              <li><b>Domain</b> comes from the Domain column of the documents each entity was found in. Only 3 documents per entity are loaded, so the filter is a close guide, not exact.</li>
            </ul>
            <h3 class="em-lane-heading">When it gets something wrong</h3>
            <p class="em-hint">The model can misread a passage, split one thing into two or put it in the wrong type. Open an entity to check the documents it came from. To correct it, use the Entities tab in the Document Index workbook. Fill Rename to, or fill Merge into with the ID of the entity it duplicates. Add or rename types and relations on the Entity types tab. Changes apply on the next sync.</p>
          </template>

          <template v-else-if="cell">
            <section class="em-lens-head">
              <span class="em-cell-types"><span class="em-type"><i :style="{background:typeColour(cellKey.split('|')[0])}"></i>{{cellKey.split('|')[0]}}</span><span aria-hidden="true">→</span><span class="em-type"><i :style="{background:typeColour(cellKey.split('|')[1])}"></i>{{cellKey.split('|')[1]}}</span></span>
              <p>{{cell.n}} {{cell.n===1?'relationship':'relationships'}} · {{cell.p}} passages behind them</p>
            </section>
            <div class="em-quads">
              <section v-for="q in quads" :key="q.title" class="em-quad" :class="{empty:!q.n,wide:q.wide}" :style="q.n?{background:tint(q.colour,0.24),boxShadow:'inset 0 3px 0 '+q.colour}:null">
                <h4><span><i :style="{background:q.colour}"></i>{{q.title}}</span> <small>{{q.n}}</small></h4>
                <p class="em-quad-about">{{q.about}}</p>
                <div v-for="g in q.rels" :key="g.r" class="em-quad-rel" :class="{none:!g.list.length}">
                  <h5><i :style="{background:relColour(g.r)}"></i>{{g.r}}<small>{{g.list.length||'none'}}</small></h5>
                  <div v-for="(l,i) in shown('cell:'+g.r,g.list,LENS_TOP)" :key="i" class="em-node-card em-pair-card">
                    <button type="button" class="em-node-name" @click="inspect(l.source)"><i :style="{background:typeColour(byId[l.source].bucket)}"></i><span>{{byId[l.source].name}}</span></button>
                    <span class="em-node-rel">{{l.relation}}</span>
                    <button type="button" class="em-node-name" @click="inspect(l.target)"><i :style="{background:typeColour(byId[l.target].bucket)}"></i><span>{{byId[l.target].name}}</span></button>
                    <span class="em-node-bar" :title="l.passages+' passages'"><i :style="{width:(l.passages||0)/cellMax*100+'%',background:relColour(g.r)}"></i></span>
                  </div>
                  <button v-if="g.list.length>LENS_TOP && !opened.has('cell:'+g.r)" type="button" class="em-lane-more" @click="open('cell:'+g.r)">Show {{g.list.length-LENS_TOP}} more</button>
                </div>
              </section>
            </div>
            <p class="em-hint">Bar length = passages behind the relationship. Choose an entity to open it.</p>
          </template>

          <template v-else-if="lens">
            <section class="em-lens-head">
              <span class="em-type"><i :style="{background:typeColour(focus.bucket)}"></i>{{focus.bucket}}</span>
              <p>Mentioned in {{focus.documents}} {{focus.documents===1?'document':'documents'}} · {{lens.count}} {{lens.count===1?'relationship':'relationships'}}<template v-if="focus.domains?.length"> · {{focus.domains.join(', ')}}</template></p>
              <p v-if="focus.aliases" class="em-alias">Also called {{focus.aliases}}</p>
            </section>
            <h3 class="em-lane-heading">Relationships</h3>
            <div class="em-lanes" :style="{gridTemplateColumns:'repeat('+lens.cols.length+',minmax(0,1fr))'}">
              <section v-for="(c,ci) in lens.cols" :key="c.title" class="em-lane" :class="'em-lane-'+ci">
                <h4>{{c.title}} <small>{{c.list.length}}</small></h4>
                <button v-for="(r,i) in shown('lens:'+c.title,c.list,LENS_TOP)" :key="i" type="button" class="em-node-card" :title="relText(r.relation,r.out)+' '+r.other.name+' · '+r.passages+' passages'" @click="inspect(r.other.id)">
                  <span class="em-node-rel"><i :style="{background:relColour(r.relation)}"></i>{{relText(r.relation,r.out)}}</span>
                  <span class="em-node-name"><i :style="{background:typeColour(r.other.bucket)}"></i><span>{{r.other.name}}</span></span>
                  <span class="em-node-bar"><i :style="{width:r.passages/lens.max*100+'%',background:relColour(r.relation)}"></i></span>
                </button>
                <p v-if="!c.list.length" class="em-lane-empty">Nothing found yet.</p>
                <button v-if="c.list.length>LENS_TOP && !opened.has('lens:'+c.title)" type="button" class="em-lane-more" @click="open('lens:'+c.title)">Show {{c.list.length-LENS_TOP}} more</button>
              </section>
            </div>
            <p class="em-hint">Bar length = passages behind the relationship. Choose one to open it.</p>
            <h3 class="em-lane-heading">Found in</h3>
            <div v-if="focus.sources?.length" class="em-docs">
              <DocCard v-for="(d,i) in focus.sources" :key="i" :title="d.title" :type="d.type" :url="d.url"/>
            </div>
            <p v-else class="em-hint">{{data?.hasLinks ? 'Not among the loaded documents.' : 'Load relationships to see the documents.'}}</p>
          </template>
        </div>
      </aside>
    </div>
    <MobileDock label="Entities options" :actions="dock"/>
  </div>
</template>

<style scoped>
.em{color:#e4e4e7}
.em-main{display:flex;flex-direction:column;gap:14px}
.em-spin{animation:em-spin 1s linear infinite}@keyframes em-spin{to{transform:rotate(360deg)}}
.em-link{border:0;background:none;padding:0;color:#c9bfff;font-size:12px;font-weight:600;text-decoration:underline}
.em-status{display:flex;align-items:center;gap:8px;margin:0;color:#a4a4af;font-size:12px}

.em-stage{position:relative;min-width:0;padding:14px 16px;border:1px solid #34343c;border-radius:14px;background:radial-gradient(circle at 50% 45%,#1f1e28,#141417)}
.em-stage-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:0 0 10px}
.em-stage-head h3{margin:0;font-size:14px;color:#f0f0f3}
.em-stage-head>span{margin-left:auto;color:#6f6f78;font-size:11.5px}
.em-key{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;margin:8px 0 0;color:#8e8e98;font-size:11.5px}
.em-key b{color:#b7b7bf;font-weight:600}
.em-key-right{margin-left:auto}
.em-legend{display:flex;flex-wrap:wrap;gap:6px 14px;list-style:none;margin:12px 0 0;padding:0;color:#b7b7bf;font-size:11.5px}
.em-legend li{display:inline-flex;align-items:center;gap:6px}
.em-legend i{width:14px;height:4px;border-radius:2px}.em-legend i.round{width:9px;height:9px;border-radius:50%}

.em-axes{display:grid;grid-template-columns:22px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:6px}
.em-axis{display:flex;align-items:center;justify-content:center;gap:8px;color:#c0b8ff;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em}
.em-axis-top{grid-column:2}
.em-axis-top::before,.em-axis-top::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,transparent,#4a4660)}
.em-axis-top::after{background:linear-gradient(90deg,#4a4660,transparent)}
.em-axis-left{grid-row:2;writing-mode:vertical-rl;transform:rotate(180deg)}
.em-axis-left::before,.em-axis-left::after{content:'';flex:1;width:1px;background:#4a4660}
.em-scroll{overflow-x:auto}
.em-matrix{display:grid;gap:3px;min-width:640px;font-size:11px}
.em-corner{display:flex;flex-direction:column;justify-content:flex-end;gap:2px;padding:4px 6px 6px 0;color:#8e8e98;font-size:10.5px}
.em-corner b{color:#b7b7bf}
.em-h,.em-r{display:flex;gap:5px;color:#b7b7bf;font-weight:600;transition:color .2s}
.em-h{flex-direction:column;align-items:center;justify-content:flex-end;min-height:58px;padding:4px 2px;text-align:center;overflow-wrap:anywhere}
.em-r{align-items:center;padding-right:6px}
.em-h i,.em-r i{width:8px;height:8px;border-radius:50%;flex:none}
.em-h.lit,.em-r.lit{color:#fff}
.em-c{display:flex;flex-direction:column;gap:5px;align-items:center;justify-content:center;min-height:40px;padding:5px 4px;border:1px solid transparent;border-radius:6px;color:#fff;font-size:12px;font-weight:700;transition:background .25s,border-color .15s}
button.em-c:hover,.em-c.on{border-color:#fff}
.em-c.lit{outline:2px solid #fff;outline-offset:-2px}
.em-c:focus-visible{outline:2px solid #c0b8ff;outline-offset:1px}
.em-z{background:#1a1a1e;color:#3a3a42}
.em-seg{display:flex;width:82%;height:5px;overflow:hidden;border-radius:3px;background:#0004}
.em-seg i{display:block;height:100%}

.em-canvas{position:relative;border-radius:10px;overflow:hidden;background:#121215}
.em-canvas svg{display:block;width:100%;height:auto;aspect-ratio:1000/620;cursor:grab;touch-action:none;user-select:none}
.em-canvas svg:active{cursor:grabbing}
.em-links line{stroke-opacity:.35;transition:stroke-opacity .2s}
.em-links line.on{stroke-opacity:.95}
.em-links line.dim{stroke-opacity:.07}
.em-node{cursor:pointer;transition:opacity .2s}
.em-node circle{stroke:#141417;stroke-width:2}
.em-node text{fill:#e4e4e7;font-size:11px;font-weight:600;paint-order:stroke;stroke:#141417;stroke-width:3px;pointer-events:none}
.em-node.dim{opacity:.2}
.em-node.on circle,.em-node:focus-visible circle{stroke:#fff;stroke-width:3}
.em-node:focus{outline:none}
.em-reset{position:absolute;top:10px;right:10px;display:grid;place-items:center;width:30px;height:30px;border:1px solid #34343c;border-radius:8px;background:#1a1a1e;color:#c9c9d0}

/* drawer content; the drawer itself uses the Records drawer's classes */
.em-drawer-body{display:flex;flex-direction:column;gap:12px}
.em-hint{margin:0;color:#a4a4af;font-size:12.5px}
.em-lens-head{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.em-lens-head p{margin:0;color:#a4a4af;font-size:12.5px;line-height:1.5}
.em-alias{font-size:12px!important}
.em-type{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border:1px solid #3b3b43;border-radius:999px;background:#202025;font-size:12px}
.em-type i{width:9px;height:9px;border-radius:50%}
.em-matches{display:flex;flex-wrap:wrap;align-items:center;gap:6px;color:#a4a4af;font-size:12px}
.em-matches span{margin-right:4px}
.em-matches button{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border:1px solid #34343c;border-radius:999px;background:#1a1a1e;color:#e4e4e7;font-size:12px;font-weight:600}
.em-matches button:hover{border-color:#8f86c9}
.em-matches i{width:8px;height:8px;border-radius:50%}
.em-node.hit circle{stroke:#f0d27a;stroke-width:3}

/* swim lanes in the entity drawer, in the colours of the Records relationship lanes */
.em-lane-heading{margin:10px 0 0!important;font-size:14px}
.em-lanes{display:grid;overflow:hidden;border:1px solid #41464b;border-radius:9px;background:#171b1e}
.em-lane{display:flex;flex-direction:column;gap:8px;min-width:0;padding:14px 12px 16px}
.em-lane-0{background:var(--lane-entity)}.em-lane-1{background:var(--lane-item)}.em-lane-2{background:var(--lane-document)}.em-lane-3{background:var(--lane-decision)}
.em-lane h4{display:flex;align-items:baseline;justify-content:space-between;margin:0 0 4px;color:#f2f2f2;font-size:12px;font-weight:700}
.em-lane h4 small{color:#b8c6d0;font-weight:600}
.em-node-card{display:flex;flex-direction:column;gap:4px;width:100%;padding:8px 10px;border:1.2px solid #89939c;border-radius:7px;background:#25282d;color:#f2f2f2;text-align:left}
.em-node-card:hover,.em-node-card:focus-visible{border-color:#fff;background:#39434a;outline:none}
.em-node-rel{display:flex;align-items:center;gap:5px;color:#b8c6d0;font-size:10px}
.em-node-rel i,.em-node-name i{width:7px;height:7px;border-radius:50%;flex:none}
.em-node-name{display:flex;align-items:center;gap:6px;min-width:0;font-size:12px;font-weight:600}
.em-node-name span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.em-node-bar{display:block;height:3px;border-radius:2px;background:#ffffff14;overflow:hidden}
.em-node-bar i{display:block;height:100%}
.em-lane-empty{margin:0;color:#b8c6d0;font-size:11.5px!important}
.em-lane-more{padding:5px 8px;border:1px dashed #89939c;border-radius:7px;background:none;color:#d8dee3;font-size:11.5px}
.em-lane-more:hover{border-color:#fff;color:#fff}

.em-cell-types{display:flex;flex-wrap:wrap;align-items:center;gap:6px;color:#8e8e98}
.em-lane-title{display:inline-flex;align-items:center;gap:6px}.em-lane-title i{width:8px;height:8px;border-radius:50%}
.em-pair-card{gap:3px}
.em-pair-card .em-node-name{border:0;background:none;padding:0;color:#f2f2f2;text-align:left;cursor:pointer}
.em-pair-card .em-node-name:hover span{text-decoration:underline}
.em-pair-card:hover{border-color:#89939c;background:#25282d}
.em-docs{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
/* four quadrants in the cell drawer, in the Records relationship-lane colours */
.em-quads{display:grid;grid-template-columns:1fr 1fr;gap:1px;overflow:hidden;border:1px solid #41464b;border-radius:10px;background:#41464b}
.em-quad{background:#18181c}
.em-quad{display:flex;flex-direction:column;gap:8px;min-width:0;min-height:110px;padding:13px 12px 14px}
.em-quad.wide{grid-column:1/-1}
.em-quad h4 span{display:inline-flex;align-items:center;gap:7px}.em-quad h4 i{width:9px;height:9px;border-radius:50%}
.em-quad.empty h4 i{opacity:.4}
.em-quad.empty{background:#18181c}
.em-quad h4{display:flex;align-items:baseline;justify-content:space-between;margin:0;color:#f2f2f2;font-size:12.5px;font-weight:700}
.em-quad h4 small{color:#e6eaee;font-weight:700}
.em-quad.empty h4{color:#8e8e98}
.em-quad-about{margin:-6px 0 2px;color:#c3cad1;font-size:10.5px}
.em-quad-rel{display:flex;flex-direction:column;gap:6px}
.em-quad-rel h5{display:flex;align-items:center;gap:6px;margin:0;color:#d8dee3;font-size:11px;font-weight:600}
.em-quad-rel h5 i{width:7px;height:7px;border-radius:50%;flex:none}
.em-quad-rel h5 small{margin-left:auto;color:#9aa3ad;font-weight:500}
.em-quad-rel.none h5{color:#7d7d86;font-weight:500}
@media(max-width:600px){.em-quads{grid-template-columns:1fr}}
/* filter side panel: the Pipeline's, with counts and type colours */
.filter-set label .em-f-name{flex:1;min-width:0}
.em-f-count{color:#7d7d86;font-size:11px}
.em-f-dot{width:8px;height:8px;border-radius:50%;flex:none}
.em-f-help,.em-help{display:inline-flex;align-items:center;gap:6px;border:0;background:none;padding:0;color:#c9bfff;font-size:12px;font-weight:600}
.em-f-help{margin-top:18px}
.em-f-help:hover,.em-help:hover{color:#fff;text-decoration:underline}
.em-help{font-size:11.5px}
/* how the map is made */
.em-about-lead{margin:0;color:#d4d4d8;font-size:13px;line-height:1.55}
.em-steps{display:grid;gap:10px;margin:4px 0 0;padding:0;list-style:none;counter-reset:step}
.em-steps li{position:relative;padding:10px 12px 10px 44px;border:1px solid #34343c;border-radius:9px;background:#1a1a1e;color:#bbbcc5;font-size:12.5px;line-height:1.55;counter-increment:step}
.em-steps li::before{content:counter(step);position:absolute;left:12px;top:10px;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#2d2c36;color:#c9bfff;font-size:11.5px;font-weight:700}
.em-steps b,.em-about-list b{color:#f0f0f3}
.em-about-example{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px;border:1px solid #34343c;border-radius:9px;background:#141417;color:#bbbcc5;font-size:12.5px}
.em-about-rel{color:#6fb8f0;font-size:12px;font-weight:600}
.em-about-arrow{color:#6f6f78}
.em-about-list{display:grid;gap:7px;margin:0;padding-left:18px;color:#bbbcc5;font-size:12.5px;line-height:1.55}
@media(max-width:600px){.em-lanes{grid-template-columns:1fr!important}}
@media(prefers-reduced-motion:reduce){.em-spin{animation:none}}
</style>
