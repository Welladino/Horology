<script setup>
// The side panel beside the Pipeline list: what is next on an item, what is in the way, its agent and what it is linked to.
import {computed} from 'vue'
import {runBlockReason,runLabels,runStuck} from '../../features/runState'
import {links} from '../../composables/useLinks'
import PanelClose from '../layout/PanelClose.vue'
import BaseButton from '../ui/BaseButton.vue'
import StatusBadge from '../ui/StatusBadge.vue'
import MetaChip from '../ui/MetaChip.vue'
import NextStep from './NextStep.vue'
const props=defineProps({item:{type:Object,required:true},worker:Object,busy:Boolean,statusError:String})
const emit=defineEmits(['close','open','run','decision','item','goal'])
const decision=computed(()=>props.item.Status==='Awaiting decision'&&props.item['Current decision ID'])
const waiting=computed(()=>(props.item.dependsOn||[]).filter(d=>(props.item.waitingOn||[]).map(String).includes(String(d.id))))
const blocked=computed(()=>runBlockReason(props.item,props.worker))
const request=computed(()=>props.worker?.request)
const done=step=>/^(done|complete|completed)$/i.test(String(step.status||'').trim())
const steps=computed(()=>props.item.steps||[]),upNext=computed(()=>steps.value.find(s=>!done(s)))
const linked=computed(()=>links.value?.item(props.item.ID))
const count=(n,word)=>n+' '+word+(n===1?'':'s')
</script>
<template>
  <aside class="detail-panel" aria-label="Selected item"><div class="detail-panel-inner">
    <header class="detail-panel-head"><span class="eyebrow">ITEM #{{item.ID}}</span><h2>{{item.Title || 'Untitled'}}</h2><PanelClose @click="emit('close')"/></header>
    <div class="detail-panel-body">
      <div class="detail-chips"><StatusBadge :value="item.Status || 'Not set'"/><MetaChip v-if="item.Domain" :value="item.Domain" tone="domain"/><MetaChip v-if="item.Stage" :value="item.Stage"/></div>
      <section class="panel-section"><span class="eyebrow">NEXT STEP</span><NextStep :text="item['Next step / Research question']" empty="No next step yet. Add one before running work."/>
        <p v-if="upNext" class="panel-hint">{{steps.filter(done).length}} of {{steps.length}} planned steps done. Up next, {{upNext.task}}</p></section>
      <section v-if="decision || waiting.length" class="panel-section"><span class="eyebrow">IN THE WAY</span>
        <button v-if="decision" type="button" class="panel-btn" @click="emit('decision',String(item['Current decision ID']))">Decision {{item['Current decision ID']}} needs your review</button>
        <button v-for="d in waiting" :key="d.id" type="button" class="panel-btn" :disabled="!d.status" @click="emit('item',String(d.id))">Waiting on #{{d.id}} {{d.title}}</button></section>
      <section class="panel-section"><span class="eyebrow">AGENT</span>
        <dl class="panel-facts"><dt>Agent</dt><dd>{{item['Agent type'] || 'Unassigned'}}</dd><dt>Runs on</dt><dd>{{item['Run location'] || 'Local'}}</dd><dt>Agent status</dt><dd>{{item['Agent status'] || 'No action'}}</dd><template v-if="request"><dt>Latest run</dt><dd>{{runStuck(request,worker) ? 'Stuck, ' : ''}}{{runLabels[request.state] || request.state}}</dd></template></dl>
        <p v-if="statusError" class="panel-hint panel-hint--attention" role="alert">{{statusError}}</p>
        <p v-else-if="worker && blocked && !decision && !waiting.length" id="peek-reason" class="panel-hint">{{blocked}}</p></section>
      <section v-if="linked" class="panel-section"><span class="eyebrow">LINKED</span>
        <button v-if="linked.goal" type="button" class="panel-btn" @click="emit('goal',linked.goal.id)">Goal, {{linked.goal.name}}</button>
        <p class="panel-hint">{{count(linked.decisions.length,'decision')}}, {{count(linked.documents.length,'document')}} and {{count(linked.pages.length,'page')}}</p></section>
    </div>
    <footer class="detail-panel-foot"><BaseButton variant="primary" @click="emit('open')">Open page</BaseButton><BaseButton :disabled="busy || !!blocked" @click="emit('run',item.ID)">{{busy ? 'Submitting…' : 'Request run'}}</BaseButton></footer>
  </div></aside>
</template>
