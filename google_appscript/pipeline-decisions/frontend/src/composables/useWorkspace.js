import {ref} from 'vue'
import {call} from '../features/api'

export function useWorkspace() {
  const area = ref('Pipeline'), rows = ref([]), detail = ref(null), worker = ref(null)
  const busy = ref(false), mutating = ref(false), error = ref(''), notice = ref('')
  let generation = 0
  async function load(section = area.value, id) {
    if (mutating.value) return
    const seq = ++generation
    area.value = section; detail.value = null; worker.value = null; rows.value = []
    busy.value = true; error.value = ''; notice.value = ''
    try {
      const pipeline = section === 'Pipeline'
      if (id) {
        const [record, state] = await Promise.all([call(pipeline ? 'getPipelineItem' : 'getDecisionReview', id),
          pipeline ? call('getLocalRunStatus', id) : null])
        if (seq === generation) { detail.value = record; worker.value = state }
      } else {
        const list = await call(pipeline ? 'getPipelineOverview' : 'getReviewDashboard', {fresh:true})
        if (seq === generation) rows.value = pipeline ? list.rows : [...list.pending, ...list.recent]
      }
    } catch (e) { if (seq === generation) error.value = e.message }
    finally { if (seq === generation) busy.value = false }
  }
  async function mutate(method, input) {
    if (mutating.value) return
    mutating.value = true; error.value = ''; notice.value = ''
    try {
      const result = method === 'requestLocalRun'
        ? await call(method, input, worker.value.request?.ticket || '')
        : await call(method, input)
      if (method === 'requestLocalRun') worker.value = result
      else {
        detail.value = {...detail.value, editable:false}
        notice.value = result.warning || (result.applied ? 'Decision saved and applied.' : 'Decision saved. Pipeline update pending.')
      }
    } catch (e) { error.value = e.message }
    finally { mutating.value = false }
  }
  return {area,rows,detail,worker,busy,mutating,error,notice,load,mutate}
}
