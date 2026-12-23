// Builds the public landing site into site/dist/:
//   index.html       the landing page
//   demo/index.html  the built Vue workspace, which runs on its own sample data
//                    when it is not inside Apps Script (frontend/src/features/api.js)
// Run `npm run build` in frontend/ first so the demo matches the current workspace.
import {copyFile, mkdir, rm} from 'node:fs/promises'

const here = new URL('./', import.meta.url)
const dist = new URL('dist/', here)
const workspace = new URL('../google_appscript/pipeline-decisions/src/Workspace.html', here)

await rm(dist, {recursive: true, force: true})
await mkdir(new URL('demo/', dist), {recursive: true})
await copyFile(new URL('index.html', here), new URL('index.html', dist))
await copyFile(workspace, new URL('demo/index.html', dist))
console.log('Built site/dist: index.html, demo/index.html')
