import {fixture} from './fixture'

export const preview = !globalThis.google?.script?.run
export const REQUEST_TIMEOUT_MS = 60000
export function call(name, ...args) {
  if (preview) return Promise.resolve().then(() => fixture[name](...args))
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (callback, value) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      callback(value)
    }
    const timeout = setTimeout(() => finish(reject, new Error('The workspace took too long to respond. Please try again.')), REQUEST_TIMEOUT_MS)
    try {
      google.script.run.withSuccessHandler(value => finish(resolve, value))
        .withFailureHandler(error => finish(reject, error))[name](...args)
    } catch (error) { finish(reject, error) }
  })
}
export function safeLink(value) {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : '' }
  catch { return '' }
}
