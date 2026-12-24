<script setup>
// The bar at the bottom of each page on phones: that page's filters, panels and actions, all in one style.
// Moving between pages stays in the workspace menu. Falsy entries in `actions` are skipped.
// `current` marks the page you are on; `pressed` marks a button that is switched on, like Search.
import {computed} from 'vue'
import {isMobile} from '../../composables/useMobile'
const props=defineProps({label:{type:String,required:true},actions:{type:Array,required:true}})
const shown=computed(()=>props.actions.filter(Boolean))
</script>
<template>
  <nav v-if="isMobile" class="mobile-dock" :aria-label="label">
    <button v-for="a in shown" :key="a.label" type="button" :class="{'is-active':a.current || a.pressed}" :aria-current="a.current ? 'page' : undefined" :aria-pressed="a.pressed" :disabled="a.disabled" @click="a.run()">
      <component :is="a.icon" :size="20" aria-hidden="true"/><span>{{a.label}}</span><b v-if="a.count" class="mobile-dock-count">{{a.count}}<span class="sr-only"> {{a.countLabel || 'on'}}</span></b>
    </button>
  </nav>
</template>
