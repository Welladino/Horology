import {reactive} from 'vue'

// One app-wide list of toast notifications. Call toast.success / info / warning / error
// from any component or composable; ToastHost (mounted once in Workspace.vue) shows them.
// Errors stay until dismissed; the others close on their own and pause while hovered.
const DURATIONS = {success:5000, info:5000, warning:8000, error:0}
const MAX_VISIBLE = 4
const toasts = reactive([])
const timers = new Map()
let nextId = 1

function startTimer(item) {
  clearTimeout(timers.get(item.id)?.handle)
  if (!item.duration) return
  const remaining = timers.get(item.id)?.remaining ?? item.duration
  timers.set(item.id, {remaining, started:Date.now(), handle:setTimeout(() => dismiss(item.id), remaining)})
}

export function dismiss(id) {
  clearTimeout(timers.get(id)?.handle); timers.delete(id)
  const index = toasts.findIndex(t => t.id === id)
  if (index >= 0) toasts.splice(index, 1)
}

export function pause(id) {
  const timer = timers.get(id)
  if (!timer?.handle) return
  clearTimeout(timer.handle)
  timers.set(id, {remaining:Math.max(1000, timer.remaining - (Date.now() - timer.started)), handle:null})
}

export function resume(id) {
  const item = toasts.find(t => t.id === id)
  if (item) startTimer(item)
}

// action: {label, run}; duration in ms (0 keeps the toast until it is dismissed).
export function showToast(type, message, {action = null, duration = DURATIONS[type] ?? 5000} = {}) {
  const text = String(message || '').trim()
  if (!text) return null
  // The same message again restarts the existing toast instead of stacking a copy.
  const existing = toasts.find(t => t.type === type && t.message === text)
  if (existing) { if (action) existing.action = action; timers.delete(existing.id); startTimer(existing); return existing.id }
  const item = {id:nextId++, type, message:text, action, duration}
  toasts.push(item)
  while (toasts.length > MAX_VISIBLE) dismiss(toasts[0].id)
  startTimer(item)
  return item.id
}

// Removes every toast, for example when the page it was about is left.
export function clearToasts(type) {
  [...toasts].filter(t => !type || t.type === type).forEach(t => dismiss(t.id))
}

export const toast = {
  success:(message, options) => showToast('success', message, options),
  info:(message, options) => showToast('info', message, options),
  warning:(message, options) => showToast('warning', message, options),
  error:(message, options) => showToast('error', message, options),
  dismiss, clear:clearToasts
}

export function useToasts() { return {toasts, dismiss, pause, resume} }

export const errorText = e => e?.message || String(e)
