<script setup>
import {computed,nextTick,ref,watch} from 'vue'
import {safeLink} from '../../features/api'
import SheetPanel from '../layout/SheetPanel.vue'
import PanelClose from '../layout/PanelClose.vue'
import PanelOpener from '../layout/PanelOpener.vue'
import MobileDock from '../mobile/MobileDock.vue'
import ConnectedWork from './ConnectedWork.vue'
import PhoneRow from '../mobile/PhoneRow.vue'
import {isMobile} from '../../composables/useMobile'
import BaseButton from '../ui/BaseButton.vue'
import StatusBadge from '../ui/StatusBadge.vue'
import MetaChip from '../ui/MetaChip.vue'
import SelectField from '../ui/SelectField.vue'
import DecisionNotes from './DecisionNotes.vue'
import {DECIDED,itemAfter} from '../../features/outcomes'
import SheetText from '../ui/SheetText.vue'
import {PhArrowCounterClockwise,PhArrowUpRight,PhCheck,PhCheckCircle,PhFileText,PhGraph,PhKanban,PhPause,PhPencilSimple,PhStar,PhX} from '@phosphor-icons/vue'
const hostname = url => new URL(url).hostname
// `compact` is the side panel beside the Decisions list: the same review, with the options inside it.
const props = defineProps({record:Object, busy:Boolean, compact:Boolean})
const emit = defineEmits(['save','revise','item','trace','linked','close','open'])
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
const allOptions = computed(() => [...options.value, {code:'OTHER', context:'Write your own decision wording.'}])
const peekLine = computed(() => 'DECISION ' + props.record.id + (props.record.pipelineId ? ' · ITEM #' + props.record.pipelineId : ''))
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
// The page's bar shows two lines of the question. A longer one is also written out in full.
const longQuestion = computed(() => String(props.record.question || '').length > 150)
const saveLabel = computed(() => props.busy ? 'Saving…' : revising.value ? 'Save revision' : props.compact && action.value === 'accepted' && option.value ? 'Accept ' + optionName(option.value).toLowerCase().replace(/ (\w)$/, (_, c) => ' ' + c.toUpperCase()) : 'Save decision')
function closePanel() { if (props.compact) emit('close'); else shut.value = true }
const panelOpen = ref(false), shut = ref(false)
// Choosing an option on the page brings a closed panel back, since the review is saved there.
watch([action, revising], () => { shut.value = false })
// A save reloads the record, so the sheet and a revision have done their job.
watch(() => props.record, () => { panelOpen.value = false; if (revising.value) cancelRevision() })
const dock = computed(() => [
  {label:formOpen.value ? 'Your review' : 'Decision', icon:PhCheckCircle, run:() => { panelOpen.value = true }},
  props.record.pipelineId && {label:'Open item', icon:PhKanban, disabled:props.busy, run:() => emit('item', String(props.record.pipelineId))},
  {label:'Trace', icon:PhGraph, disabled:props.busy, run:() => emit('trace')}])
