<script setup>
import {computed,ref} from 'vue'
import BaseButton from '../ui/BaseButton.vue'
import StatusBadge from '../ui/StatusBadge.vue'
import MetaChip from '../ui/MetaChip.vue'
import SheetText from '../ui/SheetText.vue'
import SheetPanel from '../layout/SheetPanel.vue'
import PanelClose from '../layout/PanelClose.vue'
import PanelOpener from '../layout/PanelOpener.vue'
import MobileDock from '../mobile/MobileDock.vue'
import NextStep from './NextStep.vue'
import ConnectedWork from './ConnectedWork.vue'
import {isMobile} from '../../composables/useMobile'
import {safeLink} from '../../features/api'
import {sameAsDone,splitNextStep} from '../../features/nextStep'
import {runBlockReason,runLabels,runStuck} from '../../features/runState'
import {PhArrowClockwise,PhArrowRight,PhArrowUpRight,PhCheck,PhGitBranch,PhGraph,PhHourglassMedium,PhLink,PhListChecks,PhPencilSimple,PhQuestion,PhRobot,PhTable,PhWarning} from '@phosphor-icons/vue'
const props = defineProps({item:Object,worker:Object,busy:Boolean,statusError:String})
const emit = defineEmits(['run','release','decision','refresh','item','edit','trace','linked'])
// Stage names from workflow.yaml's stages, shortened for the tracker.
const stages = [['Stage 0','Capture'],['Stage 1','Investigation'],['Stage 2','Decision'],['Stage 3','Deliverable'],['Stage 4','Synthesis']]
const stageIndex = computed(() => stages.findIndex(([name]) => name === String(props.item.Stage || '').trim()))
// The run status arrives after the item does.
const checking = computed(()=>!props.worker && !props.statusError)
const blocked = computed(()=>checking.value ? 'Checking the run status…' : runBlockReason(props.item,props.worker))
const request = computed(()=>props.worker?.request)
const stuck = computed(()=>runStuck(request.value,props.worker))
const links = computed(()=>[['Evidence',props.item.URL,PhLink],['GitHub branch',props.item['GitHub branch'],PhGitBranch],
  ['Goal',props.item['Goal link'],PhListChecks],['Pipeline row',props.item.sheetUrl,PhTable]].filter(([,url])=>safeLink(url)))
const linkHost = url => { try { return new URL(url).hostname.replace(/^www\./,'') } catch (_) { return url } }
const updated = computed(()=>request.value?.updated ? new Date(request.value.updated).toLocaleString() : '')
// A long brief folds so the next step and steps stay in view.
const BRIEF_FOLD = 480
const briefOpen = ref(false)
const brief = computed(()=>props.item['Summary / Why'] || '')
const briefLong = computed(()=>brief.value.length > BRIEF_FOLD)
const stepDone = step => /^(done|complete|completed)$/i.test(String(step.status || '').trim())
const nextStep = computed(()=>(props.item.steps || []).find(step => !stepDone(step)))
const showSteps = computed(()=>!!props.item.steps?.length && !sameAsDone(props.item.steps,splitNextStep(props.item['Next step / Research question']).done))
const awaiting = computed(()=>props.item.Status === 'Awaiting decision')
// Phones: the run panel is a sheet, opened from the dock. On wider screens its X closes it (`shut`).
const panelOpen = ref(false), shut = ref(false)
const dock = computed(()=>[
  {label:'Agent run',icon:PhRobot,run:()=>{panelOpen.value=true}},
  {label:'Edit',icon:PhPencilSimple,disabled:props.busy,run:()=>emit('edit')},
  {label:'Trace',icon:PhGraph,disabled:props.busy,run:()=>emit('trace')}])
