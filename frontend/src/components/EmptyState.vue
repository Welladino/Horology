<script setup>
import {PhFileText} from '@phosphor-icons/vue'
defineProps({ title: String, description: String })
</script>
<template><div class="empty-state"><div class="empty-icon" aria-hidden="true"><PhFileText :size="20"/></div><h2>{{ title }}</h2><p>{{ description }}</p><slot /></div></template>
