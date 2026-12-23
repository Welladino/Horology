import {bridgeCall} from './bridge'

// Where the server is:
//  apps-script  the page is served by Apps Script, so google.script.run exists
//  bridge       the site's /app/ page (meta horology-mode=app), calling the owner's script (features/bridge.js)
//  preview      anywhere else, such as /demo/: sample data from fixture.js, kept in memory
const appMeta = globalThis.document?.querySelector?.('meta[name="horology-mode"]')?.content
export const mode = globalThis.google?.script?.run ? 'apps-script' : appMeta === 'app' ? 'bridge' : 'preview'
export const preview = mode === 'preview'
export const REQUEST_TIMEOUT_MS = 60000
const TIMEOUT_MESSAGE = 'The workspace took too long to respond. Please try again.'

export function call(name, ...args) {
  // The sample data is loaded only in preview, so /app/ never downloads it.
  if (preview) return import('./fixture').then(({fixture}) => fixture[name](...args))
  if (mode === 'bridge') {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    return bridgeCall(name, args, controller.signal)
      .catch(error => { throw error?.name === 'AbortError' ? Error(TIMEOUT_MESSAGE) : error })
      .finally(() => clearTimeout(timeout))
  }
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (callback, value) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      callback(value)
    }
    const timeout = setTimeout(() => finish(reject, new Error(TIMEOUT_MESSAGE)), REQUEST_TIMEOUT_MS)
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
