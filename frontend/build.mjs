import {build} from 'vite'
import {readFile, writeFile} from 'node:fs/promises'

const builds = await build({define: {'process.env.NODE_ENV': JSON.stringify('production')}, build: {
  write: false, lib: {entry: 'src/main.js', name: 'HorologyWorkspace', formats: ['iife']},
  cssCodeSplit: false
}})
const {output} = Array.isArray(builds) ? builds[0] : builds
const js = output.find(file => file.type === 'chunk').code.replace(/<\/script/gi, '<\\/script')
const css = output.find(file => file.fileName.endsWith('.css')).source
const template = await readFile('index.html', 'utf8')
const html = template.replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(/<script type="module".*?<\/script>/, () => '<script>' + js + '</script>')
const target = new URL('../google_appscript/pipeline-decisions/src/Workspace.html', import.meta.url)
if (process.argv.includes('--check')) {
  if (await readFile(target, 'utf8') !== html) throw Error('Workspace.html needs rebuilding')
} else await writeFile(target, html)
