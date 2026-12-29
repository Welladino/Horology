import {computed, onMounted, ref} from 'vue'
import {call} from '../features/api'
import {errorText, toast} from './useToasts'

// What the new item and edit forms share: the choices from the script, and the side panel, which is a sheet on phones.
export function useItemForm() {
  const data = ref(null), failed = ref(false), form = ref(null), shut = ref(false), more = ref(false)
  async function load() {
    failed.value = false
    try { data.value = await call('getPipelineFormData') }
    catch (e) { failed.value = true; toast.error(errorText(e), {action: {label: 'Try again', run: load}}) }
  }
  onMounted(load)
  // A field that needs fixing can't show its message inside a closed panel, so open the panel and ask again.
  function invalid(event) {
    if (!event.target.closest?.('.detail-panel') || event.target.getClientRects().length && !event.target.closest('[inert]')) return
    shut.value = false; more.value = true
    setTimeout(() => form.value?.reportValidity(), 300)
  }
  return {data, failed, form, shut, more, load, invalid, submit: () => form.value.requestSubmit(), domains: computed(() => Object.keys(data.value?.domains || {}))}
}
