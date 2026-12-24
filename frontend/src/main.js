import {createApp} from 'vue'
import Workspace from './views/Workspace.vue'
import Connect from './views/Connect.vue'
import UpdateNotice from './components/layout/UpdateNotice.vue'
import {mode} from './features/api'
import {ping,saved,takeHash} from './features/bridge'
import {releaseState,scriptRelease} from './features/release'
import './style.css'
import './mobile.css'

// On the site's /app/ page the workspace needs a signed-in connection to the owner's script first.
if (mode === 'bridge') {
  const hadUrl = !!saved().url
  const {url, session} = takeHash()
  addEventListener('horology:signed-out', () => location.reload())
  if (url && session) {
    const app = createApp(Workspace)
    app.mount('#app')
    // Ask the script its release without holding up the workspace. One release behind shows a banner;
    // older replaces the workspace with the update steps. If the script can't be reached, the calls say so.
    ping(url).then(({release}) => {
      scriptRelease.value = release
      if (releaseState(release) === 'too-old') {
        app.unmount()
        createApp(UpdateNotice, {release, full: true}).mount('#app')
      }
    }).catch(() => {})
  } else createApp(Connect, {ended: hadUrl && !!url}).mount('#app')
} else {
  createApp(Workspace).mount('#app')
}
