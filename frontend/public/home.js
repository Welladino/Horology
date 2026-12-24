// The landing page's movement: one tick every 1.6 seconds moves everything (runbook: docs/runbook/setup/landing_page.md).
// It only changes text, transforms and data attributes; home.css decides how each state looks. The page is complete without it.
(() => {
  const all = s => [...document.querySelectorAll(s)], one = s => document.querySelector(s)
  const JOBS = [['ready', 'Ready'], ['active', 'Researching'], ['waiting', 'Awaiting decision'], ['done', 'Completed']]
  const ASKS = ['Which carrier gives live rates for our three lanes?', 'What should we post this quarter?', 'Is our sign-in safe enough to open up?']
  const TALKS = [
    ['Run the Ready items', 'Two were ready. Both have started.', ['active', '#58 Compare carrier rate APIs'], ['active', '#43 Improve the onboarding']],
    ['What finished today?', 'One report, and it needs you.', ['done', 'Carrier rate API comparison'], ['waiting', 'Decision 7 is waiting on you']],
    ['Have we looked at pricing before?', 'Yes, twice. I will start from these.', ['known', 'Shipping cost plan, accepted'], ['known', 'Competitor pricing, last week']]]
  const gears = all('[data-gear]'), hands = all('[data-hand]'), sheets = all('.sheet'), keys = all('.keys b'), lines = all('[data-line]')
  const tile = one('.t-job'), row = one('[data-live]')
  let t = 0

  function tick() {
    if (document.hidden) return
    t++
    gears.forEach(g => { g.style.transform = `rotate(${t * 36}deg)` })
    hands.forEach(h => { h.style.transform = `rotate(${30 + t * 30}deg)` })
    if (t % 2) return
    const step = t / 2, n = sheets.length
    const [job, name] = JOBS[(step + 1) % JOBS.length]
    tile.dataset.job = row.dataset.job = job
    row.querySelector('em').textContent = name
    keys.forEach((k, i) => k.classList.toggle('on', i === step % keys.length))
    sheets.forEach((s, i) => { s.dataset.slot = (((i - step + 3) % n) + n) % n })
    if (step % 2) return
    const turn = (step / 2) % 3, [say, reply, ...rest] = TALKS[turn]
    one('[data-ask]').textContent = ASKS[turn]
    one('[data-say]').textContent = say
    one('[data-reply]').textContent = reply
    lines.forEach((l, i) => { [l.dataset.line, l.textContent] = rest[i] })
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let clock
  const start = () => { clearInterval(clock); if (!still.matches) clock = setInterval(tick, 1600) }
  still.addEventListener('change', start)
  start()
})()
