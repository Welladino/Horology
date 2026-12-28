<script setup>
// How to update the workspace script: a prompt for the owner's agent, and the commands for doing it by hand.
// The prompt's steps are in docs/runbook/setup/agent_setup.md, "Updating".
import BaseButton from '../ui/BaseButton.vue'
import {copyText} from '../../features/clipboard'
import {RELEASE_NOTES,UPDATE_COMMANDS,UPDATE_GUIDE,UPDATE_PROMPT} from '../../features/release'
</script>
<template>
  <div class="update-steps">
    <ol>
      <li>On your computer, open Claude Code or Codex and paste this prompt.
        <div class="update-prompt"><p>{{UPDATE_PROMPT}}</p><BaseButton variant="primary" @click="copyText(UPDATE_PROMPT,'Prompt')">Copy prompt</BaseButton></div>
      </li>
      <li>Your agent stops when it needs you. The first time, that is to sign in to Google, turn on one setting and copy your Script ID.</li>
      <li>When it's done, reload this page. Your address and your Sheets stay the same.</li>
    </ol>
    <section class="update-manual"><h3>Update it yourself</h3>
      <p>Run these in your copy of the Horology repository. The first time, <a :href="UPDATE_GUIDE" target="_blank" rel="noopener">connect it to your script</a> instead of the last command.</p>
      <code v-for="command in UPDATE_COMMANDS" :key="command">{{command}}</code>
    </section>
    <p><a :href="RELEASE_NOTES" target="_blank" rel="noopener">What's new</a></p>
  </div>
</template>
<style>
.update-steps{color:#c7c7ce;font-size:13px;line-height:1.55}
.update-steps ol{margin:0;padding-left:20px;display:grid;gap:12px}
.update-steps a{color:#c8c0ff}
.update-prompt{display:grid;gap:10px;justify-items:start;margin-top:8px;padding:12px;border:1px solid #3b3b42;border-radius:9px;background:#202024;color:#ededf1}
.update-prompt p{margin:0;overflow-wrap:anywhere}
.update-manual{margin:18px 0 14px;padding-top:16px;border-top:1px solid #34343b}.update-manual h3{margin:0 0 6px;font-size:14px}.update-manual p{margin:0}
.update-steps code{display:block;margin-top:6px;padding:6px 8px;border:1px solid #3b3b42;border-radius:6px;background:#202024;color:#ededf1;font-size:12px;overflow-wrap:anywhere}
@media(max-width:850px){.update-steps{font-size:14px}.update-prompt .button{min-height:44px;width:100%}}
</style>
