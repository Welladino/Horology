<script setup>
import {nextTick,onUnmounted,ref,watch} from 'vue'
import {PhArrowUpRight,PhList,PhX} from '@phosphor-icons/vue'
import {mode,preview} from '../../features/api'
import {phoneLink,signOut} from '../../features/bridge'
import {copyText} from '../../features/clipboard'
import {isMobile} from '../../composables/useMobile'

const props=defineProps({activeSection:{type:String,required:true},activePage:{type:String,default:''},disabled:{type:Boolean,default:false},counts:{type:Object,default:()=>({})}})
const emit=defineEmits(['navigate'])
// Three groups. An entry is [label, section, page under that section].
const groups=[['Work',[['Overview','Overview'],['Goals','Goals'],['Proposals','Goals','proposals'],['Activity','Goals','activity'],['Pipeline','Pipeline'],['Decisions','Decisions']]],
  ['Knowledge',[['Records','Knowledge'],['Entities','Knowledge','entities'],['Documents','Knowledge','documents'],['Pages','Pages']]],
  ['Workspace',[['Folders','Folders'],['Computers','Computers'],['MCP','MCP']]]]
const isCurrent=(section,page='')=>props.activeSection===section&&(!['Goals','Knowledge'].includes(section)||(props.activePage.startsWith('trace-')?'':props.activePage)===page)
const open=ref(false),trigger=ref(null),panel=ref(null)
let previousOverflow='',hoverOpened=false,hoverTimer=0

function close(restoreFocus=true){
  clearTimeout(hoverTimer)
  hoverOpened=false
  open.value=false
  if(restoreFocus)nextTick(()=>trigger.value?.focus())
}
function onTriggerEnter(event){
  if(props.disabled||event.pointerType!=='mouse')return
  clearTimeout(hoverTimer)
  hoverOpened=true
  open.value=true
}
function onPanelEnter(){clearTimeout(hoverTimer)}
function scheduleHoverClose(){
  if(!hoverOpened)return
  clearTimeout(hoverTimer)
  hoverTimer=setTimeout(()=>{
    if(!trigger.value?.matches(':hover')&&!panel.value?.matches(':hover'))close(false)
  },220)
}
function onTriggerClick(){
  if(open.value&&hoverOpened){hoverOpened=false;nextTick(()=>panel.value?.querySelector('[aria-current="page"]')?.focus())}
  else if(open.value)close(false)
  else{hoverOpened=false;open.value=true}
}
function choose(section,page){emit('navigate',section,page);close()}
const connected=mode==='bridge'
function copyPhoneLink(){copyText(phoneLink(),'Link for your phone')}
function leave(){signOut();location.reload()}
function leaveDemo(){location.assign('/')}
function onKeydown(event){
  if(!open.value)return
  if(event.key==='Escape'){event.preventDefault();close();return}
  if(event.key!=='Tab')return
  const controls=[...panel.value.querySelectorAll('button:not(:disabled)')]
  const first=controls[0],last=controls.at(-1)
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
}
watch(open,async value=>{
  if(value){
    previousOverflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    document.addEventListener('keydown',onKeydown)
    await nextTick()
    if(!hoverOpened)panel.value?.querySelector('[aria-current="page"]')?.focus()
  }else{
    document.body.style.overflow=previousOverflow
    document.removeEventListener('keydown',onKeydown)
  }
})
watch(()=>props.disabled,value=>{if(value&&open.value)close(false)})
onUnmounted(()=>{clearTimeout(hoverTimer);document.body.style.overflow=previousOverflow;document.removeEventListener('keydown',onKeydown)})
</script>
<template>
  <button ref="trigger" class="workspace-menu-trigger" type="button" :disabled="disabled" :aria-expanded="open" aria-controls="workspace-navigation" :aria-label="open?'Close workspace menu':'Open workspace menu'" @pointerenter="onTriggerEnter" @pointerleave="scheduleHoverClose" @click="onTriggerClick"><PhList :size="20" aria-hidden="true" /></button>
  <div v-if="open" class="workspace-menu-overlay">
    <button type="button" class="workspace-menu-backdrop" aria-label="Close workspace menu" @click="close()"></button>
    <div id="workspace-navigation" ref="panel" class="workspace-menu-panel" role="dialog" aria-modal="true" aria-label="Workspace menu" @pointerenter="onPanelEnter" @pointerleave="scheduleHoverClose">
      <div class="workspace-menu-head"><span>WORKSPACE</span><button type="button" class="workspace-menu-close" aria-label="Close workspace menu" @click="close()"><PhX :size="20" aria-hidden="true" /></button></div>
      <nav class="workspace-menu-links" aria-label="Workspace navigation"><section v-for="[group,entries] in groups" :key="group" :aria-label="group"><h2>{{group}}</h2><button v-for="[label,section,page] in entries" :key="label" type="button" :disabled="disabled" :aria-current="isCurrent(section,page)?'page':undefined" @click="choose(section,page)"><span>{{label}}<span v-if="counts[label]" class="workspace-menu-count" :aria-label="counts[label]+' waiting'">{{counts[label]}}</span></span><PhArrowUpRight :size="18" aria-hidden="true" /></button></section></nav>
      <div class="workspace-menu-foot"><span>{{preview && isMobile ? 'Preview mode, sample data' : 'Personal workspace'}}</span><span v-if="connected" class="workspace-menu-actions"><button type="button" @click="copyPhoneLink">Copy link for your phone</button><button type="button" class="is-danger" @click="leave">Sign out</button></span><span v-else-if="preview" class="workspace-menu-actions"><button type="button" class="is-danger" @click="leaveDemo">Leave demo</button></span></div>
    </div>
  </div>
