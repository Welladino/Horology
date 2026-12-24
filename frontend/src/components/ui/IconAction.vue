<script setup>
// A square icon button for the secondary bar, black, with its label shown as a tooltip.
defineProps({label:{type:String,required:true},light:Boolean})
</script>
<template><button class="secondary-icon-action" :class="{'secondary-icon-action--dark':!light}" type="button" :aria-label="label" :data-tooltip="label"><slot /></button></template>
