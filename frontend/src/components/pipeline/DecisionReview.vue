<script setup>
import {computed,ref,watch} from 'vue'
import {safeLink} from '../../features/api'
import SheetPanel from '../layout/SheetPanel.vue'
import MobileDock from '../mobile/MobileDock.vue'
import ConnectedWork from './ConnectedWork.vue'
import PhoneRow from '../mobile/PhoneRow.vue'
import {isMobile} from '../../composables/useMobile'
import BaseButton from '../ui/BaseButton.vue'
import StatusBadge from '../ui/StatusBadge.vue'
import MetaChip from '../ui/MetaChip.vue'
import SheetText from '../ui/SheetText.vue'
import DocCard from '../ui/DocCard.vue'
import {PhArrowCounterClockwise,PhCheck,PhCheckCircle,PhGraph,PhKanban,PhPause,PhPencilSimple,PhStar,PhX} from '@phosphor-icons/vue'
const hostname = url => new URL(url).hostname
const props = defineProps({record:Object, busy:Boolean})
const emit = defineEmits(['save','revise','item','trace','linked'])
const action = ref(''), option = ref(''), wording = ref(''), note = ref(''), revising = ref(false)
const outcomes = [
  {value:'accepted', label:'Accept', icon:PhCheck},
  {value:'rework', label:'Rework', icon:PhArrowCounterClockwise},
  {value:'parked', label:'Park', icon:PhPause},
  {value:'rejected', label:'Reject', icon:PhX}
]
const outcomeHints = {accepted:'Adopt the selected option.', rework:'Send it back with instructions.', parked:'Set it aside to revisit later.', rejected:'Do not pursue this.'}
const norm = text => String(text || '').trim().replace(/\s+/g,' ').toLowerCase()
const formOpen = computed(() => props.record.editable || revising.value)
// The options the user chooses between. A decision without Options rows offers its proposal.
const options = computed(() => props.record.options?.length ? props.record.options :
  props.record.proposal ? [{code:'PROPOSAL', context:props.record.proposal, recommended:true, figures:[]}] : [])