const payload = () => ({decisionId:props.record.id, version:props.record.version, action:action.value, optionCode:option.value, wording:wording.value, note:note.value})
function submit() { emit(props.record.editable ? 'save' : 'revise', payload()) }
// Revising starts from the recorded outcome, so the panel can show what changes. Its text sits under the options on the page.
const onPage = computed(() => revising.value && !props.compact && !isMobile.value)
const wasStatus = computed(() => Object.keys(DECIDED).find(key => key === norm(props.record.status)) || '')
async function startRevision() {
  revising.value = true; action.value = wasStatus.value
  if (action.value === 'accepted') {
    option.value = recordedCode.value || (props.record.proposal ? 'OTHER' : '')
    await nextTick(); wording.value = props.record.proposal || wording.value
  }
}
const unchanged = computed(() => revising.value && action.value === wasStatus.value && (action.value !== 'accepted' || norm(wording.value) === norm(props.record.proposal)))
const itemNow = computed(() => props.record.itemStatus || itemAfter(wasStatus.value, props.record.stage))
const itemNext = computed(() => unchanged.value ? itemNow.value : itemAfter(action.value, props.record.stage))
const warn = computed(() => !revising.value && (selectedOption.value && !selectedOption.value.recommended || option.value === 'OTHER') ? optionName(option.value) + " isn't the recommendation, so add a reason." : '')
const notes = computed(() => ({accepting:action.value === 'accepted', noteLabel:noteLabel.value, noteRequired:noteRequired.value, showNote:!!action.value, warn:warn.value, disabled:props.busy}))
function cancelRevision() { revising.value = false; action.value = ''; option.value = ''; note.value = '' }
</script>
<template>
  <div :class="compact ? 'peek' : ['detail-split',{'no-panel':shut}]"><PanelOpener v-if="!compact" :show="shut" @open="shut=false">{{formOpen ? 'Your review' : 'Decision'}}</PanelOpener>
    <div v-if="!compact" class="detail-split-main">
      <div class="detail-chips"><StatusBadge :value="record.status || 'Proposed'"/><MetaChip v-if="record.domain" :value="record.domain" tone="domain"/><MetaChip v-if="record.stage" :value="record.stage"/></div>
      <h2 v-if="!isMobile && longQuestion" class="decision-question sheet-text">{{record.question}}</h2>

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
        <div v-if="onPage" class="revise-notes"><DecisionNotes v-model:wording="wording" v-model:note="note" v-bind="notes"/></div>
      </section>

      <div v-if="record.reason || record.reworkInstructions || evidence.length" class="page-columns">
        <section v-if="record.reworkInstructions" class="page-section"><h3>Rework instructions</h3><SheetText :text="record.reworkInstructions"/></section>
        <section v-if="record.reason" class="page-section"><h3>Why this was proposed</h3>
          <ul v-if="reasonPoints.length"><li v-for="point in reasonPoints" :key="point" class="sheet-text">{{point}}</li></ul><SheetText v-else :text="record.reason"/></section>
        <section v-if="evidence.length" class="page-section item-links" aria-labelledby="evidence-heading"><h3 id="evidence-heading">Evidence <small>{{evidence.length}}</small></h3>
          <template v-if="isMobile"><PhoneRow v-for="e in evidence" :key="e.url" :title="e.title" :detail="e.type" :href="e.url"/></template>
          <template v-else><a v-for="e in evidence" :key="e.url" :href="e.url" target="_blank" rel="noopener"><span class="link-icon" aria-hidden="true"><PhFileText :size="15"/></span>{{e.title}}<span class="link-host">{{e.type}} <PhArrowUpRight :size="13" aria-hidden="true"/></span></a></template></section>
      </div>
      <ConnectedWork kind="decision" :id="record.id" :disabled="busy" @open="$emit('linked',$event)"/>
    </div>

    <SheetPanel v-show="isMobile || !shut" class="detail-panel" :label="formOpen ? 'Your review' : 'Decision'" :open="panelOpen" @close="panelOpen=false">
      <form v-if="formOpen" id="decision-form" class="detail-panel-inner dark-fields" @submit.prevent="submit">
        <header class="detail-panel-head"><span class="eyebrow">{{compact ? peekLine : revising ? 'DECISION '+record.id : 'YOUR REVIEW'}}</span><h2>{{compact ? record.question || record.title : revising ? 'Revise decision' : 'Make a decision'}}</h2><PanelClose @click="closePanel"/></header>
        <fieldset class="detail-panel-body" :disabled="busy"><legend class="sr-only">Your decision</legend>
          <div v-if="compact" class="sheet-options" role="radiogroup" aria-label="Option to accept">
            <span class="eyebrow">PICK ONE TO ACCEPT IT</span>
            <label v-for="o in allOptions" :key="o.code" :class="{'is-selected':option===o.code}"><input v-model="option" type="radio" name="decision-option-panel" :value="o.code"/><span><b>{{optionName(o.code)}} <span v-if="o.recommended" class="option-tag option-tag--recommended">Recommended</span></b><span class="sheet-text">{{o.context}}</span></span></label>
          </div>
          <SelectField v-if="revising" v-model="action" class="row-field" label="Outcome" required><option value="" disabled>Choose an outcome</option><option v-for="(name,value) in DECIDED" :key="value" :value="value">{{name}}</option></SelectField>
          <div v-else class="outcome-seg" role="radiogroup" aria-label="Outcome">
            <label v-for="o in outcomes" :key="o.value" :class="['outcome-seg-'+o.value,{'is-selected':action===o.value}]">
              <input v-model="action" class="sr-only" type="radio" name="decision-outcome" :value="o.value" required/><component :is="o.icon" :size="14" aria-hidden="true"/>{{o.label}}
            </label>
          </div>
          <p v-if="!revising || !action" class="panel-hint">{{action ? outcomeHints[action] : 'Choose an outcome, or select an option to accept it.'}}</p>
          <template v-if="action==='accepted'">
            <div v-if="isMobile" class="sheet-options" role="radiogroup" aria-label="Option to accept">
              <label v-for="o in allOptions" :key="o.code"><input v-model="option" type="radio" name="decision-option-sheet" :value="o.code"/><span><b>{{optionName(o.code)}}<template v-if="o.recommended"> · Recommended</template></b><span class="sheet-text">{{o.context}}</span></span></label>
            </div>
            <p v-if="!option" class="panel-hint panel-hint--attention">Select the option you are accepting.</p>
          </template>
          <DecisionNotes v-if="!onPage" v-model:wording="wording" v-model:note="note" v-bind="notes"/>
          <section v-if="revising && action" class="revise-change" aria-live="polite" aria-atomic="true"><span class="eyebrow">WHAT CHANGES</span>
            <dl class="panel-facts"><dt>Now</dt><dd><StatusBadge :value="DECIDED[wasStatus] || record.status"/><template v-if="recordedCode && wasStatus==='accepted'">{{optionName(recordedCode)}}</template></dd>
              <dt>After saving</dt><dd><template v-if="unchanged">The same</template><template v-else><StatusBadge :value="DECIDED[action]"/><template v-if="action==='accepted' && option">{{option==='OTHER' ? 'Your wording' : optionName(option)}}</template></template></dd>
              <template v-if="itemNext && !unchanged"><dt>Item #{{record.pipelineId}}</dt><dd><StatusBadge :value="itemNext"/><template v-if="action==='rework'">with your note</template></dd></template></dl></section>
          <section v-if="compact && record.reason && !action" class="panel-why"><span class="eyebrow">WHY THIS WAS PROPOSED</span><SheetText :text="record.reason"/></section>
        </fieldset>
        <footer class="detail-panel-foot"><BaseButton variant="primary" :disabled="busy || !action || unchanged">{{saveLabel}}</BaseButton><BaseButton v-if="compact && !revising" type="button" :disabled="busy" @click="$emit('open')">Open page</BaseButton><BaseButton v-if="revising" type="button" :disabled="busy" @click="cancelRevision">Cancel</BaseButton></footer>
      </form>
      <div v-else class="detail-panel-inner">
        <header class="detail-panel-head"><span class="eyebrow">{{compact ? peekLine : reviewed ? 'RECORDED DECISION' : 'DECISION'}}</span><h2>{{compact ? record.question || record.title : recordedTitle}}</h2><PanelClose @click="closePanel"/></header>
        <div class="detail-panel-body">
          <div v-if="compact" class="detail-chips"><StatusBadge :value="record.status || 'Proposed'"/><MetaChip v-if="recordedCode" :value="optionName(recordedCode)"/></div>
          <SheetText v-if="record.proposal" class="recorded-wording" :text="record.proposal"/>
          <dl class="panel-facts"><template v-if="record.itemStatus"><dt>Item status</dt><dd>{{record.itemStatus}}</dd></template><template v-if="compact && record.stage"><dt>Review stage</dt><dd>{{record.stage}}</dd></template><template v-if="record.reviewTrigger"><dt>Revisit when</dt><dd>{{record.reviewTrigger}}</dd></template></dl>
          <p v-if="!record.revisable && !reviewed" class="panel-hint">This decision isn't the item's current one, so it can't be reviewed here.</p>
        </div>
        <footer v-if="record.revisable || compact" class="detail-panel-foot"><BaseButton v-if="compact" variant="primary" @click="$emit('open')">Open page</BaseButton><BaseButton v-if="record.revisable" :variant="compact ? undefined : 'primary'" @click="startRevision"><PhPencilSimple :size="15" aria-hidden="true"/> Revise decision</BaseButton></footer>
      </div>
    </SheetPanel>
    <MobileDock v-if="!compact" label="Decision options" :actions="dock"/>
  </div>
</template>
