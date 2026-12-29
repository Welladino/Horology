<script setup>
// The menu behind a Pipeline row's Status, Agent and Agent status: a small menu beside the cell, or a bottom sheet on phones.
// Parked asks when to come back to it, and Ready asks which agent runs it, where, and what it should do.
import {computed,nextTick,onBeforeUnmount,onMounted,ref} from 'vue'
import {PhCaretLeft,PhCaretRight,PhX} from '@phosphor-icons/vue'
import {AGENTS,agentChoices,agentFields,agentMoves,locationsOf,statusMoves} from '../../features/moves'
import {statusTone} from '../../features/statusTone'
import {isMobile} from '../../composables/useMobile'
import BaseButton from '../ui/BaseButton.vue'
import SheetPanel from '../layout/SheetPanel.vue'
// anchor: the button's place on screen. full: the opened item once it has loaded, for its longer text.
const props=defineProps({row:{type:Object,required:true},kinds:{type:Array,required:true},anchor:{type:Object,default:null},full:{type:Object,default:null}})
const emit=defineEmits(['close','choose','decision'])
const step=ref(''),agent=ref(''),place=ref(''),question=ref(null),revisit=ref(null),el=ref(null)
const CHOICES={Status:statusMoves,'Agent status':agentMoves,'Agent type':agentChoices},nameOf=kind=>kind==='Agent type'?'Agent':kind
const sections=computed(()=>props.kinds.map(kind=>({kind,plain:kind==='Agent type',name:nameOf(kind),now:kind==='Agent type'?(props.row[kind]||'Unassigned').replace('Unassigned','No agent'):props.row[kind]||'No action',...CHOICES[kind](props.row)})))
const NEXT='Next step / Research question',LATER='Revisit trigger'
const places=computed(()=>locationsOf(agent.value))
const questionText=computed({get:()=>question.value??props.full?.[NEXT]??'',set:v=>{question.value=v}})
const revisitText=computed({get:()=>revisit.value??props.full?.[LATER]??'',set:v=>{revisit.value=v}})
const canSave=computed(()=>!!props.full&&(step.value==='Parked'||!!agent.value&&places.value.includes(place.value)&&!!questionText.value.trim()))
function pickAgent(name){agent.value=name;if(!places.value.includes(place.value))place.value=places.value[0]}
async function choose(kind,to){
  if(kind==='Agent type'){emit('choose',agentFields(props.row,to));return}
  if(!['Parked','Ready'].includes(to)){emit('choose',{[kind]:to});return}
  step.value=to
  if(to==='Ready'){place.value=props.row['Run location']||'Local';if(AGENTS.includes(props.row['Agent type']))pickAgent(props.row['Agent type'])}
  await nextTick();fit();el.value?.querySelector?.('input,textarea')?.focus()
}
function save(){
  if(!canSave.value)return
  emit('choose',step.value==='Parked'?{Status:'Parked',[LATER]:revisitText.value.trim()}:{'Agent status':'Ready','Agent type':agent.value,'Run location':place.value,[NEXT]:questionText.value.trim()})
}
// Kept inside the window: below the cell when there is room, otherwise moved up.
const at=ref({left:'0px',top:'0px'})
function fit(){
  if(isMobile.value||!props.anchor)return
  const {width=290,height=200}=el.value?.getBoundingClientRect?.()||{},a=props.anchor
  at.value={left:Math.max(8,Math.min(a.left,innerWidth-width-8))+'px',top:Math.max(8,Math.min(a.bottom+4,innerHeight-height-8))+'px'}
}
const onKey=e=>{if(e.key==='Escape'&&!isMobile.value){e.preventDefault();emit('close')}}
const outside=e=>{if(!isMobile.value&&el.value&&!el.value.contains(e.target))emit('close')}
const moved=e=>{if(!isMobile.value&&!el.value?.contains?.(e.target))emit('close')}
onMounted(async()=>{document.addEventListener('keydown',onKey);document.addEventListener('pointerdown',outside);addEventListener('scroll',moved,true);addEventListener('resize',moved)
  await nextTick();fit();if(!isMobile.value)el.value?.querySelector?.('.sm-move,.sm-decision')?.focus({preventScroll:true})})
