<script setup>
import {computed,ref} from 'vue'
import {REQUIRED_BRIDGE,ping,rememberUrl,saved,signInUrl,validScriptUrl} from '../features/bridge'
import {SITE_RELEASE,releaseName,releaseState} from '../features/release'
import SiteTopBar from '../components/layout/SiteTopBar.vue'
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
    <SiteTopBar/>
    <main class="connect-main connect-cols">
      <section>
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
        <p v-if="!ended" class="connect-new">New to Horology? <a href="/setup/">Set up your own</a> first.</p>
      </section>
      <aside class="connect-help" aria-labelledby="connect-help">
        <h2 id="connect-help">Where to find the address</h2>
        <h3>From your Pipeline sheet</h3>
        <p>Choose <b>Extensions</b>, <b>Horology</b>, then <b>Open Horology workspace</b>. The address is filled in for you.</p>
        <h3>From Apps Script</h3>
        <p>In the sheet, choose <b>Extensions</b>, then <b>Apps Script</b>. Open <b>Deploy</b>, then <b>Manage deployments</b>, and copy the <b>Web app</b> URL. Its access must be <b>Anyone</b>.</p>
        <h3>From another device</h3>
        <p>Where you're already signed in, open the workspace menu and use <b>Copy link for your phone</b>. Then open that link here.</p>
      </aside>
    </main>
  </div>
</template>
<style>
/* Not scoped: UpdateNotice.vue uses the same page frame. */
.connect{min-height:100vh;background:#101012;color:#ececf0}
.connect-main{max-width:568px;margin:0 auto;padding:80px 24px 64px}
.connect-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,400px);align-items:start;gap:clamp(40px,6vw,88px);max-width:none;width:min(calc(1080px + 2 * clamp(22px,6vw,104px)),100%);padding-inline:clamp(22px,6vw,104px)}
.connect-main h1{font-size:clamp(34px,4vw,50px);font-weight:800;line-height:1.1;letter-spacing:-.04em;color:#f2f2f5;margin-bottom:16px}
.connect-lead{color:#c7c7ce;font-size:15px;line-height:1.65;margin-bottom:28px}
.connect-form{display:grid;gap:10px}
.connect-form label{font-size:13px;font-weight:600;color:#aaaab4}
.connect-form .text-input{min-height:46px;font-size:16px}
.connect-go{min-height:46px;font-size:15px;margin-top:6px}
.connect-problem{color:#fca5a5;font-size:14px;line-height:1.5;margin:0}
.connect-update{margin-top:22px}
.connect-new{margin:22px 0 0;color:#c7c7ce;font-size:14px}.connect-new a{color:#c0b8ff}
.connect-help{padding:26px;border:1px solid #26262c;border-radius:16px;background:#19191d;color:#b4b4bd;font-size:14px;line-height:1.65}
.connect-help h2{margin:0;font-size:18px}.connect-help h3{margin:20px 0 4px;font-size:14px}.connect-help p{margin:0}.connect-help b{color:#ececf0}
@media(max-width:900px){.connect-cols{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){.connect-main{padding-top:44px}}
</style>
