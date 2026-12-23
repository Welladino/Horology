<script setup>
import {computed,onMounted,ref} from 'vue'
import {call} from '../features/api'
import SelectField from './SelectField.vue'
import BaseButton from './BaseButton.vue'
import LoadingState from './LoadingState.vue'
import MetaChip from './MetaChip.vue'
import StatusBadge from './StatusBadge.vue'
import EmptyState from './EmptyState.vue'
import {errorText,toast} from '../composables/useToasts'
const emit=defineEmits(['created','cancel'])
const data=ref(null), loading=ref(true), saving=ref(false), loadFailed=ref(false)
const form=ref({Title:'',Domain:'',Entity:'',Type:'','Summary / Why':'','Next step / Research question':'','Revisit trigger':'','Link type':'',URL:'','GitHub branch':'','Goal link':''})
const domains=computed(()=>Object.keys(data.value?.domains||{}))
const types=computed(()=>data.value?.options?.Type||[])
const entities=computed(()=>data.value?.domains?.[form.value.Domain] || [])
// Pills read well for a handful of choices; long lists stay as a select.
const PILL_LIMIT=10
const missing=computed(()=>[!form.value.Title.trim()&&'a title',!form.value.Domain&&'a domain'].filter(Boolean))
async function load(){loading.value=true;loadFailed.value=false;try{data.value=await call('getPipelineFormData')}catch(e){loadFailed.value=true;toast.error(errorText(e),{action:{label:'Try again',run:load}})}finally{loading.value=false}}
async function save(){if(saving.value)return;saving.value=true;try{
  const result=await call('addPipelineItemFromWeb',{...form.value,'Agent status':'No action','Agent type':'Unassigned'})
  emit('created',result)
}catch(e){toast.error(errorText(e))}finally{saving.value=false}}
function pickDomain(domain){form.value.Domain=domain;form.value.Entity=''}
onMounted(load)
</script>
<template>
  <form v-if="data" class="detail-split capture-split" @submit.prevent="save">
    <div class="detail-split-main capture-main">
      <fieldset :disabled="saving" class="capture-sections">
      <legend class="sr-only">New Pipeline item</legend>
      <section class="capture-section">
        <header class="capture-section-head"><span class="capture-step" aria-hidden="true">1</span><div><h2>What is the work?</h2><p>A short title, and why it matters.</p></div></header>
        <label class="capture-field capture-title"><span>Title</span><input v-model="form.Title" required maxlength="240" autocomplete="off" placeholder="e.g. Evaluate the autumn collection" /></label>
        <label class="capture-field"><span>Summary / Why <small class="optional">optional</small></span><textarea v-model="form['Summary / Why']" maxlength="4000" rows="4" placeholder="The context an agent or reviewer needs to understand this item."></textarea></label>
      </section>

      <section class="capture-section">
        <header class="capture-section-head"><span class="capture-step" aria-hidden="true">2</span><div><h2>Where does it belong?</h2><p>Domain is required, and type and entity help filtering and routing.</p></div></header>
        <fieldset v-if="domains.length<=PILL_LIMIT" class="pill-field"><legend>Domain <span class="required-mark" aria-hidden="true">*</span></legend><div class="pill-group">
          <label v-for="domain in domains" :key="domain" class="pill-choice" :class="{'is-selected':form.Domain===domain}"><input class="sr-only" type="radio" name="new-domain" :value="domain" :checked="form.Domain===domain" required @change="pickDomain(domain)"/>{{domain}}</label>
        </div></fieldset>
        <SelectField v-else v-model="form.Domain" label="Domain" required @change="form.Entity=''"><option value="" disabled>Choose a domain</option><option v-for="domain in domains" :key="domain" :value="domain">{{domain}}</option></SelectField>
        <fieldset v-if="types.length<=PILL_LIMIT" class="pill-field"><legend>Work type <small class="optional">optional</small></legend><div class="pill-group">
          <label v-for="type in types" :key="type" class="pill-choice" :class="{'is-selected':form.Type===type}"><input v-model="form.Type" class="sr-only" type="radio" name="new-type" :value="type" @click="form.Type===type && (form.Type='')"/>{{type}}</label>
        </div></fieldset>
        <SelectField v-else v-model="form.Type" label="Work type"><option value="">Choose a type</option><option v-for="type in types" :key="type" :value="type">{{type}}</option></SelectField>
        <SelectField v-if="entities.length" v-model="form.Entity" label="Entity"><option value="">No entity</option><option v-for="entity in entities" :key="entity" :value="entity">{{entity}}</option></SelectField>
      </section>

      <section class="capture-section">
        <header class="capture-section-head"><span class="capture-step" aria-hidden="true">3</span><div><h2>What happens next?</h2><p>The question or step an agent should pick up first.</p></div></header>
        <label class="capture-field"><span>Next step / Research question <small class="optional">optional</small></span><textarea v-model="form['Next step / Research question']" maxlength="4000" rows="4" placeholder="e.g. Review the reference materials and record the strongest candidates."></textarea></label>
        <label class="capture-field"><span>Revisit trigger <small class="optional">optional</small></span><input v-model="form['Revisit trigger']" maxlength="2000" placeholder="When should this come back up?" /></label>
      </section>

      <details class="capture-section capture-section--more">
        <summary class="capture-section-head"><span class="capture-step" aria-hidden="true">4</span><div><h2>Work target</h2><p>Optional link, URL or GitHub branch this work is about, and the goal it serves.</p></div></summary>
        <div class="capture-grid">
          <SelectField v-model="form['Link type']" label="Link type"><option value="">No link type</option><option v-for="type in data.options['Link type']||[]" :key="type">{{type}}</option></SelectField>
          <label class="capture-field"><span>URL</span><input v-model="form.URL" type="url" placeholder="https://" /></label>
          <label class="capture-field capture-wide"><span>GitHub branch</span><input v-model="form['GitHub branch']" /></label>
          <label class="capture-field capture-wide"><span>Goal link</span><input v-model="form['Goal link']" type="url" placeholder="https:// — the goal in ClickUp, Notion or a Doc that this work serves" /></label>
        </div>
      </details>
      </fieldset>
    </div>

    <aside class="detail-panel" aria-label="New item summary">
      <div class="detail-panel-inner">
        <header class="detail-panel-head"><span class="eyebrow">NEW ITEM</span><h2>Preview</h2></header>
        <div class="detail-panel-body">
          <div class="capture-preview">
            <b :class="{'is-placeholder':!form.Title.trim()}">{{form.Title.trim() || 'Untitled item'}}</b>
            <span class="row-chips"><MetaChip v-if="form.Domain" :value="form.Domain" tone="domain"/><MetaChip v-if="form.Entity" :value="form.Entity"/><MetaChip v-if="form.Type" :value="form.Type"/></span>
            <p v-if="form['Summary / Why'].trim()" class="sheet-text">{{form['Summary / Why']}}</p>
          </div>
          <section class="panel-section"><span class="eyebrow">STARTS AS</span>
            <dl class="panel-facts"><dt>Status</dt><dd><StatusBadge value="Inbox"/></dd><dt>Stage</dt><dd>Stage 0 · Capture</dd><dt>Agent</dt><dd>Unassigned</dd><dt>Agent status</dt><dd>No action</dd></dl></section>
          <p class="panel-hint">You can assign an agent and mark it ready after the item is created.</p>
          <p v-if="missing.length" class="panel-hint panel-hint--attention" role="status">Still needed: {{missing.join(' and ')}}.</p>
        </div>
        <footer class="detail-panel-foot"><BaseButton variant="primary" :disabled="saving || !!missing.length">{{saving ? 'Adding…' : 'Add to Pipeline'}}</BaseButton><BaseButton type="button" :disabled="saving" @click="emit('cancel')">Cancel</BaseButton></footer>
      </div>
    </aside>
  </form>
  <div v-else class="detail-split-main capture-main"><LoadingState v-if="loading" label="Loading Pipeline choices…" /><EmptyState v-else-if="loadFailed" title="The new item form could not load" description="The notification has the details."><BaseButton @click="load">Try again</BaseButton></EmptyState></div>
</template>
