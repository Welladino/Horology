<script setup>
import {computed} from 'vue'
const props=defineProps({value:{type:String,default:'Not set'}})
const tone=computed(()=>{
  const value=props.value.toLowerCase()
  if(/awaiting|proposed|review|queued/.test(value))return 'attention'
  if(/progress|research|running|claimed|ready/.test(value))return 'active'
  if(/reject|fail|error/.test(value))return 'negative'
  if(/park|no action|not set|unassigned/.test(value))return 'muted'
  return 'positive'
})
</script>
<template><span :class="['status-badge',`status-badge--${tone}`]"><span class="status-dot" aria-hidden="true"></span>{{value}}</span></template>
