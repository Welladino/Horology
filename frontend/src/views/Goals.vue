<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {call,safeLink} from '../features/api'
import {copyText} from '../features/clipboard'
import {statusTone} from '../features/statusTone'
import {toast,errorText} from '../composables/useToasts'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import IconAction from '../components/ui/IconAction.vue'
import BaseButton from '../components/ui/BaseButton.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import StatusBadge from '../components/ui/StatusBadge.vue'
import MetaChip from '../components/ui/MetaChip.vue'
import GoalTrace from '../components/goals/GoalTrace.vue'
import {goalTrace,loadKnowledge} from '../features/knowledge'
import {loadActivity as fetchActivity,loadGoals} from '../features/goals'
import DocCard from '../components/ui/DocCard.vue'
import SheetPanel from '../components/layout/SheetPanel.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import PhoneGroup from '../components/mobile/PhoneGroup.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {isMobile} from '../composables/useMobile'
import {PhArrowClockwise,PhArrowRight,PhArrowUpRight,PhCaretLeft,PhCheck,PhCheckCircle,PhCopy,PhFunnelSimple,PhGraph,PhLightbulb,PhPencilSimple,PhPulse,PhSparkle,PhTarget,PhWarningCircle,PhX} from '@phosphor-icons/vue'

// Goals stay in the founder's own tool; a goal is Done when every item is finished or its tool says so. One page with three cards, like Knowledge: Goals (each goal's
// work, by Goal link), Proposals (what agents suggest) and Activity (what scheduled agents did, from
// the sheets). A goal's Trace opens its work in lanes (#goals/trace-<goal id>).
const props=defineProps({page:{type:String,default:''},focus:{type:String,default:''}})
const emit=defineEmits(['page','navigate','waiting'])
const data=ref(null),busy=ref(false),refreshing=ref(false),error=ref('')
const activity=ref(null),activityBusy=ref(false),activityError=ref(''),reportLimit=ref(12)
const trace=ref(null),traceBusy=ref(false),traceError=ref(''),showRejected=ref(false),traceSelected=ref('')
const selectedGoal=ref(''),selectedProposal=ref(''),selectedAgent=ref(''),showPrompt=ref(false)
const mode=ref(''),acting=ref(false),edit=ref({}),reason=ref(''),prompt=ref('')
const filterOpen=ref(false),goalQuick=ref('Not done'),goalFilters=ref({}),proposalQuick=ref('Waiting for you'),proposalFilters=ref({}),search=ref('')
const ITEM_TYPES=['Idea','Research','Direction','Plan','Feature','Enhancement','Refactor','Fix']
const AGENTS=['Unassigned','Claude Code','Codex','ChatGPT Work','Hermes','Manual']
const ADDS_ITEM=['Gap','New item']
const KIND_CLASS={Risk:'is-risk','Missing link':'is-link','New watcher':'is-watch','Pause watcher':'is-watch'}
const GOAL_QUICK=['Not done','Done','All goals']
const PROPOSAL_QUICK=['Waiting for you','Approved','Rejected','All proposals']
const AGENT_STATE={ontime:['On time','ok'],overdue:['Overdue','late'],none:['No report yet','late'],paused:['Paused','paused'],draft:['Not set up','paused'],active:['Scheduled','ok']}

async function load(fresh=false){
  if(data.value)refreshing.value=true;else busy.value=true
  error.value=''
  try{data.value=await loadGoals(call,fresh);emit('waiting',waiting.value.length)}
  catch(e){error.value=errorText(e);toast.error(error.value,{action:{label:'Try again',run:()=>load(true)}})}
  finally{busy.value=false;refreshing.value=false}
}
async function loadActivity(fresh=false){
  activityBusy.value=true;activityError.value=''
  try{activity.value=await fetchActivity(call,fresh)}
  catch(e){activityError.value=errorText(e);if(props.page==='activity')toast.error(activityError.value)}
  finally{activityBusy.value=false}
}
async function loadTrace(){
  const id=traceId.value
  if(!id)return
  traceBusy.value=true;traceError.value='';trace.value=null;traceSelected.value=''
  try{
    const [overview,knowledge]=await Promise.all([data.value||loadGoals(call),loadKnowledge(call)])
    trace.value=goalTrace(overview,knowledge,id)
  }
  catch(e){traceError.value=errorText(e);toast.error(traceError.value)}
  finally{traceBusy.value=false}
}
async function refresh(){loadActivity(true);await load(true);if(traceId.value)loadTrace()}
onMounted(()=>{load();loadActivity();if(traceId.value)loadTrace()})

const traceId=computed(()=>props.page.startsWith('trace-')?props.page.slice(6):'')
const sub=computed(()=>traceId.value?'trace':props.page)
const goals=computed(()=>data.value?.goals||[])
const proposals=computed(()=>data.value?.proposals||[])
const waiting=computed(()=>proposals.value.filter(p=>p.status==='Proposed'))
const goalByLink=link=>goals.value.find(g=>g.link===link)
const openGoals=computed(()=>goals.value.filter(g=>g.state!=='done'))
const doneGoals=computed(()=>goals.value.filter(g=>g.state==='done'))
const agents=computed(()=>activity.value?.agents||[])
const overdue=computed(()=>agents.value.filter(a=>a.state==='overdue'||a.state==='none'))
const totals=computed(()=>{
  const t={done:0,active:0,waiting:0,todo:0}
  openGoals.value.forEach(g=>Object.keys(t).forEach(k=>{t[k]+=g.counts[k]}))
  const all=t.done+t.active+t.waiting+t.todo
  return {...t,all,parts:all?[['done','#4ade80'],['active','#a78bfa'],['waiting','#fbbf24'],['todo','#4a4a52']].map(([k,c])=>({w:t[k]/all*100,c})):[]}
})
const dayOf=v=>{const m=String(v||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return new Date(+m[3],+m[2]-1,+m[1]);const n=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return n?new Date(+n[1],+n[2]-1,+n[3]):null}
const recent=computed(()=>{
  const since=Date.now()-30*86400000,inWindow=p=>{const d=dayOf(p.decided);return d?d.getTime()>=since:true}
  return {approved:proposals.value.filter(p=>p.status==='Approved'&&inWindow(p)).length,rejected:proposals.value.filter(p=>p.status==='Rejected'&&inWindow(p)).length}
})

// Filters: the Pipeline's panel. Each group holds one choice; clicking it again clears it.
function dueBucket(g){
  const d=dayOf(g.due);if(!d)return 'No date'
  const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate())
  if(d<today)return 'Overdue'
  return d.getFullYear()===today.getFullYear()&&d.getMonth()===today.getMonth()?'This month':'Later'
}
const GOAL_GROUPS=[['Due',g=>[dueBucket(g)]],['Domain',g=>g.domains||[]],['Tool',g=>[g.tool]]]
const PROPOSAL_GROUPS=[['Kind',p=>[p.kind]],['Goal',p=>[p.goalLink&&goalByLink(p.goalLink)?p.goalName:'No goal']],['From',p=>[p.source||'An agent']],['Domain',p=>[p.domain].filter(Boolean)]]
const goalQuickMatch=(g,q)=>q==='Not done'?g.state!=='done':q==='Done'?g.state==='done':true
const proposalQuickMatch=(p,q)=>q==='Waiting for you'?p.status==='Proposed':q==='Approved'?p.status==='Approved':q==='Rejected'?p.status==='Rejected':true
const words=computed(()=>search.value.toLowerCase().split(/\s+/).filter(Boolean))
const textMatch=text=>words.value.every(w=>text.toLowerCase().includes(w))
const shownGoals=computed(()=>goals.value.filter(g=>goalQuickMatch(g,goalQuick.value)&&GOAL_GROUPS.every(([l,f])=>!goalFilters.value[l]||f(g).includes(goalFilters.value[l]))&&textMatch([g.name,g.tool,g.link,...g.items.map(i=>i.title)].join(' '))))
const shownProposals=computed(()=>proposals.value.filter(p=>proposalQuickMatch(p,proposalQuick.value)&&PROPOSAL_GROUPS.every(([l,f])=>!proposalFilters.value[l]||f(p).includes(proposalFilters.value[l]))&&textMatch([p.title,p.why,p.label,p.source].join(' '))))
function options(list,groups,label,quick){
  const f=groups.find(g=>g[0]===label)[1],counts={}
  list.filter(quick).forEach(x=>f(x).forEach(v=>{counts[v]=(counts[v]||0)+1}))
  return Object.keys(counts).sort().map(v=>[v,counts[v]])
}
const goalOptions=label=>options(goals.value,GOAL_GROUPS,label,g=>goalQuickMatch(g,goalQuick.value))
const proposalOptions=label=>options(proposals.value,PROPOSAL_GROUPS,label,p=>proposalQuickMatch(p,proposalQuick.value))
const quickCount=(list,match,q)=>list.filter(x=>match(x,q)).length
// Each group holds one choice; choosing it again clears it.
function toggleGoal(label,value){goalFilters.value={...goalFilters.value,[label]:goalFilters.value[label]===value?'':value}}
function toggleProposal(label,value){proposalFilters.value={...proposalFilters.value,[label]:proposalFilters.value[label]===value?'':value}}
function clearFilters(){search.value='';if(sub.value==='goals'){goalQuick.value='Not done';goalFilters.value={}}else{proposalQuick.value='Waiting for you';proposalFilters.value={}}}

