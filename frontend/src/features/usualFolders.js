// The folders most areas of work need. Agents save by Name and Purpose, so a finished item needs somewhere for its
// page or notebook (Synthesis) and that page's files (Assets). The horology-workspace-setup skill offers the same set.
export const USUAL_FOLDERS = [
  {name: 'Strategy', type: 'Agent output', purpose: 'Direction and plans.'},
  {name: 'Research', type: 'Agent output', purpose: 'Research, assessments and data findings.'},
  {name: 'Synthesis', type: 'Agent output', purpose: 'Finished artifacts, such as pages, notebooks, Sheets and slides.'},
  {name: 'Assets', type: 'Agent output', purpose: 'Images, charts and data files that artifacts use.'},
  {name: 'Brand', type: 'Agent reference', purpose: 'Your own brand and background material, read for context.'}
]
// One folder for the whole workspace, so it is offered only while there is none.
export const DIGESTS_FOLDER = {name: 'Digests', type: 'Agent output', purpose: 'Daily digests for the whole workspace.'}

export function usualFolders(folders) {
  const has = (folders || []).some(folder => !folder.example && /digest/i.test(folder.name))
  return has ? USUAL_FOLDERS : [...USUAL_FOLDERS, DIGESTS_FOLDER]
}
