<script setup>
// Editing a Pipeline item: its text on the left, and its choices as drop-downs in the side panel.
import {computed,ref} from 'vue'
import {PhArrowCounterClockwise,PhCheck,PhSlidersHorizontal,PhX} from '@phosphor-icons/vue'
import {call} from '../../features/api'
import {locationsOf} from '../../features/moves'
import {useItemForm} from '../../composables/useItemForm'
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
const props=defineProps({item:Object})
const emit=defineEmits(['saved','cancel'])
const KEYS=['Title','Type','Summary / Why','Next step / Research question','Revisit trigger','Agent status','Agent type','Run location','Domain','Entity','Goal link']
// The version these fields were read at. The page may refresh the item behind the form, and a save must still be
// checked against what the form shows.
const version=props.item.version
const original=Object.fromEntries(KEYS.map(k=>[k,props.item[k]||'']))
const fields=ref({...original}),busy=ref(false),round=ref(0)
const {data,failed,form,shut,more,load,invalid,submit}=useItemForm()
const changed=computed(()=>KEYS.filter(k=>(fields.value[k]||'')!==original[k]))
const is=key=>({'is-changed':changed.value.includes(key)})
// Agent status moves forward only: No action → Plan or Ready, Plan → Ready, and only for ready statuses.
const statuses=computed(()=>{const current=props.item['Agent status']||'No action';return [...new Set([current,...((props.item.readyStatuses||[]).includes(props.item.Status)?current==='No action'?['Plan','Ready']:current==='Plan'?['Ready']:[]:[])])]})
const locations=computed(()=>(data.value?.options?.['Run location']||[]).filter(v=>locationsOf(fields.value['Agent type']).includes(v)))
// ChatGPT runs only in the cloud and Hermes only on a computer.
function agentPicked(){const now=fields.value['Run location'];if(now&&!locations.value.includes(now)||!now&&locations.value.length===1)fields.value['Run location']=locations.value[0]}
function undo(){fields.value={...original};round.value++}
async function save(){if(busy.value||!changed.value.length)return;busy.value=true;try{await call('updatePipelineItemFromWeb',{pipelineId:props.item.ID,version,fields:fields.value});emit('saved',props.item.ID)}catch(e){toast.error(errorText(e))}finally{busy.value=false}}
const dock=computed(()=>[
  {label:'Cancel',icon:PhX,disabled:busy.value,run:()=>emit('cancel')},
  {label:'Details',icon:PhSlidersHorizontal,run:()=>{more.value=true}},
  {label:busy.value?'Saving…':'Save',icon:PhCheck,disabled:busy.value||!changed.value.length,run:submit}])
</script>
<template>
  <form v-if="data" ref="form" class="detail-split capture-split dark-fields" :class="{'no-panel':shut}" @submit.prevent="save" @invalid.capture="invalid">
    <PanelOpener :show="shut" @open="shut=false">Details</PanelOpener>
    <fieldset :disabled="busy" class="detail-split-main capture-text"><legend class="sr-only">Edit Pipeline item {{item.ID}}</legend><ItemWriting :fields="fields" :changed="changed"/></fieldset>
    <SheetPanel v-show="more || !shut" class="detail-panel" label="Details" :open="more" @close="more=false"><div class="detail-panel-inner">
      <header class="detail-panel-head"><span class="eyebrow">ITEM #{{item.ID}}</span><h2>Details</h2><PanelClose @click="shut=true"/></header>
      <fieldset class="detail-panel-body" :disabled="busy"><legend class="sr-only">Details</legend>
        <ItemChoices :key="round" :fields="fields" :choices="data" :changed="changed">
          <section class="choice-group"><span class="eyebrow">AGENT RUN</span>
            <SelectField v-model="fields['Agent type']" label="Agent" :class="is('Agent type')" @change="agentPicked"><option v-for="v in data.options['Agent type']" :key="v">{{v}}</option></SelectField>
            <SelectField v-model="fields['Run location']" label="Runs on" :class="is('Run location')"><option value="">Not set</option><option v-for="v in locations" :key="v">{{v}}</option></SelectField>
            <SelectField v-model="fields['Agent status']" label="Agent status" :class="is('Agent status')"><option v-for="v in statuses" :key="v">{{v}}</option></SelectField>
          </section>
        </ItemChoices>
      </fieldset>
      <footer class="detail-panel-foot"><p class="panel-hint" aria-live="polite">{{changed.length ? changed.length+(changed.length===1 ? ' change' : ' changes')+', outlined in purple' : 'No changes yet'}}</p><BaseButton variant="primary" :disabled="busy || !changed.length">{{busy ? 'Saving…' : 'Save changes'}}</BaseButton><BaseButton type="button" :disabled="busy || !changed.length" @click="undo"><PhArrowCounterClockwise :size="15" aria-hidden="true"/> Undo all</BaseButton></footer>
    </div></SheetPanel>
    <MobileDock label="Edit options" :actions="dock"/>
  </form>
  <div v-else class="detail-split-main"><EmptyState v-if="failed" title="The edit form could not load" description="The notification has the details."><BaseButton @click="load">Try again</BaseButton></EmptyState><LoadingState v-else label="Loading choices…"/></div>
</template>
