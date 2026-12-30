import {ref,onMounted,onUnmounted} from 'vue'
import {call} from '../features/api'
import {loadKnowledge,nameEvidence} from '../features/knowledge'
import {loadPipeline} from '../features/lists'
import {dropCachedView,getCachedView,setCachedView} from '../features/viewCache'
import {errorText,toast} from './useToasts'

export function useWorkspace() {
  const area = ref('Pipeline'), rows = ref([]), detail = ref(null), requestedId = ref(null), worker = ref(null)
  const busy = ref(false), refreshing = ref(false), mutating = ref(false), error = ref(''), statusError = ref('')
  // The last copy of each opened item and decision, with its text to tell whether a newer copy differs.
  const details = new Map()
  let generation = 0, writes = 0, timer, checking = false
  // After a save, opened records are read again. The lists stay on screen and refresh behind.
  function wrote(){writes++; details.clear()}
  // The Sheets themselves changed, such as when the workspace is created, so nothing kept still applies.
  function forgetAll(){wrote(); ['list:Pipeline','list:Decisions'].forEach(dropCachedView)}
  async function refreshStatus() {
    if (checking || busy.value || mutating.value || area.value !== 'Pipeline' || !detail.value || document.hidden) return
    const seq = generation, id = detail.value.ID
    checking = true
    try {
      const state = await call('getLocalRunStatus', id)
      if (seq === generation) {worker.value = state; statusError.value = ''}
    } catch (_) { if (seq === generation) statusError.value = 'Could not refresh run status. Showing the last known state. Try Refresh status.' }
    finally { checking = false }
  }
  onMounted(()=>{timer = setInterval(refreshStatus,15000)})
  onUnmounted(()=>{clearInterval(timer); generation++})
  async function load(section = area.value, id, {fresh = false} = {}) {
    if (mutating.value) return
    const seq = ++generation, started = writes, key = section + ':' + id
    const cached = id ? null : getCachedView('list:' + section), kept = id ? details.get(key) : null
    area.value = section; requestedId.value = id || null; detail.value = kept?.record || null; worker.value = null; rows.value = cached || []
    busy.value = !cached && !kept; refreshing.value = !busy.value; error.value = ''; statusError.value = ''
    toast.clear('error')
    try {
      const pipeline = section === 'Pipeline'
      if (id) {
        const record = await call(pipeline ? 'getPipelineItem' : 'getDecisionReview', id)
        const text = JSON.stringify(record), same = kept?.text === text
        if (!same && started === writes) details.set(key, {record, text})
        if (seq !== generation) return
        // The same copy stays in place, so an open review or panel is not reset.
        if (!same) detail.value = record
        refreshing.value = false; busy.value = false
        if (pipeline) {
          try {const state = await call('getLocalRunStatus',id); if (seq === generation) worker.value = state}
          catch (_) {if (seq === generation) statusError.value = 'Run status is unavailable. Refresh status to reconnect.'}
        } else if (!detail.value.evidence && record.links?.length) nameLinks(record.links, seq)
      } else {
        const list = await (pipeline ? loadPipeline(call, fresh) : call('getReviewDashboard', {fresh}))
        const next = pipeline ? list.rows : [...list.pending, ...list.recent]
        // Rows read before a save finished are out of date. They are read again if the list is still open.
        if (started !== writes) {if (seq === generation) return load(section, id); return}
        setCachedView('list:' + section, next)
        if (seq === generation) {
          if (pipeline && list.duplicateIds?.length) toast.warning('Pipeline ID '+list.duplicateIds.join(', ')+
            (list.duplicateIds.length > 1 ? ' are' : ' is')+' used on more than one row. Give one of the rows a new ID in the Pipeline sheet.')
          rows.value = next
        }
      }
    } catch (e) {
      if (seq !== generation) return
      error.value = errorText(e)
      toast.error(error.value, {action:{label:'Try again', run:() => load(section, id, {fresh:true})}})
    }
    finally { if (seq === generation) {busy.value = false; refreshing.value = false} }
  }
  // Names a decision's evidence from the Knowledge records once it is open. Without them the links still work.
  // Sets the one field, because a new record object would close an open review sheet.
  async function nameLinks(links, seq) {
    try {
      const knowledge = getCachedView('knowledge') || await loadKnowledge(call)
      if (seq === generation && detail.value) detail.value.evidence = nameEvidence(links, knowledge)
    } catch (_) { /* the page shows them by site name */ }
  }
  // What a saved review changes on the open decision, so the page reflects it before a reload.
  const recorded = input => ({status:input.action[0].toUpperCase() + input.action.slice(1),
    ...(input.action === 'accepted' && input.wording ? {proposal:input.wording} : {})})
  // Shows a saved review on the open decision.
  function applyReview(input, changes) {
    const patch = {...recorded(input), ...changes}
    if (detail.value) detail.value = {...detail.value, ...patch}
  }
  async function mutate(method, input) {
    if (mutating.value) return
    generation++ // Discard an older status response if it races with this write.
    wrote(); busy.value = false; refreshing.value = false
    mutating.value = true; error.value = ''
    try {
      const result = ['requestLocalRun', 'releaseLocalRun'].includes(method)
        ? await call(method, input, worker.value?.request?.ticket || '')
        : await call(method, input)
      if (method === 'requestLocalRun') {worker.value = result; statusError.value = ''; toast.success('Run requested. It starts when the local runner picks it up.')}
      else if (method === 'releaseLocalRun') {worker.value = result; statusError.value = ''; toast.success('Request released. You can request a run again.')}
      else if (method === 'reviseDecisionReview') {
        applyReview(input, {revisable:false})
        toast.success('Decision revised and Pipeline updated.')
      } else {
        applyReview(input, {editable:false})
        if (result.warning) toast.warning(result.warning)
        else toast.success(result.applied ? 'Decision saved and applied.' : 'Decision saved. Pipeline update pending.')
      }
    } catch (e) { toast.error(errorText(e)) }
    finally { mutating.value = false }
  }
  return {area,rows,detail,requestedId,worker,busy,refreshing,mutating,error,statusError,load,mutate,refreshStatus,wrote,forgetAll}
}
