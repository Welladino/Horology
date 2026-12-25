// The outside world (programs, network, questions), replaced in tests.
import {spawn} from 'node:child_process'
import {accessSync, constants, statSync} from 'node:fs'
import {request as open} from 'node:http'
import {connect, createServer} from 'node:net'
import {delimiter, join} from 'node:path'
import {createInterface} from 'node:readline/promises'
import {fileURLToPath} from 'node:url'

// Runs a program with an argument array, never through a shell.
// show: its output goes to the person's screen. outFd: its stdout goes to an open file.
export function run(command, args, {cwd, env, show = false, input = false, stdoutTo = 1, outFd} = {}) {
  return new Promise(resolve => {
    const child = spawn(command, args, {
      cwd, env,
      stdio: [input ? 'inherit' : 'ignore', outFd ?? (show ? stdoutTo : 'pipe'), show ? 2 : 'pipe']
    })
    let out = '', err = ''
    child.stdout?.setEncoding('utf8').on('data', data => { out += data })
    child.stderr?.setEncoding('utf8').on('data', data => { err += data })
    child.on('error', error => resolve({code: 127, out, err: error.message}))
    child.on('close', code => resolve({code: code ?? 1, out, err}))
  })
}

const CODEX_IN_APP = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'
const runnable = path => {
  try { accessSync(path, constants.X_OK); return statSync(path).isFile() } catch { return false }
}

// How to call a program: its name when it is on PATH, the copy inside the ChatGPT app for Codex, or ''.
// HOROLOGY_NO_APP_CODEX=1 turns that second place off, for tests.
export function which(name, env = process.env) {
  if ((env.PATH || '').split(delimiter).filter(Boolean).some(folder => runnable(join(folder, name)))) return name
  if (name === 'codex' && process.platform === 'darwin' && !env.HOROLOGY_NO_APP_CODEX && runnable(CODEX_IN_APP)) return CODEX_IN_APP
  return ''
}

// The HTTP status of a local MCP address, or 0 when nothing answers. An empty POST is refused at once; a GET can open an endless stream.
export function httpStatus(port) {
  return new Promise(resolve => {
    const request = open({method: 'POST', host: '127.0.0.1', port, path: '/mcp', agent: false, headers: {'content-type': 'application/json'}, timeout: 3000}, response => {
      resolve(response.statusCode)
      response.destroy()
    })
    request.on('timeout', () => request.destroy())
    request.on('error', () => resolve(0))
    request.end('{}')
  })
}

// Connects as well as binds: macOS lets 127.0.0.1 be bound while another program holds every address.
export async function portFree(port) {
  const answered = await new Promise(resolve => {
    const socket = connect({host: '127.0.0.1', port, timeout: 1000})
    const end = value => { socket.destroy(); resolve(value) }
    socket.on('connect', () => end(true)).on('error', () => end(false)).on('timeout', () => end(false))
  })
  if (answered) return false
  return new Promise(resolve => {
    const server = createServer().on('error', () => resolve(false))
    server.listen({host: '127.0.0.1', port, exclusive: true}, () => server.close(() => resolve(true)))
  })
}

export function realWorld({json = false, yes = false} = {}) {
  const out = json ? process.stderr : process.stdout
  return {
    root: fileURLToPath(new URL('../../', import.meta.url)),
    env: process.env,
    nodeVersion: process.versions.node,
    interactive: !yes && Boolean(process.stdin.isTTY && out.isTTY),
    colour: Boolean(out.isTTY) && !process.env.NO_COLOR && process.env.TERM !== 'dumb',
    run: (command, args, options = {}) => run(command, args, {...options, stdoutTo: json ? 2 : 1}),
    which, httpStatus, portFree,
    sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
    async ask(question) {
      const rl = createInterface({input: process.stdin, output: out})
      try { return (await rl.question(question)).trim() } finally { rl.close() }
    },
    say: text => out.write(text + '\n'),
    result: text => process.stdout.write(text + '\n')
  }
}
