import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import slimIcons from './icons.mjs'

// The public site (a Cloudflare Worker, see wrangler.jsonc): `npm run dev` serves it, `npm run build:site` writes it to dist/.
//   /       index.html       the landing page
//   /demo/  demo/index.html  the workspace on sample data (src/features/fixture.js)
//   /app/   app/index.html   the workspace, connected to the owner's own Apps Script (src/features/bridge.js)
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
  plugins: [slimIcons({srcDir: new URL('src', import.meta.url).pathname}), vue()],
  build: site
})
