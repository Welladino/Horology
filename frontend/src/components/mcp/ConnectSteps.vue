<script setup>
// How to connect one MCP service to Claude and Codex: the command for each, and where to add it in the Claude app.
import {computed} from 'vue'
import {PhCopy} from '@phosphor-icons/vue'
import BaseButton from '../ui/BaseButton.vue'
import {copyText} from '../../features/clipboard'
import {isMobile} from '../../composables/useMobile'

const props=defineProps({service:{type:Object,required:true}})
const graph=computed(()=>props.service.key==='document-graph')
const connection=computed(()=>props.service.connection||'horology-document-graph')
const claude=computed(()=>'claude mcp add --scope user --transport http '+connection.value+' '+props.service.url+(props.service.token?' --header "Authorization: Bearer YOUR_TOKEN"':''))
// The document graph's address comes with the Horology plugins, so in the cloud Codex only has to sign in.
const codex=computed(()=>graph.value&&props.service.place==='cloud'?'codex mcp login '+connection.value+' --oauth-client-registration dcr'
  :'codex mcp add '+connection.value+' --url '+props.service.url+(props.service.token?' --bearer-token-env-var '+connection.value.toUpperCase().replace(/-/g,'_')+'_TOKEN':''))
// The Claude app reaches services from the internet and signs in to them; it has nowhere to put a token.
const inApp=computed(()=>props.service.place==='cloud'&&!props.service.token)
const signIn=computed(()=>graph.value?'sign in with Google':'sign in if it asks you to')
</script>
<template>
  <template v-if="isMobile">
    <p v-if="service.token" class="ph-text">Put your token in place of YOUR_TOKEN yourself. Codex reads it from the environment variable in its command. Never paste it into a chat.</p>
    <h3 class="ph-h">In Claude Code</h3><pre class="ph-code">{{claude}}</pre>
    <div class="ph-acts"><BaseButton @click="copyText(claude,'Command')">Copy command</BaseButton></div>
    <template v-if="inApp"><h3 class="ph-h">In Claude</h3><p class="ph-text">Open Settings, then Connectors, add a custom connector, paste the address and {{signIn}}.</p></template>
    <h3 class="ph-h">In Codex</h3><pre class="ph-code">{{codex}}</pre>
    <div class="ph-acts"><BaseButton @click="copyText(codex,'Command')">Copy command</BaseButton></div>
  </template>
  <template v-else>
    <dl>
      <dt>Claude Code</dt><dd><code>{{claude}}</code> <button type="button" class="agents-link" @click="copyText(claude,'Command')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></dd>
      <template v-if="inApp"><dt>Claude</dt><dd>Open Settings, then Connectors, choose <b>Add custom connector</b>, paste the address and {{signIn}}.</dd></template>
      <dt>Codex</dt><dd><template v-if="graph && service.place==='cloud'">Install the Horology plugins with this address, then sign in from Terminal. </template><code>{{codex}}</code> <button type="button" class="agents-link" @click="copyText(codex,'Command')"><PhCopy :size="14" aria-hidden="true"/> Copy</button></dd>
    </dl>
    <p v-if="service.token" class="mcp-hint">Put your token in place of YOUR_TOKEN yourself. Codex reads it from the environment variable in its command. Never paste it into a chat.</p>
  </template>
</template>
<style>
.mcp-hint{margin:8px 0 0;color:#aaaab4;font-size:12px;line-height:1.55}
.mcp-steps dl{display:grid;grid-template-columns:90px 1fr;gap:8px 12px;margin:12px 0 0}
.mcp-steps dt{color:#8e8e98;font-size:12px;font-weight:700}
.mcp-steps dd{margin:0;color:#c7c7ce;font-size:12px;line-height:1.55}
.mcp-steps dd code{font-size:11px;color:#e4e4e7;background:#0c0c0e;border:1px solid #2c2c33;border-radius:5px;padding:1px 5px}
.mcp-steps .agents-link{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:2px 0;color:#c9bfff;font-size:12px;font-weight:600}
.mcp-steps .agents-link:hover{text-decoration:underline}
@media(max-width:700px){.mcp-steps dl{grid-template-columns:1fr}}
</style>
