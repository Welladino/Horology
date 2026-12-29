<script setup>
import {PhCheckCircle,PhInfo,PhWarning,PhWarningCircle,PhX} from '@phosphor-icons/vue'
import {useToasts} from '../../composables/useToasts'
const {toasts, dismiss, pause, resume} = useToasts()
const icons = {success:PhCheckCircle, info:PhInfo, warning:PhWarning, error:PhWarningCircle}
function run(item) { const action = item.action; dismiss(item.id); action?.run?.() }
</script>
<template>
  <section class="toast-host" aria-label="Notifications">
    <TransitionGroup name="toast" tag="ol" class="toast-list">
      <li v-for="item in toasts" :key="item.id" class="toast" :class="'toast--'+item.type" :role="item.type==='error' ? 'alert' : 'status'"
        @pointerenter="pause(item.id)" @pointerleave="resume(item.id)" @focusin="pause(item.id)" @focusout="resume(item.id)">
        <component :is="icons[item.type]" class="toast-icon" :size="18" weight="fill" aria-hidden="true"/>
        <p class="toast-message sheet-text">{{item.message}}</p>
        <button v-if="item.action" class="toast-action" type="button" @click="run(item)">{{item.action.label}}</button>
        <button class="toast-close" type="button" aria-label="Dismiss notification" @click="dismiss(item.id)"><PhX :size="14" aria-hidden="true"/></button>
      </li>
    </TransitionGroup>
  </section>
</template>
