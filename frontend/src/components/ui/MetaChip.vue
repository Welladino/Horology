<script setup>
import {computed} from 'vue'
import {statusTone} from '../../features/statusTone'
// Tones: status (traffic-light colour from the value), id (white), domain (one colour for
// every domain) and label (outlined grey for type, stage, entity, agent and similar).
const props=defineProps({value:{type:[String,Number],required:true},tone:{type:String,default:'label'}})
const toneClass=computed(()=>props.tone==='status' ? `status-badge--${statusTone(props.value)}` : `meta-chip--${props.tone}`)
</script>

<template><span class="meta-chip" :class="toneClass">{{value}}</span></template>
