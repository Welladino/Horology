<script setup>
defineProps({ variant: { type: String, default: 'secondary' } })
</script>
<template><button :class="['button', `button--${variant}`]"><slot /></button></template>
