import {createApp} from 'vue'
import Workspace from './views/Workspace.vue'
import Connect from './views/Connect.vue'
import {mode} from './features/api'
import {saved,takeHash} from './features/bridge'
import './style.css'

// On the site's /app/ page the workspace needs a signed-in connection to the owner's script first.
if (mode === 'bridge') {
  const hadUrl = !!saved().url
  const {url, session} = takeHash()
  addEventListener('horology:signed-out', () => location.reload())
  if (url && session) createApp(Workspace).mount('#app')
  else createApp(Connect, {ended: hadUrl && !!url}).mount('#app')
} else {
  createApp(Workspace).mount('#app')
}
