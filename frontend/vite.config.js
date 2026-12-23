import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import slimIcons from './icons.mjs'

// The public site for Cloudflare Pages: `npm run dev` serves it, `npm run build:site` writes it to dist/.
//   /       index.html       the landing page
//   /demo/  demo/index.html  the workspace; outside Apps Script it runs on sample data (src/features/fixture.js)
//   /app/   app/index.html   the workspace, connected to the owner's own Apps Script (src/features/bridge.js)
// build.mjs reuses this file for the single-file Apps Script bundle (Workspace.html) and sets
// HOROLOGY_APPS_SCRIPT_BUNDLE, so the site's pages stay out of that build.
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
  build: process.env.HOROLOGY_APPS_SCRIPT_BUNDLE ? {} : site
})
