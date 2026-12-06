<script setup>
import {computed,onMounted,ref} from 'vue'
import {call} from '../features/api'
import NativeSelect from './NativeSelect.vue'
import BaseButton from './BaseButton.vue'
const emit=defineEmits(['created','cancel'])
const data=ref(null), loading=ref(true), saving=ref(false), error=ref('')
const form=ref({Title:'',Domain:'',Entity:'',Type:'','Summary / Why':'','Next step / Research question':'','Revisit trigger':'','Link type':'',URL:'','GitHub branch':''})
const entities=computed(()=>data.value?.domains?.[form.value.Domain] || [])
async function load(){loading.value=true;error.value='';try{data.value=await call('getPipelineFormData')}catch(e){error.value=e.message||String(e)}finally{loading.value=false}}
async function save(){if(saving.value)return;saving.value=true;error.value='';try{
  const result=await call('addPipelineItemFromWeb',{...form.value,'Agent status':'No action','Agent type':'Unassigned'})
  emit('created',result)
}catch(e){error.value=e.message||String(e)}finally{saving.value=false}}
onMounted(load)
</script>
<template>
  <div class="capture-page">
    <button class="back-link" type="button" @click="emit('cancel')">← Back to Pipeline</button>
    <div class="page-kicker">PIPELINE / CAPTURE</div><h1>New Pipeline item</h1>
    <p class="page-description">Capture the work now. You can plan and assign an agent later.</p>
    <p v-if="error" role="alert" class="alert">{{error}}</p>
    <p v-if="loading" role="status">Loading Pipeline choices…</p>
    <form v-else class="surface-card capture-form" @submit.prevent="save"><div class="capture-grid">
      <label class="capture-field capture-wide"><span>Title</span><input v-model="form.Title" required maxlength="240" autocomplete="off" /></label>
      <NativeSelect v-model="form.Domain" label="Domain" required @change="form.Entity=''"><option value="" disabled>Choose a domain</option><option v-for="domain in Object.keys(data.domains)" :key="domain" :value="domain">{{domain}}</option></NativeSelect>
      <NativeSelect v-model="form.Type" label="Work type"><option value="">Choose a type</option><option v-for="type in data.options.Type" :key="type" :value="type">{{type}}</option></NativeSelect>
      <NativeSelect v-if="entities.length" v-model="form.Entity" label="Entity"><option value="">No entity</option><option v-for="entity in entities" :key="entity" :value="entity">{{entity}}</option></NativeSelect>
      <label class="capture-field capture-wide"><span>Summary / Why</span><textarea v-model="form['Summary / Why']" maxlength="4000" rows="4"></textarea></label>
      <label class="capture-field capture-wide"><span>Next step / Research question</span><textarea v-model="form['Next step / Research question']" maxlength="4000" rows="4"></textarea></label>
    </div><details class="capture-more"><summary>Work target and revisit trigger</summary><div class="capture-grid"><label class="capture-field capture-wide">Revisit trigger<input v-model="form['Revisit trigger']" maxlength="2000" /></label><NativeSelect v-model="form['Link type']" label="Link type"><option value="">No link type</option><option v-for="type in data.options['Link type']||[]" :key="type">{{type}}</option></NativeSelect><label class="capture-field">URL<input v-model="form.URL" type="url" /></label><label class="capture-field capture-wide">GitHub branch<input v-model="form['GitHub branch']" /></label></div></details><p class="capture-note">New items start in Inbox, Stage 0, with no agent action.</p>
    <div class="actions"><BaseButton variant="primary" :disabled="saving">{{saving ? 'Adding…' : 'Add item'}}</BaseButton><BaseButton type="button" :disabled="saving" @click="emit('cancel')">Cancel</BaseButton></div></form>
  </div>
</template>
