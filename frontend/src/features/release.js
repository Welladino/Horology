// The site's release against the owner's script release (release.json; the script's HOROLOGY_RELEASE).
// The site works with the current script release and the one before; an older script must be updated first.
import {ref} from 'vue'

export const SITE_RELEASE = typeof __HOROLOGY_RELEASE__ === 'number' ? __HOROLOGY_RELEASE__ : 0
export const RELEASE_NOTES = 'https://github.com/Welladino/Horology/blob/main/docs/RELEASES.md'
export const UPDATE_COMMANDS = ['git pull', 'cd google_appscript/pipeline-decisions && npm install && npm run update']

// The connected script's release, once the site has asked it (scripts before release 1 report none: 0).
export const scriptRelease = ref(null)

export function releaseState(release, site = SITE_RELEASE) {
  const value = Number(release) || 0
  return value >= site ? 'current' : value >= site - 1 ? 'behind' : 'too-old'
}
