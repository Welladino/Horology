<script setup>
// Tells the owner their workspace script is behind the site, and how to update it.
// banner: one release behind, the workspace still works. full: too old, shown instead of the workspace.
import {computed} from 'vue'
import {RELEASE_NOTES,SITE_RELEASE,UPDATE_COMMANDS} from '../../features/release'

const props=defineProps({release:{type:Number,default:0},full:{type:Boolean,default:false}})
const label=computed(()=>props.release ? 'release '+props.release : 'a release before 1')
</script>
<template>
  <div v-if="full" class="connect">
    <header class="connect-top"><a class="connect-brand" href="../">HOROLOGY</a></header>
    <main class="connect-main">
      <h1>Update your workspace</h1>
      <p class="connect-lead">Your workspace script is {{label}}. This site needs release {{SITE_RELEASE - 1}} or later, so it can't open your workspace until the script is updated.</p>
      <ol class="update-steps">
        <li v-for="command in UPDATE_COMMANDS" :key="command"><code>{{command}}</code></li>
        <li>Reload this page.</li>
      </ol>
      <p class="connect-lead">Run the commands in your clone of the Horology repository. <a :href="RELEASE_NOTES" target="_blank" rel="noopener">What's new</a></p>
    </main>
  </div>
  <div v-else class="notice update-banner" role="status">
    <span>An update for your workspace script is ready. You have {{label}}, and the site is release {{SITE_RELEASE}}. <a :href="RELEASE_NOTES" target="_blank" rel="noopener">What's new</a></span>
    <details><summary>How to update</summary><ol class="update-steps"><li v-for="command in UPDATE_COMMANDS" :key="command"><code>{{command}}</code></li><li>Reload this page.</li></ol></details>
  </div>
</template>
