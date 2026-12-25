// The private settings file (ops/local/.env) and the progress file. Values are never printed.
import {createHash, randomBytes} from 'node:crypto'
import {chmodSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {dirname} from 'node:path'

export const DB_PASSWORDS = ['POSTGRES_PASSWORD', 'GRAPH_DB_PASSWORD', 'GATEWAY_DB_PASSWORD', 'CRON_SWEEP_RO_PASSWORD']
export const DEFAULTS = {
  HOROLOGY_WORKSPACE: 'my-workspace', HOROLOGY_GRAPH_PORT: '8765', HOROLOGY_GATEWAY_PORT: '8767',
  HOROLOGY_IMAGE_PREFIX: 'ghcr.io/welladino', HOROLOGY_IMAGE_TAG: 'latest'
}
const LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/

export function parseEnv(text) {
  const values = {}
  for (const line of text.split(/\r?\n/)) {
    const match = LINE.exec(line)
    if (!match) continue
    const value = match[2].trim()
    const quoted = /^(['"])(.*)\1(?:\s+#.*)?$/.exec(value)
    values[match[1]] = quoted ? quoted[2] : value.replace(/(^|\s+)#.*$/, '')
  }
  return values
}

export const readEnv = path => existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : null
export const sha256 = text => createHash('sha256').update(text).digest('hex')

// Changes only the named keys; every other line stays as the person wrote it.
export function setKeys(text, changes) {
  const lines = text.replace(/\n$/, '').split('\n')
  for (const [key, value] of Object.entries(changes)) {
    // The last line with a key is the one that counts.
    const at = lines.findLastIndex(line => LINE.exec(line)?.[1] === key)
    if (at >= 0) lines[at] = key + '=' + value
    else lines.push(key + '=' + value)
  }
  return lines.join('\n').replace(/^\n/, '') + '\n'
}

// What is missing or blank, with new random values for the secrets.
export function missingKeys(values) {
  const changes = {}
  for (const key of DB_PASSWORDS) if (!values[key]) changes[key] = randomBytes(32).toString('hex')
  if (!values.GATEWAY_TOKEN) changes.GATEWAY_TOKEN = randomBytes(32).toString('hex')
  if (changes.GATEWAY_TOKEN || !values.GATEWAY_TOKEN_HASHES || values.GATEWAY_TOKEN_HASHES === '[]') {
    changes.GATEWAY_TOKEN_HASHES = `'["${sha256(changes.GATEWAY_TOKEN || values.GATEWAY_TOKEN)}"]'`
  }
  for (const [key, value] of Object.entries(DEFAULTS)) if (!values[key]) changes[key] = value
  if (!('OPENROUTER_API_KEY' in values)) changes.OPENROUTER_API_KEY = ''
  return changes
}

export function createPrivate(path, text) {
  mkdirSync(dirname(path), {recursive: true})
  writeFileSync(path, text, {flag: 'wx', mode: 0o600})
}

export function replacePrivate(path, text) {
  mkdirSync(dirname(path), {recursive: true})
  const target = existsSync(path) ? realpathSync(path) : path
  const temporary = target + '.tmp-' + process.pid
  try {
    writeFileSync(temporary, text, {flag: 'wx', mode: 0o600})
    renameSync(temporary, target)
  } finally { rmSync(temporary, {force: true}) }
}

export function makePrivate(path) {
  if (statSync(path).mode & 0o077) chmodSync(path, 0o600)
}

// write(fd) fills a temporary file; it gets its real name only when write returns true.
export async function writeThenRename(path, write) {
  mkdirSync(dirname(path), {recursive: true, mode: 0o700})
  const temporary = path + '.partial'
  const fd = openSync(temporary, 'wx', 0o600)
  let good = false
  try { good = await write(fd) } finally {
    closeSync(fd)
    if (!good || !statSync(temporary).size) { good = false; rmSync(temporary, {force: true}) }
  }
  if (good) renameSync(temporary, path)
  return good
}

export function readState(path) {
  try {
    const state = JSON.parse(readFileSync(path, 'utf8'))
    return state && typeof state === 'object' && !Array.isArray(state) ? state : {}
  } catch { return {} }
}

// Removes this install's secrets, and any password inside an address, from text shown to a person.
export function redact(text, values = {}) {
  let clean = String(text).replace(/(:\/\/[^:\s/@]*:)[^@\s]+@/g, '$1***@').replace(/(Bearer\s+)\S+/gi, '$1***')
  for (const [key, value] of Object.entries(values)) {
    if (/PASSWORD|TOKEN|KEY|HASH|DSN|SECRET|URL/.test(key) && value.length >= 6) clean = clean.replaceAll(value, '***')
  }
  for (const hash of (values.GATEWAY_TOKEN_HASHES || '').match(/[0-9a-f]{64}/g) || []) clean = clean.replaceAll(hash, '***')
  return clean
}
