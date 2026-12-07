<script setup>
import {computed} from 'vue'
const props=defineProps({value:{type:[String,Number],required:true},tone:{type:String,default:'neutral'}})
const statusTone=computed(()=>{const value=String(props.value).toLowerCase();if(/reject|fail|error/.test(value))return 'negative';if(/await|propos|review|draft|park|rework/.test(value))return 'attention';if(/accept|approv|complet|final|done/.test(value))return 'positive';return 'neutral'})
</script>

<template><span class="meta-chip" :class="[`meta-chip--${tone}`,tone==='status'?`meta-chip--${statusTone}`:'']">{{value}}</span></template>

<style scoped>
.meta-chip{display:inline-flex;align-items:center;max-width:100%;padding:3px 8px;border-radius:6px;border:1px solid transparent;font-size:11px;font-weight:650;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.meta-chip--domain{color:#97e9df;background:#163c3e;border-color:#286269}
.meta-chip--id{color:#28282e;background:#e6e6e9;border-color:#bebec5}
.meta-chip--agent{color:#f3f3f4;background:#34343a;border-color:#696970}
.meta-chip--run{color:#c9cedb;background:#343843;border-color:#4c5361}
.meta-chip--neutral{color:#e4e3ed;background:#33333b;border-color:#4b4b56}
.meta-chip--positive{color:#b9f2ce;background:#1b4930;border-color:#357250}
.meta-chip--attention{color:#ffdf9d;background:#4d3c20;border-color:#79613a}
.meta-chip--negative{color:#ffc8c2;background:#512d2a;border-color:#81504b}
</style>
