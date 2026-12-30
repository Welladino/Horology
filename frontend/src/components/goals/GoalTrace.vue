<script setup>
import {computed,onBeforeUnmount,onMounted,ref} from 'vue'
// One goal's work in lanes, in the style of Knowledge's lane graph: coloured bands, cards, and
// straight right-angled lines with filled arrowheads, coloured by what the link means. The lanes
// share the page width exactly. A line leaves its card level, passes under any cards in lanes it
// crosses, and turns only in the gap just before its target lane. Colours are the shared --lane-* and --edge-* variables in style.css.
const props=defineProps({nodes:{type:Array,default:()=>[]},edges:{type:Array,default:()=>[]},selectedId:{type:String,default:''}})
const emit=defineEmits(['select'])
const LANES=[{type:'goal',label:'Goal'},{type:'proposal',label:'Proposals'},{type:'item',label:'Pipeline'},{type:'decision',label:'Decisions'},{type:'document',label:'Documents'},{type:'page',label:'Artifacts'}]
const KINDS={goal:'var(--edge-goal)',proposal:'var(--edge-proposal)',item:'var(--edge-item)',doc:'var(--edge-document)',page:'var(--edge-page)'}
const CARD_H=66,STEP=92,TOP=62,PAD=18
const viewport=ref(null),available=ref(1100)
let observer=null
onMounted(()=>{observer=new ResizeObserver(([entry])=>{available.value=entry.contentRect.width});observer.observe(viewport.value)})
onBeforeUnmount(()=>observer?.disconnect())
const laneW=computed(()=>Math.max(210,available.value/LANES.length))
const cardW=computed(()=>laneW.value-PAD*2)
const width=computed(()=>laneW.value*LANES.length)
const lanes=computed(()=>LANES.map(l=>({...l,count:props.nodes.filter(n=>n.type===l.type).length})))
const positions=computed(()=>Object.fromEntries(LANES.flatMap((lane,c)=>props.nodes.filter(n=>n.type===lane.type).map((n,i)=>[n.id,{x:PAD+c*laneW.value,y:TOP+i*STEP,c}]))))
const height=computed(()=>Math.max(420,Math.max(...lanes.value.map(l=>l.count))*STEP+TOP+24))
const paths=computed(()=>props.edges.flatMap((e,i)=>{
  const s=positions.value[e.source],t=positions.value[e.target]
  if(!s||!t||t.c<=s.c)return []
  const x1=s.x+cardW.value,y1=s.y+CARD_H/2,x2=t.x-1,y2=t.y+CARD_H/2
  const turn=t.x-PAD/2-6
  const d=y1===y2?`M ${x1} ${y1} H ${x2}`:`M ${x1} ${y1} H ${turn} V ${y2} H ${x2}`
  return [{id:e.source+'>'+e.target+i,d,kind:e.kind,label:e.label}]
}))
// Roughly how many characters fit on a card at these font sizes.
const fit=(text,size)=>{const max=Math.floor((cardW.value-24)/(size*0.56));const t=String(text||'');return t.length>max?t.slice(0,max-1)+'…':t}
function head(n){
  if(n.type==='goal')return (n.tool||'Goal').toUpperCase()+(n.due?' · DUE '+n.due:'')
  if(n.type==='proposal')return ('P-'+n.recordId+' · '+n.kind+' · '+(n.status==='Proposed'?'waiting':n.status)).toUpperCase()
  if(n.type==='item')return ('#'+n.pipelineId+' · '+n.status).toUpperCase()
  if(n.type==='decision')return ('Decision '+n.recordId+' · '+n.status).toUpperCase()
  if(n.type==='page')return ((n.artifactType||'Page')+(n.published?' · '+n.published:'')).toUpperCase()
  return ('Doc '+String(n.id).replace(/^document:/,'')+(n.documentType?' · '+n.documentType:'')).toUpperCase()
}
function tone(n){
  if(n.type==='goal')return 'is-goal'
  if(n.type==='proposal')return n.status==='Proposed'?'is-waiting':n.status==='Rejected'?'is-dim':''
  if(n.type==='decision'&&/propos/i.test(n.status))return 'is-proposed'
  return ''
}
</script>

<template>
  <div ref="viewport" class="trace-viewport" tabindex="0" aria-label="Goal trace. Scroll sideways on a narrow screen to see every lane">
    <svg :viewBox="`0 0 ${width} ${height}`" :width="width" :height="height" role="group" aria-label="The goal, its proposals, Pipeline items, decisions, documents and artifacts">
      <defs><marker v-for="(color,kind) in KINDS" :id="'trace-'+kind" :key="kind" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" :style="{fill:color}"/></marker></defs>
      <g v-for="(lane,i) in lanes" :key="lane.type"><rect class="trace-band" :class="lane.type" :x="i*laneW" y="0" :width="laneW" :height="height"/><text class="trace-title" :x="PAD+i*laneW" y="34">{{lane.label}}</text><text class="trace-count" :x="(i+1)*laneW-PAD" y="34" text-anchor="end">{{lane.count||''}}</text></g>
      <path v-for="p in paths" :key="p.id" class="trace-edge" :d="p.d" :style="{stroke:KINDS[p.kind]}" :marker-end="`url(#trace-${p.kind})`"><title>{{p.label}}</title></path>
      <g v-for="n in nodes" :key="n.id" :transform="`translate(${positions[n.id]?.x||0},${positions[n.id]?.y||0})`" class="trace-node" :class="[tone(n),{selected:n.id===selectedId}]" role="button" tabindex="0" :aria-label="`${n.label}, ${n.type}`" @click="emit('select',n)" @keydown.enter.prevent="emit('select',n)" @keydown.space.prevent="emit('select',n)">
        <title>{{n.label}}</title><rect :width="cardW" :height="CARD_H" rx="8"/><text class="trace-head" x="12" y="24">{{fit(head(n),10.5)}}</text><text class="trace-label" x="12" y="48">{{fit(n.label,13.5)}}</text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.trace-viewport{width:100%;overflow-x:auto;overflow-y:hidden;border:1px solid #4a5056;border-radius:10px;background:#171b1e}
.trace-viewport svg{display:block}
.trace-band.goal{fill:var(--lane-goal)}.trace-band.proposal{fill:var(--lane-proposal)}.trace-band.item{fill:var(--lane-item)}.trace-band.decision{fill:var(--lane-decision)}.trace-band.document{fill:var(--lane-document)}.trace-band.page{fill:var(--lane-page)}
.trace-title{fill:#fff;font-size:14px;font-weight:700}.trace-count{fill:var(--lane-card-sub);font-size:12.5px}
.trace-edge{fill:none;stroke-width:2}
.trace-node{cursor:pointer}.trace-node rect{fill:var(--lane-card);stroke:var(--lane-card-line);stroke-width:1.3}
.trace-node.is-goal rect{fill:#3d3470;stroke:var(--edge-goal)}.trace-node.is-waiting rect{stroke:var(--edge-proposal);stroke-width:2}.trace-node.is-proposed rect{stroke:var(--edge-decision);stroke-width:2}.trace-node.is-dim{opacity:.55}
.trace-node:hover rect{stroke:#fff}
.trace-node.selected rect,.trace-node:focus rect{fill:#3f4a52;stroke:#fff;stroke-width:2}.trace-node:focus{outline:none}
.trace-node text{pointer-events:none}.trace-label{fill:var(--lane-card-text);font-size:13.5px;font-weight:600}.trace-head{fill:var(--lane-card-sub);font-size:10.5px;letter-spacing:.03em}
</style>
