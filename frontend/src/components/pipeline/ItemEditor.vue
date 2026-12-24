<script setup>
import {computed,onMounted,ref} from 'vue'
import {call} from '../../features/api'
import BaseButton from '../ui/BaseButton.vue'
import SelectField from '../ui/SelectField.vue'
import LoadingState from '../ui/LoadingState.vue'
import MetaChip from '../ui/MetaChip.vue'
import StatusBadge from '../ui/StatusBadge.vue'
import EmptyState from '../ui/EmptyState.vue'
import SheetPanel from '../layout/SheetPanel.vue'
import MobileDock from '../mobile/MobileDock.vue'
import {isMobile} from '../../composables/useMobile'
import {PhCheck,PhListPlus,PhX} from '@phosphor-icons/vue'
import {errorText,toast} from '../../composables/useToasts'
const props=defineProps({item:Object})
const emit=defineEmits(['saved','cancel'])
const KEYS=['Title','Type','Summary / Why','Next step / Research question','Revisit trigger','Agent status','Agent type','Run location','Domain','Entity','Goal link']
const data=ref(null),busy=ref(false),loadFailed=ref(false),fields=ref({})
const original=Object.fromEntries(KEYS.map(k=>[k,props.item[k]||'']))
const domains=computed(()=>Object.keys(data.value?.domains||{}))
const types=computed(()=>data.value?.options?.Type||[])
const entities=computed(()=>data.value?.domains?.[fields.value.Domain]||[])
// Agent status moves forward only: No action → Plan or Ready, Plan → Ready, and only for ready statuses.
const statuses=computed(()=>{const current=props.item['Agent status']||'No action';return [...new Set([current,...((props.item.readyStatuses||[]).includes(props.item.Status)?current==='No action'?['Plan','Ready']:current==='Plan'?['Ready']:[]:[])])]})
// Pills read well for a handful of choices; long lists stay as a select.
const PILL_LIMIT=10
const changed=computed(()=>KEYS.filter(k=>(fields.value[k]||'')!==original[k]))
async function loadChoices(){loadFailed.value=false;try{data.value=await call('getPipelineFormData')}catch(e){loadFailed.value=true;toast.error(errorText(e),{action:{label:'Try again',run:loadChoices}})}}
onMounted(()=>{fields.value={...original};loadChoices()})
function pickDomain(domain){fields.value.Domain=domain;fields.value.Entity=''}
async function save(){if(busy.value)return;busy.value=true;try{await call('updatePipelineItemFromWeb',{pipelineId:props.item.ID,version:props.item.version,fields:fields.value});emit('saved',props.item.ID)}catch(e){toast.error(errorText(e))}finally{busy.value=false}}
// Phones: the main questions fill the page, the rest sits in a sheet, and the dock has the buttons.
const formEl=ref(null),moreOpen=ref(false)
// A field that needs fixing in the closed sheet can't show its message, so open the sheet first.
function submit(){
  if(![...formEl.value.elements].some(c=>c.willValidate&&!c.validity.valid&&c.closest('.is-sheet'))){formEl.value.requestSubmit();return}
  moreOpen.value=true;setTimeout(()=>formEl.value?.reportValidity(),300)
}
const dock=computed(()=>[
  {label:'Cancel',icon:PhX,disabled:busy.value,run:()=>emit('cancel')},
  {label:'More details',icon:PhListPlus,run:()=>{moreOpen.value=true}},
  {label:busy.value?'Saving…':'Save',icon:PhCheck,disabled:busy.value||!changed.value.length,run:submit}])