onBeforeUnmount(()=>{document.removeEventListener('keydown',onKey);document.removeEventListener('pointerdown',outside);removeEventListener('scroll',moved,true);removeEventListener('resize',moved)})
</script>
<template>
  <component :is="isMobile ? SheetPanel : 'div'" v-bind="isMobile ? {open:true,label:'Change status',title:'#'+row.ID+' '+(row.Title||'')} : {role:'dialog','aria-label':'Change '+kinds.map(nameOf).join(' and ').toLowerCase()+' of '+(row.Title||'#'+row.ID),style:at}" class="sm" @close="emit('close')">
    <div ref="el" class="sm-body">
      <template v-if="!step"><section v-for="s in sections" :key="s.kind">
        <h3>{{s.name}}</h3>
        <p class="sm-now"><i v-if="!s.plain" :class="'tone-'+statusTone(s.now)" aria-hidden="true"></i>{{s.now}} <span>now</span></p>
        <button v-for="m in s.moves" :key="m.to" type="button" class="sm-move" @click="choose(s.kind,m.to)"><i v-if="!s.plain" :class="'tone-'+statusTone(m.to)" aria-hidden="true"></i><span><b>{{m.label || m.to}}</b><small>{{m.note}}</small></span><PhCaretRight v-if="['Parked','Ready'].includes(m.to)" :size="14" aria-hidden="true"/></button>
        <p v-if="s.why" class="sm-why">{{s.why}}</p>
        <button v-if="s.kind==='Status' && s.why && row['Current decision ID'] && !['Researching','In progress'].includes(row.Status)" type="button" class="sm-decision" @click="emit('decision',String(row['Current decision ID']))">Open decision {{row['Current decision ID']}}</button>
      </section></template>
      <form v-else @submit.prevent="save">
        <button type="button" class="sm-back" @click="step=''"><PhCaretLeft :size="14" aria-hidden="true"/>Back</button>
        <label v-if="step==='Parked'" class="sm-field"><span>When should it come back? <small>Optional</small></span><textarea v-model="revisitText" rows="3" maxlength="2000" :disabled="!full"></textarea></label>
        <template v-else>
          <fieldset><legend>Agent</legend><label v-for="a in AGENTS" :key="a"><input type="radio" name="sm-agent" :value="a" :checked="agent===a" @change="pickAgent(a)"/>{{a}}</label></fieldset>
          <fieldset><legend>Runs on</legend><label v-for="p in ['Local','Cloud']" :key="p"><input type="radio" name="sm-place" :value="p" :checked="place===p" :disabled="!!agent && !places.includes(p)" @change="place=p"/>{{p==='Local' ? 'Your computer' : 'Cloud'}}</label></fieldset>
          <label class="sm-field"><span>What should it do?</span><textarea v-model="questionText" rows="4" maxlength="4000" :disabled="!full"></textarea></label>
          <p v-if="row.waitingOn?.length" class="sm-why">It waits until #{{row.waitingOn.join(', #')}} is completed.</p>
        </template>
        <BaseButton type="submit" variant="primary" :disabled="!canSave">{{!full ? 'Loading item…' : step==='Parked' ? 'Park item' : 'Make Ready'}}</BaseButton>
      </form>
    </div>
  </component>
</template>
<style scoped>
.sm:not(.is-sheet){position:fixed;z-index:60;width:290px;max-height:calc(100dvh - 16px);overflow:auto;border:1px solid #55555f;border-radius:8px;background:#1f1f24;color:#ededf1;box-shadow:0 14px 36px #000a}
.sm:not(.is-sheet) .sm-body{padding:12px}
.sm section+section{margin-top:18px}
.sm h3{margin:0 0 6px;color:#aaaab4;font-family:inherit;font-size:12px;font-weight:600;letter-spacing:0}
.sm i{flex:none;width:12px;height:12px;border-radius:2px}
.sm-now{display:flex;align-items:center;gap:10px;margin:0;padding:6px 8px;font-size:14px;font-weight:600}.sm-now span{color:#aaaab4;font-weight:400}
.sm-move{display:flex;align-items:center;gap:10px;width:100%;padding:8px;border:0;border-radius:6px;background:none;color:inherit;text-align:left}.sm-move:hover,.sm-move:focus-visible{background:#34343c}
.sm-move span{flex:1;min-width:0}.sm-move b,.sm-move small{display:block}.sm-move b{font-size:14px;font-weight:600}.sm-move small{color:#b4b4be;font-size:12.5px}
.sm-why{margin:4px 0 0;padding:0 8px;color:#c4c4cc;font-size:13px;line-height:1.45}
.sm-decision,.sm-back{display:inline-flex;align-items:center;gap:4px;padding:8px;border:0;background:none;color:#d8ccff;font-size:13px;font-weight:600}.sm-decision{text-decoration:underline;text-underline-offset:3px}.sm-back{margin:-6px 0 4px -8px}
.sm form{display:grid;gap:12px;justify-items:start}.sm form .sm-back{margin-bottom:-6px}
.sm fieldset{display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;width:100%;margin:0;padding:0;border:0}.sm legend,.sm-field>span{padding:0 0 4px;font-size:13px;font-weight:600}.sm-field small{color:#aaaab4;font-weight:400}
.sm fieldset label{display:flex;align-items:center;gap:8px;min-height:30px;font-size:13.5px}.sm input{width:16px;height:16px;margin:0;accent-color:#d8ccff}
.sm-field{display:grid;width:100%}.sm textarea{width:100%;padding:8px 10px;border:1px solid #55555f;border-radius:6px;background:#141417;color:#ededf1;font:inherit;font-size:14px;line-height:1.45;resize:vertical}
.sm.is-sheet :is(.sm-move,.sm-decision,.sm-back,fieldset label){min-height:44px}.sm.is-sheet textarea{font-size:16px}
</style>
