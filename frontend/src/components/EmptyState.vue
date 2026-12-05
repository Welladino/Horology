<script setup>
defineProps({ title: String, description: String })
</script>
<template><div class="empty-state"><div class="empty-icon" aria-hidden="true">◇</div><h2>{{ title }}</h2><p>{{ description }}</p><slot /></div></template>
