// Finding and starting other programs, the same way on Mac, Linux and Windows. No shell is used except for
// Windows' .cmd files (npm installs npx and codex as those), which only cmd.exe can start.
import {spawnSync} from 'node:child_process'
import {accessSync, constants, realpathSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const WINDOWS = process.platform === 'win32'

export function runnable(path) {
  try { accessSync(path, constants.X_OK); return statSync(path).isFile() } catch { return false }
}

// The program's full path, or ''. Windows needs the ending: docker is docker.exe, npx is npx.cmd.
export function find(name, {path = process.env.PATH || '', windows = WINDOWS} = {}) {
  const endings = windows ? ['.exe', '.cmd', '.bat'] : ['']
  for (const folder of path.split(windows ? ';' : ':').filter(Boolean)) {
    for (const ending of endings) if (runnable(join(folder, name + ending))) return join(folder, name + ending)
  }
  return ''
}

// One command line for cmd.exe with every part quoted. It has no safe way to pass these characters, so they are refused.
export function cmdLine(program, args) {
  const parts = [program, ...args].map(String)
  const bad = parts.find(part => /["%\r\n]/.test(part))
  if (bad !== undefined) throw Error('Windows can\'t pass this to ' + program + ': ' + bad)
  return '"' + parts.map(part => '"' + part + '"').join(' ') + '"'
}

export function start(command, args, options = {}) {
  const program = WINDOWS && !/[\\/]/.test(command) ? find(command) || command : command
  if (!/\.(cmd|bat)$/i.test(program)) return spawnSync(program, args, options)
  return spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', cmdLine(program, args)], {...options, windowsVerbatimArguments: true})
}

// Python 3 under any of its names. Asking for the version skips Windows' python3, which only opens the Store.
export function python(run = start, look = find) {
  for (const name of ['python3', 'python', 'py']) {
    const program = look(name)
    if (!program) continue
    const done = run(program, ['--version'], {encoding: 'utf8'})
    if (done.status === 0 && /^Python 3\./.test(done.stdout || '')) return program
  }
  return ''
}

// Whether a file is the one node was asked to run.
export function isMain(url) {
  if (!process.argv[1]) return false
  const same = path => { const real = realpathSync(path); return WINDOWS ? real.toLowerCase() : real }
  try { return same(process.argv[1]) === same(fileURLToPath(url)) } catch { return false }
}