</template>
<style scoped>
.workspace-menu-trigger{width:38px;height:38px;display:grid;place-items:center;flex:none;border:1px solid #514a5a;border-radius:9px;background:#292631;color:#e4d9ff}
.workspace-menu-trigger:hover:not(:disabled),.workspace-menu-trigger[aria-expanded=true]{background:#c9bfff;color:#241c35}
.workspace-menu-overlay{position:fixed;inset:59px 0 0;z-index:29}
.workspace-menu-backdrop{position:absolute;inset:0;width:100%;border:0;border-radius:0;background:rgba(8,8,13,.38);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)}
.workspace-menu-panel{position:absolute;inset:0 auto 0 0;width:min(440px,100%);display:flex;flex-direction:column;overflow:auto;padding:22px 33px 20px;background:linear-gradient(90deg,rgba(24,22,31,.88),rgba(24,22,31,.82) 68%,rgba(24,22,31,.72));backdrop-filter:blur(30px) saturate(125%);-webkit-backdrop-filter:blur(30px) saturate(125%)}
.workspace-menu-head{display:flex;justify-content:space-between;align-items:center;color:#ddd5e6;font-size:11px;letter-spacing:.14em;font-weight:700;margin-bottom:14px}
.workspace-menu-close{display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:8px;background:none;color:#f5f3f8}
.workspace-menu-close:hover{background:var(--red);color:var(--red-ink)}
.workspace-menu-links{display:grid;gap:18px;padding-bottom:18px}
.workspace-menu-links h2{margin:0 0 4px;padding:0 8px 6px;border-bottom:1px solid #e7ddff3b;color:#e6dff0;font-family:inherit;font-size:12px;font-weight:600;letter-spacing:0}
.workspace-menu-links button{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:42px;padding:4px 8px;border:0;border-radius:9px;background:transparent;color:#e4dfe9;text-align:left;font-size:23px;line-height:1.3;letter-spacing:-.035em;font-weight:500}
.workspace-menu-links button svg{opacity:0}
.workspace-menu-links button:hover,.workspace-menu-links button:focus-visible,.workspace-menu-links button[aria-current=page]{background:#d2c2ff18;color:#fff}
.workspace-menu-links button:hover svg,.workspace-menu-links button:focus-visible svg{opacity:1}
.workspace-menu-foot{margin-top:auto;padding-top:15px;border-top:1px solid #e7ddff3b;color:#d3cbdd;font-size:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px}
.workspace-menu-actions{display:flex;flex-wrap:wrap;gap:6px}
.workspace-menu-actions button{min-height:36px;padding:0 12px;border:1px solid #e7ddff3b;border-radius:8px;background:transparent;color:#e4dfe9;font-size:12px;font-weight:600}
.workspace-menu-actions button:hover,.workspace-menu-actions button:focus-visible{background:#d2c2ff18;color:#fff}
.workspace-menu-actions button.is-danger{border-color:var(--red);background:transparent;color:var(--red-hover)}.workspace-menu-actions button.is-danger:is(:hover,:focus-visible){background:var(--red);color:var(--red-ink)}
/* Fourteen entries fit a laptop's window without scrolling. */
@media(min-width:851px){.workspace-menu-panel{padding-block:16px 14px}.workspace-menu-head{margin-bottom:6px}.workspace-menu-links{gap:12px;padding-bottom:12px}.workspace-menu-links button{min-height:36px;padding-block:2px;font-size:20px}}
@media(max-width:520px){.workspace-menu-overlay{inset:54px 0 0}.workspace-menu-panel{padding:24px 23px}}
@media(prefers-reduced-transparency:reduce){.workspace-menu-panel{background:#26232f}.workspace-menu-backdrop{backdrop-filter:none;-webkit-backdrop-filter:none}}
.workspace-menu-count{display:inline-block;margin-left:8px;padding:0 7px;border-radius:999px;background:#5b4f86;color:#fff;font-size:11px;font-weight:700;line-height:18px;vertical-align:2px}
</style>
