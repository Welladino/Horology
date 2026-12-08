// One mapping from a status word to its traffic-light colour, shared by StatusBadge and
// status chips: red stopped, amber waiting on someone, blue in progress, green done, grey idle.
export function statusTone(value) {
  const text = String(value || '').toLowerCase()
  if (/reject|fail|error|blocked/.test(text)) return 'negative'
  if (/await|propos|review|rework|draft|queued|needs|waiting|older/.test(text)) return 'attention'
  if (/progress|research|running|claimed|reserved|ready|plan|investigat/.test(text)) return 'active'
  if (/accept|approv|complet|done|final|closed|applied|published/.test(text)) return 'positive'
  return 'muted'
}
