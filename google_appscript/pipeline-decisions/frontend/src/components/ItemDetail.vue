<script setup>
import {computed} from 'vue'
import {safeLink} from '../features/api'
const props = defineProps({item:Object,worker:Object,busy:Boolean})
defineEmits(['run','decision','refresh'])
const eligible = computed(()=>props.item['Agent status']==='Ready' && props.item['Agent type']==='Claude Code' &&
  ['', 'Local'].includes(props.item['Run location']) && props.item.Status!=='Awaiting decision')
const links = computed(()=>[['Evidence',props.item.URL],['GitHub branch',props.item['GitHub branch']],
  ['ClickUp',props.item['ClickUp Pipeline URL']],['Pipeline row',props.item.sheetUrl]].filter(([,url])=>safeLink(url)))
</script>
<template>
  <p class="summary">{{item['Summary / Why']}}</p>
  <dl><dt>Pipeline status</dt><dd>{{item.Status}}</dd><dt>Agent</dt><dd>{{item['Agent type'] || 'Unassigned'}} · {{item['Agent status'] || '—'}}</dd></dl>
  <section v-if="item['Next step / Research question']"><h2>Next step</h2><p>{{item['Next step / Research question']}}</p></section>
  <ol v-if="item.steps?.length"><li v-for="s in item.steps" :key="s.number">{{s.task}} · {{s.status}}</li></ol>
  <section v-if="links.length"><h2>Links</h2><a v-for="[label,url] in links" :key="label" :href="url" target="_blank" rel="noopener">{{label}} ↗ </a></section>
  <button v-if="item['Current decision ID']" @click="$emit('decision',item['Current decision ID'])">Open decision review</button>
  <section class="panel"><h2>Local run</h2>
    <p>{{worker.enabled ? (worker.online ? 'Worker checked in recently' : (worker.request && ['claimed','reserved'].includes(worker.request.state) ? 'No recent worker check-in' : 'Worker offline')) : 'Local worker disabled'}}</p>
    <p v-if="worker.request">Request · {{worker.request.state}} {{worker.request.runId}} {{worker.request.message}}</p>
    <a v-if="safeLink(worker.request?.sessionLink)" :href="worker.request.sessionLink" target="_blank" rel="noopener">Open run session ↗</a>
    <p v-else-if="worker.request?.sessionLink">Session · {{worker.request.sessionLink}}</p>
    <button class="primary" :disabled="busy || !eligible || !worker.enabled || (worker.request && !worker.request.closed && !['failed','released'].includes(worker.request.state))"
      @click="$emit('run',item.ID)">Request run</button> <button :disabled="busy" @click="$emit('refresh')">Refresh</button>
  </section>
</template>
