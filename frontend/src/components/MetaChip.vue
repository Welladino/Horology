<script setup>
defineProps({value:{type:[String,Number],required:true},tone:{type:String,default:'neutral'}})
</script>

<template><span class="meta-chip" :class="`meta-chip--${tone}`">{{value}}</span></template>

<style scoped>
.meta-chip{display:inline-flex;align-items:center;max-width:100%;padding:3px 8px;border-radius:6px;border:1px solid transparent;font-size:11px;font-weight:650;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.meta-chip--domain{color:#97e9df;background:#163c3e;border-color:#286269}
.meta-chip--id{color:#e4d5ff;background:#4b3372;border-color:#695094}
.meta-chip--agent{color:#e6d1ff;background:#563579;border-color:#7953a0}
.meta-chip--run{color:#c9cedb;background:#343843;border-color:#4c5361}
.meta-chip--neutral{color:#e4e3ed;background:#33333b;border-color:#4b4b56}
</style>