const goal=computed(()=>goals.value.find(g=>g.key===selectedGoal.value)||null)
const proposal=computed(()=>proposals.value.find(p=>p.id===selectedProposal.value)||null)
const proposalGoal=computed(()=>proposal.value?.goalLink?goalByLink(proposal.value.goalLink):null)
const agent=computed(()=>agents.value.find(a=>a.id+a.name===selectedAgent.value)||null)
const goalProposals=g=>proposals.value.filter(p=>p.status==='Proposed'&&p.goalLink===g.link)
const agentProposals=a=>proposals.value.filter(p=>a.kind==='strategy'?p.source.toLowerCase()==='strategist':p.source.toLowerCase().startsWith('w-'+String(a.id).toLowerCase().replace(/^w-/,'')+' '))
const bar=g=>{const all=g.counts.done+g.counts.active+g.counts.waiting+g.counts.todo;return all?[['done','#4ade80'],['active','#a78bfa'],['waiting','#fbbf24'],['todo','#4a4a52']].map(([k,c])=>({w:g.counts[k]/all*100,c})):[]}
const progressText=g=>{const all=g.items.length;return !all?'No items yet':g.counts.done+' of '+all+' done'+(g.counts.waiting?' · '+g.counts.waiting+' waiting on you':'')}
const toolName=g=>String(g?.tool||'').replace(/ (task|page|card|issue)$/,'')
const linkOf=url=>safeLink(url)
const traceNodes=computed(()=>(trace.value?.nodes||[]).filter(n=>showRejected.value||!(n.type==='proposal'&&n.status==='Rejected')))
const traceEdges=computed(()=>{const ids=new Set(traceNodes.value.map(n=>n.id));return (trace.value?.edges||[]).filter(e=>ids.has(e.source)&&ids.has(e.target))})
const rejectedCount=computed(()=>(trace.value?.nodes||[]).filter(n=>n.type==='proposal'&&n.status==='Rejected').length)

watch(()=>props.page,()=>{mode.value='';prompt.value='';if(traceId.value)loadTrace()})
watch(selectedProposal,()=>{mode.value='';reason.value='';prompt.value=''})
watch(selectedAgent,()=>{showPrompt.value=false})

function openGoal(g){selectedGoal.value=g.key;emit('page','goals')}
function openTrace(g){emit('page','trace-'+g.id)}
function openProposal(p){selectedProposal.value=p.id;emit('page','proposals')}
function openAgent(a){selectedAgent.value=a.id+a.name;emit('page','activity')}
function proposalsFor(g){proposalQuick.value='Waiting for you';proposalFilters.value={Goal:g?g.name:'No goal'};selectedProposal.value='';emit('page','proposals')}
function selectTraceNode(n){
  traceSelected.value=n.id
  if(n.type==='proposal')openProposal(proposals.value.find(p=>p.id===n.recordId)||{id:n.recordId})
  else if(n.type==='item')emit('navigate','Pipeline',n.pipelineId)
  else if(n.type==='decision')emit('navigate','Decisions',n.recordId)
  else if(n.type==='document'&&linkOf(n.url))window.open(linkOf(n.url),'_blank','noopener')
  else if(n.type==='goal'&&linkOf(n.link))window.open(linkOf(n.link),'_blank','noopener')
}
function startEdit(){const p=proposal.value;edit.value={Title:p.title,Domain:p.domain,Entity:p.entity,Type:p.type,'Agent type':p.agent||'Unassigned','Goal link':p.goalLink};mode.value='edit'}
async function decide(p,action,options={}){
  if(acting.value)return
  acting.value=true
  try{
    const result=await call('decideProposal',{id:p.id,action,reason:options.reason||'',edits:options.edits||undefined})
    mode.value='';reason.value=''
    if(action==='reject')toast.success(p.label+' rejected. Agents will read your reason.')
    else if(result.pipelineId&&ADDS_ITEM.includes(p.kind))toast.success('Added #'+result.pipelineId+' to the Pipeline Inbox.',{action:{label:'Open',run:()=>emit('navigate','Pipeline',result.pipelineId)}})
    else if(p.kind==='Missing link')toast.success('#'+result.pipelineId+' is now linked to its goal.')
    else toast.success(p.label+' approved.')
    if(result.prompt&&props.page!=='proposals')emit('page','proposals')
    await load(true)
    if(result.prompt){selectedProposal.value=p.id;prompt.value=result.prompt}
  }catch(e){toast.error(errorText(e))}
  finally{acting.value=false}
}
const quickApprove=p=>ADDS_ITEM.includes(p.kind)||p.kind==='Missing link'||p.kind==='Risk'||p.kind.includes('watcher')
const approveLabel=p=>p.kind==='Risk'?'Got it':p.kind==='Missing link'?'Link it':'Approve'
const pausePrompt=a=>'Use the horology-watcher-setup skill to pause the scheduled agent "'+a.name+'"'+(a.id?' (Watchers row '+a.id+')':'')+' and set its row to Paused.'
const title=computed(()=>sub.value==='goals'?'Goals':sub.value==='proposals'?'Proposals':sub.value==='activity'?'Activity':sub.value==='trace'?(trace.value?.goal.name||'Goal trace'):'Goals')
const subtitle=computed(()=>sub.value==='goals'?'Every goal linked from the Pipeline, with its progress and proposals.':sub.value==='proposals'?'What agents suggest. Approve to add it to the Pipeline Inbox.':sub.value==='activity'?'Your scheduled agents, what they reported and what they suggested.':sub.value==='trace'?(trace.value?[trace.value.goal.tool,trace.value.goal.due?'due '+trace.value.goal.due:'',trace.value.goal.done+' of '+trace.value.goal.total+' items done'].filter(Boolean).join(' · '):''):'Where your work is heading, what agents suggest, and what they\'ve been doing.')
const backTo=computed(()=>sub.value==='trace'?'goals':'')
// Phones: the dock moves between the three sub-pages. Each opens on its list, not on the last row picked.
function goTo(page){selectedGoal.value='';selectedProposal.value='';selectedAgent.value='';emit('page',page)}
const filtersOn=computed(()=>{const [picked,quick,first]=sub.value==='goals'?[goalFilters.value,goalQuick.value,'Not done']:[proposalFilters.value,proposalQuick.value,'Waiting for you'];return Object.values(picked).filter(Boolean).length+(quick===first?0:1)+(search.value.trim()?1:0)})
const dock=computed(()=>[
  {label:'Goals',icon:PhTarget,current:sub.value==='goals',run:()=>goTo('goals')},
  {label:'Proposals',icon:PhLightbulb,current:sub.value==='proposals',count:waiting.value.length,countLabel:'waiting',run:()=>goTo('proposals')},
  {label:'Activity',icon:PhPulse,current:sub.value==='activity',run:()=>goTo('activity')},
  ['goals','proposals'].includes(sub.value)?{label:'Filters',icon:PhFunnelSimple,count:filtersOn.value,run:()=>{filterOpen.value=true}}
    :{label:'Refresh',icon:PhArrowClockwise,disabled:busy.value||refreshing.value,run:refresh}])
