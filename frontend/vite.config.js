import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'

// The public site for Cloudflare Pages: `npm run dev` serves it, `npm run build:site` writes it to dist/.
//   /       index.html       the landing page
//   /demo/  demo/index.html  the workspace; outside Apps Script it runs on sample data (src/features/fixture.js)
// build.mjs reuses this file for the single-file Apps Script bundle (Workspace.html) and sets
// HOROLOGY_APPS_SCRIPT_BUNDLE, so the site's pages stay out of that build.
const site = {
  rollupOptions: {
    input: {
      main: new URL('index.html', import.meta.url).pathname,
      demo: new URL('demo/index.html', import.meta.url).pathname
    }
  }
}

export default defineConfig({
  plugins: [vue()],
  build: process.env.HOROLOGY_APPS_SCRIPT_BUNDLE ? {} : site
})
