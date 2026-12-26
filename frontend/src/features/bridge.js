// The site's connection to the owner's own Apps Script (google_appscript/pipeline-decisions/src/Bridge.js).
// The browser keeps the script's address and a 12-hour session in localStorage; nothing goes to the site.
const KEY = 'horology.bridge'
const SCRIPT_URL = /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+\/|macros\/)s\/[\w-]+\/exec$/
export const REQUIRED_BRIDGE = 1

export class SignedOut extends Error {}

export function saved() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} }
}
function save(value) {
  try { localStorage.setItem(KEY, JSON.stringify(value)) } catch { /* private mode: lasts for this page only */ }
}

export function validScriptUrl(value) { return SCRIPT_URL.test(String(value || '').trim()) }

// After sign-in the script sends the browser back with #horology_session=…; a phone link carries #horology_script=….
export function takeHash() {
  const hash = new URLSearchParams(location.hash.slice(1))
  const state = saved()
  let changed = false
  const script = hash.get('horology_script')
  if (script && validScriptUrl(script)) { state.url = script.trim(); changed = true }
  const session = hash.get('horology_session')
  if (session && session.length < 500) { state.session = session; changed = true }
  if (hash.has('horology_script') || hash.has('horology_session')) history.replaceState(null, '', location.pathname + location.search)
  if (changed) save(state)
  return state
}

export function rememberUrl(url) { save({...saved(), url: url.trim()}) }
export function signInUrl(url) {
  return url.trim() + '?mode=signin&return=' + encodeURIComponent(location.origin + location.pathname)
}
export function phoneLink() {
  const {url} = saved()
  return url ? location.origin + location.pathname + '#horology_script=' + encodeURIComponent(url) : ''
}
export function signOut() {
  const state = saved()
  delete state.session
  save(state)
}

const messages = {
  'unknown-function': 'Your workspace script is older than this site. Update it, then try again.',
  'rate-limited': 'Too many requests this hour. Try again later.',
  'too-large': 'That request is too large.'
}

async function post(url, body, signal) {
  let response
  try {
    // A plain-text body keeps this a simple request, so the browser sends no preflight Apps Script can't answer.
    response = await fetch(url, {method: 'POST', body: JSON.stringify(body), signal})
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw Error('Couldn\'t reach your workspace. Check its address, and that its deployment\'s access is Anyone.')
  }
  if (!response.ok) throw Error('Your workspace answered ' + response.status + '.')
  try { return await response.json() } catch { throw Error('Your workspace sent something unexpected. Check its address.') }
}

export async function ping(url) {
  const result = await post(url.trim(), {action: 'app.ping'})
  if (!result?.ok) throw Error('That address isn\'t a Horology workspace.')
  return {bridge: Number(result.bridge) || 0, release: Number(result.release) || 0}
}

export async function bridgeCall(fn, args, signal) {
  const {url, session} = saved()
  if (!url || !session) throw new SignedOut('Sign in to your workspace.')
  const result = await post(url, {action: 'app.call', session, fn, args}, signal)
  if (result?.ok) return result.value
  if (result?.error === 'not-signed-in') {
    signOut()
    globalThis.dispatchEvent?.(new Event('horology:signed-out'))
    throw new SignedOut('Your session ended. Sign in again.')
  }
  throw Object.assign(Error(result?.message || messages[result?.error] || 'Your workspace refused the request.'), {code: result?.error})
}
