// The site's release against the owner's script release (release.json; the script's HOROLOGY_RELEASE).
// The site works with the current script release and the one before; an older script must be updated first.
import {ref} from 'vue'

export const SITE_RELEASE = typeof __HOROLOGY_RELEASE__ === 'number' ? __HOROLOGY_RELEASE__ : 0
export const RELEASE_NOTES = 'https://github.com/Welladino/Horology/blob/main/docs/RELEASES.md'
export const UPDATE_GUIDE = 'https://github.com/Welladino/Horology/blob/main/docs/runbook/setup/setup.md#updating-to-a-new-release'
export const UPDATE_COMMANDS = ['git pull', 'cd google_appscript/pipeline-decisions && npm install && npm run update']
export const UPDATE_PROMPT = 'Update my Horology workspace. If ~/Horology does not exist, clone https://github.com/Welladino/Horology there. ' +
  'Then follow the "Updating" section of docs/runbook/setup/agent_setup.md in it, one step at a time, and stop whenever you need me.'

// The connected script's release, once the site has asked it (scripts before release 1 report none: 0).
export const scriptRelease = ref(null)

export const releaseName = release => release ? 'release ' + release : 'older than release 1'

export function releaseState(release, site = SITE_RELEASE) {
  const value = Number(release) || 0
  return value >= site ? 'current' : value >= site - 1 ? 'behind' : 'too-old'
}
