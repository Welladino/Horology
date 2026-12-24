<script setup>
import {computed} from 'vue'
import {statusTone} from '../../features/statusTone'
const props=defineProps({value:{type:String,default:'Not set'}})
const tone=computed(()=>statusTone(props.value))
</script>
<template><span :class="['status-badge',`status-badge--${tone}`]"><span class="status-dot" aria-hidden="true"></span>{{value}}</span></template>
