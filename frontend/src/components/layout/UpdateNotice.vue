<script setup>
// Shown instead of the workspace when the owner's script is too old for this site.
import UpdateSteps from './UpdateSteps.vue'
import {SITE_RELEASE,releaseName} from '../../features/release'

defineProps({release:{type:Number,default:0}})
</script>
<template>
  <div class="connect">
    <header class="connect-top"><a class="connect-brand" href="../">HOROLOGY</a></header>
    <main class="connect-main">
      <h1>Update your workspace</h1>
      <p class="connect-lead">Your workspace script is {{releaseName(release)}}. This site needs release {{SITE_RELEASE - 1}} or later, so it can't open your workspace until the script is updated. Nothing in your Sheets is lost.</p>
      <UpdateSteps/>
    </main>
  </div>
</template>
