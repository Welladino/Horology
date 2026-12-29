<script setup>
// The Next step cell, laid out: the step, then what done means, dated progress and what is still open (features/nextStep.js).
import {computed} from 'vue'
import {PhCheck,PhClockCounterClockwise,PhFlag,PhHourglassMedium} from '@phosphor-icons/vue'
import {splitNextStep} from '../../features/nextStep'
import SheetText from '../ui/SheetText.vue'
const props=defineProps({text:{type:String,default:''},empty:{type:String,default:''}})
const parts=computed(()=>splitNextStep(props.text))
const extra=computed(()=>parts.value.done.length||parts.value.progress.length||parts.value.open.length)
</script>
<template>
  <div class="next-step">
    <SheetText v-if="parts.step || !extra" class="ns-step" :text="parts.step" :empty="empty"/>
    <div v-if="extra" class="ns-cards">
      <section v-if="parts.done.length" class="ns-card"><h4><PhFlag :size="16" aria-hidden="true"/>Done when</h4>
        <ol class="ns-done"><li v-for="(point,i) in parts.done" :key="i"><span aria-hidden="true">{{i+1}}</span><p class="sheet-text">{{point}}</p></li></ol></section>
      <section v-if="parts.progress.length" class="ns-card"><h4><PhClockCounterClockwise :size="16" aria-hidden="true"/>Progress</h4>
        <div v-for="(entry,i) in parts.progress" :key="i" class="ns-entry"><time v-if="entry.date">{{entry.date}}</time>
          <ul v-if="entry.points.length"><li v-for="(point,n) in entry.points" :key="n"><PhCheck :size="14" weight="bold" aria-hidden="true"/><p class="sheet-text">{{point}}</p></li></ul></div></section>
      <section v-if="parts.open.length" class="ns-card is-open"><h4><PhHourglassMedium :size="16" aria-hidden="true"/>Still open</h4>
        <ul><li v-for="(point,i) in parts.open" :key="i"><p class="sheet-text">{{point.charAt(0).toUpperCase()+point.slice(1)}}</p></li></ul></section>
    </div>
  </div>
</template>
<style scoped>
.next-step{display:grid;gap:14px;min-width:0}
.ns-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;align-items:stretch}
.ns-card{min-width:0;padding:14px 16px;border:1px solid #3a3a42;border-radius:10px;background:#1a1a1e}
.ns-card h4{display:flex;align-items:center;gap:7px;margin:0 0 12px;color:#f0f0f3;font-family:inherit;font-size:13px;letter-spacing:0}.ns-card h4 svg{flex:none;color:#aaaab4}
.ns-card :is(ol,ul){display:grid;gap:9px;margin:0;padding:0;list-style:none}.ns-card li{display:flex;align-items:flex-start;gap:10px}
.ns-card p{margin:0;min-width:0;color:#dcdce2;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
.ns-done span{flex:none;display:grid;place-items:center;width:22px;height:22px;border:1px solid #4a4a54;border-radius:6px;background:#26262b;color:#f0f0f3;font-size:11px;font-weight:700}
.ns-entry+.ns-entry{margin-top:12px;padding-top:12px;border-top:1px solid #2c2c33}
.ns-entry time{display:inline-block;margin-bottom:9px;padding:2px 8px;border-radius:4px;background:#26262b;color:#dcdce2;font-size:12px;font-weight:600}
.ns-entry svg{flex:none;margin-top:4px;color:#4ade80}
.ns-card.is-open{border-color:#6b5520;background:#2a2414}.ns-card.is-open h4,.ns-card.is-open h4 svg{color:#fbd56b}
</style>
