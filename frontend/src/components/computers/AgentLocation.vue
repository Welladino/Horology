<script setup>
// Where one agent is installed on one computer: the saved location, what the runner found, and its checks.
import BaseButton from '../ui/BaseButton.vue'
import TextInput from '../ui/TextInput.vue'
import {PhArrowRight,PhCheck,PhListChecks,PhMagnifyingGlass} from '@phosphor-icons/vue'
defineProps({device:{type:Object,required:true},agent:{type:Object,required:true},saving:Boolean,open:Boolean})
const draft=defineModel({type:String,default:''})
defineEmits(['save','use','prompt','checks'])
</script>
<template>
  <form class="agents-path" @submit.prevent="$emit('save')">
    <label class="sr-only" :for="'path-'+device.id+agent.command">{{agent.name}} location on {{device.name}}</label>
    <TextInput :id="'path-'+device.id+agent.command" v-model="draft" :placeholder="'/full/path/to/'+agent.command" spellcheck="false" autocomplete="off"/>
    <BaseButton :disabled="saving || draft===(device.paths?.[agent.name]||'')"><PhCheck :size="15" aria-hidden="true"/> Save</BaseButton>
  </form>
  <p v-if="device.checks?.[agent.name]?.message" class="agents-message">{{device.checks[agent.name].message}}</p>
  <p v-else-if="device.checks?.[agent.name]?.found && !device.paths?.[agent.name]" class="agents-message">Found at {{device.checks[agent.name].path}}. Save it to always use this one.</p>
  <div class="agents-row-foot">
    <template v-for="path in device.detected?.[agent.name]||[]" :key="path"><button v-if="path!==device.paths?.[agent.name]" type="button" class="agents-chip-button" @click="$emit('use',path)">Use {{path}}</button></template>
    <button type="button" class="agents-link" @click="$emit('prompt')"><PhMagnifyingGlass :size="14" aria-hidden="true"/> Copy a prompt to find it</button>
    <button type="button" class="agents-link agents-link--checks" :aria-expanded="open" @click="$emit('checks')"><PhListChecks :size="14" aria-hidden="true"/> {{agent.name}} checks <PhArrowRight :size="12" aria-hidden="true"/></button>
  </div>
</template>
<style scoped>
.agents-path{display:flex;gap:8px}
.agents-path :deep(.text-input){flex:1;min-width:0;font-family:ui-monospace,Menlo,monospace;font-size:12px}
.agents-message{margin:7px 0 0;color:#aaaab4;font-size:12px}
.agents-row-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:7px}
.agents-chip-button{border:1px solid #3a3a42;background:#23232a;color:#e4e4e7;border-radius:999px;padding:3px 10px;font-size:11px;font-family:ui-monospace,Menlo,monospace}
.agents-chip-button:hover{background:#2e2e36}
.agents-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:2px 0;color:#c9bfff;font-size:12px;font-weight:600}
.agents-link:hover{text-decoration:underline}
.agents-link--checks{margin-left:auto}
</style>
