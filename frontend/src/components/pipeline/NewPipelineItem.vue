<script setup>
// A new Pipeline item, laid out like the edit form. It starts in the Inbox with no agent.
import {computed,ref} from 'vue'
import {PhCheck,PhSlidersHorizontal,PhX} from '@phosphor-icons/vue'
import {call} from '../../features/api'
import {useItemForm} from '../../composables/useItemForm'
import {isMobile} from '../../composables/useMobile'
import {errorText,toast} from '../../composables/useToasts'
import BaseButton from '../ui/BaseButton.vue'
import EmptyState from '../ui/EmptyState.vue'
import LoadingState from '../ui/LoadingState.vue'
import SelectField from '../ui/SelectField.vue'
import SheetPanel from '../layout/SheetPanel.vue'
import PanelClose from '../layout/PanelClose.vue'
import PanelOpener from '../layout/PanelOpener.vue'
import MobileDock from '../mobile/MobileDock.vue'
import ItemChoices from './ItemChoices.vue'
import ItemWriting from './ItemWriting.vue'
const emit=defineEmits(['created','cancel'])
const fields=ref({Title:'',Domain:'',Entity:'',Type:'','Summary / Why':'','Next step / Research question':'','Revisit trigger':'','Link type':'',URL:'','GitHub branch':'','Goal link':''}),busy=ref(false)
const {data,failed,form,shut,more,load,invalid,submit,domains}=useItemForm()
const missing=computed(()=>[!fields.value.Title.trim()&&'a title',!fields.value.Domain&&'a domain'].filter(Boolean))
async function save(){if(busy.value)return;busy.value=true;try{
  emit('created',await call('addPipelineItemFromWeb',{...fields.value,'Agent status':'No action','Agent type':'Unassigned'}))
}catch(e){toast.error(errorText(e))}finally{busy.value=false}}
const dock=computed(()=>[
  {label:'Cancel',icon:PhX,disabled:busy.value,run:()=>emit('cancel')},
  {label:'Details',icon:PhSlidersHorizontal,run:()=>{more.value=true}},
  {label:busy.value?'Adding…':'Add item',icon:PhCheck,disabled:busy.value,run:submit}])
</script>
<template>
  <form v-if="data" ref="form" class="detail-split capture-split dark-fields" :class="{'no-panel':shut}" @submit.prevent="save" @invalid.capture="invalid">
    <PanelOpener :show="shut" @open="shut=false">Details</PanelOpener>
    <fieldset :disabled="busy" class="detail-split-main capture-text"><legend class="sr-only">New Pipeline item</legend>
      <SelectField v-if="isMobile" v-model="fields.Domain" label="Domain" required @change="fields.Entity=''"><option value="" disabled>Choose a domain</option><option v-for="v in domains" :key="v">{{v}}</option></SelectField>
      <ItemWriting :fields="fields"/></fieldset>
    <SheetPanel v-show="more || !shut" class="detail-panel" label="Details" :open="more" @close="more=false"><div class="detail-panel-inner">
      <header class="detail-panel-head"><span class="eyebrow">NEW ITEM</span><h2>Details</h2><PanelClose @click="shut=true"/></header>
      <fieldset class="detail-panel-body" :disabled="busy"><legend class="sr-only">Details</legend>
        <ItemChoices :fields="fields" :choices="data" :domain="!isMobile"/>
        <section class="choice-group"><span class="eyebrow">WHAT IT IS ABOUT</span>
          <SelectField v-model="fields['Link type']" label="Link type"><option value="">Not set</option><option v-for="v in data.options['Link type']||[]" :key="v">{{v}}</option></SelectField>
          <label class="capture-field"><span>URL</span><input v-model="fields.URL" type="url" placeholder="https://"/></label>
          <label class="capture-field"><span>GitHub branch</span><input v-model="fields['GitHub branch']"/></label>
        </section>
      </fieldset>
      <footer class="detail-panel-foot"><p class="panel-hint" aria-live="polite">{{missing.length ? 'Still needed: '+missing.join(' and ') : 'It starts in the Inbox. You can choose an agent after adding it.'}}</p><BaseButton variant="primary" :disabled="busy || !!missing.length">{{busy ? 'Adding…' : 'Add to Pipeline'}}</BaseButton><BaseButton type="button" :disabled="busy" @click="emit('cancel')">Cancel</BaseButton></footer>
    </div></SheetPanel>
    <MobileDock label="New item options" :actions="dock"/>
  </form>
  <div v-else class="detail-split-main"><EmptyState v-if="failed" title="The new item form could not load" description="The notification has the details."><BaseButton @click="load">Try again</BaseButton></EmptyState><LoadingState v-else label="Loading Pipeline choices…"/></div>
</template>
