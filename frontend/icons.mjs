// Slim Phosphor icons. `@phosphor-icons/vue` ships every icon with all six weights (about 3 kB each),
// and the workspace uses about 60 icons in three weights. This Vite plugin answers imports from
// '@phosphor-icons/vue' with a generated module: one small component per icon the source imports,
// built from the official SVGs in `@phosphor-icons/core`, with only the regular, bold and fill weights.
// The components keep the props the app uses: `size` (default 1em) and `weight` (default regular).
// Other attributes, such as class and aria-hidden, fall through to the <svg>.
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const PACKAGE = '@phosphor-icons/vue'
const VIRTUAL = '\0horology-icons'
const WEIGHTS = ['regular', 'bold', 'fill']
// The package's exports hide its folder, so the SVGs are read from this project's node_modules.
const assets = fileURLToPath(new URL('node_modules/@phosphor-icons/core/assets', import.meta.url))

const IMPORT = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${PACKAGE.replace('/', '\\/')}['"]`, 'g')

function sourceFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(vue|js|mjs)$/.test(name) ? [path] : []
  })
}

export function usedIcons(srcDir) {
  const names = new Set()
  for (const file of sourceFiles(srcDir)) {
    for (const match of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      for (const part of match[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0]
        if (name) names.add(name)
      }
    }
  }
  return [...names].sort()
}

// PhArrowClockwise -> arrow-clockwise, PhNumberCircleOne -> number-circle-one
const fileName = name => name.replace(/^Ph/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Za-z])([0-9])/g, '$1-$2').toLowerCase()

function svgBody(name, weight) {
  const base = fileName(name)
  const file = join(assets, weight, weight === 'regular' ? `${base}.svg` : `${base}-${weight}.svg`)
  let svg
  try { svg = readFileSync(file, 'utf8') } catch { throw new Error(`Icon ${name}: no ${weight} SVG at ${file}`) }
  const body = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(svg)
  if (!body) throw new Error(`Icon ${name}: unexpected SVG in ${file}`)
  return body[1].trim()
}

export function iconModule(names) {
  const lines = [
    "import {h} from 'vue'",
    "const make = (name, paths) => ({name, props: {size: {type: [Number, String], default: '1em'}, weight: {type: String, default: 'regular'}},",
    "  setup: props => () => h('svg', {xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 256 256', fill: 'currentColor',",
    "    width: props.size, height: props.size, innerHTML: paths[props.weight] || paths.regular})})"
  ]
  for (const name of names) {
    const paths = Object.fromEntries(WEIGHTS.map(weight => [weight, svgBody(name, weight)]))
    lines.push(`export const ${name} = /*#__PURE__*/ make(${JSON.stringify(name)}, ${JSON.stringify(paths)})`)
  }
  return lines.join('\n') + '\n'
}

export default function slimIcons({srcDir}) {
  let server
  return {
    name: 'horology-slim-icons',
    enforce: 'pre',
    configureServer(s) { server = s },
    resolveId(id) { return id === PACKAGE ? VIRTUAL : null },
    load(id) { return id === VIRTUAL ? iconModule(usedIcons(srcDir)) : null },
    // In `npm run dev`, a newly imported icon appears without restarting the server.
    handleHotUpdate({file, read}) {
      if (!server || !file.startsWith(srcDir)) return
      return Promise.resolve(read()).then(text => {
        if (!text.includes(PACKAGE)) return
        const mod = server.moduleGraph.getModuleById(VIRTUAL)
        if (mod) server.moduleGraph.invalidateModule(mod)
      })
    }
  }
}
