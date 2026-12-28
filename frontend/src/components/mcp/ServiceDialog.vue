<script setup>
// Add one of the owner's own MCP services, or change one. Errors show here because a dialog covers the notifications.
import {reactive,ref} from 'vue'
import {PhX} from '@phosphor-icons/vue'
import BaseButton from '../ui/BaseButton.vue'
import TextInput from '../ui/TextInput.vue'
import {call} from '../../features/api'
import {errorText,toast} from '../../composables/useToasts'

const emit=defineEmits(['saved'])
const dialog=ref(null),saving=ref(false),error=ref('')
const form=reactive({id:'',name:'',url:'',purpose:'',token:false})
function open(service){
  Object.assign(form,{id:service?.key||'',name:service?.name||'',url:service?.url||'',purpose:service?.purpose||'',token:!!service?.token})
  error.value='';dialog.value.showModal()
}
async function save(){
  if(saving.value)return
  saving.value=true;error.value=''
  try{
    const next=await call('saveMcpService',{...form})
    dialog.value.close();toast.success((form.id?'Saved ':'Added ')+form.name.trim()+'.');emit('saved',next)
  }catch(e){error.value=errorText(e)}
  finally{saving.value=false}
}
defineExpose({open})
</script>
<template>
  <Teleport to="body">
    <dialog ref="dialog" class="update-dialog service-dialog" aria-labelledby="service-title" @click.self="dialog.close()">
      <form class="update-dialog-body" @submit.prevent="save">
        <header><h2 id="service-title">{{form.id ? 'Edit service' : 'Add a service'}}</h2><button type="button" aria-label="Close" @click="dialog.close()"><PhX :size="18" aria-hidden="true"/></button></header>
        <p>Any MCP service you use, whether you run it or someone else does. Only you see this list.</p>
        <label>Name<TextInput v-model="form.name" maxlength="60" placeholder="Company wiki" autocomplete="off" required/></label>
        <label>Address<TextInput v-model="form.url" maxlength="300" placeholder="https://example.com/mcp" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" required/></label>
        <label>What it's for <small>Optional</small><TextInput v-model="form.purpose" maxlength="300" placeholder="Searches our internal docs" autocomplete="off"/></label>
        <label class="service-check"><input v-model="form.token" type="checkbox"/><span>It needs a token or key<small>Don't enter it here. The connection command shows where it goes.</small></span></label>
        <p v-if="error" class="service-error" role="alert">{{error}}</p>
        <footer><BaseButton type="button" @click="dialog.close()">Cancel</BaseButton><BaseButton variant="primary" type="submit" :disabled="saving">{{form.id ? 'Save' : 'Add service'}}</BaseButton></footer>
      </form>
    </dialog>
  </Teleport>
</template>
<style>
.service-dialog label{display:grid;gap:6px;margin-top:14px;font-size:13px;color:#e6e6eb}
.service-dialog label small{color:#a3a3ad;font-size:12px;font-weight:400}
.service-dialog label:not(.service-check)>small{position:absolute;right:22px}
.service-dialog .text-input{width:100%}
.service-dialog .service-check{grid-template-columns:auto 1fr;align-items:start;gap:10px}
.service-check span{display:grid;gap:2px}
.service-dialog .service-error{margin:14px 0 0;color:#ff9d9d;font-size:13px}
.service-dialog footer{display:flex;justify-content:flex-end;gap:8px;margin-top:20px}
@media(max-width:850px){.service-dialog label,.service-dialog .service-error{font-size:14px}.service-dialog .text-input{min-height:44px;font-size:16px}.service-dialog footer .button{flex:1;min-height:44px}}
</style>
