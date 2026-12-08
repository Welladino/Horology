import {computed,onUnmounted,ref} from 'vue'
import {call} from '../features/api'
import {errorText,toast} from './useToasts'

// The graph task the connected computer runs for the Knowledge page (sync, or refresh the entity map).
// While one is queued or running, its state is checked every few seconds; `onDone` runs when it ends.
export const GRAPH_PROMPTS={
  sync:'Use the horology-document-graph skill to start the document graph sync for my workspace (call sync_graph), then tell me whether it started.'
}
export function useGraphTask(onDone){
  const view=ref(null),asking=ref(false)
  let timer=null,watching=''
  const current=computed(()=>view.value?.current||null)
  const busy=computed(()=>!!current.value&&['queued','running'].includes(current.value.state))
  const computer=computed(()=>view.value?.computer||null)
  function settle(next){
    view.value=next
    const task=next?.current
    if(task&&['queued','running'].includes(task.state)){watching=task.ticket;schedule();return}
    if(watching&&task&&task.ticket===watching){
      watching=''
      if(task.state==='done')toast.success(task.message||'Done.')
      else toast.error(task.message||'The computer could not finish it.')
      onDone?.(task)
    }
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(refresh,4000)}
  async function refresh(){try{settle(await call('getGraphTask'))}catch{schedule()}}
  async function request(kind){
    asking.value=true
    try{settle(await call('requestGraphTask',kind))}catch(e){toast.error(errorText(e))}
    finally{asking.value=false}
  }
  onUnmounted(()=>clearTimeout(timer))
  return {view,current,busy,computer,asking,settle,refresh,request}
}
