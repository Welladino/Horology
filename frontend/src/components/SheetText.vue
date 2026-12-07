<script setup>
import {computed} from 'vue'
// Shows plain text from a sheet cell with its structure: blank lines start a paragraph,
// "1." lines become a numbered list, "-", "*" or "•" lines a bulleted list, and a short
// line ending in ":" a lead-in. Text is rendered as text, never as HTML.
const props = defineProps({text:{type:String,default:''}, empty:{type:String,default:''}})
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/, BULLET = /^\s*[-*•]\s+(.*)$/
const blocks = computed(() => {
  const out = []
  let current = null
  const flush = () => { if (current) out.push(current); current = null }
  for (const line of String(props.text || '').replace(/\r\n?/g, '\n').split('\n')) {
    const numbered = line.match(NUMBERED), bullet = !numbered && line.match(BULLET)
    if (!line.trim()) { flush(); continue }
    if (numbered) {
      if (current?.type !== 'ol') { flush(); current = {type:'ol', start:Number(numbered[1]), items:[]} }
      current.items.push(numbered[2])
    } else if (bullet) {
      if (current?.type !== 'ul') { flush(); current = {type:'ul', items:[]} }
      current.items.push(bullet[1])
    } else if (line.trim().endsWith(':') && line.trim().length <= 120) {
      flush(); out.push({type:'lead', text:line.trim()})
    } else {
      if (current?.type !== 'p') { flush(); current = {type:'p', lines:[]} }
      current.lines.push(line.trim())
    }
  }
  flush()
  return out
})
</script>
<template>
  <div class="sheet-rich">
    <template v-for="(block,index) in blocks" :key="index">
      <p v-if="block.type==='p'" class="sheet-text">{{block.lines.join('\n')}}</p>
      <p v-else-if="block.type==='lead'" class="sheet-lead">{{block.text}}</p>
      <ol v-else-if="block.type==='ol'" :start="block.start"><li v-for="(item,i) in block.items" :key="i" class="sheet-text">{{item}}</li></ol>
      <ul v-else><li v-for="(item,i) in block.items" :key="i" class="sheet-text">{{item}}</li></ul>
    </template>
    <p v-if="!blocks.length && empty" class="sheet-text sheet-empty">{{empty}}</p>
  </div>
</template>
