import {computed, ref, shallowRef} from 'vue'
import {call} from '../features/api'
import {loadKnowledge} from '../features/knowledge'
import {loadPages} from '../features/lists'
import {buildLinks} from '../features/links'
import {getCachedView, setCachedView} from '../features/viewCache'

// The links between records, shared by the lists and the item, decision and Artifacts screens. They load after a page's
// own rows, so a slow or missing register never holds the page up. Knowledge and Artifacts use the same cached rows.
const data = shallowRef(null), state = ref('idle')
let version = 0
export const links = computed(() => data.value)
export const linksState = state

export async function refreshLinks({fresh = false} = {}) {
  const mine = ++version
  if (!data.value) state.value = 'loading'
  try {
    const cached = name => fresh ? null : getCachedView(name)
    const [knowledge, pages] = await Promise.all([
      cached('knowledge') || loadKnowledge(call, fresh),
      cached('pages') || loadPages(call, fresh).catch(() => ({pages: [], failed: true}))])
    if (mine !== version) return
    setCachedView('knowledge', knowledge)
    if (!pages.failed) setCachedView('pages', pages)
    data.value = buildLinks(knowledge, pages.pages)
    state.value = 'ready'
  } catch (_) { if (mine === version) state.value = data.value ? 'ready' : 'failed' }
}
export function needLinks() { if (state.value === 'idle' || state.value === 'failed') refreshLinks() }
