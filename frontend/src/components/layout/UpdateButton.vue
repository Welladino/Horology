<script setup>
// The top bar's Update button, shown while the workspace script is one release behind the site.
// It opens the steps in a dialog. The workspace keeps working until the site moves on another release.
import {ref} from 'vue'
import {PhArrowCircleUp,PhX} from '@phosphor-icons/vue'
import UpdateSteps from './UpdateSteps.vue'
import {SITE_RELEASE,releaseName} from '../../features/release'

defineProps({release:{type:Number,default:0},phone:Boolean})
const dialog=ref(null)
</script>
<template>
  <button type="button" :class="phone ? 'ph-bar-link ph-bar-update' : 'topbar-setup topbar-update'" aria-haspopup="dialog" @click="dialog.showModal()"><PhArrowCircleUp v-if="!phone" :size="15" weight="bold" aria-hidden="true"/> Update</button>
  <Teleport to="body">
    <dialog ref="dialog" class="update-dialog" aria-labelledby="update-title" @click.self="dialog.close()">
      <div class="update-dialog-body">
        <header><h2 id="update-title">Update your workspace</h2><button type="button" aria-label="Close" @click="dialog.close()"><PhX :size="18" aria-hidden="true"/></button></header>
        <p>Your workspace script is {{releaseName(release)}} and the site is release {{SITE_RELEASE}}. Everything still works for now, but the next release will need this update.</p>
        <UpdateSteps/>
      </div>
    </dialog>
  </Teleport>
</template>
<style>
.update-dialog{width:min(560px,calc(100vw - 32px));max-height:calc(100dvh - 48px);padding:0;border:1px solid #3b3b42;border-radius:14px;background:#1a1a1e;color:#c7c7ce;overflow:auto}
.update-dialog::backdrop{background:#0009}
.update-dialog-body{padding:20px 22px 22px}
.update-dialog header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:-20px -22px 0;padding:14px 22px;background:var(--panel)}
.update-dialog h2{margin:0;color:var(--panel-ink);font-size:18px}
.update-dialog header button{flex:none;display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:8px;background:none;color:var(--panel-ink)}
.update-dialog header button:hover{background:var(--red);color:var(--red-ink)}
.update-dialog-body>p{margin:10px 0 16px;font-size:13px;line-height:1.55}
.app-shell .ph-bar .ph-bar-update{background:#f0d27a;color:#17171b}
@media(max-width:850px){.update-dialog{width:100%;max-width:none;max-height:88dvh;margin:auto 0 0;border-width:1px 0 0;border-radius:16px 16px 0 0}.update-dialog header button{width:44px;height:44px}.update-dialog-body{padding-bottom:calc(22px + env(safe-area-inset-bottom))}.update-dialog-body>p{font-size:14px}}
</style>
