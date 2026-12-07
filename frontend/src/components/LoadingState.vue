<script setup>
defineProps({label:{type:String,default:'Loading your workspace…'}})
</script>
<template>
  <div class="loading-state surface-card" role="status" aria-live="polite">
    <span class="loading-state__spinner" aria-hidden="true"></span>
    <span>{{label}}</span>
  </div>
</template>
<style scoped>
.loading-state{display:flex;align-items:center;gap:12px;min-height:78px;color:var(--muted);font-size:13px}
.loading-state__spinner{width:18px;height:18px;flex:none;border:2px solid #55555e;border-top-color:var(--accent);border-radius:50%;animation:loading-spin .8s linear infinite}
@keyframes loading-spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.loading-state__spinner{animation:none}}
</style>
