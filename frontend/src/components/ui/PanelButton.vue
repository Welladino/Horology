<script setup>
// The one button on the secondary bar that opens the page's pop-up (PagePanel.vue). A page with filters shows
// Filters and how many are on. A page without filters shows (i), with a dot when there is
// something to look at (`alert`).
import {PhFunnelSimple,PhInfo} from '@phosphor-icons/vue'
import BaseButton from './BaseButton.vue'
import IconAction from './IconAction.vue'
defineProps({filters:Boolean,count:{type:Number,default:0},open:Boolean,alert:Boolean})
</script>
<template>
  <BaseButton v-if="filters" variant="primary" class="button--ink panel-button" aria-haspopup="dialog" :aria-expanded="open"><PhFunnelSimple :size="16" aria-hidden="true"/> Filters<b v-if="count">{{count}}<span class="sr-only"> on</span></b></BaseButton>
  <IconAction v-else label="Information" aria-haspopup="dialog" :aria-expanded="open"><PhInfo :size="18" aria-hidden="true"/><span v-if="alert" class="panel-dot"><span class="sr-only">Something to look at</span></span></IconAction>
</template>
<style scoped>
.panel-button b{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-left:2px;padding:0 5px;border-radius:4px;background:#f5f5f5;color:#17171b;font-size:12px;line-height:1}
.panel-dot{position:absolute;top:-3px;right:-3px;width:10px;height:10px;border:2px solid #f5f5f5;border-radius:50%;background:#fbbf24}
</style>
