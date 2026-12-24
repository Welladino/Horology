<script setup>
// The bar under the header: the page's title, a way back and its actions. On phones there is one header,
// so this hands it the title (`phone` when the header needs a shorter one) and the way back, and the
// dock has the actions. `heading` also puts the full title at the top of the page.
import {onBeforeUnmount,watchEffect} from 'vue'
import {PhArrowLeft} from '@phosphor-icons/vue'
import {isMobile,pageBar} from '../../composables/useMobile'
const props=defineProps({title:{type:String,required:true},subtitle:{type:String,default:''},back:{type:String,default:''},backDisabled:Boolean,phone:{type:String,default:''},heading:Boolean})
const emit=defineEmits(['back'])
let mine=null
watchEffect(()=>{mine={title:props.phone||props.title,back:props.back,disabled:props.backDisabled,run:()=>emit('back')};pageBar.value=mine})
onBeforeUnmount(()=>{if(pageBar.value===mine)pageBar.value=null})
</script>
<template>
  <h2 v-if="isMobile && heading" class="ph-title">{{title}}</h2>
  <header v-else-if="!isMobile" class="secondary-bar" :class="{'has-back':back}"><button v-if="back" class="secondary-back" type="button" :aria-label="back" :data-tooltip="back" :disabled="backDisabled" @click="$emit('back')"><PhArrowLeft :size="18" aria-hidden="true"/></button><div class="secondary-bar-heading"><h1>{{title}}</h1><p v-if="subtitle">{{subtitle}}</p></div><div class="secondary-bar-actions"><slot /></div></header>
</template>
