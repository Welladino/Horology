<script setup>
import {computed,ref} from 'vue'
import {REQUIRED_BRIDGE,ping,rememberUrl,saved,signInUrl,validScriptUrl} from '../features/bridge'
import {SITE_RELEASE,releaseName,releaseState} from '../features/release'
import UpdateSteps from '../components/layout/UpdateSteps.vue'

const props=defineProps({ended:{type:Boolean,default:false}})
const url=ref(saved().url||'')
const busy=ref(false),problem=ref(''),tooOld=ref(false)
const valid=computed(()=>validScriptUrl(url.value))

async function signIn(){
  problem.value='';tooOld.value=false
  if(!valid.value){problem.value='That doesn\'t look like a web app address. It starts with https://script.google.com/ and ends with /exec.';return}
  busy.value=true
  try{
    const {bridge,release}=await ping(url.value)
    if(bridge<REQUIRED_BRIDGE||releaseState(release)==='too-old'){tooOld.value=true;problem.value='Your workspace script is '+releaseName(release)+'. This site needs release '+(SITE_RELEASE-1)+' or later, so update it and then sign in.';return}
    rememberUrl(url.value)
    location.assign(signInUrl(url.value))
  }catch(error){problem.value=error.message}
  finally{busy.value=false}
}
</script>
<template>
  <div class="connect">
    <header class="connect-top"><a class="connect-brand" href="../">HOROLOGY</a><a class="connect-demo" href="../demo/">Try the demo</a></header>
    <main class="connect-main">
      <h1>{{ended ? 'Sign in again' : 'Open your workspace'}}</h1>
      <p v-if="ended" class="connect-lead">Your session ended. Sign in to carry on where you left off.</p>
      <p v-else class="connect-lead">Horology runs on your own Google account. Paste your workspace's web app address and sign in with the Google account that owns it.</p>
      <form class="connect-form" @submit.prevent="signIn">
        <label for="connect-url">Web app address</label>
        <input id="connect-url" v-model="url" class="text-input" type="url" inputmode="url" autocomplete="url" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec">
        <p v-if="problem" class="connect-problem" role="alert">{{problem}}</p>
        <button class="button button--primary connect-go" type="submit" :disabled="busy">{{busy ? 'Checking…' : 'Sign in with Google'}}</button>
      </form>
      <UpdateSteps v-if="tooOld" class="connect-update"/>
      <p v-if="!ended" class="connect-new">New to Horology? <a href="../setup/">Set up your own</a> first.</p>
      <details class="connect-help">
        <summary>Where do I find the address?</summary>
        <p>Open your Pipeline sheet, then <b>Extensions</b>, <b>Apps Script</b>. Choose <b>Deploy</b>, <b>Manage deployments</b>, and copy the <b>Web app</b> URL. Its access must be <b>Anyone</b> for this site to reach it.</p>
        <p>Or let the Sheet open Horology for you. Choose <b>Extensions</b>, <b>Horology</b>, <b>Open Horology workspace</b> and the address is filled in.</p>
        <p>Already signed in on another device? Use <b>Copy link for your phone</b> in the workspace menu there, and open the link here.</p>
      </details>
    </main>
  </div>
</template>
<style>
/* Not scoped: UpdateNotice.vue uses the same page frame. */
.connect{min-height:100vh;background:#101012;color:#ececf0}
.connect-top{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:59px;padding:0 30px;background:#171719;border-bottom:1px solid #303036}
.connect-brand{color:#fff;font-size:11px;font-weight:700;letter-spacing:.17em;text-decoration:none;padding:12px 0}
.connect-demo{color:#c7c7ce;font-size:13px;text-decoration:none;padding:12px 0}
.connect-main{max-width:520px;margin:0 auto;padding:96px 24px 64px}
.connect-main h1{font-size:34px;color:#f2f2f5;margin-bottom:12px}
.connect-lead{color:#c7c7ce;font-size:15px;line-height:1.65;margin-bottom:28px}
.connect-form{display:grid;gap:10px}
.connect-form label{font-size:13px;font-weight:600;color:#aaaab4}
.connect-form .text-input{min-height:46px;font-size:16px}
.connect-go{min-height:46px;font-size:15px;margin-top:6px}
.connect-problem{color:#fca5a5;font-size:14px;line-height:1.5;margin:0}
.connect-update{margin-top:22px}
.connect-new{margin:22px 0 0;color:#c7c7ce;font-size:14px}.connect-new a{color:#c0b8ff}
.connect-help{margin-top:36px;border-top:1px solid #303036;padding-top:16px;color:#c7c7ce;font-size:14px;line-height:1.65}
.connect-help summary{cursor:pointer;font-weight:600;color:#ececf0;min-height:32px}
.connect-help p{margin:10px 0 0}
@media(max-width:520px){.connect-top{padding:0 18px}.connect-main{padding-top:56px}}
</style>
