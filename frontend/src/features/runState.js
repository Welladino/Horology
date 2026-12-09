export const activeStates = ['queued', 'reserved', 'claimed']
export function runBlockReason(item, worker) {
  if (!worker) return 'Refresh run status before requesting work.'
  if (!worker.enabled) return 'Local runs are off. Turn them on and connect a computer on the Computers page.'
  if (!['Claude Code', 'Codex', 'Hermes'].includes(item['Agent type'])) return 'Assign this item to Claude Code, Codex or Hermes in the Pipeline sheet.'
  if (!['', 'Local'].includes(item['Run location'] || '')) return 'This item is assigned to a remote runtime. Choose Local in the Pipeline sheet.'
  if (item.Status === 'Awaiting decision') return 'Review the pending decision before starting more work.'
  if (item['Agent status'] !== 'Ready') return 'Set the agent status to Ready in the Pipeline sheet when the scope is established.'
  if (item.waitingOn?.length) return `Waiting on #${item.waitingOn.join(', #')}. It can run once ${item.waitingOn.length===1?'that item is':'those items are'} Completed, or clear Depends on in the Pipeline sheet to run it now.`
  const request = worker.request
  if (request && !request.closed && !['failed', 'released'].includes(request.state)) return 'This request must finish or be reconciled before another run can start.'
  return ''
}
export const runLabels = {queued:'Queued', reserved:'Picked up', claimed:'Run claimed', review:'Review outcome', failed:'Failed', released:'Released'}
// A request the runner is no longer working on: its computer stopped checking in, or it was
// picked up but never claimed (the runner claims within a minute or two of picking up).
export function runStuck(request, worker) {
  if (!request || !['reserved', 'claimed'].includes(request.state)) return false
  return !worker?.online || (request.state === 'reserved' && Date.now() - Number(request.updated || 0) > 10 * 60000)
}
