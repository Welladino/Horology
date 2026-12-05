<script setup>
import {computed,onMounted,ref} from 'vue'
import {preview} from '../features/api'
import {useWorkspace} from '../composables/useWorkspace'
import ItemDetail from '../components/ItemDetail.vue'
import DecisionReview from '../components/DecisionReview.vue'
const {area,rows,detail,worker,busy,mutating,error,notice,statusError,load,mutate,refreshStatus} = useWorkspace()
const search = ref(''), filter = ref('All items')
const ready = computed(()=>rows.value.filter(r=>r['Agent status']==='Ready').length)
const waiting = computed(()=>rows.value.filter(r=>r.Status==='Awaiting decision').length)
const visible = computed(()=>rows.value.filter(row=> {
  const matches = [row.ID || row.id,row.Title || row.title,row.Status || row.status,row.Domain || row.domain,row['Agent type'],row.summary]
    .join(' ').toLowerCase().includes(search.value.toLowerCase())
  return matches && (area.value!=='Pipeline' || filter.value==='All items' || (filter.value==='Ready to run' ? row['Agent status']==='Ready' : row.Status==='Awaiting decision'))
}))
function navigate(section,id) {search.value='';filter.value='All items';load(section,id)}
onMounted(()=>load())
</script>
<template><div class="layout">
  <aside><strong class="brand"><span>◷</span> Horology</strong><span class="eyebrow sidebar-label">Your workspace</span><nav aria-label="Workspace navigation">
    <button v-for="section in ['Pipeline','Decisions']" :key="section" :aria-current="area===section?'page':undefined"
      :disabled="mutating" @click="navigate(section)">{{section}} <span aria-hidden="true">{{section==='Pipeline' ? '▤' : '◇'}}</span></button></nav>
    <div class="sidebar-note"><b>From idea to outcome</b><p>Scope the work. Run your agent. Review what comes next.</p><small v-if="preview">Fixture preview</small></div></aside>
  <article><header><span>Workspace / {{area}}</span><span v-if="detail"> / {{detail.ID || detail.id}}</span><span v-if="preview" class="preview-badge">Preview · no live changes</span></header>
    <button v-if="detail" class="back" :disabled="mutating" @click="navigate(area)">← {{area}}</button>
    <div class="page-heading"><div><span class="eyebrow">{{detail ? 'Item workspace' : 'Make progress with purpose'}}</span><h1>{{detail ? (detail.Title || detail.title) : area}}</h1>
    <p v-if="!detail" class="muted">{{area==='Pipeline' ? 'Your work, its next step, and the agent taking it forward.' : 'Review the evidence and choose the next direction.'}}</p></div>
    <button v-if="!detail" :disabled="busy || mutating" @click="load(area)">Refresh</button></div>
    <p v-if="error" class="alert" role="alert">{{error}}</p><p v-if="notice" class="notice" role="status">{{notice}}</p>
    <div v-if="busy" class="loading panel" role="status">Loading your workspace…</div>
    <template v-else-if="detail">
      <ItemDetail v-if="area==='Pipeline'" :item="detail" :worker="worker" :busy="mutating" :status-error="statusError"
        @run="mutate('requestLocalRun',$event)" @decision="navigate('Decisions',$event)" @refresh="refreshStatus"/>
      <DecisionReview v-else :key="detail.id" :record="detail" :busy="mutating" @save="mutate('submitDecisionReview',$event)"/>
    </template>
    <template v-else>
      <div v-if="area==='Pipeline'" class="metrics"><div><strong>{{rows.length}}</strong><span>Pipeline items</span></div><div><strong>{{ready}}</strong><span>Ready to run</span></div><div><strong>{{waiting}}</strong><span>Awaiting decision</span></div></div>
      <section class="panel list-panel"><div class="toolbar"><label class="search-label"><span class="sr-only">Search {{area}}</span><input v-model="search" type="search" :placeholder="'Search '+area.toLowerCase()"></label>
      <label v-if="area==='Pipeline'" class="filter-label"><span class="sr-only">Filter pipeline</span><select v-model="filter"><option>All items</option><option>Ready to run</option><option>Awaiting decision</option></select></label></div>
      <div class="list-caption">{{visible.length}} {{visible.length===1 ? 'record' : 'records'}}</div>
      <ul class="rows"><li v-for="r in visible" :key="r.ID || r.id"><button @click="navigate(area,r.ID || r.id)">
        <span class="row-main"><small>{{r.Domain || r.domain || area}} · #{{r.ID || r.id}}</small><b>{{r.Title || r.title}}</b><span v-if="r.summary" class="row-summary">{{r.summary}}</span><small v-if="r['Agent type']">{{r['Agent type']}} · {{r['Agent status'] || 'Not ready'}}</small></span>
        <span class="status">{{r.Status || r.status || 'Proposed'}}</span><span aria-hidden="true" class="row-arrow">→</span></button></li></ul>
      <div v-if="!visible.length && !error" class="empty"><h2>{{rows.length ? 'No matching records' : 'Nothing here yet'}}</h2><p>{{rows.length ? 'Try another search or filter.' : 'Records from your workspace will appear here.'}}</p><button v-if="rows.length" @click="search='';filter='All items'">Clear filters</button></div></section>
    </template>
  </article></div></template>
