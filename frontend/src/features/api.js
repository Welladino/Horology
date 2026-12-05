import {fixture} from './fixture'

export const preview = !globalThis.google?.script?.run
export function call(name, ...args) {
  if (preview) return Promise.resolve().then(() => fixture[name](...args))
  return new Promise((resolve, reject) => google.script.run
    .withSuccessHandler(resolve).withFailureHandler(reject)[name](...args))
}
export function safeLink(value) {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : '' }
  catch { return '' }
}
