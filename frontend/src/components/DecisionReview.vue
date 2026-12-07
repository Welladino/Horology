<script setup>
import {ref} from 'vue'
import {safeLink} from '../features/api'
import BaseButton from './BaseButton.vue'
import SurfaceCard from './SurfaceCard.vue'
import NativeSelect from './NativeSelect.vue'
import {PhArrowUpRight} from '@phosphor-icons/vue'
const hostname = url => new URL(url).hostname
const props = defineProps({record:Object, busy:Boolean})
const emit = defineEmits(['save','revise'])
const action = ref(''), option = ref(''), wording = ref(''), note = ref(''), revising=ref(false)
function choose() { wording.value = props.record.options.find(o => o.code === option.value)?.context || (option.value === 'PROPOSAL' ? props.record.proposal : '') }
function save() { emit('save',{decisionId:props.record.id,version:props.record.version,action:action.value,optionCode:option.value,wording:wording.value,note:note.value}) }
function revise(){emit('revise',{decisionId:props.record.id,version:props.record.version,action:action.value,optionCode:option.value,wording:wording.value,note:note.value})}
</script>
<template>
  <div class="decision-layout"><div class="detail-stack"><SurfaceCard><span class="eyebrow">DECISION BRIEF</span><h2 class="sheet-text">{{record.question}}</h2><p class="sheet-text">{{record.proposal}}</p><div class="card-divider"></div><h3>Reason</h3><p class="sheet-text">{{record.reason}}</p></SurfaceCard>
    <SurfaceCard v-if="record.links?.filter(safeLink).length"><span class="eyebrow">REFERENCE MATERIAL</span><h2>Evidence</h2><div class="links"><a v-for="url in record.links.filter(safeLink)" :key="url" :href="url" target="_blank" rel="noopener">{{hostname(url)}} <PhArrowUpRight :size="15" aria-hidden="true"/></a></div></SurfaceCard></div>
    <SurfaceCard v-if="record.editable" class="decision-form"><span class="eyebrow">YOUR REVIEW</span><h2>Make a decision</h2><p class="muted">Choose an outcome and add any context for the next step.</p><form @submit.prevent="save"><fieldset :disabled="busy"><legend class="sr-only">Your decision</legend>
      <NativeSelect v-model="action" label="Outcome" required><option disabled value="">Choose an outcome</option><option v-for="v in ['accepted','rework','parked','rejected']" :key="v">{{v}}</option></NativeSelect>
      <template v-if="action==='accepted'"><NativeSelect v-model="option" label="Option" required @change="choose"><option disabled value="">Choose an option</option><option v-for="o in record.options" :value="o.code" :key="o.code">{{o.code}} · {{o.context}}{{o.recommended ? ' (recommended)' : ''}}</option><option v-if="!record.options.length" value="PROPOSAL">Proposal</option><option value="OTHER">Another option</option></NativeSelect><label>Decision wording<textarea v-model="wording" required minlength="12" maxlength="4000"></textarea></label></template>
      <label>{{action==='rework' ? 'Rework instructions' : 'Reason or note'}}<textarea v-model="note" maxlength="3000" :required="action !== 'accepted' || option==='OTHER' || record.options.some(o=>o.code===option && !o.recommended)"></textarea></label><BaseButton variant="primary">Save decision</BaseButton>
    </fieldset></form></SurfaceCard>
    <SurfaceCard v-else-if="record.revisable" class="decision-form"><span class="eyebrow">RECORDED DECISION</span><h2>Revise this decision</h2><p>The outcome was {{record.status}}. Revising it updates the linked Pipeline item.</p><BaseButton v-if="!revising" @click="revising=true">Revise decision</BaseButton><form v-else @submit.prevent="revise"><fieldset :disabled="busy"><NativeSelect v-model="action" label="New outcome" required><option disabled value="">Choose an outcome</option><option v-for="v in ['accepted','rework','parked','rejected']" :key="v" :value="v">{{v}}</option></NativeSelect><template v-if="action==='accepted'"><NativeSelect v-model="option" label="Option" required @change="choose"><option disabled value="">Choose an option</option><option v-for="o in record.options" :key="o.code" :value="o.code">{{o.code}} · {{o.context}}</option><option v-if="!record.options.length" value="PROPOSAL">Proposal</option><option value="OTHER">Another option</option></NativeSelect><label>Decision wording<textarea v-model="wording" required minlength="12" maxlength="4000"></textarea></label></template><label>{{action==='rework'?'Rework instructions':'Why are you revising it?'}}<textarea v-model="note" required maxlength="3000"></textarea></label><BaseButton variant="primary">Save revision</BaseButton></fieldset></form></SurfaceCard>
  </div>
</template>