</script>
<template>
  <form v-if="data" ref="formEl" class="detail-split capture-split" @submit.prevent="save">
    <div class="detail-split-main capture-main">
      <fieldset :disabled="busy" class="capture-sections"><legend class="sr-only">Edit Pipeline item {{item.ID}}</legend>
        <section class="capture-section">
          <header class="capture-section-head"><span class="capture-step" aria-hidden="true">1</span><div><h2>What is the work?</h2><p>The title and the reason this item exists.</p></div></header>
          <label class="capture-field capture-title"><span>Title</span><input v-model="fields.Title" required maxlength="240" autocomplete="off" /></label>
          <label class="capture-field"><span>Summary / Why</span><textarea v-model="fields['Summary / Why']" rows="5" maxlength="4000"></textarea></label>
        </section>

        <section class="capture-section">
          <header class="capture-section-head"><span class="capture-step" aria-hidden="true">2</span><div><h2>Where does it belong?</h2><p>Domain, entity and work type are used for filtering and routing.</p></div></header>
          <fieldset v-if="domains.length<=PILL_LIMIT" class="pill-field"><legend>Domain</legend><div class="pill-group">
            <label v-for="domain in domains" :key="domain" class="pill-choice" :class="{'is-selected':fields.Domain===domain}"><input class="sr-only" type="radio" name="edit-domain" :value="domain" :checked="fields.Domain===domain" @change="pickDomain(domain)"/>{{domain}}</label>
          </div></fieldset>
          <SelectField v-else v-model="fields.Domain" label="Domain" @change="fields.Entity=''"><option v-for="v in domains" :key="v">{{v}}</option></SelectField>
          <template v-if="!isMobile"><fieldset v-if="types.length<=PILL_LIMIT" class="pill-field"><legend>Work type</legend><div class="pill-group">
            <label v-for="type in types" :key="type" class="pill-choice" :class="{'is-selected':fields.Type===type}"><input v-model="fields.Type" class="sr-only" type="radio" name="edit-type" :value="type" @click="fields.Type===type && (fields.Type='')"/>{{type}}</label>
          </div></fieldset>
          <SelectField v-else v-model="fields.Type" label="Work type"><option value="">Choose a type</option><option v-for="v in types" :key="v">{{v}}</option></SelectField>
          <SelectField v-model="fields.Entity" label="Entity"><option value="">No entity</option><option v-for="v in entities" :key="v">{{v}}</option></SelectField></template>
        </section>

        <section class="capture-section">
          <header class="capture-section-head"><span class="capture-step" aria-hidden="true">3</span><div><h2>What happens next?</h2><p>The question or step an agent should pick up, and when to look again.</p></div></header>
          <label class="capture-field"><span>Next step / Research question</span><textarea v-model="fields['Next step / Research question']" rows="4" maxlength="4000"></textarea></label>
          <label v-if="!isMobile" class="capture-field"><span>Revisit trigger</span><input v-model="fields['Revisit trigger']" maxlength="2000" placeholder="When should this come back up?" /></label>
          <label v-if="!isMobile" class="capture-field"><span>Goal link</span><input v-model="fields['Goal link']" type="url" maxlength="2000" placeholder="https:// — the goal this work serves" /></label>
        </section>

        <section class="capture-section">
          <header class="capture-section-head"><span class="capture-step" aria-hidden="true">4</span><div><h2>Agent run</h2><p>Which agent works on this item, where it runs, and whether it is ready.</p></div></header>
          <div class="capture-grid">
            <SelectField v-model="fields['Agent type']" label="Agent type"><option v-for="v in data.options['Agent type']" :key="v">{{v}}</option></SelectField>
            <SelectField v-model="fields['Run location']" label="Run location"><option value="">Not set</option><option v-for="v in data.options['Run location']" :key="v">{{v}}</option></SelectField>
            <SelectField v-model="fields['Agent status']" label="Agent status"><option v-for="v in statuses" :key="v">{{v}}</option></SelectField>
          </div>
          <p class="capture-note">Agent status can move from No action to Plan or Ready while the item's status allows agent work.</p>
        </section>
      </fieldset>
    </div>

    <SheetPanel v-if="isMobile" tag="section" label="More details" :open="moreOpen" @close="moreOpen=false"><div class="ph-fields">
      <SelectField v-model="fields.Type" label="Work type"><option value="">Choose a type</option><option v-for="v in types" :key="v">{{v}}</option></SelectField>
      <SelectField v-model="fields.Entity" label="Entity"><option value="">No entity</option><option v-for="v in entities" :key="v">{{v}}</option></SelectField>
      <label class="capture-field"><span>Revisit trigger</span><input v-model="fields['Revisit trigger']" maxlength="2000" placeholder="When should this come back up?"/></label>
      <label class="capture-field"><span>Goal link</span><input v-model="fields['Goal link']" type="url" maxlength="2000" placeholder="https://"/></label>
      <BaseButton type="button" variant="primary" @click="moreOpen=false">Done</BaseButton>
    </div></SheetPanel>
    <MobileDock label="Edit options" :actions="dock"/>
    <aside v-if="!isMobile" class="detail-panel" aria-label="Edit summary">
      <div class="detail-panel-inner">
        <header class="detail-panel-head"><span class="eyebrow">EDITING #{{item.ID}}</span><h2>Review changes</h2></header>
        <div class="detail-panel-body">
          <div class="capture-preview">
            <b :class="{'is-placeholder':!String(fields.Title||'').trim()}">{{String(fields.Title||'').trim() || 'Untitled item'}}</b>
            <span class="row-chips"><MetaChip v-if="fields.Domain" :value="fields.Domain" tone="domain"/><MetaChip v-if="fields.Entity" :value="fields.Entity"/><MetaChip v-if="fields.Type" :value="fields.Type"/></span>
          </div>
          <section class="panel-section"><span class="eyebrow">CHANGES</span>
            <ul v-if="changed.length" class="change-list"><li v-for="key in changed" :key="key"><b>{{key}}</b><span v-if="key.length<14 && String(fields[key]).length<40">{{original[key] || 'Empty'}} → {{fields[key] || 'Empty'}}</span><span v-else>Edited</span></li></ul>
            <p v-else class="panel-hint">No changes yet.</p></section>
          <section class="panel-section"><span class="eyebrow">MANAGED BY THE WORKFLOW</span>
            <dl class="panel-facts"><dt>Status</dt><dd><StatusBadge :value="item.Status || 'Not set'"/></dd><dt>Stage</dt><dd>{{item.Stage || 'Not set'}}</dd><template v-if="item['Current decision ID']"><dt>Decision</dt><dd>#{{item['Current decision ID']}}</dd></template></dl></section>
          <p class="panel-hint">Saving updates this item's row in the Pipeline sheet. If someone changed the row since you opened it, you'll be asked to refresh first.</p>
        </div>
        <footer class="detail-panel-foot"><BaseButton variant="primary" :disabled="busy || !changed.length">{{busy ? 'Saving…' : 'Save changes'}}</BaseButton><BaseButton type="button" :disabled="busy" @click="emit('cancel')">Cancel</BaseButton></footer>
      </div>
    </aside>
  </form>
  <div v-else class="detail-split-main capture-main"><EmptyState v-if="loadFailed" title="The edit form could not load" description="The notification has the details."><BaseButton @click="loadChoices">Try again</BaseButton></EmptyState><LoadingState v-else label="Loading choices…"/></div>
</template>
