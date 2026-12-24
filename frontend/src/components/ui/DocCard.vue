<script setup>
import {computed} from 'vue'
import {safeLink} from '../../features/api'
import {PhArrowUpRight,PhFileText} from '@phosphor-icons/vue'
// A document as a white card: icon, title (two lines at most), type, and a link to open it.
// Used for the documents behind an entity and the evidence behind a decision.
const props=defineProps({title:{type:String,default:''},type:{type:String,default:''},url:{type:String,default:''}})
const link=computed(()=>safeLink(props.url)?props.url:'')
</script>
<template>
  <component :is="link?'a':'div'" class="doc-card" :href="link||undefined" :target="link?'_blank':undefined" :rel="link?'noopener':undefined">
    <span class="doc-card-icon" aria-hidden="true"><PhFileText :size="18"/></span>
    <span class="doc-card-main"><strong>{{title}}</strong><span v-if="type" class="doc-card-type">{{type}}</span></span>
    <PhArrowUpRight v-if="link" :size="15" class="doc-card-open" aria-hidden="true"/>
  </component>
</template>
<style scoped>
.doc-card{display:flex;align-items:flex-start;gap:10px;min-width:0;padding:12px;border:1px solid #e2e2e6;border-radius:10px;background:#fff;color:#1d1d22;text-decoration:none}
a.doc-card:hover{border-color:#8f86c9;background:#f6f5fb}
a.doc-card:focus-visible{outline:2px solid #c9bfff;outline-offset:2px}
.doc-card-icon{display:grid;place-items:center;width:32px;height:32px;flex:none;border-radius:8px;background:#efedf8;color:#5b4fb0}
.doc-card-main{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1}
.doc-card-main strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12.5px;line-height:1.35;color:#1d1d22;overflow-wrap:anywhere}
.doc-card-type{align-self:flex-start;padding:2px 8px;border:1px solid #dcdce2;border-radius:999px;background:#f4f4f6;color:#55555e;font-size:11px}
.doc-card-open{flex:none;color:#77777f}
</style>
