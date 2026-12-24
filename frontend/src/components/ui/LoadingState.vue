<script setup>
defineProps({label:{type:String,default:'Loading your workspace…'}})
</script>
<template>
  <div class="loading-state" role="status" aria-live="polite" :aria-label="label">
    <span class="loading-state__spinner" aria-hidden="true"></span>
    <span class="sr-only">{{label}}</span>
  </div>
</template>
<style scoped>
.loading-state{position:fixed;inset:59px 0 0;z-index:24;display:grid;place-items:center;background:#111114;color:#f5f5f5}
.loading-state__spinner{width:36px;height:36px;border:3px solid #4e4e55;border-top-color:#f5f5f5;border-radius:50%;animation:loading-spin .8s linear infinite}
@keyframes loading-spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.loading-state__spinner{animation:none}}
@media(max-width:520px){.loading-state{inset:54px 0 0}}
</style>
