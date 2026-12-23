import {build} from 'vite'
import {Script} from 'node:vm'
import {readFile, writeFile} from 'node:fs/promises'

// Tells vite.config.js to leave out the Pages site's pages, so this single-file build is unchanged.
process.env.HOROLOGY_APPS_SCRIPT_BUNDLE = '1'
// Apps Script's HTML processing corrupts // inside JavaScript template literals.
// Lower them to ordinary strings before embedding the bundle.
const builds = await build({esbuild: {supported: {'template-literal': false}}, define: {'process.env.NODE_ENV': JSON.stringify('production')}, build: {
  write: false, lib: {entry: 'src/main.js', name: 'HorologyWorkspace', formats: ['iife']},
  cssCodeSplit: false
}})
const {output} = Array.isArray(builds) ? builds[0] : builds
const js = output.find(file => file.type === 'chunk').code.replace(/<\/script/gi, '<\\/script')
new Script(js) // Catch malformed generated JavaScript before upload.
// Conservative invariant for this inline bundle: no template-literal delimiters.
if (js.includes('`')) throw Error('Apps Script inline bundle must not contain template literals')
const css = output.find(file => file.fileName.endsWith('.css')).source
const template = await readFile('demo/index.html', 'utf8')
const html = template.replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(/<script type="module".*?<\/script>/, () => '<script>' + js + '</script>')
const target = new URL('../google_appscript/pipeline-decisions/src/Workspace.html', import.meta.url)
if (process.argv.includes('--check')) {
  if (await readFile(target, 'utf8') !== html) throw Error('Workspace.html needs rebuilding')
} else await writeFile(target, html)
