<script setup>
// A side panel that becomes a bottom sheet on phones. On wider screens it is a plain <aside>, laid out
// by its own class (detail-panel, rail). `open`, `title` and `clear` matter on phones only:
// the sheet has its own heading, with Clear when `clear` is set, and hides the panel's. `modal` makes it a window over
// the page on wider screens too (PagePanel.vue), with an optional `foot` slot.
import {nextTick,onBeforeUnmount,ref,computed,watch} from 'vue'
import {PhX} from '@phosphor-icons/vue'
import {activeSheet,isMobile} from '../../composables/useMobile'

const props=defineProps({open:Boolean,label:{type:String,required:true},title:{type:String,default:''},clear:Boolean,modal:Boolean,tag:{type:String,default:'aside'}})
const emit=defineEmits(['close','clear'])
const el=ref(null)
const shown=computed(()=>(isMobile.value||props.modal)&&props.open)
const sheet={close:()=>emit('close')}
let returnTo=null

function onKeydown(event){
  if(activeSheet.value!==sheet)return
  if(event.key==='Escape'){event.preventDefault();sheet.close();return}
  if(event.key!=='Tab')return
  const controls=[...el.value.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')].filter(c=>c.getClientRects().length)
  const first=controls[0],last=controls.at(-1),at=document.activeElement
  if(!first)return
  if(event.shiftKey&&(at===first||at===el.value)){event.preventDefault();last.focus()}
  else if(!event.shiftKey&&at===last){event.preventDefault();first.focus()}
}
function release(){
  document.removeEventListener('keydown',onKeydown)
  if(activeSheet.value===sheet)activeSheet.value=null
  if(returnTo?.isConnected)returnTo.focus({preventScroll:true})
  returnTo=null
}
watch(shown,async value=>{
  if(!value){release();return}
  returnTo=document.activeElement
  activeSheet.value=sheet
  document.addEventListener('keydown',onKeydown)
  await nextTick()
  // The sheet itself takes focus, so the keyboard doesn't open over it.
  el.value?.focus({preventScroll:true})
},{immediate:true,flush:'post'})
// A panel left open on a wide window shouldn't cover the page when the window narrows.
watch(isMobile,value=>{if(value&&props.open)emit('close')},{flush:'sync'})
onBeforeUnmount(()=>{if(shown.value)release()})
</script>
<template>
  <component :is="tag" ref="el" :class="{'is-sheet':isMobile,'is-open':shown}" :role="isMobile || modal ? 'dialog' : undefined" :aria-modal="shown || undefined"
    :aria-label="label" :inert="(isMobile || modal) && !open" :tabindex="isMobile || modal ? -1 : undefined">
    <template v-if="isMobile || modal">
      <header class="sheet-head"><h2>{{title || label}}</h2><button v-if="clear" type="button" class="sheet-clear" @click="emit('clear')">Clear</button><button type="button" class="sheet-close" :aria-label="'Close '+label" @click="emit('close')"><PhX :size="20" aria-hidden="true"/></button></header>
      <div class="sheet-body"><slot /></div>
      <footer v-if="$slots.foot" class="sheet-foot"><slot name="foot" /></footer>
    </template>
    <slot v-else />
  </component>
</template>
