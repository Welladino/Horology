import {ref,onMounted,onUnmounted} from 'vue'
import {call} from '../features/api'
import {loadKnowledge,nameEvidence} from '../features/knowledge'
import {loadPipeline} from '../features/lists'
import {getCachedView} from '../features/viewCache'
import {errorText,toast} from './useToasts'

export function useWorkspace() {
  const area = ref('Pipeline'), rows = ref([]), detail = ref(null), requestedId = ref(null), worker = ref(null)
  const busy = ref(false), refreshing = ref(false), mutating = ref(false), error = ref(''), statusError = ref('')
  // The row open in the side panel beside a list. `record` is the full record once it has loaded.
  const peek = ref(null)
  const listCache = new Map()
  let generation = 0, peekVersion = 0, timer, checking = false
  function invalidateLists(){listCache.clear()}
  async function refreshStatus() {
    if (checking || busy.value || mutating.value || area.value !== 'Pipeline' || !(detail.value || peek.value?.record) || document.hidden) return
    const seq = generation, peeked = peekVersion, id = (detail.value || peek.value.record).ID
    checking = true
    try {
      const state = await call('getLocalRunStatus', id)
      if (seq === generation && peeked === peekVersion) {worker.value = state; statusError.value = ''}
    } catch (_) { if (seq === generation && peeked === peekVersion) statusError.value = 'Could not refresh run status. Showing the last known state. Try Refresh status.' }
    finally { checking = false }
  }
  onMounted(()=>{timer = setInterval(refreshStatus,15000)})
  onUnmounted(()=>{clearInterval(timer); generation++})
  async function load(section = area.value, id, {fresh = false, record: ready = null} = {}) {
    if (mutating.value) return
    const seq = ++generation
    closePeek()
    const cached = !id && listCache.get(section)
    area.value = section; requestedId.value = id || null; detail.value = ready; worker.value = null; rows.value = cached || []
    busy.value = !cached && !ready; refreshing.value = !!cached; error.value = ''; statusError.value = ''
    toast.clear('error')
    try {
      const pipeline = section === 'Pipeline'
      if (id) {
        const record = ready || await call(pipeline ? 'getPipelineItem' : 'getDecisionReview', id)
        if (seq !== generation) return
        detail.value = record
        if (pipeline) {
          try {const state = await call('getLocalRunStatus',id); if (seq === generation) worker.value = state}
          catch (_) {if (seq === generation) statusError.value = 'Run status is unavailable. Refresh status to reconnect.'}
        } else if (!record.evidence && record.links?.length) nameLinks(record.links, seq)
      } else {
        const list = await (pipeline ? loadPipeline(call, fresh) : call('getReviewDashboard', {fresh}))
        if (seq === generation) {
          const next = pipeline ? list.rows : [...list.pending, ...list.recent]
          if (pipeline && list.duplicateIds?.length) toast.warning('Pipeline ID '+list.duplicateIds.join(', ')+
            (list.duplicateIds.length > 1 ? ' are' : ' is')+' used on more than one row. Give one of the rows a new ID in the Pipeline sheet.')
          listCache.set(section, next)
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
  function closePeek() { peekVersion++; peek.value = null }
  async function openPeek(id) {
    const mine = ++peekVersion, pipeline = area.value === 'Pipeline'
    id = String(id); peek.value = {id, record: null, failed: false}; worker.value = null; statusError.value = ''
    const [record, state] = await Promise.allSettled([call(pipeline ? 'getPipelineItem' : 'getDecisionReview', id), pipeline ? call('getLocalRunStatus', id) : null])
    if (mine !== peekVersion) return
    if (record.status === 'rejected') { peek.value = {id, record: null, failed: true}; toast.error(errorText(record.reason)); return }
    peek.value = {id, record: record.value, failed: false}
    if (state.status === 'fulfilled') worker.value = state.value
    else statusError.value = 'Run status is unavailable. Open the page to try again.'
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
  // Shows a saved review wherever the decision is open, and on its row in the list.
  function applyReview(input, changes) {
    const id = String(input.decisionId), patch = {...recorded(input), ...changes}
    if (detail.value) detail.value = {...detail.value, ...patch}
    if (peek.value?.record && peek.value.id === id) peek.value = {...peek.value, record: {...peek.value.record, ...patch}}
    if (area.value === 'Decisions') rows.value = rows.value.map(row => String(row.id) === id ? {...row, status: patch.status, editable: false} : row)
  }
  async function mutate(method, input) {
    if (mutating.value) return
    const peeked = peekVersion
    generation++ // Discard an older status response if it races with this write.
    invalidateLists(); busy.value = false; refreshing.value = false
    mutating.value = true; error.value = ''
    try {
      const result = ['requestLocalRun', 'releaseLocalRun'].includes(method)
        ? await call(method, input, worker.value?.request?.ticket || '')
        : await call(method, input)
      if (method === 'requestLocalRun') {if (peeked === peekVersion) {worker.value = result; statusError.value = ''} toast.success('Run requested. It starts when the local runner picks it up.')}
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
  return {area,rows,detail,requestedId,worker,busy,refreshing,mutating,error,statusError,peek,openPeek,closePeek,load,mutate,refreshStatus,invalidateLists}
}
