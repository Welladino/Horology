import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {readFileSync} from 'node:fs'
import slimIcons from './icons.mjs'
import sitePages, {topBar} from './pages.mjs'

// The Horology release (release.json at the repository root), compared with the script's own release.
const release = JSON.parse(readFileSync(new URL('../release.json', import.meta.url), 'utf8')).release

// The public site (a Cloudflare Worker, see wrangler.jsonc): `npm run dev` serves it, `npm run build:site` writes it to dist/.
//   /       index.html       the landing page
//   /demo/  demo/index.html  the workspace on sample data (src/features/fixture.js)
//   /app/   app/index.html   the workspace, connected to the owner's own Apps Script (src/features/bridge.js)
//   /articles/, /guides/, /privacy/   reading pages written by pages.mjs, added to the inputs by its plugin
const site = {
  rollupOptions: {
    input: {
      main: new URL('index.html', import.meta.url).pathname,
      demo: new URL('demo/index.html', import.meta.url).pathname,
      app: new URL('app/index.html', import.meta.url).pathname
    }
  }
}

export default defineConfig({
  plugins: [sitePages(), slimIcons({srcDir: new URL('src', import.meta.url).pathname}), vue()],
  define: {__HOROLOGY_RELEASE__: JSON.stringify(release), __SITE_TOP_BAR__: JSON.stringify(topBar('app'))},
  build: site
})
