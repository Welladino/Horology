<script setup>
defineProps({title:{type:String,required:true},subtitle:{type:String,default:''}})
</script>

<template><header class="secondary-bar"><div class="secondary-bar-heading"><h1>{{title}}</h1><p v-if="subtitle">{{subtitle}}</p></div><div class="secondary-bar-actions"><slot /></div></header></template>
