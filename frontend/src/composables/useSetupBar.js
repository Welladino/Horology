import {ref} from 'vue'
import {preview} from '../features/api'

// The bar under a page's title that points a new owner at Set up. Workspace says when it is needed
// ({run}, or null) and SecondaryBar draws it. Dismissing it is remembered in this browser, except in the demo.
const KEY = 'horology-setup-bar-dismissed'
const read = () => { try { return !preview && localStorage.getItem(KEY) === '1' } catch { return false } }
export const setupBar = ref(null)
export const setupBarDismissed = ref(read())
export function dismissSetupBar() {
  setupBarDismissed.value = true
  if (!preview) try { localStorage.setItem(KEY, '1') } catch { /* hidden until the page closes */ }
}
