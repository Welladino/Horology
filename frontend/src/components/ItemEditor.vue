<script setup>
import {computed,onMounted,ref} from 'vue'
import {call} from '../features/api'
import BaseButton from './BaseButton.vue'
import NativeSelect from './NativeSelect.vue'
const props=defineProps({item:Object})
const emit=defineEmits(['saved','cancel'])
const data=ref(null),busy=ref(false),error=ref(''),fields=ref({})
const entities=computed(()=>data.value?.domains?.[fields.value.Domain]||[])
const statuses=computed(()=>{const current=props.item['Agent status']||'No action';return [...new Set([current,...((props.item.readyStatuses||[]).includes(props.item.Status)?current==='No action'?['Plan','Ready']:current==='Plan'?['Ready']:[]:[])])]})
onMounted(async()=>{fields.value=Object.fromEntries(['Title','Type','Summary / Why','Next step / Research question','Revisit trigger','Agent status','Agent type','Run location','Domain','Entity'].map(k=>[k,props.item[k]||'']));try{data.value=await call('getPipelineFormData')}catch(e){error.value=e.message||String(e)}})
async function save(){if(busy.value)return;busy.value=true;error.value='';try{await call('updatePipelineItemFromWeb',{pipelineId:props.item.ID,version:props.item.version,fields:fields.value});emit('saved',props.item.ID)}catch(e){error.value=e.message||String(e)}finally{busy.value=false}}
</script>
<template><section class="surface-card capture-page"><div class="page-kicker">PIPELINE / EDIT</div><h2>Edit {{item.Title}}</h2><p v-if="error" role="alert" class="alert">{{error}}</p><p v-if="!data" role="status">Loading choices…</p><form v-else @submit.prevent="save"><div class="capture-grid">
  <label class="capture-field capture-wide">Title<input v-model="fields.Title" required maxlength="240" /></label>
  <NativeSelect v-model="fields.Type" label="Work type"><option value="">Choose a type</option><option v-for="v in data.options.Type" :key="v">{{v}}</option></NativeSelect>
  <NativeSelect v-model="fields.Domain" label="Domain" @change="fields.Entity=''"><option v-for="v in Object.keys(data.domains)" :key="v">{{v}}</option></NativeSelect>
  <NativeSelect v-model="fields.Entity" label="Entity"><option value="">No entity</option><option v-for="v in entities" :key="v">{{v}}</option></NativeSelect>
  <NativeSelect v-model="fields['Agent status']" label="Agent status"><option v-for="v in statuses" :key="v">{{v}}</option></NativeSelect>
  <NativeSelect v-model="fields['Agent type']" label="Agent type"><option v-for="v in data.options['Agent type']" :key="v">{{v}}</option></NativeSelect>
  <NativeSelect v-model="fields['Run location']" label="Run location"><option value="">Not set</option><option v-for="v in data.options['Run location']" :key="v">{{v}}</option></NativeSelect>
  <label class="capture-field capture-wide">Summary / Why<textarea v-model="fields['Summary / Why']" rows="4" maxlength="4000"></textarea></label>
  <label class="capture-field capture-wide">Next step / Research question<textarea v-model="fields['Next step / Research question']" rows="4" maxlength="4000"></textarea></label>
  <label class="capture-field capture-wide">Revisit trigger<input v-model="fields['Revisit trigger']" maxlength="2000" /></label>
  </div><div class="actions"><BaseButton variant="primary" :disabled="busy">{{busy?'Saving…':'Save item'}}</BaseButton><BaseButton type="button" :disabled="busy" @click="emit('cancel')">Cancel</BaseButton></div></form></section></template>
