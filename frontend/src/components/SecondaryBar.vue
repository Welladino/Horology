<script setup>
import {PhArrowLeft} from '@phosphor-icons/vue'
defineProps({title:{type:String,required:true},subtitle:{type:String,default:''},back:{type:String,default:''},backDisabled:Boolean})
defineEmits(['back'])
</script>
<template><header class="secondary-bar" :class="{'has-back':back}"><button v-if="back" class="secondary-back" type="button" :aria-label="back" :data-tooltip="back" :disabled="backDisabled" @click="$emit('back')"><PhArrowLeft :size="18" aria-hidden="true"/></button><div class="secondary-bar-heading"><h1>{{title}}</h1><p v-if="subtitle">{{subtitle}}</p></div><div class="secondary-bar-actions"><slot /></div></header></template>
