// Size budget for the built site in dist/. Run after `vite build`; exits 1 when a limit is exceeded.
// Each page is measured by what it downloads first: the HTML plus the scripts, module preloads and
// stylesheets it references from /assets/, each gzip-compressed, since that is what a browser receives.
// Pages opened later inside the workspace (Goals, Knowledge and so on) load on demand and are not counted,
// but every file, on-demand ones included, must stay under the per-file limit before compression.
// Fonts and other files from other sites are not counted.
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {join, relative} from 'node:path'
import {gzipSync} from 'node:zlib'

const KB = 1000
export const BUDGET = {
  pages: {'index.html': 50 * KB, 'demo/index.html': 150 * KB, 'app/index.html': 150 * KB},
  pageDefault: 50 * KB, // any other page, such as a future article
  fileRaw: 500 * KB
}

const gz = buffer => gzipSync(buffer, {level: 9}).length

function files(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}

export function measure(dist, budget = BUDGET) {
  const all = files(dist)
  const problems = [], pages = []
  for (const path of all.filter(p => p.endsWith('.html'))) {
    const page = relative(dist, path)
    const html = readFileSync(path)
    const refs = [...new Set([...html.toString().matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map(m => m[1]))]
    const parts = [[page, gz(html)], ...refs.map(ref => [ref, gz(readFileSync(join(dist, ref)))])]
    const total = parts.reduce((sum, [, size]) => sum + size, 0)
    const limit = budget.pages[page] ?? budget.pageDefault
    pages.push({page, total, limit, parts})
    if (total > limit) problems.push(`${page}: first load is ${(total / KB).toFixed(1)} kB compressed; the limit is ${limit / KB} kB`)
  }
  for (const path of all) {
    const size = statSync(path).size
    if (size > budget.fileRaw) problems.push(`${relative(dist, path)}: ${(size / KB).toFixed(1)} kB before compression; the limit for one file is ${budget.fileRaw / KB} kB`)
  }
  return {pages, problems}
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dist = new URL('dist', import.meta.url).pathname
  const {pages, problems} = measure(dist)
  for (const {page, total, limit} of pages.sort((a, b) => a.page.localeCompare(b.page))) {
    console.log(`${page.padEnd(20)} ${(total / KB).toFixed(1).padStart(6)} kB of ${limit / KB} kB compressed`)
  }
  if (problems.length) {
    console.error('\nSize budget exceeded:\n  ' + problems.join('\n  '))
    process.exit(1)
  }
  console.log('Size budget: within limits.')
}