const optionName = code => code === 'PROPOSAL' ? 'Proposal' : code === 'OTHER' ? 'Another option' : 'Option ' + code
// After review the Decision cell holds the adopted wording; mark the option it matches, if any.
const recordedCode = computed(() => props.record.editable ? '' : options.value.find(o => norm(o.context) === norm(props.record.proposal))?.code || '')
const reviewed = computed(() => !props.record.editable && norm(props.record.status) !== 'proposed')
const recordedTitle = computed(() => {
  const status = String(props.record.status || 'Not set')
  return status.charAt(0).toUpperCase() + status.slice(1) + (recordedCode.value ? ' · ' + optionName(recordedCode.value) : '')
})
const selectedOption = computed(() => options.value.find(o => o.code === option.value))
const links = computed(() => (props.record.links || []).filter(safeLink))
// Evidence as document cards: the title and type come from the Document Index when the link is one of
// its documents; any other link shows its site name.
const evidence = computed(() => {
  const known = Object.fromEntries((props.record.evidence || []).map(e => [e.url, e]))
  return links.value.map(url => known[url]?.title ? known[url] : (/^https:\/\/(docs|drive)\.google\.com\//.test(url) ? {url, title:'Drive document', type:'Not in the Document Index'} : {url, title:hostname(url), type:'Web page'}))
})
const reasonPoints = computed(() => (props.record.reasonPoints || []).length > 1 ? props.record.reasonPoints : [])
const noteLabel = computed(() => action.value === 'rework' ? 'Rework instructions' : revising.value ? 'Why are you revising it?' : 'Reason or note')
const noteRequired = computed(() => revising.value || action.value !== 'accepted' || option.value === 'OTHER' || !!(selectedOption.value && !selectedOption.value.recommended))
watch(option, code => { if (code) action.value = 'accepted'; wording.value = options.value.find(o => o.code === code)?.context || '' })
watch(action, value => { if (value !== 'accepted') option.value = '' })
// On phones the option is chosen in the review sheet, and the page only shows the options.
const canPick = computed(() => formOpen.value && !isMobile.value)
const panelOpen = ref(false)
// A save reloads the record, so the sheet has done its job.
watch(() => props.record, () => { panelOpen.value = false })
const dock = computed(() => [
  {label:formOpen.value ? 'Your review' : 'Decision', icon:PhCheckCircle, run:() => { panelOpen.value = true }},
  props.record.pipelineId && {label:'Open item', icon:PhKanban, disabled:props.busy, run:() => emit('item', String(props.record.pipelineId))},
  {label:'Trace', icon:PhGraph, disabled:props.busy, run:() => emit('trace')}])
const payload = () => ({decisionId:props.record.id, version:props.record.version, action:action.value, optionCode:option.value, wording:wording.value, note:note.value})
function submit() { emit(props.record.editable ? 'save' : 'revise', payload()) }
function cancelRevision() { revising.value = false; action.value = ''; option.value = ''; note.value = '' }
</script>
<template>
  <div class="detail-split">
    <div class="detail-split-main">
      <section class="detail-hero">
        <div class="detail-chips-row"><div class="detail-chips"><StatusBadge :value="record.status || 'Proposed'"/><MetaChip v-if="record.domain" :value="record.domain" tone="domain"/><MetaChip :value="'Decision #'+record.id" tone="id"/><MetaChip v-if="record.pipelineId" :value="'Item #'+record.pipelineId" tone="id"/><MetaChip v-if="record.stage" :value="record.stage"/></div></div>
        <h2 v-if="record.question" class="decision-question sheet-text">{{record.question}}</h2>
      </section>
      <ConnectedWork kind="decision" :id="record.id" :disabled="busy" @open="$emit('linked',$event)"/>

      <section class="detail-section" aria-labelledby="decision-options-heading">
        <div class="detail-section-head"><h3 id="decision-options-heading">Options considered</h3><span class="count-badge">{{options.length}}</span>
          <small>{{canPick ? 'Select one to accept it' : reviewed ? 'The options the decision was made between' : 'Options proposed for this decision'}}</small></div>
        <div class="light-list" :role="isMobile ? undefined : 'radiogroup'" :aria-label="canPick ? 'Option to accept' : undefined">
          <component :is="canPick ? 'label' : 'article'" v-for="o in options" :key="o.code" class="option-row"
            :class="{'is-selected':canPick && option===o.code,'is-recommended':o.recommended,'is-recorded':recordedCode===o.code,'is-selectable':canPick}">
            <input v-if="canPick" v-model="option" class="sr-only" type="radio" name="decision-option" form="decision-form" :value="o.code" :disabled="busy" :required="action==='accepted'"/>
            <span class="option-radio" aria-hidden="true"><PhCheck v-if="recordedCode===o.code" :size="15"/></span>
            <span class="option-code" aria-hidden="true">{{o.code==='PROPOSAL' ? '★' : o.code}}</span>
            <span class="option-body"><b>{{optionName(o.code)}}</b><span class="option-text sheet-text">{{o.context}}</span>
              <span v-if="o.figures?.length" class="option-figures"><span v-for="figure in o.figures" :key="figure">{{figure}}</span></span></span>
            <span class="option-tags"><span v-if="o.recommended" class="option-tag option-tag--recommended"><PhStar :size="11" weight="fill" aria-hidden="true"/> Recommended</span><span v-if="recordedCode===o.code" class="option-tag option-tag--recorded"><PhCheck :size="11" aria-hidden="true"/> Decided</span><span v-if="canPick && option===o.code" class="option-tag option-tag--selected">Selected</span></span>
          </component>
          <label v-if="canPick" class="option-row option-row--other is-selectable" :class="{'is-selected':option==='OTHER'}">
            <input v-model="option" class="sr-only" type="radio" name="decision-option" form="decision-form" value="OTHER" :disabled="busy" :required="action==='accepted'"/>
            <span class="option-radio" aria-hidden="true"></span><span class="option-code" aria-hidden="true"><PhPencilSimple :size="13"/></span>
            <span class="option-body"><b>Another option</b><span class="option-text">Write your own decision wording.</span></span>
            <span class="option-tags"><span v-if="option==='OTHER'" class="option-tag option-tag--selected">Selected</span></span>
          </label>
          <p v-if="!options.length && !formOpen" class="light-empty">No options were recorded for this decision.</p>
        </div>
      </section>

      <div v-if="record.reason || record.reworkInstructions" class="detail-context">
        <section v-if="record.reason" class="light-card"><h3 class="light-card-title">Why this was proposed</h3>
          <ul v-if="reasonPoints.length"><li v-for="point in reasonPoints" :key="point" class="sheet-text">{{point}}</li></ul><SheetText v-else :text="record.reason"/></section>
        <section v-if="record.reworkInstructions" class="light-card light-card--attention"><h3 class="light-card-title">Rework instructions</h3><SheetText :text="record.reworkInstructions"/></section>
      </div>
      <section v-if="evidence.length" class="decision-evidence" aria-label="Evidence"><h3>Evidence <small>{{evidence.length}}</small></h3>
        <div v-if="isMobile"><PhoneRow v-for="e in evidence" :key="e.url" :title="e.title" :detail="e.type" :href="e.url"/></div>
        <div v-else class="decision-evidence-cards"><DocCard v-for="e in evidence" :key="e.url" :title="e.title" :type="e.type" :url="e.url"/></div></section>
    </div>

    <SheetPanel class="detail-panel" :label="formOpen ? 'Your review' : 'Decision'" :open="panelOpen" @close="panelOpen=false">
      <form v-if="formOpen" id="decision-form" class="detail-panel-inner" @submit.prevent="submit">
        <header class="detail-panel-head"><span class="eyebrow">{{revising ? 'REVISE DECISION' : 'YOUR REVIEW'}}</span><h2>{{revising ? 'Choose a new outcome' : 'Make a decision'}}</h2></header>
        <fieldset class="detail-panel-body" :disabled="busy"><legend class="sr-only">Your decision</legend>
          <div class="outcome-seg" role="radiogroup" aria-label="Outcome">
            <label v-for="o in outcomes" :key="o.value" :class="['outcome-seg-'+o.value,{'is-selected':action===o.value}]">
              <input v-model="action" class="sr-only" type="radio" name="decision-outcome" :value="o.value" required/><component :is="o.icon" :size="14" aria-hidden="true"/>{{o.label}}
            </label>
          </div>
          <p class="panel-hint">{{action ? outcomeHints[action] : 'Choose an outcome, or select an option to accept it.'}}</p>
          <template v-if="action==='accepted'">
            <div v-if="isMobile" class="sheet-options" role="radiogroup" aria-label="Option to accept">
              <label v-for="o in [...options,{code:'OTHER',context:'Write your own decision wording.'}]" :key="o.code"><input v-model="option" type="radio" name="decision-option-sheet" :value="o.code"/><span><b>{{optionName(o.code)}}<template v-if="o.recommended"> · Recommended</template></b><span class="sheet-text">{{o.context}}</span></span></label>
            </div>
            <p v-if="!option" class="panel-hint panel-hint--attention">Select the option you are accepting.</p>
            <label class="panel-field">Decision wording<textarea v-model="wording" required minlength="12" maxlength="4000" placeholder="What has been decided, in words the agents will follow."></textarea></label>
            <p v-if="selectedOption && !selectedOption.recommended || option==='OTHER'" class="panel-hint panel-hint--attention">{{optionName(option)}} isn't the recommendation, so add a reason.</p>
          </template>
          <label v-if="action" class="panel-field"><span>{{noteLabel}}<span v-if="!noteRequired" class="optional"> · optional</span></span><textarea v-model="note" maxlength="3000" :required="noteRequired"></textarea></label>
        </fieldset>
        <footer class="detail-panel-foot"><BaseButton variant="primary" :disabled="busy || !action">{{busy ? 'Saving…' : revising ? 'Save revision' : 'Save decision'}}</BaseButton><BaseButton v-if="revising" type="button" :disabled="busy" @click="cancelRevision">Cancel</BaseButton></footer>
      </form>
      <div v-else class="detail-panel-inner">
        <header class="detail-panel-head"><span class="eyebrow">{{reviewed ? 'RECORDED DECISION' : 'DECISION'}}</span><h2>{{recordedTitle}}</h2></header>
        <div class="detail-panel-body">
          <SheetText v-if="record.proposal" class="recorded-wording" :text="record.proposal"/>
          <dl class="panel-facts"><template v-if="record.itemStatus"><dt>Item status</dt><dd>{{record.itemStatus}}</dd></template><template v-if="record.stage"><dt>Review stage</dt><dd>{{record.stage}}</dd></template><template v-if="record.reviewTrigger"><dt>Revisit when</dt><dd>{{record.reviewTrigger}}</dd></template></dl>
          <p v-if="!record.revisable && !reviewed" class="panel-hint">This decision isn't the item's current one, so it can't be reviewed here.</p>
        </div>
        <footer v-if="record.revisable" class="detail-panel-foot"><BaseButton @click="revising=true"><PhPencilSimple :size="15" aria-hidden="true"/> Revise decision</BaseButton></footer>
      </div>
    </SheetPanel>
    <MobileDock label="Decision options" :actions="dock"/>
  </div>
</template>