// Phones: one row for each goal, proposal, agent and traced record.
const STATE_TONE={ok:'positive',late:'attention',paused:'muted'}
const KIND_TONE={Gap:'active','New item':'active',Risk:'attention','Missing link':'positive'}
const proposalBadge=p=>p.status==='Proposed'?[p.kind,KIND_TONE[p.kind]||'domain']:[p.status,p.status==='Approved'?'positive':'negative']
const agentBadge=a=>AGENT_STATE[a.state][0]+(a.state==='overdue'?' '+a.overdueDays+(a.overdueDays===1?' day':' days'):'')
const TRACE_GROUPS=[['Proposals','proposal'],['Pipeline','item'],['Decisions','decision'],['Documents','document']]
const traceRow=n=>n.type==='proposal'?{detail:'P-'+n.recordId,badge:n.status==='Proposed'?n.kind:n.status,tone:n.status==='Proposed'?KIND_TONE[n.kind]||'domain':n.status==='Approved'?'positive':'negative'}
  :n.type==='document'?{detail:[String(n.id).replace(/^document:/,''),n.documentType].filter(Boolean).join(', '),href:linkOf(n.url)||'',still:!linkOf(n.url)}
  :{detail:n.type==='item'?'#'+n.pipelineId:'Decision '+n.recordId,badge:n.status,tone:statusTone(n.status)}
const hasPanel=computed(()=>sub.value==='goals'&&!!goal.value||sub.value==='proposals'&&!!proposal.value||sub.value==='activity'&&!!agent.value)
defineExpose({load})
</script>

