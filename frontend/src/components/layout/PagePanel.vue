<script setup>
// The page's pop-up, opened by PanelButton on the secondary bar: its filters (default slot), its numbers and an
// explanation (`about` slot), whichever it has. On computers it is a window in the middle of the page. On phones it
// is a bottom sheet, opened from the dock. `numbers` is a list of [label, value, note, tone].
import {isMobile} from '../../composables/useMobile'
import SheetPanel from './SheetPanel.vue'
import BaseButton from '../ui/BaseButton.vue'
defineProps({title:{type:String,required:true},subtitle:{type:String,default:''},numbers:{type:Array,default:null},filters:Boolean,count:{type:Number,default:0},done:{type:String,default:'Done'}})
const emit=defineEmits(['clear'])
const open=defineModel('open',{type:Boolean,default:false})
</script>
<template>
  <SheetPanel class="page-panel" tag="section" modal :open="open" :label="title+(filters ? ' filters' : ' numbers')" :title="isMobile && filters ? 'Filters' : title" :clear="isMobile && filters" @clear="emit('clear')" @close="open=false">
    <p v-if="!isMobile && subtitle" class="pp-sub">{{subtitle}}</p>
    <section v-if="filters" class="pp-part"><h3 v-if="!isMobile">Filters</h3><div class="pp-filters"><slot /></div></section>
    <section v-if="numbers" class="pp-part"><h3>Numbers</h3>
      <dl class="pp-numbers"><div v-for="[label,value,note,tone] in numbers" :key="label" :class="tone && 'is-'+tone"><dt>{{label}}</dt><dd>{{value}}</dd><dd v-if="note" class="pp-note">{{note}}</dd></div></dl></section>
    <section v-if="$slots.about" class="pp-part pp-about"><slot name="about" /></section>
    <template v-if="filters && !isMobile" #foot><BaseButton :disabled="!count" @click="emit('clear')">Clear filters</BaseButton><BaseButton variant="primary" @click="open=false">{{done}}</BaseButton></template>
  </SheetPanel>
</template>
<style scoped>
.pp-sub{margin:0 0 20px;color:#b7b7c0;font-size:13.5px;line-height:1.5}
.pp-part+.pp-part{margin-top:24px}
.pp-part>h3{margin:0 0 12px;color:#aaaab4;font-size:13px;font-weight:600}
.pp-numbers{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:0}
.pp-numbers>div{padding:12px 14px;border-radius:9px;background:#131316}
.pp-numbers dt{color:#aaaab4;font-size:12.5px;font-weight:600}
.pp-numbers dd{margin:2px 0 0;color:#f5f5f5;font-size:18px;font-weight:700}
.pp-numbers .pp-note{margin-top:2px;color:#aaaab4;font-size:12.5px;font-weight:400;line-height:1.4}
.pp-numbers .is-attention dd:not(.pp-note){color:#fbd56b}.pp-numbers .is-negative dd:not(.pp-note){color:#f0a0a0}
.pp-about{color:#c4c4cc;font-size:13.5px;line-height:1.55}.pp-about :deep(b){display:block;color:#f0f0f3}.pp-about :deep(p){margin:0 0 12px}.pp-about :deep(p:last-child){margin:0}
@media(max-width:850px){.pp-part>h3{color:#f0f0f3;font-size:14px;font-weight:700}.pp-numbers{grid-template-columns:1fr 1fr}}
</style>
