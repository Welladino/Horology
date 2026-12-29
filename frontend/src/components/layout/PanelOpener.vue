<script setup>
// Brings back a side panel that belongs to its page (an item's Agent run, a decision's review) after its X closed it.
// The button goes on the secondary bar.
import {isMobile} from '../../composables/useMobile'
import BaseButton from '../ui/BaseButton.vue'
defineProps({show:Boolean})
const emit=defineEmits(['open'])
</script>
<template><Teleport v-if="!isMobile" defer to="#panel-slot"><BaseButton v-if="show" type="button" variant="primary" class="button--ink" @click="emit('open')"><slot /></BaseButton></Teleport></template>
