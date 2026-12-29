<script setup>
// The (i) button on the secondary bar. It opens a small card with the page's totals, so the list starts right under
// the bar. `numbers` is a list of [label, value, note, tone]; the slot adds an explanation below them.
import {nextTick,onBeforeUnmount,ref,watch} from 'vue'
import {PhInfo,PhX} from '@phosphor-icons/vue'
import IconAction from './IconAction.vue'
defineProps({numbers:{type:Array,required:true}})
const open=ref(false),root=ref(null),card=ref(null)
const button=()=>root.value?.querySelector('button')
function close(){open.value=false;button()?.focus({preventScroll:true})}
function onPointer(event){if(!root.value?.contains(event.target))open.value=false}
function onKey(event){if(event.key==='Escape'){event.preventDefault();close()}}
function listen(on){const act=on?'addEventListener':'removeEventListener';document[act]('pointerdown',onPointer);document[act]('keydown',onKey)}
watch(open,async value=>{listen(value);if(value){await nextTick();card.value?.focus({preventScroll:true})}})
onBeforeUnmount(()=>listen(false))
</script>
<template>
  <div ref="root" class="numbers" :class="{'is-open':open}">
    <IconAction label="Numbers" aria-haspopup="dialog" :aria-expanded="open" @click="open=!open"><PhInfo :size="18" aria-hidden="true"/></IconAction>
    <section v-if="open" ref="card" class="numbers-card" role="dialog" aria-label="Numbers" tabindex="-1">
      <header><h2>Numbers</h2><button type="button" aria-label="Close numbers" @click="close"><PhX :size="16" aria-hidden="true"/></button></header>
      <dl><div v-for="[label,value,note,tone] in numbers" :key="label" :class="tone && 'is-'+tone"><dt>{{label}}<small v-if="note">{{note}}</small></dt><dd :class="{'is-words':isNaN(value)}">{{value}}</dd></div></dl>
      <div v-if="$slots.default" class="numbers-more"><slot /></div>
    </section>
  </div>
</template>
<style scoped>
.numbers{position:relative}
.numbers.is-open :deep(.secondary-icon-action)::after{display:none}
.numbers-card{position:absolute;top:calc(100% + 16px);right:0;z-index:50;width:300px;border:1px solid #55555f;border-radius:8px;background:#1f1f24;color:#ededf1;box-shadow:0 14px 36px #000a}
.numbers-card:focus{outline:0}
.numbers-card header{display:flex;align-items:center;justify-content:space-between;padding:8px 8px 8px 14px;border-bottom:1px solid #3a3a42}
.numbers-card h2{margin:0;color:#f0f0f3;font-size:14px}
.numbers-card header button{display:grid;place-items:center;width:30px;height:30px;padding:0;border:0;border-radius:6px;background:none;color:#ededf1}.numbers-card header button:hover{background:#34343c}
.numbers-card dl{margin:0}
.numbers-card dl>div{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px 14px}.numbers-card dl>div+div{border-top:1px solid #3a3a42}
.numbers-card dt{min-width:0;font-size:13px;font-weight:600}.numbers-card small{display:block;margin-top:1px;color:#aaaab4;font-size:12px;font-weight:400;line-height:1.4}
.numbers-card dd{margin:0;font-family:Manrope,sans-serif;font-size:20px;font-weight:700;letter-spacing:-.03em;text-align:right}
.numbers-card dd.is-words{flex:none;font-family:inherit;font-size:14px;letter-spacing:0}
.numbers-card .is-attention dd{color:#fbd56b}.numbers-card .is-negative dd{color:#f0a0a0}
.numbers-more{padding:10px 14px 12px;border-top:1px solid #3a3a42;color:#c4c4cc;font-size:12px;line-height:1.5}.numbers-more :deep(b){display:block;color:#ededf1}.numbers-more :deep(p){margin:0 0 8px}.numbers-more :deep(p:last-child){margin:0}
</style>
