<script setup>
// The X in a side panel's white bar, on wider screens. Phones have the sheet's own (SheetPanel.vue).
import {PhX} from '@phosphor-icons/vue'
import {isMobile} from '../../composables/useMobile'
defineProps({label:{type:String,default:'Close panel'}})
</script>
<template><button v-if="!isMobile" type="button" class="panel-close" :aria-label="label"><PhX :size="18" aria-hidden="true"/></button></template>
