<script setup>
// The one button on the secondary bar that opens the page's pop-up (PagePanel.vue). A page with filters shows
// Filters and how many are on. A page with only numbers shows (i).
import {PhFunnelSimple,PhInfo} from '@phosphor-icons/vue'
import BaseButton from './BaseButton.vue'
import IconAction from './IconAction.vue'
defineProps({filters:Boolean,count:{type:Number,default:0},open:Boolean})
</script>
<template>
  <BaseButton v-if="filters" variant="primary" class="button--ink panel-button" aria-haspopup="dialog" :aria-expanded="open"><PhFunnelSimple :size="16" aria-hidden="true"/> Filters<b v-if="count">{{count}}<span class="sr-only"> on</span></b></BaseButton>
  <IconAction v-else label="Numbers" aria-haspopup="dialog" :aria-expanded="open"><PhInfo :size="18" aria-hidden="true"/></IconAction>
</template>
<style scoped>
.panel-button b{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-left:2px;padding:0 5px;border-radius:4px;background:#f5f5f5;color:#17171b;font-size:12px;line-height:1}
</style>
