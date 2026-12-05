<script setup>
import {computed} from 'vue'
import {safeLink} from '../features/api'
import {runBlockReason,runLabels} from '../features/runState'
const props = defineProps({item:Object,worker:Object,busy:Boolean,statusError:String})
defineEmits(['run','decision','refresh'])
const blocked = computed(()=>runBlockReason(props.item,props.worker))
const request = computed(()=>props.worker?.request)
const links = computed(()=>[['Evidence',props.item.URL],['GitHub branch',props.item['GitHub branch']],
  ['ClickUp',props.item['ClickUp Pipeline URL']],['Pipeline row',props.item.sheetUrl]].filter(([,url])=>safeLink(url)))
const updated = computed(()=>request.value?.updated ? new Date(request.value.updated).toLocaleString() : '')
</script>
<template>
  <div class="detail-grid"><div>
    <section class="panel"><span class="eyebrow">The brief</span><h2>Purpose & scope</h2><p class="summary">{{item['Summary / Why'] || 'No summary has been added yet.'}}</p>
      <dl><dt>Status</dt><dd><span class="status">{{item.Status || 'Not set'}}</span></dd><dt>Domain</dt><dd>{{item.Domain || 'Not set'}}</dd><dt>Stage</dt><dd>{{item.Stage || 'Not set'}}</dd></dl>
    </section>
    <section class="panel"><span class="eyebrow">What happens next</span><h2>Next step</h2><p>{{item['Next step / Research question'] || 'Define the next step in the Pipeline sheet before running work.'}}</p>
      <ol v-if="item.steps?.length" class="steps"><li v-for="s in item.steps" :key="s.number"><b>{{s.task}}</b><small>{{s.status}}</small></li></ol>
    </section>
    <section v-if="item['Current decision ID']" class="panel decision-callout"><span class="eyebrow">Your input</span><h2>Decision linked to this item</h2><p>Review the proposal and evidence before choosing the next direction.</p><button @click="$emit('decision',item['Current decision ID'])">Open decision review →</button></section>
    <section v-if="links.length" class="panel"><h2>Documents & links</h2><div class="links"><a v-for="[label,url] in links" :key="label" :href="url" target="_blank" rel="noopener">{{label}} ↗</a></div></section>
  </div><div>
    <section class="panel runner"><span class="eyebrow">Agent execution</span><h2>{{item['Agent type'] || 'No agent assigned'}}</h2>
      <p class="muted">{{item['Run location'] || 'Local'}} · {{item['Agent status'] || 'Not ready'}}</p>
      <div class="connection"><span class="dot" :class="{online:worker?.enabled && worker?.online}"></span>
        <span>{{!worker ? 'Run status unavailable' : !worker.enabled ? 'Local worker disabled' : worker.online ? 'Worker checked in recently' : request && ['claimed','reserved'].includes(request.state) ? 'No recent worker check-in' : 'Worker offline'}}</span></div>
      <p class="hint">Check-in shows connectivity, not whether both agent CLIs are installed. A running session may temporarily stop check-ins.</p>
      <div v-if="request" class="run-status" role="status"><span class="eyebrow">Latest request</span><h3>{{runLabels[request.state] || request.state}}</h3><p v-if="request.message">{{request.message}}</p>
        <p v-if="request.state==='queued'">Waiting for the local runner to pick up this item. Keep its computer awake and connected.</p>
        <p v-if="request.state==='claimed'">The worker obtained a run claim. Completion is confirmed from the run record.</p>
        <p v-if="request.state==='review'">Inspect the outcome and deliverables before requesting more work.</p>
        <small v-if="request.runId">Run {{request.runId}}</small><small v-if="updated">Updated {{updated}}</small>
        <a v-if="safeLink(request.sessionLink)" :href="request.sessionLink" target="_blank" rel="noopener">Open run session ↗</a><p v-else-if="request.sessionLink">Session · {{request.sessionLink}}</p>
      </div>
      <p v-if="statusError" role="alert">{{statusError}}</p><p v-if="blocked" id="run-reason" class="hint">{{blocked}}</p>
      <p v-else-if="!worker?.online" class="hint">You can queue a request now; it will wait until the runner connects.</p>
      <div class="actions"><button class="primary" :disabled="busy || !!blocked" :aria-describedby="blocked ? 'run-reason' : undefined" @click="$emit('run',item.ID)">{{busy ? 'Submitting…' : 'Request run'}}</button><button :disabled="busy" @click="$emit('refresh')">Refresh status</button></div>
      <p class="hint">Requests use the agent assigned in your Pipeline sheet. Requesting a run does not approve a decision. Status checks refresh automatically while this item is open.</p>
    </section>
  </div></div>
</template>
