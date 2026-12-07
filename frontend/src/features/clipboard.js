import {toast} from '../composables/useToasts'

// The workspace runs in a sandboxed frame, where the clipboard API can be refused.
export async function copyText(text,label){
  try{await navigator.clipboard.writeText(text)}
  catch{
    const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','')
    area.style.position='fixed';area.style.opacity='0';document.body.append(area);area.select()
    const ok=document.execCommand('copy');area.remove()
    if(!ok){toast.warning('Copy was blocked by the browser. Select the text and copy it yourself.');return}
  }
  toast.success(label+' copied.')
}