<template>
  <SecondaryBar :title="title" :phone="sub==='trace' ? 'Trace' : ''" :heading="sub==='trace'" :subtitle="subtitle" :back="page?(backTo?'Back to Goals list':'Back to Goals'):''" @back="emit('page',backTo)"><span v-if="!page && waiting.length" class="secondary-section-label">{{waiting.length}} waiting for you</span><IconAction label="Refresh" :disabled="busy || refreshing" @click="refresh()"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <div class="page-content goals-page" :class="{'goals-sub':page}">
    <LoadingState v-if="busy" label="Loading goals…"/>
    <EmptyState v-else-if="error && !data" title="Goals could not load" description="The notification has the details."><BaseButton @click="load(true)">Try again</BaseButton></EmptyState>
    <template v-else-if="data">

      <!-- Landing: three cards. -->
      <div v-if="!page" class="goals-landing">
        <p v-if="refreshing" class="hint" role="status">Updating goals…</p>
        <nav class="kn-entry" aria-label="In Goals">
          <button type="button" class="kn-tile" @click="emit('page','goals')"><span class="kn-tile-main"><b>Goals</b><span class="kn-tile-why">Your goals from ClickUp, Notion or wherever you keep them, with the work behind each.</span>
            <span class="kn-tile-viz"><span v-if="totals.all" class="kn-prog" aria-hidden="true"><i v-for="(p,i) in totals.parts" :key="i" :style="{width:p.w+'%',background:p.c}"></i></span>{{openGoals.length}} not done · {{doneGoals.length}} done</span></span>
            <PhArrowRight :size="18" class="kn-tile-go" aria-hidden="true"/></button>
          <button type="button" class="kn-tile" :class="{'has-waiting':waiting.length}" @click="emit('page','proposals')"><span class="kn-tile-main"><b>Proposals</b><span class="kn-tile-why">Work the strategist and watchers suggest. Approve to add it to the Inbox.</span>
            <span class="kn-tile-viz"><span :class="{'kn-hot':waiting.length}">{{waiting.length}} waiting</span> · {{recent.approved}} approved, {{recent.rejected}} rejected in 30 days</span></span>
            <PhArrowRight :size="18" class="kn-tile-go" aria-hidden="true"/></button>
          <button type="button" class="kn-tile" @click="emit('page','activity')"><span class="kn-tile-main"><b>Activity</b><span class="kn-tile-why">Your scheduled agents, their latest reports, and whether each is on time.</span>
            <span class="kn-tile-viz"><template v-if="activity">{{activity.metrics.agents}} {{activity.metrics.agents===1?'agent':'agents'}}<template v-if="overdue.length"> · <span class="kn-warn">{{overdue.length}} overdue</span></template> · {{activity.metrics.reportsWeek}} reports this week</template><template v-else-if="activityBusy">Loading…</template><template v-else>Couldn't read the Agent Register</template></span></span>
            <PhArrowRight :size="18" class="kn-tile-go" aria-hidden="true"/></button>
        </nav>
        <p v-if="!data.hasProposalsTab" class="goals-note">The Pipeline workbook has no Proposals tab yet. Add one with the columns in the setup guide.</p>
      </div>

      <!-- Goal trace: the goal's work in five lanes. -->
      <div v-else-if="sub==='trace'" class="detail-split no-panel"><div class="detail-split-main">
        <LoadingState v-if="traceBusy" label="Tracing the goal…"/>
        <EmptyState v-else-if="traceError" title="This goal couldn't be traced" :description="traceError"><BaseButton @click="emit('page','goals')">Back to Goals</BaseButton></EmptyState>
        <template v-else-if="trace">
          <p v-if="isMobile" class="ph-text">{{subtitle}}</p>
          <div v-if="!isMobile || rejectedCount" class="trace-tools"><span v-if="!isMobile" class="pr-source">Click a card to open it where it lives.</span><label v-if="rejectedCount" class="trace-toggle"><input v-model="showRejected" type="checkbox"/>Show {{rejectedCount}} rejected {{rejectedCount===1?'proposal':'proposals'}}</label></div>
          <template v-if="isMobile"><section v-for="[name,type] in TRACE_GROUPS" :key="type"><h3 class="ph-h">{{name}}</h3><PhoneRow v-for="n in traceNodes.filter(n=>n.type===type)" :key="n.id" :title="n.label" v-bind="traceRow(n)" @click="n.type!=='document' && selectTraceNode(n)"/><p v-if="!traceNodes.some(n=>n.type===type)" class="ph-text">None yet.</p></section></template>
          <template v-else><GoalTrace :nodes="traceNodes" :edges="traceEdges" :selected-id="traceSelected" @select="selectTraceNode"/>
          <div class="trace-legend"><span><i style="border-color:var(--edge-goal)"></i>Serves this goal</span><span><i style="border-color:var(--edge-proposal)"></i>Proposal became, or linked, this item</span><span><i style="border-color:var(--edge-item)"></i>Decision for this item</span><span><i style="border-color:var(--edge-document)"></i>Document for, or evidence</span></div></template>
        </template>
      </div></div>

      <!-- Goals and Proposals: the Pipeline's filter panel, a table, and the selected row in the right-hand panel. -->
      <div v-else class="detail-split" :class="{'no-panel':!hasPanel}">
        <div class="detail-split-main" :class="{'workspace-list-page':sub!=='activity'}">
          <p v-if="refreshing" class="hint" role="status">Updating goals…</p>
          <div v-if="sub!=='activity'" class="workspace-list-layout" :class="{'filters-collapsed':!filterOpen}">
            <button v-if="!filterOpen" class="filter-reopen" type="button" aria-label="Show filters" @click="filterOpen=true"><PhFunnelSimple :size="16" aria-hidden="true"/><span>Filters{{filtersOn ? ' ('+filtersOn+')' : ''}}</span></button>
            <SheetPanel class="filter-panel" :class="{'is-closed':!filterOpen}" :inert="!filterOpen" :aria-hidden="!filterOpen" :open="filterOpen" label="filters" title="Filters" clear @clear="clearFilters" @close="filterOpen=false">
              <div class="filter-panel-head"><h3>Filters</h3><div class="filter-panel-actions"><button type="button" @click="clearFilters">Clear</button><button type="button" aria-label="Collapse filters" title="Collapse filters" @click="filterOpen=false"><PhCaretLeft :size="16" aria-hidden="true"/></button></div></div>
              <input v-model="search" class="gl-search" type="search" :placeholder="sub==='goals'?'Search goals and their items':'Search proposals'" aria-label="Search"/>
              <template v-if="sub==='goals'">
                <fieldset class="filter-set"><legend>Quick filters</legend><label v-for="q in GOAL_QUICK" :key="q"><input type="radio" name="goals-quick" :checked="goalQuick===q" @change="goalQuick=q"/>{{q}}<span class="gl-count">{{quickCount(goals,goalQuickMatch,q)}}</span></label></fieldset>
                <template v-for="[label] in GOAL_GROUPS" :key="label"><fieldset v-if="goalOptions(label).length" class="filter-set"><legend>{{label}}</legend><label v-for="[value,count] in goalOptions(label)" :key="value"><input type="checkbox" :checked="goalFilters[label]===value" @change="toggleGoal(label,value)"/>{{value}}<span class="gl-count">{{count}}</span></label></fieldset></template>
              </template>
              <template v-else>
                <fieldset class="filter-set"><legend>Quick filters</legend><label v-for="q in PROPOSAL_QUICK" :key="q"><input type="radio" name="proposals-quick" :checked="proposalQuick===q" @change="proposalQuick=q"/>{{q}}<span class="gl-count">{{quickCount(proposals,proposalQuickMatch,q)}}</span></label></fieldset>
                <template v-for="[label] in PROPOSAL_GROUPS" :key="label"><fieldset v-if="proposalOptions(label).length" class="filter-set"><legend>{{label}}</legend><label v-for="[value,count] in proposalOptions(label)" :key="value"><input type="checkbox" :checked="proposalFilters[label]===value" @change="toggleProposal(label,value)"/>{{value}}<span class="gl-count">{{count}}</span></label></fieldset></template>
              </template>
            </SheetPanel>
            <div class="workspace-list-content">
              <template v-if="sub==='goals'">
                <template v-if="isMobile"><PhoneRow v-for="g in shownGoals" :key="g.key" :title="g.name" :detail="(g.due ? 'Due '+g.due+', ' : '')+progressText(g)" :badge="g.state==='done' ? 'Done' : 'Not done'" :tone="g.state==='done' ? 'positive' : 'muted'" @click="selectedGoal=g.key"/><PhoneRow v-if="goalQuick!=='Done'" title="No goal" :detail="data.noGoal.count+(data.noGoal.count===1 ? ' item' : ' items')+', '+data.noGoal.waiting+(data.noGoal.waiting===1 ? ' proposal' : ' proposals')+' waiting'" :still="!data.noGoal.waiting" @click="data.noGoal.waiting && proposalsFor(null)"/></template>
                <template v-else><div class="metrics"><div><span class="metric-label">Not done</span><strong>{{openGoals.length}}</strong><small>Linked from Pipeline items</small></div><div><span class="metric-label">Done</span><strong>{{doneGoals.length}}</strong><small>Every item finished, or done in its tool</small></div><div><span class="metric-label">Items without a goal</span><strong>{{data.noGoal.count}}</strong><small>Open items</small></div></div>
                <div class="tb-wrap"><table class="tb">
                  <thead><tr><th>Goal</th><th>Status</th><th>Due</th><th>Progress</th><th class="num">Items</th><th>Proposals</th><th><span class="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    <tr v-for="g in shownGoals" :key="g.key" :class="{sel:selectedGoal===g.key}" @click="selectedGoal=g.key">
                      <td><button type="button" class="tb-name" @click.stop="selectedGoal=g.key"><b>{{g.name}}</b></button><span class="sub">{{g.tool}}<template v-if="g.readOn"> · read {{g.readOn}}</template><template v-else-if="!g.named"> · name from its first item</template></span></td>
                      <td><span class="gl-state" :class="g.state==='done'?'ok':'paused'">{{g.state==='done'?'Done':'Not done'}}</span></td>
                      <td>{{g.due||'—'}}</td>
                      <td><span class="mini" aria-hidden="true"><i v-for="(p,i) in bar(g)" :key="i" :style="{width:p.w+'%',background:p.c}"></i></span><span class="sub">{{progressText(g)}}</span></td>
                      <td class="num">{{g.items.length}}</td>
                      <td><button v-if="g.proposals" type="button" class="xlink" @click.stop="proposalsFor(g)">{{g.proposals}} waiting →</button><span v-else class="sub">—</span></td>
                      <td class="tb-acts"><BaseButton @click.stop="openTrace(g)"><PhGraph :size="14" aria-hidden="true"/>Trace</BaseButton><a v-if="linkOf(g.link)" class="button" :href="linkOf(g.link)" target="_blank" rel="noopener noreferrer" @click.stop>Open<PhArrowUpRight :size="14" aria-hidden="true"/></a></td>
                    </tr>
                    <tr v-if="goalQuick!=='Done'" class="tb-nogoal"><td><b>No goal</b><span class="sub">Topic-watcher proposals and items with no Goal link</span></td><td></td><td></td><td></td><td class="num">{{data.noGoal.count}}</td>
                      <td><button v-if="data.noGoal.waiting" type="button" class="xlink" @click.stop="proposalsFor(null)">{{data.noGoal.waiting}} waiting →</button><span v-else class="sub">—</span></td><td></td></tr>
                  </tbody>
                </table></div></template>
                <EmptyState v-if="!shownGoals.length" :title="goals.length?'No matching goals':'No goals yet'" :description="goals.length?'Try another filter.':'Put a goal\'s link (a ClickUp task, a Notion page, a Doc) in the Goal link column of the Pipeline items that serve it.'"/>
              </template>
              <template v-else>
                <template v-if="isMobile"><PhoneRow v-for="p in shownProposals" :key="p.id" :title="p.title" :detail="p.goalLink && goalByLink(p.goalLink) ? p.goalName : 'From '+(p.source || 'an agent')" :badge="proposalBadge(p)[0]" :tone="proposalBadge(p)[1]" @click="selectedProposal=p.id"/></template>
                <template v-else><div class="metrics"><div><span class="metric-label">Waiting for you</span><strong>{{waiting.length}}</strong><small>Proposed</small></div><div><span class="metric-label">Approved</span><strong>{{recent.approved}}</strong><small>Last 30 days</small></div><div><span class="metric-label">Rejected</span><strong>{{recent.rejected}}</strong><small>Agents read the reasons</small></div></div>
                <div class="tb-wrap"><table class="tb">
                  <thead><tr><th>Proposal</th><th>Kind</th><th>Goal</th><th>From</th><th>Created</th><th><span class="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    <tr v-for="p in shownProposals" :key="p.id" :class="{sel:selectedProposal===p.id}" @click="selectedProposal=p.id">
                      <td><button type="button" class="tb-name" @click.stop="selectedProposal=p.id"><b>{{p.title}}</b></button><span class="sub">{{p.label}}<template v-if="p.why"> · {{p.why.slice(0,140)}}{{p.why.length>140?'…':''}}</template></span></td>
                      <td><span class="pr-kind" :class="KIND_CLASS[p.kind]">{{p.kind}}</span></td>
                      <td><button v-if="p.goalLink && goalByLink(p.goalLink)" type="button" class="xlink" @click.stop="openGoal(goalByLink(p.goalLink))">{{p.goalName}}</button><a v-else-if="linkOf(p.goalLink)" class="xlink" :href="linkOf(p.goalLink)" target="_blank" rel="noopener noreferrer" @click.stop>{{p.goalTool}} ↗</a><span v-else class="sub">No goal · topic</span></td>
                      <td class="pr-source">{{p.source}}</td>
                      <td>{{p.created}}</td>
                      <td><div v-if="p.status==='Proposed'" class="ov-acts"><button v-if="quickApprove(p)" type="button" class="is-primary" :disabled="acting" :aria-label="approveLabel(p)" @click.stop="decide(p,'approve')"><PhCheck :size="14" aria-hidden="true"/></button><button type="button" :disabled="acting" aria-label="Reject" @click.stop="selectedProposal=p.id;mode='reject'"><PhX :size="14" aria-hidden="true"/></button></div><StatusBadge v-else :value="p.status"/></td>
                    </tr>
                  </tbody>
                </table></div></template>
                <EmptyState v-if="!shownProposals.length" :title="proposals.length?'No matching proposals':'No proposals yet'" :description="proposals.length?'Try another filter.':'The strategist and watchers add proposals when they find work worth suggesting.'"/>
              </template>
            </div>
          </div>

          <!-- Activity: scheduled agents and their reports, from the sheets. -->
          <template v-else>
            <LoadingState v-if="activityBusy && !activity" label="Reading the Agent Register…"/>
            <EmptyState v-else-if="activityError && !activity" title="Activity could not load" :description="activityError"><BaseButton @click="loadActivity(true)">Try again</BaseButton></EmptyState>
            <template v-else-if="activity">
              <p v-for="w in activity.warnings" :key="w" class="goals-note">{{w}}</p>
              <template v-if="isMobile"><PhoneRow v-for="a in agents" :key="a.id+a.name" :title="a.name" :detail="[a.schedule,a.lastDate && 'last report '+a.lastDate].filter(Boolean).join(', ') || a.type" :badge="agentBadge(a)" :tone="STATE_TONE[AGENT_STATE[a.state][1]]" @click="selectedAgent=a.id+a.name"/><PhoneGroup v-if="activity.reports.length" v-slot="{item:r}" name="Latest reports" :items="activity.reports"><PhoneRow :title="r.title" :detail="r.agent" :href="linkOf(r.url) || ''" :still="!linkOf(r.url)"/></PhoneGroup></template>
              <template v-else><div class="metrics gl-four"><div><span class="metric-label">Scheduled agents</span><strong>{{activity.metrics.agents}}</strong><small>{{activity.metrics.active}} active · {{activity.metrics.paused}} paused</small></div><div :class="{'gl-warn':overdue.length}"><span class="metric-label">Overdue</span><strong>{{overdue.length}}</strong><small>No report when its schedule says</small></div><div><span class="metric-label">Reports this week</span><strong>{{activity.metrics.reportsWeek}}</strong><small>Watchers and the digest</small></div><div><span class="metric-label">Proposals this week</span><strong>{{activity.metrics.proposalsWeek}}</strong><small>{{activity.metrics.waiting}} still waiting for you</small></div></div>
              <h2 class="gl-h"><span>Scheduled agents</span><small>From the Agent Register's Watchers tab</small></h2>
              <div class="tb-wrap"><table class="tb">
                <thead><tr><th>Agent</th><th>Type</th><th>Serves</th><th>Schedule</th><th>Last report</th><th>Proposals</th><th>Status</th></tr></thead>
                <tbody>
                  <tr v-for="a in agents" :key="a.id+a.name" :class="{sel:selectedAgent===a.id+a.name}" @click="selectedAgent=a.id+a.name">
                    <td><button type="button" class="tb-name" @click.stop="selectedAgent=a.id+a.name"><b>{{a.name}}</b></button><span class="sub"><template v-if="a.id">W-{{a.id}} · </template>{{a.platform||'No platform'}}</span></td>
                    <td><span class="gl-tool">{{a.type}}</span></td>
                    <td><button v-if="a.goalId" type="button" class="xlink" @click.stop="emit('page','trace-'+a.goalId)">{{a.goalName}}</button><span v-else-if="a.kind==='strategy'">All goals</span><span v-else-if="a.kind==='watcher'" class="sub">Topic</span><span v-else class="sub">—</span></td>
                    <td>{{a.schedule||'—'}}</td>
                    <td>{{a.lastDate||'—'}}</td>
                    <td><template v-if="a.proposals">{{a.waiting}} waiting · {{a.proposals}} total</template><span v-else class="sub">—</span></td>
                    <td><span class="gl-state" :class="AGENT_STATE[a.state][1]">{{AGENT_STATE[a.state][0]}}<template v-if="a.state==='overdue'"> {{a.overdueDays}} {{a.overdueDays===1?'day':'days'}}</template></span></td>
                  </tr>
                </tbody>
              </table></div></template>
              <EmptyState v-if="!agents.length" title="No scheduled agents" description="Ask Claude Code or Codex to set up a watcher or schedule the strategist. Each is a row on the Agent Register's Watchers tab."/>
              <template v-if="!isMobile"><h2 class="gl-h"><span>Latest reports</span><small>Document Index rows titled "Agent name — date"</small></h2>
              <p v-if="!activity.reports.length" class="goals-empty">No reports yet.</p>
              <div v-else class="decision-evidence-cards"><DocCard v-for="r in activity.reports.slice(0,reportLimit)" :key="r.title+r.url" :title="r.title" :type="r.agent" :url="r.url"/></div>
              <div v-if="activity.reports.length>reportLimit" class="show-more"><BaseButton @click="reportLimit+=12">Show more · {{activity.reports.length-reportLimit}} remaining</BaseButton></div>
              <p class="gl-out">Run history, failures and cloud run status live in the document graph's database, which this app can't read, so they aren't shown. Overdue compares the Schedule with the agent's newest report.</p></template>
            </template>
          </template>
        </div>

        <SheetPanel v-if="sub==='goals' && goal" class="detail-panel" :label="goal.name" open @close="selectedGoal=''">
          <div class="detail-panel-inner">
            <header class="detail-panel-head"><span class="eyebrow">GOAL · {{goal.tool.toUpperCase()}}</span><h2>{{goal.name}}</h2><p class="panel-hint"><template v-if="goal.due">Due {{goal.due}}</template><template v-if="goal.state==='done'"> · Done</template><template v-else> · Not done</template><template v-if="goal.status"> · {{goal.status}} in its tool</template><template v-if="goal.readOn"> · read {{goal.readOn}}</template><template v-if="!goal.named">The strategist hasn't read this goal yet, so its name comes from its first item.</template></p></header>
            <div class="detail-panel-body">
              <section class="panel-section"><h3 class="panel-h">Pipeline items <span class="count-badge">{{goal.items.length}}</span></h3>
                <button v-for="i in goal.items" :key="i.id" type="button" class="gl-item" @click="emit('navigate','Pipeline',i.id)"><MetaChip :value="'#'+i.id" tone="id"/><span>{{i.title}}</span><StatusBadge :value="i.status"/></button></section>
              <section class="panel-section"><h3 class="panel-h">Proposals for this goal <span class="count-badge">{{goalProposals(goal).length}}</span></h3>
                <p v-if="!goalProposals(goal).length" class="panel-hint">Nothing waiting.</p>
                <button v-for="p in goalProposals(goal)" :key="p.id" type="button" class="gl-item" @click="openProposal(p)"><span class="pr-kind" :class="KIND_CLASS[p.kind]">{{p.kind}}</span><span>{{p.title}}</span><span class="xlink">Review →</span></button></section>
            </div>
            <footer class="detail-panel-foot"><BaseButton variant="primary" @click="openTrace(goal)"><PhGraph :size="15" aria-hidden="true"/>Trace</BaseButton><a v-if="linkOf(goal.link)" class="button" :href="linkOf(goal.link)" target="_blank" rel="noopener noreferrer">Open in {{toolName(goal)}}<PhArrowUpRight :size="15" aria-hidden="true"/></a></footer>
          </div>
        </SheetPanel>

        <SheetPanel v-if="sub==='activity' && agent" class="detail-panel" :label="agent.name" open @close="selectedAgent=''">
          <div class="detail-panel-inner">
            <header class="detail-panel-head"><span class="eyebrow">{{agent.type.toUpperCase()}}<template v-if="agent.id"> · W-{{agent.id}}</template></span><h2>{{agent.name}}</h2><p class="panel-hint"><template v-if="agent.state==='overdue'">Expected a report by now, but the newest is from {{agent.lastDate}}. The task may be paused or failing on {{agent.platform||'its platform'}}.</template><template v-else-if="agent.state==='none'">No report found yet. Reports are Document Index rows titled "{{agent.name}} — date".</template><template v-else>{{AGENT_STATE[agent.state][0]}}<template v-if="agent.lastDate"> · newest report {{agent.lastDate}}</template></template></p></header>
            <div class="detail-panel-body">
              <section class="panel-section"><dl class="gl-fields"><template v-if="agent.watches"><dt>Watches</dt><dd>{{agent.watches}}</dd></template><dt>Goal</dt><dd><button v-if="agent.goalId" type="button" class="xlink" @click="emit('page','trace-'+agent.goalId)">{{agent.goalName}}</button><template v-else>{{agent.kind==='watcher'?'None (topic watcher)':'—'}}</template></dd><dt>Schedule</dt><dd>{{agent.schedule||'—'}}<template v-if="agent.timezone"> ({{agent.timezone}})</template></dd><dt>Connectors</dt><dd>{{agent.connectors||'—'}}</dd><template v-if="agent.cap"><dt>Proposal cap</dt><dd>{{agent.cap}} per run</dd></template><template v-if="linkOf(agent.reportFolder)"><dt>Reports to</dt><dd><a class="xlink" :href="linkOf(agent.reportFolder)" target="_blank" rel="noopener noreferrer">Report folder ↗</a></dd></template></dl></section>
              <section class="panel-section"><h3 class="panel-h">Reports <span class="count-badge">{{agent.reports.length}}</span></h3><p v-if="!agent.reports.length" class="panel-hint">{{agent.kind==='strategy'?'The strategist writes proposals and the Goals tab, not reports.':'None yet.'}}</p>
                <a v-for="r in agent.reports" :key="r.title" class="gl-item" :href="linkOf(r.url)||undefined" target="_blank" rel="noopener noreferrer"><MetaChip :value="r.date" tone="id"/><span>{{r.title}}</span><PhArrowUpRight :size="14" aria-hidden="true"/></a></section>
              <section class="panel-section"><h3 class="panel-h">Its proposals <span class="count-badge">{{agentProposals(agent).length}}</span></h3><p v-if="!agentProposals(agent).length" class="panel-hint">None.</p>
                <button v-for="p in agentProposals(agent).slice(0,8)" :key="p.id" type="button" class="gl-item" @click="openProposal(p)"><span class="pr-kind" :class="KIND_CLASS[p.kind]">{{p.kind}}</span><span>{{p.title}}</span><StatusBadge :value="p.status==='Proposed'?'Waiting':p.status"/></button></section>
              <section v-if="showPrompt" class="panel-section"><h3 class="panel-h">Its prompt</h3><pre class="gl-prompt">{{agent.prompt||'No prompt on the row.'}}</pre></section>
            </div>
            <footer class="detail-panel-foot"><a v-if="linkOf(agent.scheduleLink)" class="button button--primary" :href="linkOf(agent.scheduleLink)" target="_blank" rel="noopener noreferrer">Open schedule<PhArrowUpRight :size="15" aria-hidden="true"/></a><BaseButton v-if="agent.state!=='paused'" @click="copyText(pausePrompt(agent),'Pause prompt')"><PhCopy :size="15" aria-hidden="true"/>Copy pause prompt</BaseButton><BaseButton @click="showPrompt=!showPrompt">{{showPrompt?'Hide':'Show'}} prompt</BaseButton></footer>
          </div>
        </SheetPanel>

        <SheetPanel v-if="sub==='proposals' && proposal" class="detail-panel" :label="proposal.title" open @close="selectedProposal=''">
          <div class="detail-panel-inner">
            <header class="detail-panel-head"><span class="eyebrow">PROPOSAL {{proposal.label}} · {{proposal.kind.toUpperCase()}}</span><h2>{{proposal.title}}</h2>
              <p class="panel-hint">From {{proposal.source||'an agent'}}<template v-if="proposal.created">, {{proposal.created}}</template><template v-if="proposal.goalLink"> · for <button v-if="proposalGoal" type="button" class="xlink" @click="openGoal(proposalGoal)">{{proposalGoal.name}}</button><a v-else-if="linkOf(proposal.goalLink)" class="xlink" :href="linkOf(proposal.goalLink)" target="_blank" rel="noopener noreferrer">{{proposal.goalTool}} ↗</a></template></p></header>
            <div class="detail-panel-body">
              <section v-if="prompt" class="panel-section"><h3 class="panel-h">Set it up in Claude or Codex</h3><p class="panel-hint">The app can't create schedules. Paste this into a Claude or Codex session:</p><pre class="gl-prompt">{{prompt}}</pre><BaseButton @click="copyText(prompt,'Prompt')"><PhCopy :size="15" aria-hidden="true"/>Copy the prompt</BaseButton></section>
              <section v-if="mode==='edit'" class="panel-section gl-edit"><h3 class="panel-h">Before it goes to Inbox</h3>
                <label>Title<input v-model="edit.Title" maxlength="240"/></label>
                <label>Domain<input v-model="edit.Domain"/></label>
                <label>Entity<input v-model="edit.Entity"/></label>
                <label>Type<select v-model="edit.Type"><option value="">Choose…</option><option v-for="t in ITEM_TYPES" :key="t">{{t}}</option></select></label>
                <label>Agent type<select v-model="edit['Agent type']"><option v-for="a in AGENTS" :key="a">{{a}}</option></select></label>
                <label>Goal link<input v-model="edit['Goal link']" placeholder="https://…"/></label></section>
              <section v-else-if="mode==='reject'" class="panel-section gl-edit"><h3 class="panel-h">Why not?</h3><textarea v-model="reason" maxlength="500" placeholder="For example: out of scope until the checklist ships."></textarea><p class="panel-hint">Agents read this before suggesting again, and raise it only when the evidence changes.</p></section>
              <template v-else>
                <section class="panel-section"><h3 class="panel-h">Why</h3><p class="gl-text">{{proposal.why||'No reason given.'}}</p></section>
                <section v-if="proposal.evidence.length" class="panel-section"><h3 class="panel-h">Evidence</h3><ul class="gl-evidence"><li v-for="(e,i) in proposal.evidence" :key="i"><a v-if="linkOf(e.url)" :href="linkOf(e.url)" target="_blank" rel="noopener noreferrer">{{e.text}}</a><span v-else>{{e.text}}</span></li></ul></section>
                <section v-if="proposalGoal" class="panel-section"><h3 class="panel-h">The goal's work so far</h3>
                  <button v-for="i in proposalGoal.items.slice(0,5)" :key="i.id" type="button" class="gl-item" @click="emit('navigate','Pipeline',i.id)"><MetaChip :value="'#'+i.id" tone="id"/><span>{{i.title}}</span><StatusBadge :value="i.status"/></button>
                  <button type="button" class="xlink" @click="openTrace(proposalGoal)">Trace the goal →</button></section>
                <section v-if="ADDS_ITEM.includes(proposal.kind)" class="panel-section"><h3 class="panel-h">{{proposal.pipelineId?'Became':'Becomes'}}</h3>
                  <dl class="gl-fields"><dt>Status</dt><dd>Inbox<template v-if="proposal.pipelineId"> · <button type="button" class="xlink" @click="emit('navigate','Pipeline',proposal.pipelineId)">#{{proposal.pipelineId}}</button></template></dd><dt>Domain</dt><dd>{{proposal.domain||'—'}}<template v-if="proposal.entity"> · {{proposal.entity}}</template></dd><dt>Type · agent</dt><dd>{{proposal.type||'—'}} · {{proposal.agent||'Unassigned'}}</dd></dl></section>
                <section v-else-if="proposal.kind==='Missing link' && proposal.pipelineId" class="panel-section"><h3 class="panel-h">Links</h3><p class="gl-text"><button type="button" class="xlink" @click="emit('navigate','Pipeline',proposal.pipelineId)">#{{proposal.pipelineId}}</button> to this goal.</p></section>
                <section v-if="proposal.status!=='Proposed'" class="panel-section"><h3 class="panel-h">Decision</h3><p class="gl-text"><StatusBadge :value="proposal.status"/> <template v-if="proposal.decided">on {{proposal.decided}}</template></p><p v-if="proposal.reason" class="gl-text">{{proposal.reason}}</p></section>
              </template>
            </div>
            <footer v-if="proposal.status==='Proposed'" class="detail-panel-foot">
              <template v-if="mode==='edit'"><BaseButton variant="primary" :disabled="acting" @click="decide(proposal,'approve',{edits:edit})"><PhCheck :size="15" aria-hidden="true"/>Approve as edited</BaseButton><BaseButton :disabled="acting" @click="mode=''">Cancel</BaseButton></template>
              <template v-else-if="mode==='reject'"><BaseButton variant="primary" :disabled="acting || !reason.trim()" @click="decide(proposal,'reject',{reason})">Reject</BaseButton><BaseButton :disabled="acting" @click="mode=''">Cancel</BaseButton></template>
              <template v-else><BaseButton variant="primary" :disabled="acting" @click="decide(proposal,'approve')"><PhCheck :size="15" aria-hidden="true"/>{{approveLabel(proposal)}}</BaseButton><BaseButton v-if="ADDS_ITEM.includes(proposal.kind)" :disabled="acting" @click="startEdit"><PhPencilSimple :size="15" aria-hidden="true"/>Edit, then approve</BaseButton><BaseButton :disabled="acting" @click="mode='reject'"><PhX :size="15" aria-hidden="true"/>Reject</BaseButton></template>
            </footer>
          </div>
        </SheetPanel>
      </div>
    </template>
  </div>
  <MobileDock label="Goals options" :actions="dock"/>
