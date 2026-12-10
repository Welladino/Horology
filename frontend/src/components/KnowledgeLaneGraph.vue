<script setup>
import {computed} from 'vue'
const props=defineProps({nodes:{type:Array,default:()=>[]},edges:{type:Array,default:()=>[]},selectedId:{type:String,default:''}})
const emit=defineEmits(['select'])
const lanes=[{type:'item',label:'Pipeline'},{type:'decision',label:'Decisions'},{type:'document',label:'Documents'}]
const width=720,cardWidth=190,cardHeight=60,step=100
const positions=computed(()=>Object.fromEntries(lanes.flatMap((lane,column)=>props.nodes.filter(node=>node.type===lane.type).map((node,index)=>[node.id,{x:16+column*238,y:54+index*step}]))))
const height=computed(()=>Math.max(230,Math.max(...lanes.map(lane=>props.nodes.filter(node=>node.type===lane.type).length))*step+65))
const paths=computed(()=>props.edges.flatMap((edge,index)=>{
  const source=positions.value[edge.source],target=positions.value[edge.target]
  if(!source||!target)return []
  const left=source.x<target.x, same=source.x===target.x
  const x1=source.x+(same?cardWidth:left?cardWidth:0),x2=target.x+(same?cardWidth:left?0:cardWidth)
  const y1=source.y+cardHeight/2,y2=target.y+cardHeight/2
  const mid=same?Math.min(width-10,x1+18):(x1+x2)/2
  return [{id:`${edge.source}-${edge.target}-${index}`,d:`M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`,label:edge.label}]
}))
</script>

<template><div class="lane-viewport" tabindex="0" aria-label="Relationship diagram; scroll horizontally to see all lanes"><svg :viewBox="`0 0 ${width} ${height}`" :width="width" :height="height" role="group" aria-label="Recorded relationships between Pipeline items, decisions, and documents"><defs><marker id="lane-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7" fill="none" style="stroke:var(--edge-plain)" stroke-width="1.2"/></marker></defs><g v-for="(lane,index) in lanes" :key="lane.type"><rect class="lane-band" :class="lane.type" :x="index*238" y="0" width="238" :height="height"/><text class="lane-title" :x="16+index*238" y="29">{{lane.label}}</text></g><path v-for="edge in paths" :key="edge.id" class="lane-edge" :d="edge.d" marker-end="url(#lane-arrow)"><title>{{edge.label}}</title></path><g v-for="node in nodes" :key="node.id" :transform="`translate(${positions[node.id]?.x||0},${positions[node.id]?.y||0})`" class="lane-node" :class="{selected:node.id===selectedId}" role="button" tabindex="0" :aria-label="`${node.label}, ${node.type}`" @click="emit('select',node.id)" @keydown.enter.prevent="emit('select',node.id)" @keydown.space.prevent="emit('select',node.id)"><title>{{node.label}}</title><rect :width="cardWidth" :height="cardHeight" rx="7"/><text class="lane-id" x="10" y="19">{{node.id}}</text><text x="10" y="39">{{node.label.length>23?node.label.slice(0,22)+'…':node.label}}</text></g></svg></div></template>

<style scoped>
.lane-viewport{max-width:100%;overflow:auto;border:1px solid #41464b;border-radius:9px;background:#171b1e}.lane-band.item{fill:var(--lane-item)}.lane-band.decision{fill:var(--lane-decision)}.lane-band.document{fill:var(--lane-document)}.lane-title{fill:#f2f2f2;font-size:12px;font-weight:700}.lane-edge{fill:none;stroke:var(--edge-plain);stroke-width:1.5}.lane-node{cursor:pointer}.lane-node rect{fill:var(--lane-card);stroke:var(--lane-card-line);stroke-width:1.2}.lane-node.selected rect,.lane-node:focus rect{fill:#39434a;stroke:#fff;stroke-width:2}.lane-node text{fill:#f2f2f2;font-size:11px;pointer-events:none}.lane-node .lane-id{fill:var(--lane-card-sub);font-size:9px}
</style>
