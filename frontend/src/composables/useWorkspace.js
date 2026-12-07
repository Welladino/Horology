import {ref,onMounted,onUnmounted} from 'vue'
import {call} from '../features/api'

export function useWorkspace() {
  const area = ref('Pipeline'), rows = ref([]), detail = ref(null), requestedId = ref(null), worker = ref(null)
  const busy = ref(false), refreshing = ref(false), mutating = ref(false), error = ref(''), notice = ref(''), statusError = ref('')
  const listCache = new Map()
  let generation = 0, timer, checking = false
  function invalidateLists(){listCache.clear()}
  async function refreshStatus() {
    if (checking || busy.value || mutating.value || area.value !== 'Pipeline' || !detail.value || document.hidden) return
    const seq = generation, id = detail.value.ID
    checking = true
    try {
      const state = await call('getLocalRunStatus', id)
      if (seq === generation) {worker.value = state; statusError.value = ''}
    } catch (_) { if (seq === generation) statusError.value = 'Could not refresh run status. Showing the last known state; try Refresh status.' }
    finally { checking = false }
  }
  onMounted(()=>{timer = setInterval(refreshStatus,15000)})
  onUnmounted(()=>{clearInterval(timer); generation++})
  async function load(section = area.value, id, {fresh = false} = {}) {
    if (mutating.value) return
    const seq = ++generation
    const cached = !id && listCache.get(section)
    area.value = section; requestedId.value = id || null; detail.value = null; worker.value = null; rows.value = cached || []
    busy.value = !cached; refreshing.value = !!cached; error.value = ''; notice.value = ''; statusError.value = ''
    try {
      const pipeline = section === 'Pipeline'
      if (id) {
        const record = await call(pipeline ? 'getPipelineItem' : 'getDecisionReview', id)
        if (seq !== generation) return
        detail.value = record
        if (pipeline) {
          try {const state = await call('getLocalRunStatus',id); if (seq === generation) worker.value = state}
          catch (_) {if (seq === generation) statusError.value = 'Run status is unavailable. Refresh status to reconnect.'}
        }
      } else {
        const list = await call(pipeline ? 'getPipelineOverview' : 'getReviewDashboard', {fresh})
        if (seq === generation) {
          const next = pipeline ? list.rows : [...list.pending, ...list.recent]
          listCache.set(section, next)
          rows.value = next
        }
      }
    } catch (e) { if (seq === generation) error.value = e?.message || String(e) }
    finally { if (seq === generation) {busy.value = false; refreshing.value = false} }
  }
  async function mutate(method, input) {
    if (mutating.value) return
    generation++ // Discard an older status response if it races with this write.
    invalidateLists(); busy.value = false; refreshing.value = false
    mutating.value = true; error.value = ''; notice.value = ''
    try {
      const result = method === 'requestLocalRun'
        ? await call(method, input, worker.value?.request?.ticket || '')
        : await call(method, input)
      if (method === 'requestLocalRun') {worker.value = result; statusError.value = ''}
      else if (method === 'reviseDecisionReview') {
        detail.value = {...detail.value,revisable:false,status:input.action}
        notice.value = 'Decision revised; Pipeline updated.'
      } else {
        detail.value = {...detail.value, editable:false}
        notice.value = result.warning || (result.applied ? 'Decision saved and applied.' : 'Decision saved. Pipeline update pending.')
      }
    } catch (e) { error.value = e?.message || String(e) }
    finally { mutating.value = false }
  }
  return {area,rows,detail,requestedId,worker,busy,refreshing,mutating,error,notice,statusError,load,mutate,refreshStatus,invalidateLists}
}