</template>

<style scoped>
.goals-page{max-width:none;padding:25px 34px 70px}.goals-page.goals-sub{padding:0}
.goals-sub .detail-split.no-panel{grid-template-columns:minmax(0,1fr)}
.goals-page .workspace-list-layout .filter-panel{top:0}
.goals-page .workspace-list-layout .filter-panel.is-closed{height:0;max-height:0;padding:0;border:0;overflow:hidden}
.kn-entry{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:18px}
.kn-tile{display:flex;align-items:center;gap:14px;min-width:0;padding:14px 16px;border:1px solid #34343c;border-radius:12px;background:#1a1a1e;color:#e4e4e7;text-align:left}
.kn-tile:hover,.kn-tile:focus-visible{border-color:#8f86c9;background:#202027;outline:none}
.kn-tile.has-waiting{border-color:#5b4f86}
.kn-tile-main{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}.kn-tile-main b{font-size:14px;color:#f0f0f3}
.kn-tile-why{color:#a4a4af;font-size:12px;line-height:1.45}
.kn-tile-viz{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin-top:6px;color:#bbbcc5;font-size:11.5px}
.kn-prog{display:flex;width:120px;height:6px;overflow:hidden;border-radius:3px;background:#2a2a30}.kn-prog i{display:block;height:100%}
.kn-hot{color:#d8ccff;font-weight:700}.kn-warn{color:#fbd56b;font-weight:700}
.kn-tile-go{flex:none;color:#a4a4af;transition:transform .15s}.kn-tile:hover .kn-tile-go{transform:translateX(3px);color:#fff}
.goals-note{padding:12px;margin:0 0 14px;background:#2b2638;color:#d8ccff;border-radius:7px;font-size:12.5px}
.ov-group{border-bottom:1px solid #3a3a42}
.ov-head{display:flex;justify-content:space-between;align-items:center;margin:0;padding:12px 8px;border-bottom:1px solid #3a3a42;font-size:14px;font-weight:700;color:#f0f0f3}
.ov-head span:last-child{font-weight:500;font-size:12px;color:#a4a4af}
.ov-row{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 10px;border-bottom:1px solid #303037;color:#bdbdc5}
.ov-row:last-child{border-bottom:0}.ic-ok{color:#86efac}.ic-warn{color:#fbd56b}
.ov-main{display:grid;gap:6px;min-width:0;padding:0;border:0;background:none;color:inherit;text-align:left;font:inherit}
.ov-main b{font-size:13px;color:#f0f0f3}.ov-main:hover b{text-decoration:underline;text-underline-offset:3px}
.ov-acts{display:flex;gap:6px;justify-content:flex-end}
.ov-acts button{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border:1px solid #41414a;border-radius:7px;background:#222227;color:#ececf0;font-size:11.5px}
.ov-acts button.is-primary{background:#f5f5f5;color:#17171b;border-color:#d7d7dc}.ov-acts button:disabled{opacity:.5}
.goals-empty{margin:0;padding:14px 10px;color:#8e8e98;font-size:12.5px}.goals-more{display:flex;justify-content:center;padding:14px}
.row-chips{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.pr-kind{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid #4b4560;color:#d8ccff;background:#221f2d;white-space:nowrap}
.pr-kind.is-risk{border-color:#6b5520;color:#fbd56b;background:#2a2414}.pr-kind.is-link{border-color:#2f5a44;color:#86efac;background:#16241c}.pr-kind.is-watch{border-color:#3d4a66;color:#a5c3ff;background:#18202e}
.pr-goal{display:inline-flex;align-items:center;gap:4px;color:#d8ccff;font-size:12px}
.pr-source{color:#a4a4af;font-size:11.5px}
.gl-tool{display:inline-flex;align-items:center;padding:1px 8px;border:1px solid #3b3b42;border-radius:999px;font-size:11px;color:#c7c7ce}
.detail-split-main{padding:24px 30px 56px}
.gl-search{width:100%;height:32px;margin-top:12px;padding:0 10px;border:1px solid #41414a;border-radius:8px;background:#141417;color:#ececf0;font:inherit;font-size:12.5px}
.gl-count{margin-left:auto;color:#8e8e98;font-size:11.5px}
.tb-wrap{position:relative;overflow:auto;border:1px solid #2e2e35;border-radius:10px}
.tb{width:100%;border-collapse:collapse}
.tb th{text-align:left;font-size:11.5px;font-weight:600;color:#8e8e98;padding:9px 12px;border-bottom:1px solid #2e2e35;background:#141417;white-space:nowrap}
.tb td{padding:11px 12px;border-bottom:1px solid #222227;font-size:12.5px;color:#e4e4e7;vertical-align:middle}
.tb tbody tr{cursor:pointer}.tb tbody tr:hover td{background:#19191d}.tb tr.sel td{background:#1f1d29}
.tb tr:last-child td{border-bottom:0}.tb .tb-nogoal td{background:#141417;cursor:default}
.tb-name{padding:0;border:0;background:none;color:#f0f0f3;text-align:left;font:inherit;font-weight:600}
.tb .sub{display:block;color:#8e8e98;font-size:11.5px;margin-top:2px}
.tb .num{text-align:right;font-variant-numeric:tabular-nums}
.tb .button{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.tb-acts{display:flex;gap:6px;justify-content:flex-end;white-space:nowrap}
.mini{display:flex;height:6px;border-radius:999px;overflow:hidden;background:#26262b;width:120px}.mini i{display:block}
.xlink{padding:0;border:0;background:none;color:#d8ccff;text-decoration:underline;text-decoration-color:#5b4f86;text-underline-offset:3px;font:inherit;font-size:12px;cursor:pointer}
.gl-four{grid-template-columns:repeat(4,minmax(0,1fr))}.gl-warn strong{color:#fbd56b}
.gl-h{display:flex;justify-content:space-between;align-items:baseline;margin:20px 0 10px;font-size:14px;color:#f0f0f3}.gl-h small{font-weight:400;color:#8e8e98;font-size:12px}
.gl-state{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid;white-space:nowrap}.gl-state.ok{border-color:#2f5a44;color:#86efac;background:#16241c}.gl-state.late{border-color:#6b5520;color:#fbd56b;background:#2a2414}.gl-state.paused{border-color:#41414a;color:#bbb;background:#222227}
.show-more{display:flex;justify-content:center;padding:14px 0 0}
.gl-out{margin:16px 0 0;padding:11px 13px;border:1px dashed #44444c;border-radius:9px;color:#8e8e98;font-size:12px}
.trace-tools{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 12px}.trace-toggle{display:inline-flex;align-items:center;gap:7px;color:#c7c7ce;font-size:12px}
.trace-legend{display:flex;flex-wrap:wrap;gap:16px;margin:12px 2px 0;font-size:12px;color:#a4a4af}.trace-legend i{display:inline-block;width:18px;height:0;border-top:2px solid;vertical-align:middle;margin-right:6px}
.panel-h{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-size:11.5px;color:#8e8e98;text-transform:uppercase;letter-spacing:.06em}
.gl-item{width:100%;display:flex;align-items:center;gap:8px;padding:8px 0;border:0;border-bottom:1px solid #26262b;background:none;color:#e4e4e7;text-align:left;font:inherit;font-size:12.5px;text-decoration:none}
.gl-item:last-child{border-bottom:0}.gl-item>span:nth-child(2){flex:1;min-width:0}.gl-item:hover>span:nth-child(2){text-decoration:underline;text-underline-offset:3px}
.gl-text{margin:0;font-size:13px;line-height:1.55;color:#e4e4e7;white-space:pre-wrap}
.gl-evidence{margin:0;padding-left:18px;display:grid;gap:5px;font-size:12.5px}
.gl-fields{display:grid;grid-template-columns:100px 1fr;gap:7px 10px;margin:0;font-size:12.5px}.gl-fields dt{color:#8e8e98}.gl-fields dd{margin:0;color:#e4e4e7}
.gl-edit{display:grid;gap:10px}.gl-edit label{display:grid;gap:5px;font-size:12px;color:#c7c7ce}
.gl-edit input,.gl-edit select,.gl-edit textarea{width:100%;min-height:34px;padding:7px 10px;border:1px solid #41414a;border-radius:8px;background:#141417;color:#ececf0;font:inherit;font-size:12.5px}
.gl-edit textarea{min-height:90px;resize:vertical}
.gl-prompt{margin:0 0 10px;padding:10px 12px;border:1px solid #34343b;border-radius:8px;background:#141417;color:#e4e4e7;font-size:12px;white-space:pre-wrap;word-break:break-word;max-height:320px;overflow:auto}
@media(max-width:900px){.kn-entry,.gl-four{grid-template-columns:1fr}.goals-page{padding:18px 16px 50px}}
@media(prefers-reduced-motion:reduce){.kn-tile-go{transition:none}}
</style>
