<script setup>
// The command that connects one MCP service to Claude Code, and the one for Codex.
import {computed} from 'vue'
import {PhCopy} from '@phosphor-icons/vue'
import BaseButton from '../ui/BaseButton.vue'
import {copyText} from '../../features/clipboard'

const props=defineProps({service:{type:Object,required:true}})
const graph=computed(()=>props.service.key==='document-graph')
const connection=computed(()=>props.service.connection||'horology-document-graph')
const claude=computed(()=>'claude mcp add --scope user --transport http '+connection.value+' '+props.service.url+(props.service.token?' --header "Authorization: Bearer YOUR_TOKEN"':''))
// The document graph's address comes with the Horology plugins, so in the cloud Codex only has to sign in.
const codex=computed(()=>graph.value&&props.service.place==='cloud'?'codex mcp login '+connection.value+' --oauth-client-registration dcr'
  :'codex mcp add '+connection.value+' --url '+props.service.url+(props.service.token?' --bearer-token-env-var '+connection.value.toUpperCase().replace(/-/g,'_')+'_TOKEN':''))
</script>
<template>
  <section class="panel-section mcp-connect">
    <h3 class="panel-h">Claude Code</h3><pre>{{claude}}</pre>
    <BaseButton type="button" variant="primary" @click="copyText(claude,'Command')"><PhCopy :size="15" aria-hidden="true"/> Copy command</BaseButton>
  </section>
  <section class="panel-section mcp-connect">
    <h3 class="panel-h">Codex</h3><p v-if="graph && service.place==='cloud'" class="panel-hint">Install the Horology plugins with this address first, then sign in with this.</p><pre>{{codex}}</pre>
    <BaseButton type="button" variant="primary" @click="copyText(codex,'Command')"><PhCopy :size="15" aria-hidden="true"/> Copy command</BaseButton>
  </section>
  <p v-if="service.token" class="panel-hint">Put your token in place of YOUR_TOKEN yourself. Codex reads it from the environment variable in its command. Never paste it into a chat.</p>
</template>
<style scoped>
.mcp-connect{display:grid;justify-items:start;gap:8px}.mcp-connect>*{margin:0}
.mcp-connect pre{width:100%;padding:10px 12px;background:#0c0c0e;border:1px solid #2c2c33;border-radius:8px;white-space:pre-wrap;word-break:break-word;font-size:11px;line-height:1.55;color:#e4e4e7}
</style>
