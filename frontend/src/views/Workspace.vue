<script setup>
import {computed,onMounted,ref} from 'vue'
import {preview} from '../features/api'
import {useWorkspace} from '../composables/useWorkspace'
import ItemDetail from '../components/ItemDetail.vue'
import DecisionReview from '../components/DecisionReview.vue'
import KnowledgeGraph from './KnowledgeGraph.vue'
import BaseButton from '../components/BaseButton.vue'
import TextInput from '../components/TextInput.vue'
import NativeSelect from '../components/NativeSelect.vue'
import NewPipelineItem from '../components/NewPipelineItem.vue'
import StatusBadge from '../components/StatusBadge.vue'
import EmptyState from '../components/EmptyState.vue'
const {area,rows,detail,worker,busy,mutating,error,notice,statusError,load,mutate,refreshStatus} = useWorkspace()
const search = ref(''), filter = ref('All items'), activeSection = ref('Pipeline'), creating = ref(false)
const ready = computed(()=>rows.value.filter(r=>r['Agent status']==='Ready').length)
const waiting = computed(()=>rows.value.filter(r=>r.Status==='Awaiting decision').length)
const visible = computed(()=>rows.value.filter(row=> {
  const matches = [row.ID || row.id,row.Title || row.title,row.Status || row.status,row.Domain || row.domain,row['Agent type'],row.summary]
    .join(' ').toLowerCase().includes(search.value.toLowerCase())
  return matches && (area.value!=='Pipeline' || filter.value==='All items' || (filter.value==='Ready to run' ? row['Agent status']==='Ready' : row.Status==='Awaiting decision'))
}))
function navigate(section,id) {creating.value=false;search.value='';filter.value='All items';activeSection.value=section;if(section!=='Knowledge') load(section,id)}
function created(result){creating.value=false;load('Pipeline',result.id)}
onMounted(()=>load())
</script>
<template>
<div class="app-shell">
  <aside class="sidebar">
    <div class="brand"><span class="brand-mark" aria-hidden="true">◷</span><span>Horology<small>WORKSPACE</small></span></div>
    <div class="nav-label">WORKSPACE</div>
    <nav aria-label="Workspace navigation" class="nav-list">
      <button v-for="section in ['Pipeline','Decisions','Knowledge']" :key="section" :aria-current="activeSection===section?'page':undefined" :disabled="mutating" @click="navigate(section)">
        <span class="nav-icon" aria-hidden="true">{{section==='Pipeline' ? '▤' : section==='Decisions' ? '◇' : '✳'}}</span><span>{{section}}</span><span v-if="activeSection===section" class="nav-active" aria-hidden="true"></span>
      </button>
    </nav>
    <div class="sidebar-bottom"><div class="sidebar-divider"></div><div class="workspace-identity"><span class="workspace-avatar">H</span><span><b>Horology</b><small>{{preview ? 'Fixture preview' : 'Workspace'}}</small></span></div></div>
  </aside>
  <main class="main-area">
    <header class="topbar"><div class="breadcrumbs"><span>Workspace</span><span class="crumb-separator">/</span><span class="crumb-current">{{activeSection}}</span><template v-if="activeSection!=='Knowledge' && detail"><span class="crumb-separator">/</span><span>{{detail.ID || detail.id}}</span></template></div><span v-if="preview" class="preview-badge"><span></span> Preview mode</span></header>
    <KnowledgeGraph v-if="activeSection==='Knowledge'" @open-item="navigate('Pipeline',$event)" @open-decision="navigate('Decisions',$event)" />
    <div v-else class="page-content">
      <NewPipelineItem v-if="creating" @cancel="creating=false" @created="created" />
      <template v-else>
      <button v-if="detail" class="back-link" :disabled="mutating" @click="navigate(area)">← <span>Back to {{area}}</span></button>
      <div class="page-heading"><div><div class="page-kicker">{{detail ? 'WORKSPACE / ' + area.toUpperCase() : 'YOUR WORKSPACE'}}</div><h1>{{detail ? (detail.Title || detail.title) : area}}</h1><p v-if="!detail" class="page-description">{{area==='Pipeline' ? 'A clear view of the work moving forward.' : 'Review proposals and decide what happens next.'}}</p></div><div v-if="!detail" class="actions"><BaseButton v-if="area==='Pipeline'" variant="primary" @click="creating=true">New item</BaseButton><BaseButton :disabled="busy || mutating" @click="load(area)"><span aria-hidden="true">↻</span> Refresh</BaseButton></div></div>
      <p v-if="error" class="alert" role="alert">{{error}}</p><p v-if="notice" class="notice" role="status">{{notice}}</p>
      <div v-if="busy" class="loading surface-card" role="status">Loading your workspace…</div>
      <template v-else-if="detail"><ItemDetail v-if="area==='Pipeline'" :item="detail" :worker="worker" :busy="mutating" :status-error="statusError" @run="mutate('requestLocalRun',$event)" @decision="navigate('Decisions',$event)" @refresh="refreshStatus"/><DecisionReview v-else :key="detail.id" :record="detail" :busy="mutating" @save="mutate('submitDecisionReview',$event)"/></template>
      <template v-else>
        <div v-if="area==='Pipeline'" class="metrics"><div><span class="metric-label">Total items</span><strong>{{rows.length}}</strong><small>In your pipeline</small></div><div><span class="metric-label">Ready to run</span><strong>{{ready}}</strong><small>Waiting for an agent</small></div><div><span class="metric-label">Awaiting decision</span><strong>{{waiting}}</strong><small>Need your review</small></div></div>
        <section class="list-section"><div class="section-heading"><div><h2>{{area==='Pipeline' ? 'All work' : 'Decision queue'}}</h2><p>{{area==='Pipeline' ? 'Track every item and its next step.' : 'Proposals and recent decisions in one place.'}}</p></div><span class="count-badge">{{visible.length}}</span></div>
          <div class="toolbar"><label class="search-label"><span class="search-icon" aria-hidden="true">⌕</span><span class="sr-only">Search {{area}}</span><TextInput v-model="search" type="search" :placeholder="'Search '+area.toLowerCase()" /></label><NativeSelect v-if="area==='Pipeline'" v-model="filter" class="filter-label" label="Filter pipeline"><option>All items</option><option>Ready to run</option><option>Awaiting decision</option></NativeSelect></div>
          <div class="table-heading"><span>NAME</span><span>STATUS</span></div>
          <ul class="rows"><li v-for="r in visible" :key="r.ID || r.id"><button @click="navigate(area,r.ID || r.id)"><span class="row-icon" aria-hidden="true">{{area==='Pipeline' ? '▤' : '◇'}}</span><span class="row-main"><b>{{r.Title || r.title}}</b><small>{{r.Domain || r.domain || area}} <span>·</span> #{{r.ID || r.id}}<template v-if="r['Agent type']"> <span>·</span> {{r['Agent type']}} <span>·</span> {{r['Agent status'] || 'Not ready'}}</template></small><span v-if="r.summary" class="row-summary">{{r.summary}}</span></span><StatusBadge :value="r.Status || r.status || 'Proposed'"/><span aria-hidden="true" class="row-arrow">↗</span></button></li></ul>
          <EmptyState v-if="!visible.length && !error" :title="rows.length ? 'No matching records' : 'Nothing here yet'" :description="rows.length ? 'Try another search or filter.' : 'Records from your workspace will appear here.'"><BaseButton v-if="rows.length" @click="search='';filter='All items'">Clear filters</BaseButton></EmptyState>
        </section>
      </template>
      </template>
    </div>
  </main>
</div>
</template>
