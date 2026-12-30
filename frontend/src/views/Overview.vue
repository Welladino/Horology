<script setup>
import {computed,onMounted,onUnmounted,ref} from 'vue'
import {call} from '../features/api'
import {loadPipeline} from '../features/lists'
import {loadActivity,loadGoals} from '../features/goals'
import {loadKnowledge} from '../features/knowledge'
import {buildOverview,runsToCheck} from '../features/overview'
import {getCachedView,setCachedView} from '../features/viewCache'
import BaseButton from '../components/ui/BaseButton.vue'
import IconAction from '../components/ui/IconAction.vue'
import ListTable from '../components/ui/ListTable.vue'
import LoadingState from '../components/ui/LoadingState.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import PhoneGroup from '../components/mobile/PhoneGroup.vue'
import PhoneRow from '../components/mobile/PhoneRow.vue'
import {isMobile} from '../composables/useMobile'
import {PhArrowClockwise} from '@phosphor-icons/vue'

// The first page of the workspace: what waits for the user, then what agents are doing. Each part loads on its own,
// so a slow or missing register leaves out its rows and nothing else. What it reads is kept for the other pages, which then
// open with it.
const emit=defineEmits(['navigate','waiting'])
const parts=ref(getCachedView('overview')||{}),started=ref(!!getCachedView('overview')),busy=ref(false),failed=ref([])
const COLUMNS=[['Title'],['Details',340],['Action',130]]
const TONE={Decide:'attention',Approve:'attention',Fix:'negative','Goals to watch':'muted','In progress':'active','Finished this week':'positive'}
const overview=computed(()=>buildOverview(parts.value))
let version=0
async function load(fresh=false){
  const mine=++version,problems=[]
  busy.value=true
  const part=async(name,run)=>{
    try{const values=await run();if(mine===version)parts.value={...parts.value,...values}}
    catch{problems.push(name)}
  }
  const lists=Promise.all([
    part('the Pipeline',async()=>{const items=(await loadPipeline(call,fresh)).rows;if(mine===version)setCachedView('list:Pipeline',items);return {items}}),
    part('decisions',async()=>{const {pending,recent}=await call('getReviewDashboard',{fresh});if(mine===version)setCachedView('list:Decisions',[...pending,...recent]);return {decisions:pending}}),
    part('goals and proposals',async()=>{const goals=await loadGoals(call,fresh);setCachedView('goals',goals);if(mine===version)emit('waiting',goals.proposals.filter(p=>p.status==='Proposed').length);return {goals}})])
  const computers=part('computers',async()=>{
    const local=await call('getLocalAgents'),checks={}
    setCachedView('agents',local)
    await Promise.all(local.devices.map(async d=>{checks[d.id]=(await call('getLocalCheckDetails',d.id)).agents}))
    return {local,checks}
  })
  const reports=part('scheduled agents',async()=>{const activity=await loadActivity(call,fresh);setCachedView('activity',activity);return {activity}})
  const versions=part('document versions',async()=>{const knowledge=await loadKnowledge(call,fresh);setCachedView('knowledge',knowledge);return {knowledge}})
  await lists
  if(mine!==version)return
  started.value=true
  await Promise.all([computers,reports,versions])
  // The script answers for one item's run at a time, so this comes last.
  if(mine===version&&parts.value.local?.enabled)await part('runs',async()=>{
    const runs={}
    await Promise.all(runsToCheck(parts.value.items).map(async r=>{runs[r.ID]=await call('getLocalRunStatus',r.ID)}))
    return {runs}
  })
  if(mine!==version)return
  failed.value=problems;busy.value=false
  setCachedView('overview',parts.value)
}
onMounted(()=>load());onUnmounted(()=>{version++})

// Finished work starts closed. Phones start closed too, except for the decisions.
const folded=ref({})
const isOpen=name=>folded.value[name]??(isMobile.value?name==='Decide':name!=='Finished this week')
const toggle=name=>{folded.value[name]=!isOpen(name)}
const summary=computed(()=>{const n=overview.value.needs;return n?n+(n===1?' thing needs you.':' things need you.'):!started.value||busy.value?'Checking what needs you…':failed.value.length?'What needs you, and what agents are working on.':'Nothing needs you right now.'})
const names=computed(()=>failed.value.join(', ').replace(/, ([^,]*)$/,' and $1'))
</script>

<template>
  <SecondaryBar title="Overview" :subtitle="summary"><IconAction label="Refresh" :disabled="busy" @click="load(true)"><PhArrowClockwise :size="18" aria-hidden="true"/></IconAction></SecondaryBar>
  <div class="page-content workspace-list-page ov-page">
    <LoadingState v-if="!started" label="Loading your overview…"/>
    <template v-else>
      <p v-if="isMobile" class="ov-line" role="status">{{summary}}</p>
      <p v-if="failed.length" class="ov-line is-problem" role="status">Could not load {{names}}. <BaseButton :disabled="busy" @click="load(true)">Try again</BaseButton></p>
      <template v-if="isMobile"><PhoneGroup v-for="[name,rows] in overview.groups" :key="name" v-slot="{item:r}" :name="name" :items="rows" :open="isOpen(name)" @toggle="toggle(name)"><PhoneRow :title="r.title" :detail="[r.sub,r.detail].filter(Boolean).join(' · ')" @click="emit('navigate',...r.to)"/></PhoneGroup></template>
      <ListTable v-else-if="overview.groups.length" :groups="overview.groups" :columns="COLUMNS" :min="760" :step="5" :row-key="r=>r.key" :tone="name=>TONE[name]" :open="isOpen" @toggle="toggle" @pick="r=>emit('navigate',...r.to)" v-slot="{row:r}">
        <td class="wt-main"><button type="button" class="wt-title" @click.stop="emit('navigate',...r.to)">{{r.title}}</button><span class="wt-sub">{{r.sub}}</span></td>
        <td>{{r.detail || '—'}}</td>
        <td><BaseButton variant="primary" :aria-label="r.action+' '+r.title" @click.stop="emit('navigate',...r.to)">{{r.action}}</BaseButton></td>
      </ListTable>
      <EmptyState v-if="!busy && !failed.length && !overview.needs" title="Nothing needs you right now" :description="overview.groups.length ? 'The lists show what agents are working on and what they finished.' : 'Decisions, proposals and problems will appear here.'"><BaseButton @click="emit('navigate','Pipeline')">Open the Pipeline</BaseButton></EmptyState>
    </template>
  </div>
  <MobileDock label="Overview options" :actions="[{label:'Refresh',icon:PhArrowClockwise,disabled:busy,run:()=>load(true)}]"/>
</template>

<style scoped>
.ov-line{margin:0;padding:14px 16px 4px;color:#aaaab4;font-size:13px}.ov-line.is-problem{display:flex;flex-wrap:wrap;align-items:center;gap:10px;color:#fbd56b}
@media(max-width:850px){.ov-line{padding:4px 0 10px;font-size:14px}}
</style>
