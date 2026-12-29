<script setup>
// The bar under the header: the page's title, a way back and its actions. On phones there is one header,
// so this hands it the title (`phone` when the header needs a shorter one) and the way back, and the
// dock has the actions. `heading` also puts the full title at the top of the page.
import {onBeforeUnmount,watchEffect} from 'vue'
import {PhArrowLeft,PhX} from '@phosphor-icons/vue'
import {isMobile,pageBar} from '../../composables/useMobile'
import {dismissSetupBar,setupBar,setupBarDismissed} from '../../composables/useSetupBar'
import BaseButton from '../ui/BaseButton.vue'
const props=defineProps({title:{type:String,required:true},subtitle:{type:String,default:''},back:{type:String,default:''},backDisabled:Boolean,phone:{type:String,default:''},heading:Boolean})
const emit=defineEmits(['back'])
let mine=null
watchEffect(()=>{mine={title:props.phone||props.title,back:props.back,disabled:props.backDisabled,run:()=>emit('back')};pageBar.value=mine})
onBeforeUnmount(()=>{if(pageBar.value===mine)pageBar.value=null})
</script>
<template>
  <h2 v-if="isMobile && heading" class="ph-title">{{title}}</h2>
  <header v-else-if="!isMobile" class="secondary-bar" :class="{'has-back':back}"><button v-if="back" class="secondary-back" type="button" :aria-label="back" :data-tooltip="back" :disabled="backDisabled" @click="$emit('back')"><PhArrowLeft :size="18" aria-hidden="true"/></button><div class="secondary-bar-heading"><h1>{{title}}</h1><p v-if="subtitle">{{subtitle}}</p></div><div class="secondary-bar-actions"><span id="panel-slot" class="kn-bar-slot"></span><slot /></div></header>
  <div v-if="setupBar && !setupBarDismissed && !back" class="setup-bar" role="status">
    <span><b>Finish setting up.</b> Your registers and templates aren't in your Drive yet.</span>
    <BaseButton @click="setupBar.run()">Open Set up</BaseButton>
    <button type="button" class="setup-bar-close" aria-label="Dismiss" title="Dismiss" @click="dismissSetupBar"><PhX :size="16" aria-hidden="true"/></button>
  </div>
</template>

<style scoped>
.setup-bar{display:flex;align-items:center;gap:14px;padding:9px 34px;border-bottom:1px solid #6b5a2a;background:#2a2414;color:#e6dcc0;font-size:13px;line-height:1.45}
.setup-bar span{flex:1;min-width:0}.setup-bar b{color:#f0d27a}.setup-bar .button{flex:none;margin:0}
.setup-bar-close{flex:none;display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:8px;background:none;color:#e6dcc0}
.setup-bar-close:hover{background:#3b331c}
@media(max-width:850px){.setup-bar{gap:8px;padding:10px 8px 10px 16px;font-size:14px}.setup-bar .button,.setup-bar-close{min-height:44px}.setup-bar-close{width:44px}}
</style>