const workerLabel = computed(()=>checking.value ? 'Checking the runner…' : !props.worker ? 'Run status unavailable' : !props.worker.enabled ? 'Runs not set up yet' : props.worker.online ? 'Runner connected' : request.value && ['claimed','reserved'].includes(request.value.state) ? 'No recent runner check-in' : 'Runner not connected')
</script>
<template>
  <div class="detail-split" :class="{'no-panel':shut}"><PanelOpener :show="shut" @open="shut=false">Agent run</PanelOpener>
    <div class="detail-split-main">
      <div class="detail-chips"><StatusBadge :value="item.Status || 'Not set'"/><MetaChip v-if="item.Domain" :value="item.Domain" tone="domain"/><MetaChip v-if="item.Entity" :value="item.Entity"/><MetaChip v-if="isMobile && item.Type" :value="item.Type"/></div>
      <ol v-if="stageIndex>=0" class="stage-track" aria-label="Workflow stage" :style="{'--progress':stageIndex/(stages.length-1)}">
        <li v-for="([name,label],index) in stages" :key="name" :style="{'--at':index/(stages.length-1)}" :class="{'is-done':index<stageIndex,'is-current':index===stageIndex}" :aria-current="index===stageIndex ? 'step' : undefined"><b>{{name}}</b><span>{{label}}</span></li>
      </ol>
      <p v-else-if="item.Stage" class="decision-for">{{item.Stage}}</p>
      <ConnectedWork kind="item" :id="item.ID" :disabled="busy" @open="$emit('linked',$event)"/>

      <section class="page-section next-section" aria-labelledby="next-heading">
        <h3 id="next-heading">Next step</h3>
        <NextStep :text="item['Next step / Research question']" empty="Define the next step in the Pipeline sheet before running work."/>
        <p v-if="item['Revisit trigger']" class="next-revisit"><b>Revisit when</b> <span class="sheet-text">{{item['Revisit trigger']}}</span></p>
        <div v-if="awaiting && item['Current decision ID']" class="decision-banner is-waiting">
          <span class="decision-banner-icon" aria-hidden="true"><PhWarning :size="17"/></span>
          <span><b>Decision {{item['Current decision ID']}} needs your review</b>Review the options and evidence before choosing the next direction.</span>
          <BaseButton variant="primary" @click="$emit('decision',item['Current decision ID'])">Open decision <PhArrowRight :size="15" aria-hidden="true"/></BaseButton>
        </div>
      </section>

      <div class="page-columns">
        <section v-if="showSteps" class="page-section" aria-labelledby="steps-heading">
          <h3 id="steps-heading">Planned steps <small>{{item.steps.filter(stepDone).length}} of {{item.steps.length}} done</small></h3>
          <ol class="step-rows" aria-labelledby="steps-heading">
          <li v-for="step in item.steps" :key="step.number" :class="{'is-done':stepDone(step),'is-next':step===nextStep}">
            <span class="step-number" aria-hidden="true"><PhCheck v-if="stepDone(step)" :size="13"/><template v-else>{{step.number}}</template></span>
            <span class="step-body"><span class="sheet-text">{{step.task}}</span><small>{{[step.status || 'Planned', step.specialist].filter(Boolean).join(' · ')}}</small></span>
            <span v-if="stepDone(step)" class="option-tag option-tag--recommended">Done</span><span v-else-if="step===nextStep" class="option-tag option-tag--selected">Up next</span>
          </li>
        </ol>
        </section>
        <section class="page-section" aria-labelledby="brief-heading"><h3 id="brief-heading">Purpose and scope</h3>
          <div class="brief-text" :class="{'is-folded':briefLong && !briefOpen}"><SheetText :text="brief" empty="No summary has been added yet."/></div>
          <button v-if="briefLong" class="text-toggle" type="button" :aria-expanded="briefOpen" @click="briefOpen=!briefOpen">{{briefOpen ? 'Show less' : 'Show full brief'}}</button>
        </section>
      </div>

      <div class="page-columns">
      <section v-if="item.dependsOn?.length || item.neededBy?.length" class="page-section item-links" aria-label="Order of work">
        <template v-for="[label,list,icon] in [['Depends on',item.dependsOn,PhHourglassMedium],['Needed by',item.neededBy,PhArrowRight]]" :key="label"><template v-if="list?.length">
          <h3>{{label}}</h3>
          <button v-for="dep in list" :key="dep.id" type="button" class="dep-link" :disabled="!dep.status" @click="$emit('item',dep.id)"><span class="link-icon" aria-hidden="true"><component :is="icon" :size="15"/></span><span class="dep-title">#{{dep.id}} {{dep.title}}</span><span class="link-host"><StatusBadge v-if="dep.status" :value="dep.status"/><PhArrowUpRight v-if="dep.status" :size="13" aria-hidden="true"/></span></button>
        </template></template>
        <p v-if="item.dependsOn?.length" class="dep-note">{{item.waitingOn?.length ? 'Agents won\'t run this item until each item it depends on is Completed.' : 'Everything this item depends on is Completed.'}} Change the list in the Pipeline sheet's Depends on column.</p>
      </section>

      <section v-if="links.length" class="page-section item-links" aria-labelledby="item-links-heading">
        <h3 id="item-links-heading">Links</h3>
        <a v-for="[label,url,icon] in links" :key="label" :href="url" target="_blank" rel="noopener"><span class="link-icon" aria-hidden="true"><component :is="icon" :size="15"/></span>{{label}}<span class="link-host">{{label==='Pipeline row' ? 'Open in Sheets' : linkHost(url)}} <PhArrowUpRight :size="13" aria-hidden="true"/></span></a>
      </section>
      </div>
    </div>

    <SheetPanel v-show="isMobile || !shut" class="detail-panel" label="Agent run" :open="panelOpen" @close="panelOpen=false">
      <div class="detail-panel-inner">
        <header class="detail-panel-head"><span class="eyebrow">AGENT EXECUTION</span><h2>Agent run</h2><PanelClose @click="shut=true"/></header>
        <div class="detail-panel-body">
          <section class="panel-section">
            <dl class="panel-facts"><dt>Agent</dt><dd>{{item['Agent type'] || 'Unassigned'}}</dd><dt>Runs on</dt><dd>{{item['Run location'] || 'Local'}}</dd><dt>Agent status</dt><dd>{{item['Agent status'] || 'Not ready'}}</dd></dl>
            <div class="worker-row"><span class="dot" :class="{online:worker?.enabled && worker?.online}"></span>{{workerLabel}}
              <span class="worker-help" tabindex="0" role="note" aria-label="Check-in shows connectivity, not whether the agent CLIs are installed. A running session may stop check-ins for a while." data-tooltip="Shows connectivity, not whether the agent CLIs are installed."><PhQuestion :size="14" aria-hidden="true"/></span></div>
            <p v-if="statusError" class="panel-hint panel-hint--attention" role="alert">{{statusError}}</p>
            <p v-if="blocked" id="run-reason" class="panel-hint">{{blocked}}</p>
            <p v-else-if="!worker?.online" class="panel-hint">You can queue a request now, and it waits until the runner connects.</p>
          </section>
          <section class="panel-section"><span class="eyebrow">LATEST RUN</span>
            <div v-if="request" class="latest-run" :class="{'latest-run--stuck':stuck}" role="status"><b>{{stuck ? 'Stuck · ' : ''}}{{runLabels[request.state] || request.state}}</b>
              <p v-if="request.message">{{request.message}}</p>
              <p v-if="request.state==='queued'">Waiting for the local runner. Keep its computer awake and connected.</p>
              <p v-if="request.state==='claimed' && !stuck">The worker has a run claim. Completion is confirmed from the run record.</p>
              <p v-if="stuck">{{worker?.online ? 'The runner picked this up but never claimed a run.' : 'The runner stopped checking in during this run.'}}</p>
              <p v-if="request.state==='review' && request.kanbanTask">Operator works on it in Hermes, with Explorer for any code steps. The Pipeline row and the run record show when it finishes.</p>
              <p v-else-if="request.state==='review'">Inspect the outcome and deliverables before requesting more work.</p>
              <small v-if="request.kanbanTask">Kanban task {{request.kanbanTask}}</small>
              <small v-if="request.runId">Run {{request.runId}}</small><small v-if="updated">Updated {{updated}}</small>
              <a v-if="safeLink(request.sessionLink)" :href="request.sessionLink" target="_blank" rel="noopener">Open run session <PhArrowUpRight :size="13" aria-hidden="true"/></a><small v-else-if="request.sessionLink">Session · {{request.sessionLink}}</small>
              <a v-if="request.kanbanTask" href="http://localhost:9119" target="_blank" rel="noopener">Open the Hermes dashboard <PhArrowUpRight :size="13" aria-hidden="true"/></a>
              <template v-if="['reserved','claimed'].includes(request.state)">
                <p class="panel-hint">{{stuck ? 'Release it, then request the run again. If this computer kept the run claim, the runner continues that run.' : 'If the runner stopped during this run, release the request to request it again.'}}</p>
                <BaseButton :variant="stuck ? 'primary' : undefined" :disabled="busy" @click="$emit('release',item.ID)">Release request</BaseButton>
              </template>
            </div>
            <p v-else class="panel-hint">No run has been requested from the workspace yet.</p>
          </section>
          <section class="panel-section"><span class="eyebrow">DETAILS</span>
            <dl class="panel-facts"><template v-if="item.Type"><dt>Type</dt><dd>{{item.Type}}</dd></template><template v-if="item['Review stage']"><dt>Review stage</dt><dd>{{item['Review stage']}}</dd></template><template v-if="item['Link type']"><dt>Link type</dt><dd>{{item['Link type']}}</dd></template><template v-if="item.Created"><dt>Created</dt><dd>{{item.Created}}</dd></template><template v-if="item.Updated"><dt>Updated</dt><dd>{{item.Updated}}</dd></template></dl>
          </section>
          <p class="panel-hint">Requests use the agent assigned in your Pipeline sheet. Requesting a run does not approve a decision. Status refreshes automatically while this item is open.</p>
        </div>
        <footer class="detail-panel-foot"><BaseButton variant="primary" :disabled="busy || !!blocked" :aria-describedby="blocked ? 'run-reason' : undefined" @click="$emit('run',item.ID)">{{busy ? 'Submitting…' : 'Request run'}}</BaseButton><button class="panel-icon-button" type="button" aria-label="Refresh status" data-tooltip="Refresh status" :disabled="busy" @click="$emit('refresh')"><PhArrowClockwise :size="17" aria-hidden="true"/></button></footer>
      </div>
    </SheetPanel>
    <MobileDock label="Item options" :actions="dock"/>
  </div>
</template>
