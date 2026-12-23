import {bridgeCall} from './bridge'

// Where the server is:
//  bridge   the site's /app/ page (meta horology-mode=app), calling the owner's script (features/bridge.js)
//  preview  anywhere else, such as /demo/: sample data from fixture.js, kept in memory
const appMeta = globalThis.document?.querySelector?.('meta[name="horology-mode"]')?.content
export const mode = appMeta === 'app' ? 'bridge' : 'preview'
export const preview = mode === 'preview'
export const REQUEST_TIMEOUT_MS = 60000
const TIMEOUT_MESSAGE = 'The workspace took too long to respond. Please try again.'

export function call(name, ...args) {
  // The sample data is loaded only in preview, so /app/ never downloads it.
  if (preview) return import('./fixture').then(({fixture}) => fixture[name](...args))
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  return bridgeCall(name, args, controller.signal)
    .catch(error => { throw error?.name === 'AbortError' ? Error(TIMEOUT_MESSAGE) : error })
    .finally(() => clearTimeout(timeout))
}
export function safeLink(value) {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : '' }
  catch { return '' }
}
