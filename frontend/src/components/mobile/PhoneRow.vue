<script setup>
// One line of a list on phones: a title, then chips (the slot) or a line of detail, then a badge.
// It is a link when `href` is set, plain text when `still`, and otherwise a button.
import {PhArrowUpRight,PhCaretRight} from '@phosphor-icons/vue'
defineProps({title:{type:String,required:true},detail:{type:String,default:''},badge:{type:String,default:''},tone:{type:String,default:'muted'},href:{type:String,default:''},still:Boolean})
</script>
<template>
  <component :is="still ? 'div' : href ? 'a' : 'button'" class="ph-row" :type="still || href ? undefined : 'button'" :href="still ? undefined : href || undefined" :target="href ? '_blank' : undefined" :rel="href ? 'noopener noreferrer' : undefined">
    <span class="ph-row-main"><b>{{title}}</b><span v-if="detail" class="ph-row-detail">{{detail}}</span><span v-if="$slots.default" class="ph-row-chips"><slot/></span></span>
    <span v-if="badge" class="meta-chip" :class="tone==='domain' ? 'meta-chip--domain' : 'status-badge--'+tone">{{badge}}</span>
    <component :is="href ? PhArrowUpRight : PhCaretRight" v-if="!still" class="ph-row-go" :size="16" aria-hidden="true"/>
  </component>
</template>
