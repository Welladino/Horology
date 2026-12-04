<script setup>
import {computed,onMounted,ref} from 'vue'
import {preview} from '../features/api'
import {useWorkspace} from '../composables/useWorkspace'
import ItemDetail from '../components/ItemDetail.vue'
import DecisionReview from '../components/DecisionReview.vue'
const {area,rows,detail,worker,busy,mutating,error,notice,load,mutate} = useWorkspace()
const search = ref('')
const visible = computed(()=>rows.value.filter(row=>[row.ID || row.id,row.Title || row.title,row.Status || row.status,row.Domain || row.domain]
  .join(' ').toLowerCase().includes(search.value.toLowerCase())))
function navigate(section,id) {search.value='';load(section,id)}
onMounted(()=>load())
</script>
<template><div class="layout">
  <aside><strong class="brand"><span>◷</span> Horology</strong><nav aria-label="Workspace navigation">
    <button v-for="section in ['Pipeline','Decisions']" :key="section" :aria-current="area===section?'page':undefined"
      :disabled="mutating" @click="navigate(section)">{{section}}</button></nav>
    <small v-if="preview">Fixture preview</small></aside>
  <article><header><span>Workspace / {{area}}</span><span v-if="detail"> / {{detail.ID || detail.id}}</span></header>
    <button v-if="detail" :disabled="mutating" @click="navigate(area)">← {{area}}</button>
    <h1>{{detail ? (detail.Title || detail.title) : area}}</h1>
    <p v-if="error" role="alert">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
    <p v-if="busy" role="status">Loading…</p>
    <template v-else-if="detail">
      <ItemDetail v-if="area==='Pipeline'" :item="detail" :worker="worker" :busy="mutating"
        @run="mutate('requestLocalRun',$event)" @decision="navigate('Decisions',$event)" @refresh="load(area,detail.ID)"/>
      <DecisionReview v-else :record="detail" :busy="mutating" @save="mutate('submitDecisionReview',$event)"/>
    </template>
    <template v-else><input v-model="search" type="search" :aria-label="'Search '+area" :placeholder="'Search '+area.toLowerCase()">
      <ul class="rows"><li v-for="r in visible" :key="r.ID || r.id"><button @click="navigate(area,r.ID || r.id)">
        <span><small>{{r.Domain || r.domain || area}} · #{{r.ID || r.id}}</small><b>{{r.Title || r.title}}</b></span>
        <span class="status">{{r.Status || r.status || 'Proposed'}}</span></button></li></ul>
      <p v-if="!visible.length && !error">No matching records.</p>
    </template>
  </article></div></template>
