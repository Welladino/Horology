<script setup>
const model = defineModel({default:''})
defineProps({label:{type:String,required:true},required:Boolean,disabled:Boolean})
const emit = defineEmits(['change'])
</script>
<template>
  <label class="select-field"><span class="select-label">{{label}}</span><span class="select-wrap"><select v-model="model" :aria-label="label" :required="required" :disabled="disabled" @change="emit('change', $event)"><slot /></select></span></label>
</template>
