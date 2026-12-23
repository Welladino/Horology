// The setup steps done before the workspace exists: getting the code, copying the Pipeline, deploying the script and
// opening the workspace. The workspace can only open once they are done, so it shows them ticked and counts them in its
// progress. They match the first phase of the public setup page (content/setup.md); keep the two in step.
export const BEFORE_STEPS = [
  {key:'code',title:'Get the code',anchor:'get-the-code',time:'About 5 minutes',
    why:'You cloned Horology from GitHub and installed what its deploy command needs. Keep that folder: you update from it.'},
  {key:'pipeline',title:'Copy the Pipeline',anchor:'copy-the-pipeline',time:'About a minute',
    why:'You made your own copy of the Starter Pack Pipeline, the Google Sheet that holds your work.'},
  {key:'script',title:'Deploy your script',anchor:'deploy-your-script',time:'About 10 minutes',
    why:'npm run setup sent Horology\'s code to the script in your Pipeline and published it. This workspace talks to that script.'},
  {key:'open',title:'Open your workspace',anchor:'open-your-workspace',time:'About 5 minutes',
    why:'You allowed the script\'s access, installed its triggers and opened this workspace from your Pipeline.'}
].map((s, i) => ({...s, n:i + 1, phase:'before', done:true, summary:'Done'}))

// Add the steps above to the workspace's own count.
export const withBefore = p => ({done:p.done + BEFORE_STEPS.length, total:p.total + BEFORE_STEPS.length})
